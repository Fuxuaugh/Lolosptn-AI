/**
 * POST /api/analyze — Server-side Paywall, F5/F8 Recommender, F9 Simulator, & F6 Gemini AI Advisor.
 *
 * Mendukung dua mode:
 * - `mode: "simulate"` -> Verifikasi kode akses (Redis atomik / legacy), hitung F2, F5, F8 (10 prodi +
 *   target 60/75/90% + tren), dan F9 (simulator rentang), TANPA memanggil Gemini & TANPA memotong jatah AI.
 * - `mode: "ai"` (default, kompatibel penuh) -> Selain data deterministik di atas, cek cache kasar
 *   (hit tidak mengurangi kuota), pesan jatah AI secara atomik, cek kuota harian global, panggil Gemini
 *   (dengan fallback model saat 429), atau fallback.ts (+ refund jatah AI) bila gagal.
 */

import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import {
  APP_CONFIG,
  type Akreditasi,
  type Jalur,
  type PrestasiLevel,
  type StatusKategori,
} from "@/config/app.config";
import {
  DATASET_VERSION,
  findProdiByKode,
  type ProdiIndexItem,
} from "@/lib/dataset";
import {
  generateFallbackAnalysis,
  type ChoicePredictionSummary,
} from "@/lib/fallback";
import {
  buildArrangementKey,
  checkFailedCodeRateLimit,
  recordFailedCodeAttempt,
  refundAiCredit,
  reserveAiCredit,
  toAccessSummaryClient,
  verifyAndActivateAccessCode,
  type AccessSummaryClient,
} from "@/lib/access";
import {
  buildSimulatorOptions,
  calculateCombinedChanceRange,
  calculateRequiredScore,
  calculateSnbtUserScore,
  predictSnbp,
  predictSnbt,
  recommendAlternatives,
  recommendPremiumAlternatives,
  toSnbpTarget,
  toSnbtTarget,
  type AlternativeRecommendation,
  type CombinedChanceRange,
  type PredictionResult,
  type PremiumAlternativeRecommendation,
  type SimulatorSummary,
  type SnbpProfileInput,
  type SnbtScoreInput,
} from "@/lib/prediction";
import {
  CACHE_TTL_SECONDS,
  checkRateLimit,
  extractClientIp,
  getCache,
  getCounterInfo,
  hashIp,
  incrCounter,
  setCache,
} from "@/lib/redis";

const GEMINI_TIMEOUT_MS = 25_000;
const GEMINI_MAX_OUTPUT_TOKENS = 3072;

const STATUS_LABEL_ID: Record<StatusKategori, string> = {
  safe: "Aman",
  target: "Moderat",
  reach: "Spekulatif",
};

const VALID_AKREDITASI = new Set<string>(["A", "B", "C"]);
const VALID_PRESTASI = new Set<string>([
  "nasional",
  "provinsi",
  "kabupaten",
  "tidak_ada",
]);

