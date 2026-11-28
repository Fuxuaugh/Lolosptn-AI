/**
 * Manajemen Kode Akses & Keamanan Atomik (Tahap 5 — Redis + Fallback Legacy Beta).
 *
 * Fitur keamanan:
 * - Kode akses dibuat dengan `crypto.randomBytes` menggunakan alfabet Crockford Base32
 *   (>= 10 karakter acak setelah awalan paket) dan disimpan di Redis dalam bentuk SHA-256 hash.
 * - Aktivasi pertama dan penguncian susunan (`sekali_cek`) bersifat atomik via `SET ... NX`
 *   tanpa TTL pada timestamp aktivasi agar kode kedaluwarsa TIDAK bisa diaktifkan ulang.
 * - Kunci susunan invarian terhadap urutan Pilihan 1 <-> Pilihan 2 dan tidak dipengaruhi perubahan skor.
 * - Pemesanan kuota AI memakai skrip Lua atomik cek-lalu-tambah + refund jika Gemini gagal.
 * - Rate limit percobaan kode gagal per IP-hash dan global untuk mencegah brute-force.
 */

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { APP_CONFIG, type Jalur, type PackageKey } from "@/config/app.config";
import {
  decrCounter,
  evalAtomicQuotaReserve,
  getCounterInfo,
  getString,
  incrCounter,
  legacyCodeUsageKey,
  MAX_RATE_LIMIT_TTL_SECONDS,
  setString,
  setStringNx,
} from "@/lib/redis";

const CROCKFORD_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const DEFAULT_LEGACY_MAX_USES = 50;
const MS_PER_DAY = 86_400_000;

export interface StoredCodeMeta {
  paket: PackageKey;
  dibuat: number;
  jatahAi: number;
  durasiHari: number;
  lockArrangement: boolean;
  sumber: string;
  partnerLabel?: string | null;
}

export type VerifiedAccess =
  | {
      ok: true;
      kind: "redis";
      codeHash: string;
      meta: StoredCodeMeta;
      activatedAt: number;
      expiresAt: number;
      aiUsed: number;
      aiRemaining: number;
    }
  | {
      ok: true;
      kind: "legacy";
      legacyCode: string;
      aiUsed: number;
      aiRemaining: number;
      maxUses: number;
    };

export type VerifyAccessFailure = {
  ok: false;
  reason: "invalid" | "expired" | "arrangement_locked";
};

export type VerifyAccessResult = VerifiedAccess | VerifyAccessFailure;

export interface AccessSummaryClient {
  paket: PackageKey;
  expiresAt: number | null;
  aiUsed: number;
  aiLimit: number;
  aiRemaining: number;
  lockArrangement: boolean;
  partnerLabel: string | null;
}

// ---------------------------------------------------------------------------
// Generator, Hashing & Kunci Susunan
// ---------------------------------------------------------------------------

/**
 * Menghasilkan kode akses acak dengan awalan paket dan minimal 10 karakter
 * Crockford Base32 dari `crypto.randomBytes`.
 */
export function generateAccessCode(
  prefix: string = APP_CONFIG.packages.strategi.prefix,
  randomLength: number = 10
): string {
  const len = Math.max(10, Math.floor(randomLength));
  const bytes = randomBytes(len);
  let body = "";
  for (let i = 0; i < len; i++) {
    body += CROCKFORD_ALPHABET[bytes[i]! & 31];
  }
  return `${prefix}${body}`;
}

export function hashAccessCode(rawCode: string): string {
  return createHash("sha256")
    .update(rawCode.trim().toUpperCase())
    .digest("hex");
}

/**
 * Kunci susunan invarian terhadap urutan Pilihan 1 <-> Pilihan 2 dan perubahan skor.
 * Mengganti prodi atau jalur akan menghasilkan kunci berbeda.
 */
export function buildArrangementKey(
  jalur: Jalur,
  pilihan1Kode: string,
  pilihan2Kode?: string | null
): string {
  const pair = [pilihan1Kode.trim(), pilihan2Kode?.trim() || "-"].sort();
  return createHash("sha256")
    .update(`${jalur}|${pair[0]}|${pair[1]}`)
    .digest("hex");
}

