import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verifyAndActivateAccessCode } from "@/lib/access";
import { resetInMemoryStore } from "@/lib/redis";
import { POST, type RedeemResponseBody } from "./route";

function makeRedeemRequest(body: unknown, ip = "203.0.113.60"): Request {
  return new Request("http://localhost:3000/api/redeem", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/redeem", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetInMemoryStore();
    process.env = {
      ...originalEnv,
      IP_HASH_SALT: "redeem-salt",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
      PROMO_CODES: JSON.stringify([
        {
          code: "LAUNCH27",
          type: "free_promo",
          quota: 2,
          aiQuota: 1,
          durationDays: 7,
          startsAt: "2020-01-01T00:00:00Z",
          expiresAt: "2099-12-31T23:59:59Z",
          partnerLabel: null,
        },
        {
          code: "EXPIRED25",
          type: "free_promo",
          quota: 10,
          startsAt: "2020-01-01T00:00:00Z",
          expiresAt: "2021-01-01T00:00:00Z",
        },
        {
          code: "BIMBELX",
          type: "partner_discount",
          partnerLabel: "Mitra Belajar X",
          discountPriceIdr: 5000,
          startsAt: "2020-01-01T00:00:00Z",
          expiresAt: "2099-12-31T23:59:59Z",
        },
      ]),
    };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("mengembalikan 404 untuk kode promo tidak dikenal dan 410 untuk promo kedaluwarsa", async () => {
    const resUnknown = await POST(makeRedeemRequest({ promoCode: "TIDAKADA" }));
    expect(resUnknown.status).toBe(404);

    const resExpired = await POST(makeRedeemRequest({ promoCode: "EXPIRED25" }));
    expect(resExpired.status).toBe(410);
  });

  it("mengklaim free_promo menjadi kode pribadi L-... dan menolak jika kuota total habis (410)", async () => {
    const res1 = await POST(
      makeRedeemRequest({ promoCode: "launch27" }, "198.51.100.1")
    );
    expect(res1.status).toBe(200);
    const data1 = (await res1.json()) as RedeemResponseBody;
    expect(data1.type).toBe("free_promo");
    if (data1.type === "free_promo") {
      expect(data1.accessCode).toMatch(/^L-[0-9A-HJKMNP-TV-Z]{10,}$/);
      expect(data1.remainingQuota).toBe(1);
      expect(data1.aiQuota).toBe(1);

      const verified = await verifyAndActivateAccessCode({
        rawCode: data1.accessCode,
        arrangementKey: "arr-key",
      });
      expect(verified.ok).toBe(true);
    }

    // Klaim ke-2 dari IP berbeda berhasil (sisa kuota -> 0)
    const res2 = await POST(
      makeRedeemRequest({ promoCode: "LAUNCH27" }, "198.51.100.2")
    );
    expect(res2.status).toBe(200);

    // Klaim ke-3 dari IP berbeda gagal 410 karena kuota total habis
    const res3 = await POST(
      makeRedeemRequest({ promoCode: "LAUNCH27" }, "198.51.100.3")
    );
    expect(res3.status).toBe(410);
  });

  it("mengembalikan metadata partner_discount untuk kode diskon mitra", async () => {
    const res = await POST(makeRedeemRequest({ promoCode: "bimbelx" }));
    expect(res.status).toBe(200);
    const data = (await res.json()) as RedeemResponseBody;
    expect(data).toEqual({
      type: "partner_discount",
      promoCode: "BIMBELX",
      partnerName: "Mitra Belajar X",
      discountPriceIdr: 5000,
    });
  });

  it("menerapkan rate limit per IP-hash dengan status 429", async () => {
    const spamIp = "198.51.100.200";
    for (let i = 0; i < 10; i++) {
      const res = await POST(makeRedeemRequest({ promoCode: "TIDAKADA" }, spamIp));
      expect(res.status).toBe(404);
    }
    const blocked = await POST(
      makeRedeemRequest({ promoCode: "TIDAKADA" }, spamIp)
    );
    expect(blocked.status).toBe(429);
  });
});
