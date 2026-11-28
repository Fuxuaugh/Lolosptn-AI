/**
 * POST /api/redeem — Penukaran Kode Promo & Diskon Mitra (Tahap 7).
 *
 * Definisi promo dibaca hanya dari environment server `PROMO_CODES` (JSON),
 * tidak pernah masuk ke bundle klien.
 * - `free_promo`: membangkitkan kode akses pribadi acak (`L-...`) yang disimpan
 *   sebagai hash di Redis. Pengaman nyata adalah kuota total atomik + jatah AI kecil,
 *   ditambah batas lunak 1 klaim/IP-hash/hari (TTL <= 1 jam sesuai aturan privasi PRD).
 * - `partner_discount`: mencatat statistik klik agregat per mitra (zero PII) dan
 *   mengembalikan label mitra + harga diskon untuk pesan WhatsApp.
 */

import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { APP_CONFIG } from "@/config/app.config";
import { createStoredCode, generateAccessCode } from "@/lib/access";
import {
  checkRateLimit,
  evalAtomicQuotaReserve,
  extractClientIp,
  getString,
  hashIp,
  incrCounter,
  MAX_RATE_LIMIT_TTL_SECONDS,
  setString,
} from "@/lib/redis";

export type PromoType = "free_promo" | "partner_discount";

export interface PromoDefinition {
  code: string;
  type: PromoType;
  quota?: number;
  aiQuota?: number;
  durationDays?: number;
  startsAt?: string | null;
  expiresAt?: string | null;
  partnerLabel?: string | null;
  discountPriceIdr?: number | null;
}

export type RedeemResponseBody =
  | {
      type: "free_promo";
      accessCode: string;
      remainingQuota: number;
      durationDays: number;
      aiQuota: number;
      partnerLabel: string | null;
    }
  | {
      type: "partner_discount";
      promoCode: string;
      partnerName: string;
      discountPriceIdr: number;
    };

function parsePromoCatalog(): PromoDefinition[] {
  const raw = process.env.PROMO_CODES?.trim();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is PromoDefinition =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as PromoDefinition).code === "string" &&
          ((item as PromoDefinition).type === "free_promo" ||
            (item as PromoDefinition).type === "partner_discount")
      );
    }
    if (typeof parsed === "object" && parsed !== null) {
      return Object.entries(parsed as Record<string, Omit<PromoDefinition, "code">>)
        .filter(
          ([, val]) =>
            typeof val === "object" &&
            val !== null &&
            (val.type === "free_promo" || val.type === "partner_discount")
        )
        .map(([code, val]) => ({ ...val, code }));
    }
    return [];
  } catch {
    return [];
  }
}

