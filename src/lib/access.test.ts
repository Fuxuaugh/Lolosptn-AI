import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildArrangementKey,
  checkFailedCodeRateLimit,
  createStoredCode,
  generateAccessCode,
  hashAccessCode,
  recordFailedCodeAttempt,
  refundAiCredit,
  reserveAiCredit,
  verifyAndActivateAccessCode,
} from "@/lib/access";
import { resetInMemoryStore } from "@/lib/redis";

describe("Access Code System (Redis Atomik & Keamanan)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetInMemoryStore();
    process.env = {
      ...originalEnv,
      ACCESS_CODES: "COBALOLOS",
      ACCESS_CODE_MAX_USES: "50",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
    };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("membuat kode acak >= 10 karakter Crockford Base32 dan menyimpan hashnya", async () => {
    const code = generateAccessCode("P-");
    expect(code).toMatch(/^P-[0-9A-HJKMNP-TV-Z]{10,}$/);
    const hash = hashAccessCode(code.toLowerCase());
    expect(hash).toBe(hashAccessCode(code));
    expect(hash).not.toContain(code);
  });

  it("kunci susunan invarian terhadap urutan Pilihan 1 <-> Pilihan 2 dan skor", () => {
    const k1 = buildArrangementKey("snbt", "13851006", "13851007");
    const k2 = buildArrangementKey("snbt", "13851007", "13851006");
    const kDiffProdi = buildArrangementKey("snbt", "13851006", "13851008");
    const kDiffJalur = buildArrangementKey("snbp", "13851006", "13851007");

    expect(k1).toBe(k2);
    expect(k1).not.toBe(kDiffProdi);
    expect(k1).not.toBe(kDiffJalur);
  });

  it("aktivasi pertama bersifat atomik dan kode kedaluwarsa tidak pernah aktif ulang", async () => {
    const code = generateAccessCode("P-");
    await createStoredCode(code, {
      paket: "strategi",
      dibuat: 1_000_000,
      jatahAi: 3,
      durasiHari: 7,
      lockArrangement: false,
      sumber: "test",
    });

    const arrKey = buildArrangementKey("snbt", "13851006", null);
    const t0 = 1_700_000_000_000;
    const [r1, r2] = await Promise.all([
      verifyAndActivateAccessCode({ rawCode: code, arrangementKey: arrKey, nowMs: t0 }),
      verifyAndActivateAccessCode({ rawCode: code, arrangementKey: arrKey, nowMs: t0 + 5000 }),
    ]);

    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    if (r1.ok && r2.ok && r1.kind === "redis" && r2.kind === "redis") {
      expect(r1.activatedAt).toBe(r2.activatedAt);
      expect(r1.expiresAt).toBe(r2.expiresAt);
    }

    // Setelah 7 hari + 1 detik: tetap kedaluwarsa dan tidak boleh reset
    const afterExpiry = await verifyAndActivateAccessCode({
      rawCode: code,
      arrangementKey: arrKey,
      nowMs: t0 + 7 * 86_400_000 + 1000,
    });
    expect(afterExpiry).toEqual({ ok: false, reason: "expired" });

    const recheck = await verifyAndActivateAccessCode({
      rawCode: code,
      arrangementKey: arrKey,
      nowMs: t0 + 8 * 86_400_000,
    });
    expect(recheck).toEqual({ ok: false, reason: "expired" });
  });

  it("paket Sekali Cek mengunci susunan secara atomik (izinkan tukar urutan, tolak ganti prodi)", async () => {
    const code = generateAccessCode("S-");
    await createStoredCode(code, {
      paket: "sekali_cek",
      dibuat: 1_000_000,
      jatahAi: 1,
      durasiHari: 7,
      lockArrangement: true,
      sumber: "test",
    });

    const arrNormal = buildArrangementKey("snbt", "13851006", "13851007");
    const arrSwapped = buildArrangementKey("snbt", "13851007", "13851006");
    const arrOther = buildArrangementKey("snbt", "13851006", "13851008");

    const first = await verifyAndActivateAccessCode({
      rawCode: code,
      arrangementKey: arrNormal,
    });
    expect(first.ok).toBe(true);

    const swapped = await verifyAndActivateAccessCode({
      rawCode: code,
      arrangementKey: arrSwapped,
    });
    expect(swapped.ok).toBe(true);

    const locked = await verifyAndActivateAccessCode({
      rawCode: code,
      arrangementKey: arrOther,
    });
    expect(locked).toEqual({ ok: false, reason: "arrangement_locked" });
  });

  it("memesan dan me-refund jatah AI secara atomik untuk permintaan bersamaan", async () => {
    const code = generateAccessCode("P-");
    await createStoredCode(code, {
      paket: "strategi",
      dibuat: 1_000_000,
      jatahAi: 2,
      durasiHari: 7,
      lockArrangement: false,
      sumber: "test",
    });

    const verified = await verifyAndActivateAccessCode({
      rawCode: code,
      arrangementKey: buildArrangementKey("snbt", "13851006", null),
    });
    expect(verified.ok).toBe(true);
    if (!verified.ok) return;

    const results = await Promise.all([
      reserveAiCredit(verified),
      reserveAiCredit(verified),
      reserveAiCredit(verified),
    ]);

    expect(results.filter((r) => r.allowed)).toHaveLength(2);
    expect(results.filter((r) => !r.allowed)).toHaveLength(1);

    await refundAiCredit(verified);
    const afterRefund = await reserveAiCredit(verified);
    expect(afterRefund.allowed).toBe(true);
    expect(afterRefund.aiRemaining).toBe(0);
  });

  it("memblokir IP yang terlalu sering salah memasukkan kode akses", async () => {
    const ipHash = "attacker-ip-hash";
    for (let i = 0; i < 5; i++) {
      const check = await checkFailedCodeRateLimit(ipHash);
      expect(check.allowed).toBe(true);
      await recordFailedCodeAttempt(ipHash);
    }

    const blocked = await checkFailedCodeRateLimit(ipHash);
    expect(blocked.allowed).toBe(false);
    expect(blocked.resetInSeconds).toBeGreaterThan(0);
  });
});
