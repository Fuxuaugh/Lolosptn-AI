/**
 * Konstanta bisnis terpusat LolosPTN.AI (PRD MVP v1.3 — Tahap 4–7).
 * Satu sumber kebenaran untuk koefisien sigmoid, sensitivitas, bobot SNBP,
 * ambang status, recommender F5/F8, paket, kode akses, dan rate limit default.
 */

export type Jalur = "snbt" | "snbp";

export type StatusKategori = "safe" | "target" | "reach";

export type Akreditasi = "A" | "B" | "C";

export type PrestasiLevel = "nasional" | "provinsi" | "kabupaten" | "tidak_ada";

export type PackageKey = "sekali_cek" | "strategi" | "barengan" | "promo";

export type MetricEvent =
  | "sesi_selesai"
  | "klik_paywall"
  | "klik_wa"
  | "klik_fd_tabel"
  | "klik_fd_simulator"
  | "klik_fd_ai"
  | "klik_promo_redeem"
  | "klik_syarat";

export const APP_CONFIG = {
  /** Koefisien kurva sigmoid P = 100 / (1 + exp(-k * delta)) */
  sigmoid: {
    k_snbt: 0.025,
    k_snbp: 0.47,
  },

  /** Delta rentang sensitivitas (heuristik, bukan interval kepercayaan statistik) */
  sensitivity: {
    snbt: 15,
    snbtUncertain: 25,
    snbp: 1.0,
    snbpUncertain: 1.8,
    minHistoriYears: 3,
  },

  /** Bobot skor komposit SNBP (total = 1.00) */
  snbpWeights: {
    rapor: 0.50,
    mapel: 0.20,
    sekolahAlumni: 0.20,
    prestasi: 0.10,
  },

  /** Tabel mapping SkorSekolahAlumni berdasarkan akreditasi & rekam jejak alumni per PTN */
  skorSekolahAlumni: {
    A: { ada: 94, tidakAda: 86 },
    B: { ada: 88, tidakAda: 81 },
    C: { ada: 82, tidakAda: 75 },
  },

  /** Tabel mapping SkorPrestasi berdasarkan tingkat prestasi tertinggi */
  skorPrestasi: {
    nasional: 98,
    provinsi: 92,
    kabupaten: 88,
    tidak_ada: 84,
  },

  /** Ambang kategori status tunggal yang dipakai F2, F5, dan F8 (dalam persen 0-100) */
  statusThresholds: {
    safe: 75,
    target: 50,
  },

  /** Konfigurasi Smart Alternative Recommender (F5 gratis & F8 premium) */
  recommender: {
    maxAlternatives: 3,
    premiumMaxAlternatives: 10,
    premiumPerRumpun: 5,
    targetProbabilities: [60, 75, 90] as const,
  },

  /** Konfigurasi rate limit server (F4, /api/recommend, /api/redeem, & brute-force kode) */
  rateLimit: {
    maxRequests: 5,
    windowSeconds: 600,
    recommendMaxRequests: 20,
    codeFailIpMax: 5,
    codeFailIpWindowSeconds: 900,
    codeFailGlobalMax: 100,
    codeFailGlobalWindowSeconds: 3600,
    redeemMaxRequests: 10,
    redeemWindowSeconds: 900,
  },

  /** Paket & batas akses (Tahap 5–6; harga adalah harga uji dari rencana v4) */
  packages: {
    sekali_cek: {
      key: "sekali_cek" as const,
      prefix: "S-",
      priceIdr: 5000,
      aiQuota: 1,
      durationDays: 7,
      lockArrangement: true,
      codesCount: 1,
    },
    strategi: {
      key: "strategi" as const,
      prefix: "P-",
      priceIdr: 9900,
      aiQuota: 3,
      durationDays: 7,
      lockArrangement: false,
      codesCount: 1,
    },
    barengan: {
      key: "barengan" as const,
      prefix: "B-",
      priceIdr: 20000,
      aiQuota: 3,
      durationDays: 7,
      lockArrangement: false,
      codesCount: 3,
    },
    promo: {
      key: "promo" as const,
      prefix: "L-",
      priceIdr: 0,
      aiQuota: 1,
      durationDays: 7,
      lockArrangement: false,
      codesCount: 1,
    },
  },

  /** Pengaturan model Gemini & pengaman kuota harian free tier */
  gemini: {
    defaultModel: "gemini-3.5-flash-lite",
    defaultFallbackModel: "gemini-2.5-flash-lite",
    defaultDailyLimit: 1000,
  },

  /** Batas clamp skor/rapor acuan dari pipeline sync_snpmb.py */
  acuanClamp: {
    snbt: { min: 460, max: 760 },
    snbp: { min: 78, max: 96 },
  },

  /** Batas validasi input pengguna (F1) */
  inputBounds: {
    snbt: {
      min: 200,
      max: 1000,
      subtestCount: 7,
    },
    snbp: {
      min: 0,
      max: 100,
    },
  },

  /** Mode paywall: set `isBetaMode: false` saat QRIS berbayar siap diaktifkan (setelah isi data penjual) */
  paywall: {
    isBetaMode: false,
  },

  /** Identitas penjual & estimasi pengiriman manual (isi sebelum menerima pembayaran) */
  seller: {
    name: "lolosPTN.AI",
    email: "ytberthe@gmail.com",
    whatsappDisplay: "+62 896 4630 7518",
    whatsappNumber: "6289646307518",
    deliveryEstimate: "maks. 2 jam setelah bukti transfer dicek",
    serviceHours: "08.00–21.00 WIB",
  },

  /** Tautan eksternal (mudah diganti tanpa menyentuh komponen UI) */
  externalLinks: {
    whatsappAdminUrl:
      "https://wa.me/6289646307518?text=Halo%20Admin%20LolosPTN.AI%2C%20saya%20ingin%20konfirmasi%20kode%20akses.",
    feedbackFormUrl:
      "https://docs.google.com/forms/d/e/1FAIpQLScq31vXB_Gd4R1Gk9FWt4m5w62t8zAyeSF8huUw4h1UCNnZGQ/viewform",
  },
} as const;
