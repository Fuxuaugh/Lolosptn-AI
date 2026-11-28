import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { APP_CONFIG } from "@/config/app.config";
import {
  createStoredCode,
  generateAccessCode,
} from "@/lib/access";
import { getCodeUsage, incrCounter, resetInMemoryStore } from "@/lib/redis";
import { POST, type AnalyzeResponseBody } from "./route";

const INFORMATIKA_UPNVJT = "13851006";
const SISTEM_INFORMASI_UPNVJT = "13851007";

function makeRequest(
  body: unknown,
  ip = "203.0.113.10"
): Request {
  return new Request("http://localhost:3000/api/analyze", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function validSnbtBody(overrides: Record<string, unknown> = {}) {
  return {
    jalur: "snbt",
    accessCode: "COBALOLOS",
    pilihan1Kode: INFORMATIKA_UPNVJT,
    pilihan2Kode: SISTEM_INFORMASI_UPNVJT,
    snbtInput: { mode: "average", averageScore: 630 },
    ...overrides,
  };
}

function validSnbpBody(overrides: Record<string, unknown> = {}) {
  return {
    jalur: "snbp",
    accessCode: "COBALOLOS",
    pilihan1Kode: INFORMATIKA_UPNVJT,
    pilihan2Kode: SISTEM_INFORMASI_UPNVJT,
    snbpProfile: {
      raporAverage: 89.5,
      mapelPendukungAverage: 90,
      akreditasi: "A",
      prestasi: "provinsi",
    },
    pilihan1HasAlumni: true,
    pilihan2HasAlumni: false,
    ...overrides,
  };
}

function mockGeminiSuccess(text: string) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text }] } }],
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    )
  );
}

