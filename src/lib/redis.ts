/**
 * Klien penyimpanan state produksi berbasis Upstash Redis REST API
 * dengan fallback Map in-memory (dengan TTL) khusus dev lokal / testing.
 *
 * Zero koneksi TCP — aman untuk Vercel Serverless Functions.
 * IP pengguna tidak pernah disimpan mentah; hanya sha256(ip + IP_HASH_SALT)
 * dengan TTL maksimal 1 jam (3600 detik).
 */

import { createHash } from "node:crypto";
import { APP_CONFIG, type MetricEvent } from "@/config/app.config";

export const CACHE_TTL_SECONDS = 24 * 60 * 60; // 24 jam
export const MAX_RATE_LIMIT_TTL_SECONDS = 60 * 60; // <= 1 jam (aturan privasi PRD)

export const ALLOWED_METRIC_EVENTS: readonly MetricEvent[] = [
  "sesi_selesai",
  "klik_paywall",
  "klik_wa",
  "klik_fd_tabel",
  "klik_fd_simulator",
  "klik_fd_ai",
  "klik_promo_redeem",
  "klik_syarat",
] as const;

export type { MetricEvent };

export interface RateLimitOptions {
  scope?: string;
  maxRequests?: number;
  windowSeconds?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  remaining: number;
  resetInSeconds: number;
}

interface MemoryEntry {
  value: string;
  /** Timestamp ms saat entri kedaluwarsa; null berarti tanpa TTL */
  expiresAt: number | null;
}

// ---------------------------------------------------------------------------
// In-memory store fallback (bertahan antar HMR di dev lokal)
// ---------------------------------------------------------------------------

const globalForRedis = globalThis as typeof globalThis & {
  __lolosptnMemoryStore?: Map<string, MemoryEntry>;
};

function getMemoryStore(): Map<string, MemoryEntry> {
  if (!globalForRedis.__lolosptnMemoryStore) {
    globalForRedis.__lolosptnMemoryStore = new Map<string, MemoryEntry>();
  }
  return globalForRedis.__lolosptnMemoryStore;
}

function getFreshMemoryEntry(key: string): MemoryEntry | null {
  const store = getMemoryStore();
  const entry = store.get(key);
  if (!entry) return null;
  if (entry.expiresAt !== null && Date.now() >= entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry;
}

/** Menghapus seluruh state in-memory (khusus isolasi unit test). */
export function resetInMemoryStore(): void {
  getMemoryStore().clear();
}

// ---------------------------------------------------------------------------
// Konfigurasi & REST runner Upstash
// ---------------------------------------------------------------------------

interface UpstashConfig {
  url: string;
  token: string;
}

function getUpstashConfig(): UpstashConfig | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

export function isUpstashConfigured(): boolean {
  return getUpstashConfig() !== null;
}

type RedisCommandArg = string | number;

async function upstashCommand(
  config: UpstashConfig,
  command: RedisCommandArg[]
): Promise<unknown> {
  const res = await fetch(config.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
  });

  if (!res.ok) {
    throw new Error(`Upstash REST error: HTTP ${res.status}`);
  }

  const data = (await res.json()) as { result?: unknown; error?: string };
  if (data.error) {
    throw new Error(`Upstash command error: ${data.error}`);
  }
  return data.result;
}

