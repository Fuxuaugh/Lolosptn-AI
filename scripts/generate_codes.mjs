#!/usr/bin/env node
/**
 * Skrip Admin Pembuat Kode Akses LolosPTN.AI (Tahap 5).
 * Membuat kode acak >= 10 karakter Crockford Base32 dan menyimpan hash + metadata
 * ke Upstash Redis via REST API. Kode mentah hanya dicetak sekali di stdout.
 *
 * Contoh:
 *   node scripts/generate_codes.mjs --paket strategi --jumlah 3 --sumber wa-manual
 *   node scripts/generate_codes.mjs --paket sekali_cek --jumlah 1 --sumber wa-manual --dry-run
 *   node scripts/generate_codes.mjs --paket barengan --jumlah 1 --sumber wa-barengan
 *   node scripts/generate_codes.mjs --paket strategi --jumlah 10 --awalan BX- --sumber b2b --partner "Bimbel X"
 */

import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

const PACKAGES = {
  sekali_cek: {
    prefix: "S-",
    jatahAi: 1,
    durasiHari: 7,
    lockArrangement: true,
    codesPerUnit: 1,
  },
  strategi: {
    prefix: "P-",
    jatahAi: 3,
    durasiHari: 7,
    lockArrangement: false,
    codesPerUnit: 1,
  },
  barengan: {
    prefix: "B-",
    jatahAi: 3,
    durasiHari: 7,
    lockArrangement: false,
    codesPerUnit: 3,
  },
  promo: {
    prefix: "L-",
    jatahAi: 1,
    durasiHari: 7,
    lockArrangement: false,
    codesPerUnit: 1,
  },
};

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  const content = readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function parseArgs(argv) {
  const opts = {
    paket: "strategi",
    jumlah: 1,
    awalan: "",
    sumber: "admin",
    partner: "",
    dryRun: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg === "--paket" && argv[i + 1]) {
      opts.paket = argv[++i];
    } else if (arg === "--jumlah" && argv[i + 1]) {
      opts.jumlah = Number(argv[++i]);
    } else if (arg === "--awalan" && argv[i + 1]) {
      opts.awalan = argv[++i];
    } else if (arg === "--sumber" && argv[i + 1]) {
      opts.sumber = argv[++i];
    } else if (arg === "--partner" && argv[i + 1]) {
      opts.partner = argv[++i];
    } else if (arg === "--help" || arg === "-h") {
      console.log(
        "Penggunaan: node scripts/generate_codes.mjs --paket <sekali_cek|strategi|barengan|promo> [--jumlah 1] [--awalan P-] [--sumber admin] [--partner \"Nama Mitra\"] [--dry-run]"
      );
      process.exit(0);
    }
  }

  return opts;
}

function generateCode(prefix, len = 10) {
  const bytes = randomBytes(len);
  let out = prefix;
  for (let i = 0; i < len; i++) {
    out += CROCKFORD[bytes[i] & 31];
  }
  return out;
}

function hashCode(rawCode) {
  return createHash("sha256")
    .update(rawCode.trim().toUpperCase())
    .digest("hex");
}

async function storeInUpstash(url, token, entries) {
  const commands = entries.map(({ hash, meta }) => [
    "SET",
    `lolosptn:code:${hash}`,
    JSON.stringify(meta),
  ]);

  const res = await fetch(`${url.replace(/\/+$/, "")}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
  });

  if (!res.ok) {
    throw new Error(`Upstash HTTP ${res.status}: ${await res.text()}`);
  }
  const body = await res.json();
  for (const item of body) {
    if (item.error) {
      throw new Error(`Upstash error: ${item.error}`);
    }
  }
}

async function main() {
  loadEnvLocal();
  const opts = parseArgs(process.argv.slice(2));
  const pkg = PACKAGES[opts.paket];

  if (!pkg) {
    console.error(
      `Paket tidak dikenal: '${opts.paket}'. Pilihan: ${Object.keys(PACKAGES).join(", ")}`
    );
    process.exit(1);
  }
  if (!Number.isInteger(opts.jumlah) || opts.jumlah <= 0) {
    console.error("--jumlah harus bilangan bulat positif.");
    process.exit(1);
  }

  const prefix = opts.awalan ? opts.awalan.toUpperCase() : pkg.prefix;
  const totalCodes = opts.jumlah * pkg.codesPerUnit;
  const now = Date.now();

  const generated = [];
  for (let i = 0; i < totalCodes; i++) {
    const code = generateCode(prefix, 10);
    const hash = hashCode(code);
    generated.push({
      code,
      hash,
      meta: {
        paket: opts.paket,
        dibuat: now,
        jatahAi: pkg.jatahAi,
        durasiHari: pkg.durasiHari,
        lockArrangement: pkg.lockArrangement,
        sumber: opts.sumber,
        partnerLabel: opts.partner || null,
      },
    });
  }

  if (!opts.dryRun) {
    const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
    const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
    if (!url || !token) {
      console.error(
        "UPSTASH_REDIS_REST_URL dan UPSTASH_REDIS_REST_TOKEN wajib diisi (atau gunakan --dry-run untuk uji)."
      );
      process.exit(1);
    }
    await storeInUpstash(url, token, generated);
  }

  console.log(
    `[OK] ${generated.length} kode (${opts.paket}, jatah AI ${pkg.jatahAi}x, masa aktif ${pkg.durasiHari} hari, lock=${pkg.lockArrangement}${opts.dryRun ? ", DRY-RUN" : ""}):`
  );
  for (const item of generated) {
    console.log(item.code);
  }
}

main().catch((err) => {
  console.error("[ERROR]", err instanceof Error ? err.message : err);
  process.exit(1);
});