const SYSTEM_PROMPT = [
  "Kamu adalah mentor pendidikan dan penasihat strategi seleksi masuk PTN Indonesia (SNBP & SNBT) di LolosPTN.AI.",
  "Gunakan sapaan konsisten 'kamu' (DILARANG memakai 'Anda') dengan nada hangat, lugas, suportif, dan objektif.",
  "ATURAN WAJIB:",
  "1. DILARANG mengubah, menghitung ulang, atau mengarang angka apa pun. Gunakan HANYA angka persis dari data yang diberikan (termasuk skor target bila ada).",
  "2. Wajib tulis tepat 3 paragraf utuh dalam Bahasa Indonesia (total sekitar 180–250 kata), dipisahkan satu baris kosong antar paragraf.",
  "3. Paragraf 1: Evaluasi posisi skor UTBK atau nilai komposit rapormu terhadap Pilihan 1 dan Pilihan 2 (jika ada). Jika ada rentang peluang gabungan dua pilihan, WAJIB sebutkan sebagai rentang (bukan satu angka pasti) dan jelaskan bahwa itu perkiraan kasar.",
  "4. Paragraf 2: Analisis strategi kombinasi pilihan dan risikonya. TEGASKAN bahwa menukar urutan Pilihan 1 dan Pilihan 2 tidak mengubah peluang total — urutan hanya menentukan prioritas prodi jika memenuhi keduanya; hanya mengganti prodi yang mengubah peluang total.",
  "5. Paragraf 3: Saran konkret memanfaatkan rekomendasi prodi alternatif yang tersedia dan langkah taktis yang realistis.",
  "6. Konteks jalur seleksi: khusus jalur SNBP, DILARANG menyarankan untuk menaikkan nilai rapor semester 1–5 karena nilai sudah tetap; fokus pada kecocokan pilihan, status eligibilitas, validasi nilai TKA (Tes Kemampuan Akademik), syarat portofolio, dan catat bahwa aturan SNBP 2027 menunggu juknis resmi SNPMB serta model SNBP belum terkalibrasi. Untuk jalur SNBT, tetap fokus pada skor UTBK dan target skor yang diberikan, dan JANGAN menyebut TKA.",
  "7. ATURAN NETRALITAS: DILARANG menyebut, mempromosikan, atau merekomendasikan bimbel, platform tryout, kelas, atau produk pihak ketiga mana pun.",
  "8. DILARANG KERAS menggunakan format Markdown apa pun (tanpa *, **, _, #, `, blok kode, bullet list, atau penomoran daftar). Tulis murni sebagai paragraf teks polos.",
  "9. Wajib gunakan istilah status Bahasa Indonesia (Aman, Moderat, Spekulatif). DILARANG menulis kata bahasa Inggris safe, target, atau reach.",
  "10. DILARANG menyebut kode fitur internal (seperti F2, F5, F6, F8, F9) dan DILARANG mengulang nama field teknis/JSON secara literal. Tutup dengan disclaimer singkat bahwa angka probabilitas merupakan estimasi statistik berbasis data historis, bukan hasil resmi SNPMB.",
].join("\n");

// ---------------------------------------------------------------------------
// Tipe Validated Request & Response
// ---------------------------------------------------------------------------

export type AnalyzeMode = "simulate" | "ai";

type ValidatedAnalyzePayload =
  | {
      mode: AnalyzeMode;
      jalur: "snbt";
      pilihan1: ProdiIndexItem;
      pilihan2: ProdiIndexItem | null;
      snbtInput: SnbtScoreInput;
    }
  | {
      mode: AnalyzeMode;
      jalur: "snbp";
      pilihan1: ProdiIndexItem;
      pilihan2: ProdiIndexItem | null;
      snbpProfile: Omit<SnbpProfileInput, "hasAlumni">;
      pilihan1HasAlumni: boolean;
      pilihan2HasAlumni: boolean;
    };

interface CachedAiOnlyResult {
  analysis: string;
}

export interface AnalyzeResponseBody {
  alternatives: AlternativeRecommendation[];
  premiumAlternatives: PremiumAlternativeRecommendation[];
  combinedRange: CombinedChanceRange;
  simulatorOptions: SimulatorSummary;
  analysis: string | null;
  cached: boolean;
  isFallback: boolean;
  accessMeta?: AccessSummaryClient;
}

// ---------------------------------------------------------------------------
// Helpers Validasi
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteInRange(
  value: unknown,
  min: number,
  max: number
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  );
}

