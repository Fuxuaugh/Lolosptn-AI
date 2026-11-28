/**
 * Semua teks UI LolosPTN.AI (Bahasa Indonesia) — PRD Bagian 7.4.
 * Komponen tidak boleh berisi string UI; ambil dari objek ini.
 */

export const copy = {
  meta: {
    title: "LolosPTN.AI — Hitung Peluang & Strategi SNBP/SNBT PTN Jawa Timur",
    description:
      "Simulasikan peluang SNBP & SNBT di 17 PTN Jawa Timur berbasis data historis SNPMB — gratis dengan tren, target skor, ringkasan otomatis, dan 3 alternatif prodi. Strategi AI tersedia di mode Beta.",
    kalkulatorTitle: "Kalkulator Peluang SNBP & SNBT — LolosPTN.AI",
    kalkulatorDescription:
      "Hitung peluang diterima SNBP & SNBT di 17 PTN Jawa Timur gratis dengan tren historis, target skor 75%, ringkasan otomatis, dan 3 alternatif prodi.",
  },

  /** Teks umum yang dipakai komponen primitif `ui/` */
  common: {
    close: "Tutup",
    cancel: "Batal",
    confirm: "Lanjutkan",
    loading: "Memuat…",
    selectPlaceholder: "Pilih salah satu",
    searchPlaceholder: "Ketik untuk mencari…",
    noResults: "Tidak ada hasil yang cocok.",
    resultCount: (n: number) => `${n} hasil`,
    clearSelection: "Hapus pilihan",
    required: "wajib",
    optional: "opsional",
  },

  nav: {
    brandInitial: "L",
    betaBadge: "BETA",
    skipToContent: "Lewati ke konten utama",
    ariaLabel: "Navigasi utama",
    links: {
      keunggulan: "Keunggulan",
      kalkulator: "Kalkulator",
      faq: "FAQ",
      syarat: "Syarat Pembelian",
    },
    cta: "Cek Peluang",
  },

  hero: {
    brand: "LolosPTN.AI",
    pill: "Data Historis SNPMB • SNBP & SNBT",
    title: "Jangan Asal Pilih PTN. Hitung Peluang & Strategimu.",
    subtitle:
      "Simulasikan peluang SNBP & SNBT di 17 PTN Jawa Timur berbasis data daya tampung dan peminat resmi SNPMB — gratis dengan tren historis, target skor, dan 3 alternatif prodi. Strategi AI tersedia di mode Beta.",
    cta: "Cek Peluang Gratis",
    trustNote: "Tanpa login • Data pribadi tidak disimpan • 17 PTN Jatim & 740 Prodi",
    badgeFree: "Gratis • Tanpa daftar • Data pribadi tidak disimpan",
    preview: {
      header: "CONTOH HASIL SIMULASI • SNBT",
      scoreChip: "Skor UTBK 618",
      choice1Eyebrow: "PILIHAN 1",
      choice1Name: "Teknik Informatika — ITS",
      choice1Percent: "57,55%",
      choice1Range: "Rentang 48% – 66%",
      choice2Eyebrow: "PILIHAN 2",
      choice2Name: "Informatika — UPN Jatim",
      choice2Percent: "89,51%",
      choice2Range: "Rentang 84% – 93%",
      footerStrip: "Gratis: Tren Historis, Target Skor & 3 Alternatif Prodi",
    },
  },

  bento: {
    eyebrow: "KEUNGGULAN UTAMA",
    title: "Kenapa Pakai LolosPTN.AI?",
    subtitle:
      "Alat bantu pengambilan keputusan berbasis data historis — transparan tentang rumus, batasan, dan status tiap fitur.",
    items: [
      {
        id: "data",
        accent: "blue" as const,
        statusLabel: "Tersedia Gratis",
        title: "Berbasis Data Historis SNPMB",
        description:
          "Peluang dan target skor dihitung deterministik dari rasio daya tampung & peminat tertimbang 3 tahun terakhir — transparan beserta rentang sensitivitasnya.",
        tag: "17 PTN Jatim • 740 Prodi",
      },
      {
        id: "alt",
        accent: "green" as const,
        statusLabel: "Tersedia Gratis",
        title: "3 Alternatif Prodi & Ringkasan Otomatis",
        description:
          "Otomatis menemukan hingga 3 prodi serumpun berstatus Aman atau Moderat di PTN Jawa Timur disertai ringkasan strategi deterministik tanpa login.",
        tag: "3 Opsi Serumpun Gratis",
      },
      {
        id: "ai",
        accent: "yellow" as const,
        statusLabel: "Beta • Kode Kuesioner",
        title: "Strategi Pilihan AI",
        description:
          "Narasi strategi personal dari AI untuk mengevaluasi kombinasi pilihan, risiko persaingan, dan pengingat persiapan jalur SNBP/SNBT.",
        tag: "Fitur Lanjutan • Beta",
      },
    ],
  },

  calcSection: {
    eyebrow: "SIMULASI & STRATEGI",
    title: "Kalkulator Peluang & Kartu Hasil",
    subtitle:
      "Pilih jalur seleksi, masukkan skor atau rapor, lalu lihat peluang, target skor, ringkasan otomatis, dan 3 alternatif prodi secara gratis.",
    emptyStateTitle: "Siap Menghitung Peluangmu?",
    emptyStateBody:
      "Isi Pilihan 1 (dan Pilihan 2 opsional) beserta skor UTBK atau nilai rapormu di samping, lalu klik \"Hitung Peluang Saya\". Kartu hasil siap screenshot akan langsung muncul di sini.",
    detailTabsLabel: "Detail analisis",
    detailTabs: {
      insights: "Ringkasan & 3 Alternatif (Gratis)",
      tren: "Tren Peminat vs Daya Tampung",
      premiumTable: "10 Alternatif & Target",
      simulator: "Simulator (Rentang)",
    },
  },

  form: {
    title: "Data Pilihan & Nilaimu",
    jalurLabel: "Pilih jalur seleksi",
    jalur: {
      snbt: "SNBT",
      snbp: "SNBP",
    },
    pilihan1: "Pilihan 1",
    pilihan2: "Pilihan 2",
    pilihan2OptionalHint:
      "Opsional — kosongkan jika hanya ingin menghitung 1 pilihan.",
    ptnLabel: "PTN",
    ptnPlaceholder: "Pilih PTN",
    ptnSearch: "Cari nama PTN…",
    prodiLabel: "Program Studi",
    prodiPlaceholder: "Pilih program studi",
    prodiSearch: "Cari nama prodi…",
    prodiDisabledHint: "Pilih PTN terlebih dahulu.",
    submit: "Hitung Peluang Saya",
    reset: "Atur Ulang",

    snbt: {
      sectionTitle: "Skor UTBK",
      modeSubtests: "Isi 7 Subtes",
      modeAverage: "Rata-rata Langsung",
      averageLabel: "Rata-rata skor UTBK",
      averageHelper: "Rentang 200–1000.",
      subtestsHelper:
        "Isi skor tiap subtes (200–1000). Rata-rata dihitung otomatis.",
      subtests: [
        "Penalaran Umum (PU)",
        "Pengetahuan & Pemahaman Umum (PPU)",
        "Pemahaman Bacaan & Menulis (PBM)",
        "Pengetahuan Kuantitatif (PK)",
        "Literasi Bahasa Indonesia (LBI)",
        "Literasi Bahasa Inggris (LBE)",
        "Penalaran Matematika (PM)",
      ],
      averagePreview: (avg: string) => `Rata-rata sementara: ${avg}`,
      switchSnbpHint:
        "Pindah ke tab SNBP untuk input rapor, 2 mapel pendukung, akreditasi, alumni per PTN & konteks TKA.",
    },

    snbp: {
      sectionTitle: "Data Rapor & Sekolah",
      eligibility: {
        question:
          "Apakah sekolahmu dan kamu masuk daftar eligible SNBP tahun ini?",
        yes: "Ya, sudah eligible",
        no: "Tidak / Belum tahu",
        warningTitle: "Pastikan status eligibilitasmu",
        warningBody:
          "Hanya siswa eligible yang dapat mendaftar SNBP. Tanyakan ke guru BK atau cek informasi resmi di situs SNPMB sebelum memakai hasil perhitungan ini.",
        tkaReminderTitle: "Konfirmasi nilai TKA & juknis resmi",
        tkaCheckboxLabel:
          "Saya memahami bahwa kepemilikan nilai TKA perlu dikonfirmasi sesuai ketentuan SNPMB terbaru.",
        juknis2027Note:
          "Catatan: Aturan SNBP 2027 menunggu juknis resmi SNPMB. Selalu cek info resmi sebelum mendaftar.",
        officialLinkLabel: "Buka info resmi SNPMB",
        officialUrl: "https://snpmb.id",
      },
      raporLabel: "Rata-rata rapor semester 1–5",
      raporHelper: "Rentang 0–100.",
      mapelLabel: "Rata-rata 2 mapel pendukung jurusan",
      mapelHelper: "Rentang 0–100. Contoh: Matematika & Fisika untuk Teknik.",
      akreditasiLabel: "Akreditasi sekolah",
      akreditasi: { A: "A", B: "B", C: "C" },
      alumniLabel: (pilihan: string) => `Rekam jejak alumni di PTN ${pilihan}`,
      alumniHelper:
        "Apakah ada kakak kelas dari sekolahmu yang diterima di PTN ini lewat SNBP?",
      alumni: { ada: "Ada", tidakAda: "Tidak Ada" },
      prestasiLabel: "Prestasi tertinggi",
      prestasi: {
        nasional: "Nasional / Internasional",
        provinsi: "Provinsi",
        kabupaten: "Kabupaten / Kota",
        tidak_ada: "Tidak Ada",
      },
    },

    validation: {
      required: "Bagian ini wajib diisi.",
      notNumber: "Masukkan angka yang valid.",
      range: (min: number, max: number) =>
        `Nilai harus di antara ${min} dan ${max}.`,
      selectPtn: "Pilih PTN terlebih dahulu.",
      selectProdi: "Pilih program studi.",
      sameProdi: "Pilihan 1 dan Pilihan 2 tidak boleh prodi yang sama.",
      eligibilityRequired: "Jawab pertanyaan eligibilitas SNBP terlebih dahulu.",
    },
  },

  hasil: {
    title: "Hasil Peluangmu",
    shareableTag: "Siap Screenshot",
    peluangLabel: "Peluang diterima",
    peluang: (p: string) => `${p}%`,
    rentangSensitivitas: (low: string, high: string) =>
      `Rentang sensitivitas: ${low}% – ${high}%`,
    rentangSensitivitasNote:
      "Rentang ini menunjukkan sensitivitas terhadap ketidakpastian skor acuan, bukan jaminan statistik.",
    uncertainNote:
      "Prodi baru atau data historis kurang dari 3 tahun, sehingga rentang sensitivitas diperlebar.",
    skorKamu: "Skor UTBK",
    skorAcuan: "Acuan estimasi",
    raporKamu: "Komposit SNBP",
    raporAcuan: "Acuan estimasi",
    selisih: "Selisih",
    kuotaTerbaru: "Kuota tahun ini",
    kuotaUnavailable: "Belum tersedia",
    portofolio: "Portofolio",
    targetSafeLabel: "Target skor Aman (75%)",
    targetSafeAlready: (score: string) => `${score} (Sudah memenuhi)`,
    targetSafeGap: (score: string, gap: string) =>
      `${score} (+${gap} dari skormu)`,
    targetSafeOutOfScale: "Di luar skala (> 1000)",
    acuanClampedHigh: (max: number) =>
      `Acuan dibatasi ${max}. Persaingan sebenarnya bisa lebih ketat, sehingga target ini kemungkinan terlalu rendah.`,
    acuanClampedLow: (min: number) =>
      `Acuan dibatasi ${min}. Target ini kemungkinan terlalu tinggi.`,
    dataSource: "Sumber: Data historis publik SNPMB",
    dataSourceWithYears: (years: string) =>
      `Sumber: Data historis publik SNPMB (${years})`,
    pilihanBadge: (slot: number) => `PILIHAN ${slot}`,
    lihatMetodologi: "Lihat Metodologi",
    hitungUlang: "Hitung Ulang",
    legend: {
      safe: "Aman ≥ 75%",
      target: "Moderat 50–74%",
      reach: "Spekulatif < 50%",
    },
  },

  status: {
    safe: {
      label: "Aman",
      english: "Safety",
      description: "Peluang 75% ke atas. Pilihan yang relatif aman.",
    },
    target: {
      label: "Moderat",
      english: "Target",
      description: "Peluang 50%–74%. Realistis, tapi tetap ada persaingan.",
    },
    reach: {
      label: "Spekulatif",
      english: "Reach",
      description:
        "Peluang di bawah 50%. Butuh peningkatan skor atau strategi cadangan.",
    },
  },

  tren: {
    title: "Tren Peminat vs Daya Tampung",
    peminat: "Peminat",
    dayaTampung: "Daya Tampung",
    tahun: "Tahun",
    rasio: "Rasio diterima (tertimbang)",
    empty: "Belum ada data historis untuk prodi ini.",
    tableCaption: "Data historis SNPMB per tahun",
  },

  disclaimer: {
    title: "DISCLAIMER & PRIVASI",
    body:
      "SNPMB tidak mengumumkan passing grade resmi. Data ini adalah estimasi statistik berdasarkan tren daya tampung & peminat SNPMB dan dapat berubah. Gunakan sebagai acuan strategi, bukan patokan mutlak.",
    privacyTitle: "Privasi",
    privacy:
      "Data pribadimu tidak disimpan: kami tidak meminta nama, NISN, email, maupun asal sekolah; hanya angka nilai dan pilihan prodi yang diproses.",
  },

  metodologi: {
    title: "Metodologi Perhitungan",
    intro:
      "Semua angka peluang dihitung secara deterministik dari data publik SNPMB, bukan oleh AI.",
    sections: [
      {
        heading: "1. Rasio diterima",
        body:
          "Rasio = daya tampung ÷ peminat per tahun, dirata-rata tertimbang (tahun terbaru 50%, sebelumnya 30%, dan 20%). Prodi baru memakai nilai bawaan 15%.",
      },
      {
        heading: "2. Pemetaan persentil normal",
        body:
          "Rasio diubah menjadi skor acuan dengan distribusi normal: makin kecil rasio diterima, makin tinggi skor acuan yang diperkirakan.",
      },
      {
        heading: "3. Kurva peluang (sigmoid)",
        body:
          "Selisih skor kamu dengan skor acuan diubah menjadi persentase peluang memakai fungsi logistik (koefisien k = 0,025 untuk SNBT dan k = 0,47 untuk SNBP). Skor sama dengan acuan berarti peluang tepat 50%.",
      },
      {
        heading: "4. Rentang sensitivitas",
        body:
          "Rentang dihitung dengan menggeser skor acuan naik dan turun (±15 poin SNBT / ±1,0 poin SNBP, atau ±25 / ±1,8 untuk prodi baru atau histori < 3 tahun). Ini heuristik untuk menunjukkan sensitivitas, bukan interval kepercayaan statistik.",
      },
      {
        heading: "5. Keterbatasan",
        body:
          "SNPMB tidak merilis data hasil per individu, sehingga perhitungan ini tidak bisa menjamin akurasi untuk setiap orang.",
      },
    ],
  },

  freeInsights: {
    title: "Ringkasan Otomatis & 3 Alternatif Prodi",
    chip: "Gratis • Tanpa AI",
    summaryTitle: "Ringkasan Otomatis",
    summarySubtitle:
      "Disusun deterministik dari angka hasil perhitunganmu (bukan dihasilkan oleh AI).",
    alternativesTitle: "3 Rekomendasi Prodi Alternatif Serumpun",
    alternativesSubtitle:
      "Pilihan prodi di rumpun yang sama dengan Pilihan 1 yang paling realistis untuk posisimu.",
    loading: "Menyiapkan ringkasan otomatis & 3 alternatif prodi…",
    error: "Gagal memuat ringkasan & alternatif gratis. Silakan coba lagi.",
  },

  paywall: {
    lockedTitle: "Buka Fitur Lanjutan & Strategi AI",
    lockedBody:
      "Bandingkan hingga 10 prodi serumpun, target skor 60/75/90%, simulator susunan pilihan, dan Strategi Pilihan AI.",
    unlockButton: "Buka Analisis Lengkap (Mulai Rp5.000)",
    modalTitle: "Buka Analisis Lengkap",
    step1: "1. Pilih paket di bawah, scan QRIS, lalu bayar sesuai nominal.",
    step2: "2. Kirim bukti transfer ke admin via WhatsApp untuk menerima kode akses.",
    step3: "3. Masukkan kode akses atau kode promo yang kamu miliki.",
    beta: {
      headerTitle: "FITUR PREMIUM & BETA",
      headerChip: "Beta & Uji Minat",
      unlockButton: "Buka Strategi AI (Gratis Beta)",
      modalTitle: "Fitur Premium & Beta",
      intro:
        "Cek peluang, target skor 75%, ringkasan otomatis, dan 3 alternatif prodi sudah gratis. Di bawah ini adalah fitur lanjutan yang sedang diuji minatnya.",
      aiCardTitle: "Strategi Pilihan AI",
      aiCardBadge: "Beta Gratis",
      aiCardBody:
        "Narasi strategi personal dari AI untuk mengevaluasi susunan pilihanmu. Selama masa Beta, kamu bisa membukanya gratis dengan mengisi kuesioner 1 menit — atau masukkan kode akses / kode promo bila sudah punya.",
      step1:
        "1. Isi kuesioner 1 menit berikut untuk mendapatkan kode akses di pesan konfirmasi setelah submit.",
      questionnaireButton: "Isi Kuesioner 1 Menit & Ambil Kode Beta AI",
      step2:
        "2. Masukkan kode akses atau kode promo di bawah ini.",
    },
    fakeDoor: {
      sectionTitle: "Fitur Lanjutan (Segera Hadir)",
      upcomingBadge: "Segera Hadir",
      interestButton: "Minat Fitur Ini",
      items: [
        {
          id: "tabel" as const,
          event: "klik_fd_tabel" as const,
          title: "Tabel 10 Alternatif + Target Skor 60/75/90%",
          description:
            "Bandingkan hingga 10 prodi serumpun dari Pilihan 1 & 2 lengkap dengan target skor 60%, 75%, dan 90%, filter kota/PTN, serta tren peminat.",
        },
        {
          id: "simulator" as const,
          event: "klik_fd_simulator" as const,
          title: "Simulator Susunan Pilihan",
          description:
            "Simulasikan penggantian Pilihan 1 atau 2 dan lihat rentang estimasi peluang gabungan beserta asumsi perhitungannya.",
        },
      ],
      modalTitle: "Fitur Sedang Disiapkan",
      modalBody: (featureName: string) =>
        `Terima kasih atas minatmu! Fitur "${featureName}" sedang kami siapkan dan belum dijual saat ini. Bantu kami menentukan prioritas fitur serta kisaran harga yang sesuai lewat kuesioner 1 menit (sekaligus dapatkan kode akses Beta AI gratis).`,
      modalCta: "Isi Kuesioner 1 Menit",
    },
    qrisAlt: "Kode QRIS pembayaran",
    qrisPlaceholderTitle: "Placeholder QRIS Pembayaran",
    qrisPlaceholderNote: "Ganti dengan gambar QRIS asli di public/qris.png",
    whatsappButton: "Konfirmasi via WhatsApp Admin",
    codeLabel: "Kode akses / kode promo",
    codePlaceholder: "Masukkan kode akses atau promo…",
    codeHelper:
      "Kode akses hanya disimpan di memori halaman selama sesi ini (tidak disimpan ke localStorage).",
    codeRequired: "Masukkan kode akses atau kode promo terlebih dahulu.",
    codeSubmit: "Buka Analisis",
    submitting: "Memverifikasi kode & menyiapkan fitur…",
    screenshotReminderTitle: "Pengingat",
    screenshotReminder:
      "Simpan atau screenshot hasil strategi AI ini sebelum menutup halaman.",
    unlockedTitle: "Strategi Pilihan AI",
    cachedBadge: "Dimuat dari cache (kuota AI kode tidak berkurang)",
    alternativesTitle: "Rekomendasi Prodi Alternatif Serumpun",
    alternativesSubtitle:
      "Pilihan prodi di rumpun yang sama dengan Pilihan 1 yang paling realistis untuk posisimu.",
    aiTitle: "Strategi dari AI",
    aiChip: "Strategi Pilihan AI",
    aiSubtitle: "Narasi strategi personal berdasarkan angka hasil perhitunganmu.",
    refScoreShort: (jalur: "snbt" | "snbp", value: number) =>
      jalur === "snbt" ? `Skor acuan: ${value}` : `Nilai acuan: ${value}`,
  },

  packages: {
    title: "Pilih Paket Uji",
    subtitle:
      "Sekali bayar, bukan langganan. Tanpa perlu ikut bimbel atau tryout berbayar tertentu.",
    deliveryTitle: "Pengiriman kode manual via WhatsApp",
    deliveryNotice:
      "Perhitungan instan. Kode akses dikirim admin lewat WhatsApp setelah pembayaran dicek.",
    deliveryEstimateLabel: "Estimasi kirim:",
    serviceHoursLabel: "Jam layanan:",
    syaratLinkLabel: "Baca Syarat Pembelian",
    items: [
      {
        key: "sekali_cek" as const,
        name: "Sekali Cek",
        priceLabel: "Rp5.000",
        badge: "Uji 1 Susunan",
        description:
          "10 alternatif + target 60/75/90% + simulator untuk 1 susunan pilihan (skor bebas diubah), 1x saran AI, aktif 7 hari.",
      },
      {
        key: "strategi" as const,
        name: "Paket Strategi",
        priceLabel: "Rp9.900",
        badge: "Paling Hemat",
        description:
          "Susunan pilihan bebas selama 7 hari, 10 alternatif + target + simulator, dan 3x saran AI sesuai permintaan.",
      },
      {
        key: "barengan" as const,
        name: "Barengan (3 Kode)",
        priceLabel: "Rp20.000",
        badge: "Patungan",
        description:
          "3 kode Paket Strategi terpisah (masing-masing aktif 7 hari + 3x saran AI) untuk dipakai bersama teman.",
      },
    ],
  },

  premium: {
    packageLabels: {
      sekali_cek: "Sekali Cek",
      strategi: "Paket Strategi",
      barengan: "Paket Strategi (Barengan)",
      promo: "Promo Peluncuran",
    },
    aiRemainingBadge: (remaining: number, limit: number) =>
      `Sisa jatah AI: ${remaining}/${limit}`,
    expiresLabel: (dateStr: string) => `Aktif hingga ${dateStr}`,
    arrangementLockedBanner:
      "Kode Sekali Cek aktif dan terkunci pada susunan pilihan pertamamu (ubah skor & tukar urutan diperbolehkan).",
    askAiButton: "Minta Saran AI untuk Susunan Ini",
    askingAi: "Menyiapkan Strategi AI…",
    aiReadyIdleBody:
      "Tabel 10 alternatif dan simulator susunan di bawah sudah terbuka dan tidak memotong jatah AI. Klik tombol di bawah hanya saat kamu butuh narasi Strategi AI untuk susunan ini.",
    aiExhaustedNote:
      "Jatah saran AI untuk kode ini sudah habis. Simulasi deterministik (10 alternatif, target skor, dan simulator) tetap bisa dipakai selama masa aktif kode.",
    partnerBadge: "Kerja sama",
    partnerNeutralityNote: (partnerName: string) =>
      `Kode ini bagian dari kerja sama dengan ${partnerName}. Sesuai prinsip netralitas, angka peluang, skor target, dan urutan alternatif tidak dipengaruhi mitra.`,
    promoRedeemedTitle: "Kode Promo Berhasil Ditukar",
    promoRedeemedBody: (code: string, days: number, aiQuota: number) =>
      `Kode akses pribadimu (${code}) aktif ${days} hari sejak pemakaian pertama dengan jatah ${aiQuota}x saran AI. Catat kode ini jika ingin dipakai lagi nanti.`,
    partnerDiscountTitle: (partnerName: string) =>
      `Diskon Mitra: ${partnerName}`,
    partnerDiscountBody: (priceIdr: number, promoCode: string) =>
      `Harga khusus mitra: Rp${priceIdr.toLocaleString("id-ID")}. Konfirmasi lewat WhatsApp dengan menyertakan kode ${promoCode} agar admin mengirim kode akses.`,
    partnerDiscountWaButton: "Klaim Diskon via WhatsApp Admin",

    table: {
      title: "Tabel 10 Alternatif Serumpun & Target Skor",
      subtitle:
        "Menggabungkan hingga 5 prodi dari rumpun Pilihan 1 dan 5 dari rumpun Pilihan 2 (atau 10 jika serumpun/1 pilihan), tanpa duplikat.",
      filterKotaLabel: "Filter Kota/Kab",
      filterKotaAll: "Semua Kota",
      filterPtnLabel: "Filter PTN",
      filterPtnAll: "Semua PTN",
      targetProbLabel: "Tingkat peluang target (SNBT)",
      colProdi: "Prodi & PTN",
      colPeluang: "Peluang Saat Ini",
      colTarget: (prob: number) => `Target ${prob}%`,
      colTren: "Tren Peminat",
      colStatus: "Status",
      trendDown: (pct: number, y1: number, y2: number) =>
        `Peminat turun ${Math.abs(pct)}% (${y1}→${y2})`,
      trendUp: (pct: number, y1: number, y2: number) =>
        `Peminat naik ${pct}% (${y1}→${y2})`,
      trendFlat: (y1: number, y2: number) =>
        `Peminat stabil (${y1}→${y2})`,
      trendEmpty: "Data tren < 2 tahun",
      snbpNote:
        "Pada jalur SNBP, kolom target skor tidak ditampilkan karena selisih poin komposit kecil, rapor semester 1–5 sudah tetap, dan model SNBP belum terkalibrasi. Gunakan peluang & status sebagai gambaran arah.",
      outOfScale: "Di luar skala (> 1000)",
      alreadyMet: (score: string) => `${score} (Tercapai)`,
      needMore: (score: string, gap: string) => `${score} (+${gap})`,
      clampHigh: (max: number) => `Acuan dibatasi ${max} (bisa lebih ketat)`,
      clampLow: (min: number) => `Acuan dibatasi ${min} (bisa lebih rendah)`,
      emptyFilter: "Tidak ada prodi yang cocok dengan filter kota/PTN terpilih.",
      emptyAll:
        "Belum ada alternatif berstatus Aman atau Moderat di rumpun pilihanmu.",
    },

    simulator: {
      title: "Simulator Susunan Pilihan (Rentang)",
      subtitle:
        "Bandingkan estimasi rentang peluang lolos minimal satu pilihan jika salah satu pilihan diganti prodi alternatif.",
      assumptionTitle: "Penting: Asumsi Rentang Peluang Gabungan",
      assumptionBody:
        "Batas bawah (max(P1, P2)) memakai asumsi tumpang tindih maksimal karena kedua pilihan dinilai dari skor yang sama. Batas atas (1 − (1−P1)(1−P2)) memakai asumsi independen yang terlalu optimistis. Angka ini BUKAN probabilitas terkalibrasi.",
      noOrderChangeNote:
        "Menukar urutan Pilihan 1 dan Pilihan 2 tidak mengubah peluang total — urutan hanya menentukan prodi mana yang kamu peroleh jika memenuhi keduanya. Taruh prodi yang paling kamu inginkan di Pilihan 1.",
      juknis2027Note:
        "Catatan: Ketentuan jumlah dan kombinasi pilihan SNPMB 2027 wajib dicek ulang pada juknis resmi SNPMB sebelum mendaftar.",
      currentLabel: "Susunanmu saat ini",
      singleChoiceNote: "Baru 1 pilihan terisi",
      slotModeLabel: "Simulasikan penggantian",
      replaceP2: "Ganti Pilihan 2",
      replaceP1: "Ganti Pilihan 1",
      selectAltLabel: "Pilih prodi pengganti (dari 10 alternatif)",
      beforeLabel: "Rentang Sebelum",
      afterLabel: "Rentang Sesudah",
      rangeValue: (low: string, high: string) => `${low}% – ${high}%`,
      singleValue: (val: string) => `${val}%`,
      emptyAlts:
        "Belum ada alternatif serumpun yang bisa disimulasikan untuk skor dan pilihan saat ini.",
    },
  },

  syarat: {
    metaTitle: "Syarat Pembelian & Ketentuan Layanan — LolosPTN.AI",
    metaDescription:
      "Ketentuan pembelian kode akses, identitas pengelola, batasan estimasi statistik, privasi zero-PII, dan kebijakan kode bermasalah di LolosPTN.AI.",
    eyebrow: "KETENTUAN & TRANSPARANSI",
    title: "Syarat Pembelian & Ketentuan Layanan",
    subtitle:
      "Ringkasan ketentuan produk digital LolosPTN.AI yang disusun singkat dan jelas untuk pelajar maupun orang tua/wali.",
    backToCalc: "Kembali ke Kalkulator",
    sections: [
      {
        title: "1. Identitas Pengelola & Kontak",
        items: [
          "Pengelola: [seller.name]",
          "Email: [seller.email]",
          "WhatsApp Admin: [seller.whatsappDisplay]",
          "Jam layanan konfirmasi kode: [seller.serviceHours]",
        ],
      },
      {
        title: "2. Apa yang Kamu Beli",
        body: "Kamu membeli kode akses sementara untuk fitur lanjutan LolosPTN.AI (tabel hingga 10 alternatif + target skor 60/75/90%, simulator susunan pilihan berbasis rentang, dan kuota saran AI sesuai paket). Masa aktif dihitung sejak kode pertama kali dipakai, bukan sejak tanggal pembuatan.",
      },
      {
        title: "3. Estimasi Statistik, Bukan Jaminan Kelulusan",
        body: "SNPMB tidak merilis passing grade resmi maupun data hasil seleksi per individu. Seluruh angka di LolosPTN.AI adalah estimasi statistik berbasis data historis daya tampung dan peminat SNPMB (dan model SNBP belum terkalibrasi), digunakan hanya sebagai alat bantu keputusan.",
      },
      {
        title: "4. Pengiriman Kode & Kebijakan Kode Bermasalah",
        body: "Perhitungan di situs berlangsung instan, sedangkan pengiriman kode setelah transfer dilakukan manual oleh admin melalui WhatsApp pada jam layanan. Jika kode gagal dipakai karena kendala sistem: langkah pertama adalah pemberian kode pengganti; jika kode tidak terkirim melewati estimasi waktu atau tetap tidak dapat digunakan, pembeli berhak atas pengembalian dana penuh.",
      },
      {
        title: "5. Pembeli di Bawah 18 Tahun & Privasi",
        body: "Sebagian besar pengguna adalah siswa SMA/sederajat. Jika kamu berusia di bawah 18 tahun, mintalah izin dan persetujuan orang tua atau wali sebelum melakukan pembayaran. LolosPTN.AI tidak mengumpulkan nama, NISN, email, maupun asal sekolah di dalam aplikasi (zero PII).",
      },
      {
        title: "6. Netralitas Mitra",
        body: "Jika kamu menggunakan kode promo dari mitra pendidikan, konten promo diberi label 'Kerja sama'. Pihak mitra tidak dapat memengaruhi angka peluang, skor target, urutan alternatif, maupun isi saran AI.",
      },
    ],
  },

  faq: {
    eyebrow: "TANYA JAWAB & TRANSPARANSI",
    title: "Pertanyaan yang Sering Ditanyakan",
    items: [
      {
        id: "cara-hitung",
        question: "Bagaimana cara LolosPTN.AI menghitung peluang diterima?",
        answer:
          "Seluruh peluang dihitung deterministik (bukan ditebak AI) dari rasio daya tampung dibanding peminat 3 tahun terakhir yang dibobotkan (50% tahun terbaru, 30%, 20%), dipetakan ke distribusi normal, lalu diubah ke persentase peluang dengan kurva sigmoid beserta rentang sensitivitasnya.",
      },
      {
        id: "tka-snbp",
        question:
          "Bagaimana pengaruh TKA (Tes Kemampuan Akademik) pada jalur SNBP terbaru?",
        answer:
          "Selain konsistensi nilai rapor, pengisian PDSS, indeks sekolah, dan rekam jejak alumni, kepemilikan nilai TKA (Tes Kemampuan Akademik) perlu dikonfirmasi sesuai ketentuan SNPMB terbaru. Catatan: aturan SNBP 2027 menunggu juknis resmi SNPMB, jadi selalu cek info resmi sebelum mendaftar.",
      },
      {
        id: "bukan-snpmb",
        question:
          "Apakah angka peluang ini merupakan pengumuman atau passing grade resmi SNPMB?",
        answer:
          "Bukan. Panitia SNPMB tidak pernah merilis passing grade resmi. Semua angka di LolosPTN.AI adalah estimasi statistik berbasis data historis daya tampung & peminat yang dipublikasikan, digunakan sebagai alat bantu strategi pemilihan prodi.",
      },
      {
        id: "privasi",
        question:
          "Apakah data rapor, skor UTBK, atau identitas pribadiku disimpan?",
        answer:
          "Tidak. Privasi terjaga dan data pribadimu tidak disimpan: kami tidak meminta nama, NISN, email, maupun asal sekolah. Hanya angka skor/nilai dan pilihan prodi yang diproses sementara untuk menampilkan hasilmu.",
      },
      {
        id: "beta-gratis",
        question: "Apa yang gratis dan bagaimana cara membuka Strategi AI Beta?",
        answer:
          "Perhitungan peluang, target skor 75%, tren historis, ringkasan otomatis, dan 3 alternatif prodi sudah gratis tanpa kode. Untuk membuka Strategi Pilihan AI selama masa Beta, klik \"Isi Kuesioner 1 Menit & Ambil Kode Beta AI\" di blok Fitur Premium & Beta, lalu masukkan kode yang muncul di pesan konfirmasi.",
      },
    ],
  },

  closingCta: {
    eyebrow: "SIAP MULAI?",
    title: "Siap cek peluangmu sekarang?",
    subtitle:
      "Hitung peluang Pilihan 1 & 2 di 17 PTN Jawa Timur gratis tanpa login — lengkap dengan tren historis, target skor, ringkasan otomatis, dan 3 alternatif prodi. Strategi AI tersedia di mode Beta.",
    button: "Buka Kalkulator Peluang",
  },

  feedback: {
    title: "Bantu Kalibrasi Data (Laporan Anonim)",
    body:
      "Sudah menerima hasil SNBP atau SNBT? Bagikan jalur, prodi, rentang nilai, dan status lolos/tidak secara anonim tanpa nama, kontak, atau asal sekolah.",
    cta: "Isi Laporan Hasil Anonim",
  },

  footer: {
    brandNote: "LolosPTN.AI • Beta MVP (17 PTN Jawa Timur)",
    tagline: "Dibuat untuk siswa SMA & gap year Indonesia",
    navLabel: "Navigasi footer",
  },

  fallback: {
    aiUnavailable: "Analisis AI sedang tidak tersedia",
    aiUnavailableBody:
      "Berikut ringkasan otomatis berdasarkan angka perhitunganmu. Kuota kode akses tidak dikurangi.",
    noAlternatives:
      "Belum ada alternatif yang cocok di rumpun yang sama. Coba pilihan prodi lain atau tingkatkan skormu.",
  },

  error: {
    generic: "Terjadi kesalahan. Silakan coba lagi.",
    badRequest: "Data input tidak valid. Periksa kembali isianmu.",
    network: "Koneksi bermasalah. Periksa internetmu lalu coba lagi.",
    datasetLoad: "Gagal memuat data PTN. Muat ulang halaman untuk mencoba lagi.",
    invalidCode: "Kode akses atau kode promo tidak valid.",
    codeExpired: "Masa berlaku kode akses ini sudah berakhir.",
    arrangementLocked:
      "Kode Sekali Cek terkunci pada susunan pilihan pertamamu. Ubah skor diperbolehkan, tetapi mengganti prodi/jalur membutuhkan kode baru.",
    codeExhausted: "Jatah saran AI untuk kode akses ini sudah habis.",
    promoNotFound: "Kode promo tidak ditemukan.",
    promoEnded: "Masa berlaku promo atau kuotanya sudah habis.",
    promoRateLimited:
      "Kamu baru saja mengklaim promo ini atau terlalu banyak percobaan. Coba lagi nanti.",
    rateLimited: "Terlalu banyak permintaan. Coba lagi beberapa menit lagi.",
    retry: "Coba Lagi",
  },

  /** Teks galeri komponen /design (khusus development) */
  design: {
    title: "Galeri Komponen",
    subtitle:
      "Hanya tersedia di mode development. Dipakai untuk mengecek dampak perubahan token.",
    sections: {
      buttons: "Button",
      badges: "Badge Status",
      callouts: "Callout",
      cards: "Card",
      inputs: "Input",
      select: "Select (searchable)",
      tabs: "Tabs",
      modal: "Modal",
      skeleton: "Skeleton",
    },
    buttonPrimary: "Utama",
    buttonSecondary: "Sekunder",
    buttonGhost: "Ghost",
    buttonDisabled: "Nonaktif",
    buttonLoading: "Memuat",
    cardTitle: "Contoh Kartu",
    cardBody:
      "Kartu memakai token surface, line, radius-card, dan shadow-card.",
    inputSampleLabel: "Contoh input angka",
    inputErrorLabel: "Contoh input dengan galat",
    tabsPanel: (label: string) => `Konten panel ${label}.`,
    selectedValue: (v: string) => `Nilai terpilih: ${v}`,
    nothingSelected: "Belum ada yang dipilih.",
    openModal: "Buka Modal",
    modalBody: "Tutup dengan tombol, tombol ESC, atau klik di luar kotak.",
    infoCalloutTitle: "Info",
    infoCalloutBody: "Varian callout informasi netral.",
  },
} as const;

export type Copy = typeof copy;