async function upstashPipeline(
  config: UpstashConfig,
  commands: RedisCommandArg[][]
): Promise<unknown[]> {
  const res = await fetch(`${config.url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
  });

  if (!res.ok) {
    throw new Error(`Upstash pipeline error: HTTP ${res.status}`);
  }

  const items = (await res.json()) as Array<{
    result?: unknown;
    error?: string;
  }>;
  return items.map((item) => {
    if (item.error) {
      throw new Error(`Upstash pipeline command error: ${item.error}`);
    }
    return item.result;
  });
}

// ---------------------------------------------------------------------------
// Privasi IP: hashing satu arah
// ---------------------------------------------------------------------------

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

export function hashIp(ip: string): string {
  const salt = process.env.IP_HASH_SALT ?? "";
  return createHash("sha256").update(`${ip}${salt}`).digest("hex");
}

// ---------------------------------------------------------------------------
// Primitif String & Operasi Atomik (Upstash REST + In-Memory)
// ---------------------------------------------------------------------------

export async function getString(key: string): Promise<string | null> {
  const config = getUpstashConfig();
  if (config) {
    const result = await upstashCommand(config, ["GET", key]);
    if (result === null || result === undefined) return null;
    return String(result);
  }

  const entry = getFreshMemoryEntry(key);
  return entry ? entry.value : null;
}

export async function setString(
  key: string,
  value: string,
  ttlSeconds?: number
): Promise<void> {
  const config = getUpstashConfig();
  const hasTtl = typeof ttlSeconds === "number" && ttlSeconds > 0;
  const safeTtl = hasTtl ? Math.max(1, Math.floor(ttlSeconds)) : null;

  if (config) {
    if (safeTtl !== null) {
      await upstashCommand(config, ["SET", key, value, "EX", safeTtl]);
    } else {
      await upstashCommand(config, ["SET", key, value]);
    }
    return;
  }

  getMemoryStore().set(key, {
    value,
    expiresAt: safeTtl !== null ? Date.now() + safeTtl * 1000 : null,
  });
}

/**
 * Menetapkan nilai key hanya jika belum ada (`SET ... NX [EX ttl]`).
 * Mengembalikan `true` jika berhasil menulis (pemenang race), `false` jika sudah ada.
 */
export async function setStringNx(
  key: string,
  value: string,
  ttlSeconds?: number
): Promise<boolean> {
  const config = getUpstashConfig();
  const hasTtl = typeof ttlSeconds === "number" && ttlSeconds > 0;
  const safeTtl = hasTtl ? Math.max(1, Math.floor(ttlSeconds)) : null;

  if (config) {
    const command: RedisCommandArg[] =
      safeTtl !== null
        ? ["SET", key, value, "EX", safeTtl, "NX"]
        : ["SET", key, value, "NX"];
    const result = await upstashCommand(config, command);
    return result === "OK";
  }

  const existing = getFreshMemoryEntry(key);
  if (existing) return false;
  getMemoryStore().set(key, {
    value,
    expiresAt: safeTtl !== null ? Date.now() + safeTtl * 1000 : null,
  });
  return true;
}

export async function incrCounter(
  key: string,
  ttlSeconds?: number
): Promise<{ count: number; resetInSeconds: number }> {
  const hasTtl = typeof ttlSeconds === "number" && ttlSeconds > 0;
  const safeTtl = hasTtl ? Math.max(1, Math.floor(ttlSeconds)) : null;
  const config = getUpstashConfig();

  if (config) {
    if (safeTtl !== null) {
      const [rawCount, rawTtl] = await upstashPipeline(config, [
        ["INCR", key],
        ["TTL", key],
      ]);
      const count = Number(rawCount) || 1;
      let ttl = Number(rawTtl);
      if (count === 1 || !Number.isFinite(ttl) || ttl < 0) {
        await upstashCommand(config, ["EXPIRE", key, safeTtl]);
        ttl = safeTtl;
      }
      return { count, resetInSeconds: Math.max(1, Math.ceil(ttl)) };
    }

    const result = await upstashCommand(config, ["INCR", key]);
    return { count: Number(result) || 1, resetInSeconds: 0 };
  }

  const store = getMemoryStore();
  const now = Date.now();
  const existing = getFreshMemoryEntry(key);

  if (!existing) {
    store.set(key, {
      value: "1",
      expiresAt: safeTtl !== null ? now + safeTtl * 1000 : null,
    });
    return { count: 1, resetInSeconds: safeTtl ?? 0 };
  }

  const next = (Number(existing.value) || 0) + 1;
  const expiresAt =
    existing.expiresAt !== null
      ? existing.expiresAt
      : safeTtl !== null
        ? now + safeTtl * 1000
        : null;
  store.set(key, { value: String(next), expiresAt });

  return {
    count: next,
    resetInSeconds:
      expiresAt !== null ? Math.max(1, Math.ceil((expiresAt - now) / 1000)) : 0,
  };
}

export async function getCounterInfo(
  key: string
): Promise<{ count: number; resetInSeconds: number }> {
  const config = getUpstashConfig();

  if (config) {
    const [rawCount, rawTtl] = await upstashPipeline(config, [
      ["GET", key],
      ["TTL", key],
    ]);
    const count = Number(rawCount) || 0;
    const ttl = Number(rawTtl);
    return {
      count,
      resetInSeconds: Number.isFinite(ttl) && ttl > 0 ? Math.ceil(ttl) : 0,
    };
  }

  const existing = getFreshMemoryEntry(key);
  if (!existing) return { count: 0, resetInSeconds: 0 };
  const resetInSeconds =
    existing.expiresAt !== null
      ? Math.max(1, Math.ceil((existing.expiresAt - Date.now()) / 1000))
      : 0;
  return { count: Number(existing.value) || 0, resetInSeconds };
}

const LUA_DECR_FLOOR_ZERO = `
local v = tonumber(redis.call("GET", KEYS[1]) or "0")
if v > 0 then
  return redis.call("DECR", KEYS[1])
end
return 0
`.trim();

export async function decrCounter(key: string): Promise<number> {
  const config = getUpstashConfig();

  if (config) {
    const result = await upstashCommand(config, [
      "EVAL",
      LUA_DECR_FLOOR_ZERO,
      1,
      key,
    ]);
    return Math.max(0, Number(result) || 0);
  }

  const store = getMemoryStore();
  const existing = getFreshMemoryEntry(key);
  if (!existing) return 0;
  const current = Number(existing.value) || 0;
  const next = Math.max(0, current - 1);
  store.set(key, { value: String(next), expiresAt: existing.expiresAt });
  return next;
}

const LUA_ATOMIC_QUOTA_RESERVE = `
local current = tonumber(redis.call("GET", KEYS[1]) or "0")
local limit = tonumber(ARGV[1])
if current >= limit then
  return {0, current}
end
local nextVal = redis.call("INCR", KEYS[1])
local ttlArg = tonumber(ARGV[2])
if ttlArg and ttlArg > 0 and (nextVal == 1 or redis.call("TTL", KEYS[1]) < 0) then
  redis.call("EXPIRE", KEYS[1], ttlArg)
end
return {1, nextVal}
`.trim();

/**
 * Operasi cek-lalu-tambah secara atomik (Lua EVAL di Upstash, sinkron di in-memory).
 * Mengembalikan `{ allowed: true, count }` jika kuota berhasil dipesan,
 * atau `{ allowed: false, count }` jika sudah mencapai `limit`.
 */
export async function evalAtomicQuotaReserve(
  key: string,
  limit: number,
  ttlSeconds?: number
): Promise<{ allowed: boolean; count: number }> {
  const safeLimit = Math.max(0, Math.floor(limit));
  const safeTtl =
    typeof ttlSeconds === "number" && ttlSeconds > 0
      ? Math.max(1, Math.floor(ttlSeconds))
      : 0;
  const config = getUpstashConfig();

  if (config) {
    const result = await upstashCommand(config, [
      "EVAL",
      LUA_ATOMIC_QUOTA_RESERVE,
      1,
      key,
      safeLimit,
      safeTtl,
    ]);
    const arr = Array.isArray(result) ? result : [0, 0];
    return {
      allowed: Number(arr[0]) === 1,
      count: Number(arr[1]) || 0,
    };
  }

  const store = getMemoryStore();
  const existing = getFreshMemoryEntry(key);
  const current = existing ? Number(existing.value) || 0 : 0;

  if (current >= safeLimit) {
    return { allowed: false, count: current };
  }

  const nextVal = current + 1;
  const now = Date.now();
  const expiresAt =
    existing?.expiresAt !== undefined && existing.expiresAt !== null
      ? existing.expiresAt
      : safeTtl > 0
        ? now + safeTtl * 1000
        : null;
  store.set(key, { value: String(nextVal), expiresAt });

  return { allowed: true, count: nextVal };
}

// ---------------------------------------------------------------------------
// Helper Cache (TTL default 24 jam)
// ---------------------------------------------------------------------------

export async function getCache<T>(key: string): Promise<T | null> {
  const raw = await getString(key);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function setCache<T>(
  key: string,
  value: T,
  ttlSeconds: number = CACHE_TTL_SECONDS
): Promise<void> {
  const serialized = JSON.stringify(value);
  const safeTtl = Math.max(1, Math.floor(ttlSeconds));
  await setString(key, serialized, safeTtl);
}

// ---------------------------------------------------------------------------
// Helper Rate Limit per IP-hash (TTL wajib <= 1 jam)
// ---------------------------------------------------------------------------

export async function checkRateLimit(
  ipHash: string,
  options: RateLimitOptions = {}
): Promise<RateLimitResult> {
  const scope = options.scope ?? "analyze";
  const maxRequests = options.maxRequests ?? APP_CONFIG.rateLimit.maxRequests;
  const requestedWindow =
    options.windowSeconds ?? APP_CONFIG.rateLimit.windowSeconds;
  const windowSeconds = Math.max(
    1,
    Math.min(Math.floor(requestedWindow), MAX_RATE_LIMIT_TTL_SECONDS)
  );
  const key = `lolosptn:rl:${scope}:${ipHash}`;

  const { count, resetInSeconds } = await incrCounter(key, windowSeconds);
  return {
    allowed: count <= maxRequests,
    count,
    remaining: Math.max(0, maxRequests - count),
    resetInSeconds: Math.max(1, resetInSeconds),
  };
}

// ---------------------------------------------------------------------------
// Helper Kuota Kode Akses Legacy (ACCESS_CODES)
// ---------------------------------------------------------------------------

export function legacyCodeUsageKey(code: string): string {
  return `lolosptn:code_usage:${code.trim()}`;
}

export async function getCodeUsage(code: string): Promise<number> {
  const raw = await getString(legacyCodeUsageKey(code));
  return Number(raw) || 0;
}

export async function incrementCodeUsage(code: string): Promise<number> {
  const { count } = await incrCounter(legacyCodeUsageKey(code));
  return count;
}

// ---------------------------------------------------------------------------
// Helper Counter Metrik Anonim (INCR)
// ---------------------------------------------------------------------------

function metricKey(event: MetricEvent): string {
  return `lolosptn:metric:${event}`;
}

export async function incrementMetric(event: MetricEvent): Promise<number> {
  const { count } = await incrCounter(metricKey(event));
  return count;
}

export async function getMetricCount(event: MetricEvent): Promise<number> {
  const raw = await getString(metricKey(event));
  return Number(raw) || 0;
}