function validatePayload(
  body: Record<string, unknown>
):
  | { ok: true; data: ValidatedAnalyzePayload }
  | { ok: false; error: string } {
  let mode: AnalyzeMode = "ai";
  if (body.mode !== undefined) {
    if (body.mode !== "simulate" && body.mode !== "ai") {
      return { ok: false, error: "Field 'mode' harus 'simulate' atau 'ai'." };
    }
    mode = body.mode;
  }

  const jalur = body.jalur;
  if (jalur !== "snbt" && jalur !== "snbp") {
    return { ok: false, error: "Field 'jalur' harus 'snbt' atau 'snbp'." };
  }

  const pilihan1Kode =
    typeof body.pilihan1Kode === "string" ? body.pilihan1Kode.trim() : "";
  if (!pilihan1Kode) {
    return { ok: false, error: "Field 'pilihan1Kode' wajib diisi." };
  }

  const pilihan1 = findProdiByKode(pilihan1Kode);
  if (!pilihan1 || !pilihan1[jalur].tersedia) {
    return {
      ok: false,
      error: "Pilihan 1 tidak ditemukan atau tidak tersedia pada jalur terpilih.",
    };
  }

  let pilihan2: ProdiIndexItem | null = null;
  if (
    body.pilihan2Kode !== undefined &&
    body.pilihan2Kode !== null &&
    body.pilihan2Kode !== ""
  ) {
    if (typeof body.pilihan2Kode !== "string") {
      return { ok: false, error: "Field 'pilihan2Kode' harus berupa string." };
    }
    const kode2 = body.pilihan2Kode.trim();
    if (kode2 === pilihan1Kode) {
      return {
        ok: false,
        error: "Pilihan 1 dan Pilihan 2 tidak boleh sama.",
      };
    }
    const found2 = findProdiByKode(kode2);
    if (!found2 || !found2[jalur].tersedia) {
      return {
        ok: false,
        error:
          "Pilihan 2 tidak ditemukan atau tidak tersedia pada jalur terpilih.",
      };
    }
    pilihan2 = found2;
  }

  if (jalur === "snbt") {
    const { min, max, subtestCount } = APP_CONFIG.inputBounds.snbt;
    const rawSnbt = body.snbtInput;
    if (!isRecord(rawSnbt)) {
      return {
        ok: false,
        error: "Field 'snbtInput' wajib diisi untuk jalur SNBT.",
      };
    }

    if (rawSnbt.mode === "average") {
      if (!isFiniteInRange(rawSnbt.averageScore, min, max)) {
        return {
          ok: false,
          error: `Field 'averageScore' harus angka antara ${min} dan ${max}.`,
        };
      }
      return {
        ok: true,
        data: {
          mode,
          jalur: "snbt",
          pilihan1,
          pilihan2,
          snbtInput: { mode: "average", averageScore: rawSnbt.averageScore },
        },
      };
    }

    if (rawSnbt.mode === "subtests") {
      if (
        !Array.isArray(rawSnbt.subtests) ||
        rawSnbt.subtests.length !== subtestCount ||
        !rawSnbt.subtests.every((n) => isFiniteInRange(n, min, max))
      ) {
        return {
          ok: false,
          error: `Field 'subtests' harus array berisi ${subtestCount} angka antara ${min} dan ${max}.`,
        };
      }
      return {
        ok: true,
        data: {
          mode,
          jalur: "snbt",
          pilihan1,
          pilihan2,
          snbtInput: {
            mode: "subtests",
            subtests: rawSnbt.subtests as number[],
          },
        },
      };
    }

    return {
      ok: false,
      error: "Field 'snbtInput.mode' harus 'average' atau 'subtests'.",
    };
  }

  // Validasi SNBP
  const { min, max } = APP_CONFIG.inputBounds.snbp;
  const rawProfile = body.snbpProfile;
  if (!isRecord(rawProfile)) {
    return {
      ok: false,
      error: "Field 'snbpProfile' wajib diisi untuk jalur SNBP.",
    };
  }

  if (!isFiniteInRange(rawProfile.raporAverage, min, max)) {
    return {
      ok: false,
      error: `Field 'raporAverage' harus angka antara ${min} dan ${max}.`,
    };
  }

  if (!isFiniteInRange(rawProfile.mapelPendukungAverage, min, max)) {
    return {
      ok: false,
      error: `Field 'mapelPendukungAverage' harus angka antara ${min} dan ${max}.`,
    };
  }

  if (
    typeof rawProfile.akreditasi !== "string" ||
    !VALID_AKREDITASI.has(rawProfile.akreditasi)
  ) {
    return { ok: false, error: "Field 'akreditasi' harus 'A', 'B', atau 'C'." };
  }

  if (
    typeof rawProfile.prestasi !== "string" ||
    !VALID_PRESTASI.has(rawProfile.prestasi)
  ) {
    return {
      ok: false,
      error:
        "Field 'prestasi' harus 'nasional', 'provinsi', 'kabupaten', atau 'tidak_ada'.",
    };
  }

  if (typeof body.pilihan1HasAlumni !== "boolean") {
    return {
      ok: false,
      error: "Field 'pilihan1HasAlumni' wajib berupa boolean.",
    };
  }

  if (
    pilihan2 !== null &&
    body.pilihan2HasAlumni !== undefined &&
    typeof body.pilihan2HasAlumni !== "boolean"
  ) {
    return {
      ok: false,
      error: "Field 'pilihan2HasAlumni' harus berupa boolean.",
    };
  }

  return {
    ok: true,
    data: {
      mode,
      jalur: "snbp",
      pilihan1,
      pilihan2,
      snbpProfile: {
        raporAverage: rawProfile.raporAverage,
        mapelPendukungAverage: rawProfile.mapelPendukungAverage,
        akreditasi: rawProfile.akreditasi as Akreditasi,
        prestasi: rawProfile.prestasi as PrestasiLevel,
      },
      pilihan1HasAlumni: body.pilihan1HasAlumni,
      pilihan2HasAlumni:
        typeof body.pilihan2HasAlumni === "boolean"
          ? body.pilihan2HasAlumni
          : false,
    },
  };
}