function codeMetaKey(codeHash: string): string {
  return `lolosptn:code:${codeHash}`;
}

function activatedKey(codeHash: string): string {
  return `lolosptn:code:${codeHash}:activated_at`;
}

function arrangementRedisKey(codeHash: string): string {
  return `lolosptn:code:${codeHash}:susunan`;
}

function aiUsedRedisKey(codeHash: string): string {
  return `lolosptn:code:${codeHash}:ai_used`;
}

// ---------------------------------------------------------------------------
// Penyimpanan & Verifikasi Kode
// ---------------------------------------------------------------------------

export async function storeHashedCode(
  codeHash: string,
  meta: StoredCodeMeta
): Promise<void> {
  await setString(codeMetaKey(codeHash), JSON.stringify(meta));
}

export async function createStoredCode(
  rawCode: string,
  meta: StoredCodeMeta
): Promise<string> {
  const codeHash = hashAccessCode(rawCode);
  await storeHashedCode(codeHash, meta);
  return codeHash;
}

function verifyLegacyEnvCode(provided: string): string | null {
  const configured = (process.env.ACCESS_CODES ?? "")
    .split(",")
    .map((code) => code.trim())
    .filter(Boolean);

  if (configured.length === 0) return null;

  const providedHash = createHash("sha256").update(provided).digest();
  for (const validCode of configured) {
    const validHash = createHash("sha256").update(validCode).digest();
    if (timingSafeEqual(providedHash, validHash)) {
      return validCode;
    }
  }
  return null;
}

function parseLegacyMaxUses(): number {
  const raw = Number(process.env.ACCESS_CODE_MAX_USES);
  if (Number.isInteger(raw) && raw > 0) return raw;
  return DEFAULT_LEGACY_MAX_USES;
}

export async function verifyAndActivateAccessCode(params: {
  rawCode: unknown;
  arrangementKey: string;
  nowMs?: number;
}): Promise<VerifyAccessResult> {
  if (typeof params.rawCode !== "string") {
    return { ok: false, reason: "invalid" };
  }
  const trimmed = params.rawCode.trim();
  if (!trimmed) {
    return { ok: false, reason: "invalid" };
  }

  const nowMs = params.nowMs ?? Date.now();
  const codeHash = hashAccessCode(trimmed);
  const rawMeta = await getString(codeMetaKey(codeHash));

  if (rawMeta) {
    let meta: StoredCodeMeta;
    try {
      meta = JSON.parse(rawMeta) as StoredCodeMeta;
    } catch {
      return { ok: false, reason: "invalid" };
    }

    // Aktivasi pertama bersifat atomik via SET NX TANPA TTL agar kode kedaluwarsa
    // tidak pernah ter-reset menjadi baru lagi.
    await setStringNx(activatedKey(codeHash), String(nowMs));
    const activatedRaw = await getString(activatedKey(codeHash));
    const activatedAt = Number(activatedRaw) || nowMs;
    const expiresAt = activatedAt + Math.max(1, meta.durasiHari) * MS_PER_DAY;

    if (nowMs > expiresAt) {
      return { ok: false, reason: "expired" };
    }

    if (meta.lockArrangement) {
      await setStringNx(arrangementRedisKey(codeHash), params.arrangementKey);
      const lockedArrangement = await getString(arrangementRedisKey(codeHash));
      if (lockedArrangement !== params.arrangementKey) {
        return { ok: false, reason: "arrangement_locked" };
      }
    }

    const aiUsed = Number(await getString(aiUsedRedisKey(codeHash))) || 0;
    return {
      ok: true,
      kind: "redis",
      codeHash,
      meta,
      activatedAt,
      expiresAt,
      aiUsed,
      aiRemaining: Math.max(0, meta.jatahAi - aiUsed),
    };
  }

  // Fallback kode Beta legacy di environment variable ACCESS_CODES
  const legacyCode = verifyLegacyEnvCode(trimmed);
  if (legacyCode) {
    const maxUses = parseLegacyMaxUses();
    const aiUsed = Number(await getString(legacyCodeUsageKey(legacyCode))) || 0;
    return {
      ok: true,
      kind: "legacy",
      legacyCode,
      aiUsed,
      aiRemaining: Math.max(0, maxUses - aiUsed),
      maxUses,
    };
  }

  return { ok: false, reason: "invalid" };
}