describe("POST /api/analyze", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetInMemoryStore();
    vi.restoreAllMocks();
    process.env = {
      ...originalEnv,
      ACCESS_CODES: "COBALOLOS, BATCH2 ",
      ACCESS_CODE_MAX_USES: "50",
      GEMINI_API_KEY: "test-gemini-key",
      GEMINI_MODEL: "gemini-2.5-flash",
      IP_HASH_SALT: "test-salt",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
    };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("mengembalikan 401 jika kode akses salah atau kosong", async () => {
    const resWrong = await POST(
      makeRequest(validSnbtBody({ accessCode: "SALAH123" }))
    );
    expect(resWrong.status).toBe(401);

    const resEmpty = await POST(
      makeRequest(validSnbtBody({ accessCode: "   " }))
    );
    expect(resEmpty.status).toBe(401);
  });

  it("mengembalikan 400 jika payload tidak valid", async () => {
    const resInvalidJson = await POST(makeRequest("{broken-json"));
    expect(resInvalidJson.status).toBe(400);

    const resInvalidScore = await POST(
      makeRequest(
        validSnbtBody({ snbtInput: { mode: "average", averageScore: 1500 } })
      )
    );
    expect(resInvalidScore.status).toBe(400);

    const resSameProdi = await POST(
      makeRequest(
        validSnbtBody({
          pilihan1Kode: INFORMATIKA_UPNVJT,
          pilihan2Kode: INFORMATIKA_UPNVJT,
        })
      )
    );
    expect(resSameProdi.status).toBe(400);
  });

  it("mengembalikan 200 pada kode akses valid + Gemini sukses, kuota bertambah 1, F5 terisi, tanpa PII", async () => {
    const aiText =
      "Paragraf 1 evaluasi posisi.\n\nParagraf 2 strategi urutan dan alternatif.\n\nParagraf 3 target kenaikan realistis.";
    const fetchSpy = mockGeminiSuccess(aiText);

    const res = await POST(makeRequest(validSnbtBody()));
    expect(res.status).toBe(200);

    const data = (await res.json()) as AnalyzeResponseBody;
    expect(data.cached).toBe(false);
    expect(data.isFallback).toBe(false);
    expect(data.analysis).toBe(aiText);
    expect(data.alternatives.length).toBeGreaterThan(0);
    expect(data.alternatives.length).toBeLessThanOrEqual(
      APP_CONFIG.recommender.maxAlternatives
    );
    expect(await getCodeUsage("COBALOLOS")).toBe(1);

    // Verifikasi pemanggilan Gemini menggunakan model dari env & tidak membocorkan accessCode
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchSpy.mock.calls[0];
    expect(String(calledUrl)).toContain("gemini-2.5-flash:generateContent");
    const sentBody = String(init?.body ?? "");
    expect(sentBody).not.toContain("COBALOLOS");
    expect(sentBody).not.toContain("203.0.113.10");
  });

  it("mendukung jalur SNBP termasuk status alumni terpisah per pilihan", async () => {
    const fetchSpy = mockGeminiSuccess("Analisis SNBP sukses.");

    const res = await POST(makeRequest(validSnbpBody()));
    expect(res.status).toBe(200);
    const data = (await res.json()) as AnalyzeResponseBody;
    expect(data.isFallback).toBe(false);
    expect(data.cached).toBe(false);
    expect(data.alternatives.length).toBeGreaterThan(0);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(await getCodeUsage("COBALOLOS")).toBe(1);
  });

  it("mengembalikan cached: true pada permintaan kedua dengan input sama TANPA menambah kuota kode", async () => {
    const fetchSpy = mockGeminiSuccess("Analisis strategi cached.");

    const first = await POST(makeRequest(validSnbtBody(), "198.51.100.1"));
    expect(first.status).toBe(200);
    expect(await getCodeUsage("COBALOLOS")).toBe(1);

    // Permintaan kedua (input sama, termasuk pembulatan 630.2 -> 630)
    const second = await POST(
      makeRequest(
        validSnbtBody({ snbtInput: { mode: "average", averageScore: 630.2 } }),
        "198.51.100.2"
      )
    );
    expect(second.status).toBe(200);
    const data2 = (await second.json()) as AnalyzeResponseBody;
    expect(data2.cached).toBe(true);
    expect(data2.isFallback).toBe(false);
    expect(data2.analysis).toBe("Analisis strategi cached.");

    // Kuota kode TIDAK bertambah dan Gemini TIDAK dipanggil ulang
    expect(await getCodeUsage("COBALOLOS")).toBe(1);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("mengembalikan 403 saat kuota kode sudah mencapai batas pada cache miss", async () => {
    process.env.ACCESS_CODE_MAX_USES = "1";
    mockGeminiSuccess("Analisis pertama.");

    // Pemakaian ke-1 berhasil -> kuota terpakai 1/1
    const first = await POST(makeRequest(validSnbtBody(), "198.51.100.10"));
    expect(first.status).toBe(200);
    expect(await getCodeUsage("COBALOLOS")).toBe(1);

    // Input berbeda (cache miss) -> ditolak 403 karena kuota habis
    const second = await POST(
      makeRequest(
        validSnbtBody({ snbtInput: { mode: "average", averageScore: 650 } }),
        "198.51.100.11"
      )
    );
    expect(second.status).toBe(403);
    expect(await getCodeUsage("COBALOLOS")).toBe(1);
  });

  it("mengembalikan 429 saat rate limit per IP-hash terlampaui", async () => {
    mockGeminiSuccess("Analisis.");
    const sameIp = "198.51.100.77";

    for (let i = 0; i < APP_CONFIG.rateLimit.maxRequests; i++) {
      const res = await POST(makeRequest(validSnbtBody(), sameIp));
      expect(res.status).toBe(200);
    }

    const blocked = await POST(makeRequest(validSnbtBody(), sameIp));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
  });

  it("memakai fallback.ts saat Gemini gagal (HTTP 500), F5 tetap ada, tidak di-cache, dan kuota kode tidak bertambah", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("Upstream error", { status: 500 }));

    const res1 = await POST(makeRequest(validSnbtBody(), "198.51.100.20"));
    expect(res1.status).toBe(200);

    const data1 = (await res1.json()) as AnalyzeResponseBody;
    expect(data1.isFallback).toBe(true);
    expect(data1.cached).toBe(false);
    expect(data1.alternatives.length).toBeGreaterThan(0);
    expect(data1.analysis).toBeTruthy();
    expect((data1.analysis ?? "").split("\n\n").length).toBeLessThanOrEqual(3);
    expect(await getCodeUsage("COBALOLOS")).toBe(0);

    // Karena fallback TIDAK di-cache, request kedua dengan input sama memanggil Gemini lagi
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "Gemini pulih." }] } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res2 = await POST(makeRequest(validSnbtBody(), "198.51.100.21"));
    expect(res2.status).toBe(200);
    const data2 = (await res2.json()) as AnalyzeResponseBody;
    expect(data2.isFallback).toBe(false);
    expect(data2.cached).toBe(false);
    expect(data2.analysis).toBe("Gemini pulih.");
    expect(await getCodeUsage("COBALOLOS")).toBe(1);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("memakai fallback.ts saat Gemini timeout/network error atau GEMINI_API_KEY kosong tanpa mengurangi kuota", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(
      new DOMException("The operation was aborted.", "AbortError")
    );

    const resTimeout = await POST(makeRequest(validSnbtBody(), "198.51.100.30"));
    expect(resTimeout.status).toBe(200);
    const dataTimeout = (await resTimeout.json()) as AnalyzeResponseBody;
    expect(dataTimeout.isFallback).toBe(true);
    expect(dataTimeout.alternatives.length).toBeGreaterThan(0);
    expect(await getCodeUsage("COBALOLOS")).toBe(0);

    // Kasus GEMINI_API_KEY kosong
    process.env.GEMINI_API_KEY = "";
    const resNoKey = await POST(makeRequest(validSnbtBody(), "198.51.100.31"));
    expect(resNoKey.status).toBe(200);
    const dataNoKey = (await resNoKey.json()) as AnalyzeResponseBody;
    expect(dataNoKey.isFallback).toBe(true);
    expect(await getCodeUsage("COBALOLOS")).toBe(0);
  });

  it("menonaktifkan thinkingBudget pada gemini-2.5-flash dan memfilter part thought", async () => {
    process.env.GEMINI_MODEL = "gemini-2.5-flash";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              finishReason: "STOP",
              content: {
                parts: [
                  { text: "Internal reasoning...", thought: true },
                  { text: "Analisis final untuk pengguna." },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await POST(makeRequest(validSnbtBody(), "198.51.100.40"));
    expect(res.status).toBe(200);

    const data = (await res.json()) as AnalyzeResponseBody;
    expect(data.isFallback).toBe(false);
    expect(data.analysis).toBe("Analisis final untuk pengguna.");

    const [calledUrl, init] = fetchSpy.mock.calls[0];
    expect(String(calledUrl)).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"
    );
    const sent = JSON.parse(String(init?.body ?? "{}")) as {
      generationConfig?: {
        temperature?: number;
        maxOutputTokens?: number;
        thinkingConfig?: { thinkingBudget?: number; thinkingLevel?: string };
      };
    };
    expect(sent.generationConfig?.temperature).toBe(0.4);
    expect(sent.generationConfig?.maxOutputTokens).toBe(3072);
    expect(sent.generationConfig?.thinkingConfig?.thinkingBudget).toBe(0);
    expect(sent.generationConfig?.thinkingConfig?.thinkingLevel).toBeUndefined();
  });

  it("memakai thinkingLevel low pada gemini-3.5-flash-lite, maxOutputTokens 3072, status Bahasa Indonesia, dan menggabungkan part non-thought", async () => {
    process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              finishReason: "STOP",
              content: {
                parts: [
                  { text: "Internal thinking...", thought: true },
                  { text: "Paragraf 1 evaluasi.\n\n" },
                  { text: "Paragraf 2 strategi.\n\nParagraf 3 alternatif." },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await POST(makeRequest(validSnbtBody(), "198.51.100.41"));
    expect(res.status).toBe(200);

    const data = (await res.json()) as AnalyzeResponseBody;
    expect(data.isFallback).toBe(false);
    expect(data.analysis).toBe(
      "Paragraf 1 evaluasi.\n\nParagraf 2 strategi.\n\nParagraf 3 alternatif."
    );

    const [calledUrl, init] = fetchSpy.mock.calls[0];
    expect(String(calledUrl)).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent"
    );
    const rawBody = String(init?.body ?? "{}");
    const sent = JSON.parse(rawBody) as {
      generationConfig?: {
        temperature?: number;
        maxOutputTokens?: number;
        thinkingConfig?: { thinkingBudget?: number; thinkingLevel?: string };
      };
    };
    expect(sent.generationConfig?.temperature).toBeUndefined();
    expect(sent.generationConfig?.maxOutputTokens).toBe(3072);
    expect(sent.generationConfig?.thinkingConfig).toEqual({
      thinkingLevel: "low",
    });
    // Payload ke Gemini memakai istilah status Bahasa Indonesia, bukan Inggris atau nama field internal
    expect(rawBody).toMatch(/Aman|Moderat|Spekulatif/);
    expect(rawBody).not.toMatch(/"status":"(safe|target|reach)"/);
    expect(rawBody).not.toContain("alternatif_f5");
    expect(rawBody).not.toContain("peluang_persen");
    expect(rawBody).toContain("TKA");
  });

  it("memakai default GEMINI_MODEL gemini-3.5-flash-lite saat env GEMINI_MODEL kosong", async () => {
    delete process.env.GEMINI_MODEL;
    const fetchSpy = mockGeminiSuccess("Analisis default model.");

    const res = await POST(makeRequest(validSnbpBody(), "198.51.100.42"));
    expect(res.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [calledUrl] = fetchSpy.mock.calls[0];
    expect(String(calledUrl)).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent"
    );
  });

  it("mode 'simulate' mengembalikan 10 alternatif, rentang peluang gabungan, dan simulator TANPA memanggil Gemini atau memotong jatah AI", async () => {
    const code = generateAccessCode("P-");
    await createStoredCode(code, {
      paket: "strategi",
      dibuat: Date.now(),
      jatahAi: 3,
      durasiHari: 7,
      lockArrangement: false,
      sumber: "test",
    });

    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const res = await POST(
      makeRequest(validSnbtBody({ mode: "simulate", accessCode: code }), "198.51.100.51")
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as AnalyzeResponseBody;
    expect(data.analysis).toBeNull();
    expect(data.premiumAlternatives.length).toBeGreaterThan(0);
    expect(data.premiumAlternatives.length).toBeLessThanOrEqual(10);
    expect(data.combinedRange.hasTwoChoices).toBe(true);
    expect(data.combinedRange.upper).toBeGreaterThanOrEqual(data.combinedRange.lower);
    expect(data.simulatorOptions.options.length).toBe(data.premiumAlternatives.length);
    expect(data.accessMeta?.aiRemaining).toBe(3);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("kode Sekali Cek dari Redis mengizinkan tukar urutan & ubah skor, menolak ganti prodi, dan memeriksa pembulatan cache kasar + netralitas prompt", async () => {
    const code = generateAccessCode("S-");
    await createStoredCode(code, {
      paket: "sekali_cek",
      dibuat: Date.now(),
      jatahAi: 1,
      durasiHari: 7,
      lockArrangement: true,
      sumber: "test",
    });

    const fetchSpy = mockGeminiSuccess("Strategi netral dengan rentang peluang.");

    // AI call #1 dengan skor 632 (dibulatkan kasar ke 630)
    const resAi1 = await POST(
      makeRequest(
        validSnbtBody({
          mode: "ai",
          accessCode: code,
          snbtInput: { mode: "average", averageScore: 632 },
        }),
        "198.51.100.52"
      )
    );
    expect(resAi1.status).toBe(200);
    const d1 = (await resAi1.json()) as AnalyzeResponseBody;
    expect(d1.accessMeta?.aiRemaining).toBe(0);
    const sentPromptBody = String(fetchSpy.mock.calls[0]?.[1]?.body ?? "");
    expect(sentPromptBody).toContain("rentang_peluang_gabungan");
    expect(sentPromptBody).toContain("ATURAN NETRALITAS");

    // Tukar P1 <-> P2 & skor 634 (masih dalam bucket 630 setelah disortir? cache key masih per P1/P2 tapi simulate tetap jalan)
    const resSwappedSim = await POST(
      makeRequest(
        validSnbtBody({
          mode: "simulate",
          accessCode: code,
          pilihan1Kode: SISTEM_INFORMASI_UPNVJT,
          pilihan2Kode: INFORMATIKA_UPNVJT,
          snbtInput: { mode: "average", averageScore: 680 },
        }),
        "198.51.100.53"
      )
    );
    expect(resSwappedSim.status).toBe(200);

    // Pembulatan kasar 634 -> 630 kena cache hit pada susunan sama meskipun aiRemaining == 0
    const resCoarseHit = await POST(
      makeRequest(
        validSnbtBody({
          mode: "ai",
          accessCode: code,
          snbtInput: { mode: "average", averageScore: 634 },
        }),
        "198.51.100.54"
      )
    );
    expect(resCoarseHit.status).toBe(200);
    const dHit = (await resCoarseHit.json()) as AnalyzeResponseBody;
    expect(dHit.cached).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Ganti prodi lain -> ditolak 403 arrangement_locked
    const resDiffProdi = await POST(
      makeRequest(
        validSnbtBody({
          mode: "simulate",
          accessCode: code,
          pilihan1Kode: INFORMATIKA_UPNVJT,
          pilihan2Kode: null,
        }),
        "198.51.100.55"
      )
    );
    expect(resDiffProdi.status).toBe(403);
    const lockBody = (await resDiffProdi.json()) as { errorCode?: string };
    expect(lockBody.errorCode).toBe("arrangement_locked");
  });

  it("mencoba model cadangan saat HTTP 429 dan me-refund kuota jika batas harian global tercapai", async () => {
    process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";
    process.env.GEMINI_FALLBACK_MODEL = "gemini-2.5-flash-lite";

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("Rate limit", { status: 429 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "Sukses dari model cadangan." }] } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const resFallbackModel = await POST(
      makeRequest(validSnbtBody({ mode: "ai" }), "198.51.100.56")
    );
    expect(resFallbackModel.status).toBe(200);
    const dFallbackModel = (await resFallbackModel.json()) as AnalyzeResponseBody;
    expect(dFallbackModel.isFallback).toBe(false);
    expect(dFallbackModel.analysis).toBe("Sukses dari model cadangan.");
    expect(String(fetchSpy.mock.calls[1]?.[0])).toContain("gemini-2.5-flash-lite");

    // Uji batas harian global tercapai -> fallback.ts & kuota tidak bertambah
    process.env.GEMINI_DAILY_LIMIT = "2";
    const todayKey = `lolosptn:gemini:daily:${new Date().toISOString().slice(0, 10)}`;
    await incrCounter(todayKey, 3600);
    await incrCounter(todayKey, 3600);

    const beforeUsage = await getCodeUsage("COBALOLOS");
    const resDailyCap = await POST(
      makeRequest(
        validSnbtBody({
          mode: "ai",
          snbtInput: { mode: "average", averageScore: 710 },
        }),
        "198.51.100.57"
      )
    );
    expect(resDailyCap.status).toBe(200);
    const dCap = (await resDailyCap.json()) as AnalyzeResponseBody;
    expect(dCap.isFallback).toBe(true);
    expect(await getCodeUsage("COBALOLOS")).toBe(beforeUsage);
  });

  it("memblokir percobaan brute-force kode salah dengan HTTP 429", async () => {
    const attackerIp = "198.51.100.250";
    for (let i = 0; i < APP_CONFIG.rateLimit.codeFailIpMax; i++) {
      const res = await POST(
        makeRequest(validSnbtBody({ accessCode: `SALAH-${i}` }), attackerIp)
      );
      expect(res.status).toBe(401);
    }

    const blocked = await POST(
      makeRequest(validSnbtBody({ accessCode: "COBALOLOS" }), attackerIp)
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
  });
});