// ---------------------------------------------------------------------------
// Cache Key Kasar (hemat kuota free tier) & Gemini Client (Zero PII)
// ---------------------------------------------------------------------------

function roundNearestTen(n: number): number {
  return Math.round(n / 10) * 10;
}

function roundHalf(n: number): number {
  return Math.round(n * 2) / 2;
}

function buildCacheKey(
  payload: ValidatedAnalyzePayload,
  geminiModel: string
): string {
  const normalized =
    payload.jalur === "snbt"
      ? {
          jalur: "snbt",
          p1: payload.pilihan1.kode_prodi,
          p2: payload.pilihan2?.kode_prodi ?? null,
          score: roundNearestTen(calculateSnbtUserScore(payload.snbtInput)),
          datasetVersion: DATASET_VERSION,
          model: geminiModel,
        }
      : {
          jalur: "snbp",
          p1: payload.pilihan1.kode_prodi,
          p2: payload.pilihan2?.kode_prodi ?? null,
          rapor: roundHalf(payload.snbpProfile.raporAverage),
          mapel: roundHalf(payload.snbpProfile.mapelPendukungAverage),
          akreditasi: payload.snbpProfile.akreditasi,
          prestasi: payload.snbpProfile.prestasi,
          alumni1: payload.pilihan1HasAlumni,
          alumni2: payload.pilihan2 ? payload.pilihan2HasAlumni : false,
          datasetVersion: DATASET_VERSION,
          model: geminiModel,
        };

  const digest = createHash("sha256")
    .update(JSON.stringify(normalized))
    .digest("hex");

  return `lolosptn:analyze:v2:${digest}`;
}

function formatAnonymousChoice(
  jalur: Jalur,
  prodi: ProdiIndexItem,
  prediction: PredictionResult
) {
  const target75 =
    jalur === "snbt"
      ? calculateRequiredScore({
          jalur: "snbt",
          referenceScore: prediction.referenceScore,
          userScore: prediction.userScore,
          targetProbability: APP_CONFIG.statusThresholds.safe,
          acuanDibatasi: prodi.snbt.tersedia
            ? prodi.snbt.acuan_dibatasi ?? null
            : null,
        })
      : null;

  return {
    ptn: prodi.nama_ptn,
    prodi: prodi.nama,
    jenjang: prodi.jenjang,
    rumpun: prodi.rumpun,
    acuan: prediction.referenceScore,
    peluang: `${prediction.probability}%`,
    rentang_estimasi: `${prediction.pLow}%–${prediction.pHigh}%`,
    status: STATUS_LABEL_ID[prediction.status],
    data_terbatas: prediction.isUncertain,
    ...(target75
      ? {
          target_skor_aman_75: target75.isOutOfScale
            ? "Di luar skala (> 1000)"
            : target75.requiredScore,
        }
      : {}),
  };
}