export function toAccessSummaryClient(
  verified: VerifiedAccess,
  overrideAiUsed?: number
): AccessSummaryClient {
  if (verified.kind === "redis") {
    const aiUsed = overrideAiUsed ?? verified.aiUsed;
    return {
      paket: verified.meta.paket,
      expiresAt: verified.expiresAt,
      aiUsed,
      aiLimit: verified.meta.jatahAi,
      aiRemaining: Math.max(0, verified.meta.jatahAi - aiUsed),
      lockArrangement: verified.meta.lockArrangement,
      partnerLabel: verified.meta.partnerLabel ?? null,
    };
  }

  const aiUsed = overrideAiUsed ?? verified.aiUsed;
  return {
    paket: "strategi",
    expiresAt: null,
    aiUsed,
    aiLimit: verified.maxUses,
    aiRemaining: Math.max(0, verified.maxUses - aiUsed),
    lockArrangement: false,
    partnerLabel: null,
  };
}

// ---------------------------------------------------------------------------
// Pemesanan & Refund Kuota AI Atomik
// ---------------------------------------------------------------------------

function aiQuotaKeyForVerified(verified: VerifiedAccess): {
  key: string;
  limit: number;
} {
  if (verified.kind === "redis") {
    return {
      key: aiUsedRedisKey(verified.codeHash),
      limit: verified.meta.jatahAi,
    };
  }
  return {
    key: legacyCodeUsageKey(verified.legacyCode),
    limit: verified.maxUses,
  };
}

export async function reserveAiCredit(verified: VerifiedAccess): Promise<{
  allowed: boolean;
  aiUsed: number;
  aiRemaining: number;
}> {
  const { key, limit } = aiQuotaKeyForVerified(verified);
  const { allowed, count } = await evalAtomicQuotaReserve(key, limit);
  return {
    allowed,
    aiUsed: count,
    aiRemaining: Math.max(0, limit - count),
  };
}

export async function refundAiCredit(
  verified: VerifiedAccess
): Promise<number> {
  const { key } = aiQuotaKeyForVerified(verified);
  return decrCounter(key);
}

// ---------------------------------------------------------------------------
// Rate Limit Percobaan Kode Gagal (Anti Brute-Force)
// ---------------------------------------------------------------------------

function failedIpKey(ipHash: string): string {
  return `lolosptn:rl:code_fail_ip:${ipHash}`;
}

const FAILED_GLOBAL_KEY = "lolosptn:rl:code_fail_global";

export async function checkFailedCodeRateLimit(ipHash: string): Promise<{
  allowed: boolean;
  resetInSeconds: number;
}> {
  const [ipInfo, globalInfo] = await Promise.all([
    getCounterInfo(failedIpKey(ipHash)),
    getCounterInfo(FAILED_GLOBAL_KEY),
  ]);

  if (ipInfo.count >= APP_CONFIG.rateLimit.codeFailIpMax) {
    return {
      allowed: false,
      resetInSeconds: Math.max(1, ipInfo.resetInSeconds),
    };
  }
  if (globalInfo.count >= APP_CONFIG.rateLimit.codeFailGlobalMax) {
    return {
      allowed: false,
      resetInSeconds: Math.max(1, globalInfo.resetInSeconds),
    };
  }
  return { allowed: true, resetInSeconds: 0 };
}

export async function recordFailedCodeAttempt(ipHash: string): Promise<void> {
  const ipWindow = Math.min(
    APP_CONFIG.rateLimit.codeFailIpWindowSeconds,
    MAX_RATE_LIMIT_TTL_SECONDS
  );
  const globalWindow = Math.min(
    APP_CONFIG.rateLimit.codeFailGlobalWindowSeconds,
    MAX_RATE_LIMIT_TTL_SECONDS
  );

  await Promise.all([
    incrCounter(failedIpKey(ipHash), ipWindow),
    incrCounter(FAILED_GLOBAL_KEY, globalWindow),
  ]);
}