function findPromoConstantTime(
  catalog: readonly PromoDefinition[],
  provided: string
): PromoDefinition | null {
  const normalizedProvided = provided.trim().toUpperCase();
  if (!normalizedProvided) return null;
  const providedHash = createHash("sha256")
    .update(normalizedProvided)
    .digest();

  let matched: PromoDefinition | null = null;
  for (const promo of catalog) {
    const normalizedCandidate = promo.code.trim().toUpperCase();
    const candidateHash = createHash("sha256")
      .update(normalizedCandidate)
      .digest();
    if (timingSafeEqual(providedHash, candidateHash)) {
      matched = promo;
    }
  }
  return matched;
}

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

  if (typeof rawBody !== "object" || rawBody === null || Array.isArray(rawBody)) {
    return NextResponse.json(
      { error: "Body request harus berupa objek JSON." },
      { status: 400 }
    );
  }

  const rawCode = (rawBody as Record<string, unknown>).promoCode;
  if (typeof rawCode !== "string" || !rawCode.trim()) {
    return NextResponse.json(
      { error: "Field 'promoCode' wajib diisi." },
      { status: 400 }
    );
  }

  const ipHash = hashIp(extractClientIp(request));
  const rateLimit = await checkRateLimit(ipHash, {
    scope: "redeem",
    maxRequests: APP_CONFIG.rateLimit.redeemMaxRequests,
    windowSeconds: APP_CONFIG.rateLimit.redeemWindowSeconds,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan promo. Coba lagi nanti." },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.resetInSeconds) },
      }
    );
  }

  const catalog = parsePromoCatalog();
  const promo = findPromoConstantTime(catalog, rawCode);
  if (!promo) {
    return NextResponse.json(
      { error: "Kode promo tidak ditemukan." },
      { status: 404 }
    );
  }

  const now = Date.now();
  if (promo.startsAt) {
    const startMs = Date.parse(promo.startsAt);
    if (Number.isFinite(startMs) && now < startMs) {
      return NextResponse.json(
        { error: "Promo ini belum dimulai." },
        { status: 410 }
      );
    }
  }
  if (promo.expiresAt) {
    const endMs = Date.parse(promo.expiresAt);
    if (Number.isFinite(endMs) && now > endMs) {
      return NextResponse.json(
        { error: "Masa berlaku promo ini sudah berakhir." },
        { status: 410 }
      );
    }
  }

  const normalizedPromoCode = promo.code.trim().toUpperCase();

  if (promo.type === "partner_discount") {
    await incrCounter(`lolosptn:partner_claims:${normalizedPromoCode}`);
    const body: RedeemResponseBody = {
      type: "partner_discount",
      promoCode: normalizedPromoCode,
      partnerName: promo.partnerLabel?.trim() || normalizedPromoCode,
      discountPriceIdr:
        typeof promo.discountPriceIdr === "number" && promo.discountPriceIdr > 0
          ? promo.discountPriceIdr
          : APP_CONFIG.packages.sekali_cek.priceIdr,
    };
    return NextResponse.json(body, { status: 200 });
  }

  // free_promo: pengaman lunak per IP-hash + pengaman keras kuota total atomik
  const ipCooldownKey = `lolosptn:promo_ip:${normalizedPromoCode}:${ipHash}`;
  const alreadyClaimedByIp = await getString(ipCooldownKey);
  if (alreadyClaimedByIp) {
    return NextResponse.json(
      { error: "Promo ini baru saja diklaim dari jaringanmu. Coba lagi nanti." },
      { status: 429 }
    );
  }

  const totalQuota =
    typeof promo.quota === "number" && promo.quota > 0
      ? Math.floor(promo.quota)
      : 30;
  const reservation = await evalAtomicQuotaReserve(
    `lolosptn:promo_claims:${normalizedPromoCode}`,
    totalQuota
  );

  if (!reservation.allowed) {
    return NextResponse.json(
      { error: "Kuota promo ini sudah habis." },
      { status: 410 }
    );
  }

  const aiQuota =
    typeof promo.aiQuota === "number" && promo.aiQuota > 0
      ? Math.floor(promo.aiQuota)
      : APP_CONFIG.packages.promo.aiQuota;
  const durationDays =
    typeof promo.durationDays === "number" && promo.durationDays > 0
      ? Math.floor(promo.durationDays)
      : APP_CONFIG.packages.promo.durationDays;

  const personalCode = generateAccessCode(APP_CONFIG.packages.promo.prefix, 10);
  await Promise.all([
    createStoredCode(personalCode, {
      paket: "promo",
      dibuat: now,
      jatahAi: aiQuota,
      durasiHari: durationDays,
      lockArrangement: false,
      sumber: `promo:${normalizedPromoCode}`,
      partnerLabel: promo.partnerLabel ?? null,
    }),
    setString(ipCooldownKey, "1", MAX_RATE_LIMIT_TTL_SECONDS),
  ]);

  const body: RedeemResponseBody = {
    type: "free_promo",
    accessCode: personalCode,
    remainingQuota: Math.max(0, totalQuota - reservation.count),
    durationDays,
    aiQuota,
    partnerLabel: promo.partnerLabel ?? null,
  };

  return NextResponse.json(body, { status: 200 });
}