function buildGeminiEndpoint(model: string): string {
  const encodedModel = encodeURIComponent(model);
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent`;
}

function buildGenerationConfig(
  normalizedModel: string
): Record<string, unknown> {
  const config: Record<string, unknown> = {
    maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS,
  };

  if (/^gemini-3/i.test(normalizedModel)) {
    config.thinkingConfig = {
      thinkingLevel: "low",
    };
    return config;
  }

  config.temperature = 0.4;

  if (/^gemini-2\.5/i.test(normalizedModel)) {
    config.thinkingConfig = {
      thinkingBudget: /flash/i.test(normalizedModel) ? 0 : 128,
    };
  }

  return config;
}

async function callSingleGeminiModel(
  apiKey: string,
  model: string,
  anonymousPayload: Record<string, unknown>
): Promise<{ text: string | null; status?: number }> {
  const normalizedModel = model.trim().replace(/^models\//, "");
  const generationConfig = buildGenerationConfig(normalizedModel);
  const startedAt = Date.now();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const endpoint = buildGeminiEndpoint(normalizedModel);
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT }],
        },
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Analisis strategi berdasarkan data terhitung berikut:\n${JSON.stringify(
                  anonymousPayload
                )}`,
              },
            ],
          },
        ],
        generationConfig,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      console.error("[/api/analyze] Gemini gagal:", {
        status: response.status,
        statusText: response.statusText,
        model: normalizedModel,
        elapsedMs: Date.now() - startedAt,
        endpointHost: new URL(endpoint).host,
        body: errorBody.slice(0, 1000),
      });
      return { text: null, status: response.status };
    }

    const json = (await response.json()) as {
      candidates?: Array<{
        finishReason?: string;
        content?: {
          parts?: Array<{ text?: string; thought?: boolean }>;
        };
      }>;
      promptFeedback?: {
        blockReason?: string;
      };
    };

    const candidate = json.candidates?.[0];
    const text = candidate?.content?.parts
      ?.filter((part) => part.thought !== true && typeof part.text === "string")
      .map((part) => part.text ?? "")
      .join("")
      .trim();

    if (!text) {
      console.error("[/api/analyze] Gemini gagal: respons teks kosong.", {
        model: normalizedModel,
        elapsedMs: Date.now() - startedAt,
        finishReason: candidate?.finishReason ?? null,
        blockReason: json.promptFeedback?.blockReason ?? null,
      });
      return { text: null, status: response.status };
    }

    return { text, status: response.status };
  } catch (error) {
    console.error("[/api/analyze] Gemini gagal:", {
      model: normalizedModel,
      elapsedMs: Date.now() - startedAt,
      error:
        error instanceof Error
          ? { name: error.name, message: error.message }
          : String(error),
    });
    return { text: null };
  } finally {
    clearTimeout(timeout);
  }
}

async function callGeminiAdvisor(params: {
  model: string;
  fallbackModel: string;
  jalur: Jalur;
  pilihan1: ChoicePredictionSummary;
  pilihan2: ChoicePredictionSummary | null;
  combinedRange: CombinedChanceRange;
  alternatives: readonly AlternativeRecommendation[];
}): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error(
      "[/api/analyze] Gemini gagal: GEMINI_API_KEY kosong atau tidak terbaca dari environment."
    );
    return null;
  }

  // Payload anonim (zero PII): hanya jalur, angka skor/prediksi, dan prodi
  const anonymousPayload = {
    jalur: params.jalur.toUpperCase(),
    nilai: params.pilihan1.prediction.userScore,
    pilihan_1: formatAnonymousChoice(
      params.jalur,
      params.pilihan1.prodi,
      params.pilihan1.prediction
    ),
    pilihan_2: params.pilihan2
      ? formatAnonymousChoice(
          params.jalur,
          params.pilihan2.prodi,
          params.pilihan2.prediction
        )
      : null,
    ...(params.combinedRange.hasTwoChoices
      ? {
          rentang_peluang_gabungan: `${params.combinedRange.lower}%–${params.combinedRange.upper}%`,
        }
      : {}),
    rekomendasi_alternatif: params.alternatives.map((alt) => ({
      ptn: alt.prodi.nama_ptn,
      prodi: alt.prodi.nama,
      jenjang: alt.prodi.jenjang,
      acuan: alt.prediction.referenceScore,
      peluang: `${alt.prediction.probability}%`,
      status: STATUS_LABEL_ID[alt.prediction.status],
    })),
  };

  const primary = await callSingleGeminiModel(
    apiKey,
    params.model,
    anonymousPayload
  );
  if (primary.text) {
    return primary.text;
  }

  const normalizedPrimary = params.model.trim().replace(/^models\//, "");
  const normalizedFallback = params.fallbackModel
    .trim()
    .replace(/^models\//, "");

  if (
    primary.status === 429 &&
    normalizedFallback &&
    normalizedFallback !== normalizedPrimary
  ) {
    const retry = await callSingleGeminiModel(
      apiKey,
      normalizedFallback,
      anonymousPayload
    );
    if (retry.text) {
      return retry.text;
    }
  }

  return null;
}

function parseDailyGeminiLimit(): number {
  const raw = Number(process.env.GEMINI_DAILY_LIMIT);
  if (Number.isInteger(raw) && raw > 0) return raw;
  return APP_CONFIG.gemini.defaultDailyLimit;
}

function getTodayUtcKey(): string {
  return `lolosptn:gemini:daily:${new Date().toISOString().slice(0, 10)}`;
}

// ---------------------------------------------------------------------------
// POST /api/analyze
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Body request harus berupa JSON yang valid." },
      { status: 400 }
    );
  }

  if (!isRecord(rawBody)) {
    return NextResponse.json(
      { error: "Body request harus berupa objek JSON." },
      { status: 400 }
    );
  }

  const ipHash = hashIp(extractClientIp(request));

  // (a) Rate limit percobaan kode gagal (anti brute-force)
  const failLimit = await checkFailedCodeRateLimit(ipHash);
  if (!failLimit.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak percobaan kode gagal. Coba lagi nanti." },
      {
        status: 429,
        headers: { "Retry-After": String(failLimit.resetInSeconds) },
      }
    );
  }

  if (
    typeof rawBody.accessCode !== "string" ||
    !rawBody.accessCode.trim()
  ) {
    await recordFailedCodeAttempt(ipHash);
    return NextResponse.json(
      { error: "Kode akses tidak valid.", errorCode: "invalid_code" },
      { status: 401 }
    );
  }

  // (b) Validasi payload input (400 jika tidak valid)
  const validated = validatePayload(rawBody);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const payload = validated.data;

  // (c) Verifikasi & aktivasi atomik kode akses (Redis / legacy env)
  const arrangementKey = buildArrangementKey(
    payload.jalur,
    payload.pilihan1.kode_prodi,
    payload.pilihan2?.kode_prodi ?? null
  );
  const verified = await verifyAndActivateAccessCode({
    rawCode: rawBody.accessCode,
    arrangementKey,
  });

  if (!verified.ok) {
    if (verified.reason === "invalid") {
      await recordFailedCodeAttempt(ipHash);
      return NextResponse.json(
        { error: "Kode akses tidak valid.", errorCode: "invalid_code" },
        { status: 401 }
      );
    }
    if (verified.reason === "expired") {
      return NextResponse.json(
        {
          error: "Masa berlaku kode akses sudah berakhir.",
          errorCode: "expired",
        },
        { status: 403 }
      );
    }
    return NextResponse.json(
      {
        error:
          "Kode Sekali Cek terkunci pada susunan pilihan pertamamu. Mengubah skor diperbolehkan, tetapi mengganti prodi atau jalur membutuhkan kode baru.",
        errorCode: "arrangement_locked",
      },
      { status: 403 }
    );
  }

  // (d) Rate limit per IP-hash untuk endpoint analyze
  const rateLimit = await checkRateLimit(ipHash, {
    scope: "analyze",
    maxRequests: APP_CONFIG.rateLimit.maxRequests,
    windowSeconds: APP_CONFIG.rateLimit.windowSeconds,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan. Silakan coba lagi nanti." },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.resetInSeconds) },
      }
    );
  }

  // (e) Hitung F2, F5 (3 gratis), F8 (10 premium + target + tren), & F9 (simulator rentang)
  let pilihan1Summary: ChoicePredictionSummary;
  let pilihan2Summary: ChoicePredictionSummary | null = null;
  let alternatives: AlternativeRecommendation[];
  let premiumAlternatives: PremiumAlternativeRecommendation[];

  if (payload.jalur === "snbt") {
    const target1 = toSnbtTarget(payload.pilihan1)!;
    pilihan1Summary = {
      prodi: payload.pilihan1,
      prediction: predictSnbt(payload.snbtInput, target1),
    };

    if (payload.pilihan2) {
      const target2 = toSnbtTarget(payload.pilihan2)!;
      pilihan2Summary = {
        prodi: payload.pilihan2,
        prediction: predictSnbt(payload.snbtInput, target2),
      };
    }

    alternatives = recommendAlternatives({
      jalur: "snbt",
      userInput: payload.snbtInput,
      pilihan1Kode: payload.pilihan1.kode_prodi,
      pilihan2Kode: payload.pilihan2?.kode_prodi ?? null,
    });

    premiumAlternatives = recommendPremiumAlternatives({
      jalur: "snbt",
      userInput: payload.snbtInput,
      pilihan1Kode: payload.pilihan1.kode_prodi,
      pilihan2Kode: payload.pilihan2?.kode_prodi ?? null,
    });
  } else {
    const target1 = toSnbpTarget(payload.pilihan1)!;
    pilihan1Summary = {
      prodi: payload.pilihan1,
      prediction: predictSnbp(
        { ...payload.snbpProfile, hasAlumni: payload.pilihan1HasAlumni },
        target1
      ),
    };

    if (payload.pilihan2) {
      const target2 = toSnbpTarget(payload.pilihan2)!;
      pilihan2Summary = {
        prodi: payload.pilihan2,
        prediction: predictSnbp(
          { ...payload.snbpProfile, hasAlumni: payload.pilihan2HasAlumni },
          target2
        ),
      };
    }

    alternatives = recommendAlternatives({
      jalur: "snbp",
      userInput: {
        ...payload.snbpProfile,
        hasAlumni: payload.pilihan1HasAlumni,
      },
      pilihan1Kode: payload.pilihan1.kode_prodi,
      pilihan2Kode: payload.pilihan2?.kode_prodi ?? null,
    });

    premiumAlternatives = recommendPremiumAlternatives({
      jalur: "snbp",
      userInput: payload.snbpProfile,
      pilihan1HasAlumni: payload.pilihan1HasAlumni,
      pilihan2HasAlumni: payload.pilihan2HasAlumni,
      pilihan1Kode: payload.pilihan1.kode_prodi,
      pilihan2Kode: payload.pilihan2?.kode_prodi ?? null,
    });
  }

  const combinedRange = calculateCombinedChanceRange(
    pilihan1Summary.prediction.probability,
    pilihan2Summary?.prediction.probability ?? null
  );
  const simulatorOptions = buildSimulatorOptions(
    pilihan1Summary.prediction,
    pilihan2Summary?.prediction ?? null,
    premiumAlternatives
  );

  // (f) Mode `simulate`: tanpa Gemini dan tanpa memotong jatah AI
  if (payload.mode === "simulate") {
    const responseBody: AnalyzeResponseBody = {
      alternatives,
      premiumAlternatives,
      combinedRange,
      simulatorOptions,
      analysis: null,
      cached: false,
      isFallback: false,
      accessMeta: toAccessSummaryClient(verified),
    };
    return NextResponse.json(responseBody, { status: 200 });
  }

  // (g) Mode `ai`: cek cache kasar terlebih dahulu (cache hit tidak memotong kuota AI)
  const geminiModel =
    process.env.GEMINI_MODEL?.trim() || APP_CONFIG.gemini.defaultModel;
  const fallbackModel =
    process.env.GEMINI_FALLBACK_MODEL?.trim() ||
    APP_CONFIG.gemini.defaultFallbackModel;
  const cacheKey = buildCacheKey(payload, geminiModel);

  const cached = await getCache<CachedAiOnlyResult>(cacheKey);
  if (cached) {
    const responseBody: AnalyzeResponseBody = {
      alternatives,
      premiumAlternatives,
      combinedRange,
      simulatorOptions,
      analysis: cached.analysis,
      cached: true,
      isFallback: false,
      accessMeta: toAccessSummaryClient(verified),
    };
    return NextResponse.json(responseBody, { status: 200 });
  }

  // (h) Cache miss: pesan kuota AI secara atomik (Lua EVAL)
  const reservation = await reserveAiCredit(verified);
  if (!reservation.allowed) {
    return NextResponse.json(
      {
        error: "Kode akses sudah mencapai batas pemakaian.",
        errorCode: "quota_exhausted",
      },
      { status: 403 }
    );
  }

  // (i) Cek penghitung kuota harian global Gemini (pengaman free tier)
  const dailyKey = getTodayUtcKey();
  const dailyLimit = parseDailyGeminiLimit();
  const dailyInfo = await getCounterInfo(dailyKey);

  if (dailyInfo.count >= dailyLimit) {
    await refundAiCredit(verified);
    const fallbackAnalysis = generateFallbackAnalysis({
      jalur: payload.jalur,
      pilihan1: pilihan1Summary,
      pilihan2: pilihan2Summary,
      alternatives,
    });
    const responseBody: AnalyzeResponseBody = {
      alternatives,
      premiumAlternatives,
      combinedRange,
      simulatorOptions,
      analysis: fallbackAnalysis,
      cached: false,
      isFallback: true,
      accessMeta: toAccessSummaryClient(
        verified,
        Math.max(0, reservation.aiUsed - 1)
      ),
    };
    return NextResponse.json(responseBody, { status: 200 });
  }

  // (j) Panggil Gemini API (payload anonim, fallback model saat 429)
  const aiAnalysis = await callGeminiAdvisor({
    model: geminiModel,
    fallbackModel,
    jalur: payload.jalur,
    pilihan1: pilihan1Summary,
    pilihan2: pilihan2Summary,
    combinedRange,
    alternatives,
  });

  if (aiAnalysis) {
    await Promise.all([
      incrCounter(dailyKey, 2 * 86_400),
      setCache<CachedAiOnlyResult>(
        cacheKey,
        { analysis: aiAnalysis },
        CACHE_TTL_SECONDS
      ),
    ]);

    const responseBody: AnalyzeResponseBody = {
      alternatives,
      premiumAlternatives,
      combinedRange,
      simulatorOptions,
      analysis: aiAnalysis,
      cached: false,
      isFallback: false,
      accessMeta: toAccessSummaryClient(verified, reservation.aiUsed),
    };
    return NextResponse.json(responseBody, { status: 200 });
  }

  // (k) Gemini gagal / timeout / API key kosong: refund jatah AI & gunakan fallback.ts
  await refundAiCredit(verified);
  const fallbackAnalysis = generateFallbackAnalysis({
    jalur: payload.jalur,
    pilihan1: pilihan1Summary,
    pilihan2: pilihan2Summary,
    alternatives,
  });

  const responseBody: AnalyzeResponseBody = {
    alternatives,
    premiumAlternatives,
    combinedRange,
    simulatorOptions,
    analysis: fallbackAnalysis,
    cached: false,
    isFallback: true,
    accessMeta: toAccessSummaryClient(
      verified,
      Math.max(0, reservation.aiUsed - 1)
    ),
  };
  return NextResponse.json(responseBody, { status: 200 });
}
