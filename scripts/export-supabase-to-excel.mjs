#!/usr/bin/env node
// ---------------------------------------------------------------------------
// Pull accounts / categories / transactions straight from the remote Supabase
// project (via the PostgREST API using the credentials in .env) and write an
// .xlsx file in the EXACT column format the app's importer expects:
//
//   Date | Type | Amount | Currency | Category | Account | Note
//
// so you can test Settings → Import from Excel (and re-export).
//
// Usage:
//   node scripts/export-supabase-to-excel.mjs [output.xlsx]
//
// Reads from .env (no extra deps). Recognized keys:
//   URL:  SUPABASE_URL | NEXT_PUBLIC_SUPABASE_URL | EXPO_PUBLIC_SUPABASE_URL
//   KEY:  SUPABASE_SERVICE_ROLE_KEY  (preferred — bypasses RLS)
//         | SUPABASE_KEY | NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
//         | NEXT_PUBLIC_SUPABASE_ANON_KEY | EXPO_PUBLIC_SUPABASE_ANON_KEY
// ---------------------------------------------------------------------------

import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx");

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "..");

// --- load .env -------------------------------------------------------------

function loadEnv() {
  const envPath = resolve(repoRoot, ".env");
  const out = {};
  if (!existsSync(envPath)) return out;
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([\w.]+)\s*=\s*(.*)\s*$/);
    if (!m || line.trim().startsWith("#")) continue;
    let val = m[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[m[1]] = val;
  }
  return out;
}

const env = { ...loadEnv(), ...process.env };

const URL_KEYS = [
  "SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "EXPO_PUBLIC_SUPABASE_URL",
];
const KEY_KEYS = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "EXPO_PUBLIC_SUPABASE_ANON_KEY",
];

const pick = (keys) => keys.map((k) => env[k]).find(Boolean);
const SUPABASE_URL = (pick(URL_KEYS) || "").replace(/\/+$/, "");
const SUPABASE_KEY = pick(KEY_KEYS);

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error(
    "✖ Missing Supabase URL or key in .env.\n" +
      `  URL keys checked: ${URL_KEYS.join(", ")}\n` +
      `  Key keys checked: ${KEY_KEYS.join(", ")}`
  );
  process.exit(1);
}

// --- PostgREST fetch (paginated) -------------------------------------------

async function fetchAll(table, select = "*") {
  const pageSize = 1000;
  let from = 0;
  const rows = [];
  for (;;) {
    const to = from + pageSize - 1;
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/${table}?select=${encodeURIComponent(select)}`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          Range: `${from}-${to}`,
          "Range-Unit": "items",
        },
      }
    );
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(
        `GET ${table} failed: ${res.status} ${res.statusText} ${body}`
      );
    }
    const batch = await res.json();
    rows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

// --- main ------------------------------------------------------------------

const outPath = resolve(
  process.cwd(),
  process.argv[2] ?? "supabase-transactions.xlsx"
);

try {
  console.log(`→ Reading from ${SUPABASE_URL} …`);
  const [accounts, categories, transactions] = await Promise.all([
    fetchAll("accounts", "id,name,currency"),
    fetchAll("categories", "id,name,type"),
    fetchAll(
      "transactions",
      "id,account_id,category_id,type,amount,currency,occurred_at,note"
    ),
  ]);

  const accountName = new Map(accounts.map((a) => [a.id, a.name]));
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));

  transactions.sort((a, b) =>
    String(b.occurred_at).localeCompare(String(a.occurred_at))
  );

  const rows = transactions.map((tx) => ({
    Date: (tx.occurred_at ?? "").slice(0, 10),
    Type: tx.type,
    Amount: tx.amount == null ? "" : Number(tx.amount),
    Currency: tx.currency ?? "EGP",
    Category: tx.category_id ? categoryName.get(tx.category_id) ?? "" : "",
    Account: accountName.get(tx.account_id) ?? "",
    Note: tx.note ?? "",
  }));

  const ws = XLSX.utils.json_to_sheet(rows, {
    header: ["Date", "Type", "Amount", "Currency", "Category", "Account", "Note"],
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Transactions");
  XLSX.writeFile(wb, outPath);

  console.log(
    `✓ Wrote ${outPath}\n` +
      `  accounts:     ${accounts.length}\n` +
      `  categories:   ${categories.length}\n` +
      `  transactions: ${rows.length}`
  );
  if (rows.length === 0) {
    console.warn(
      "\n⚠  No transactions returned. If the project still has data, the anon/" +
        "publishable key is likely blocked by RLS — add a SUPABASE_SERVICE_ROLE_KEY " +
        "to .env (Dashboard → Project Settings → API) and re-run."
    );
  }
} catch (err) {
  console.error(`✖ ${err.message}`);
  process.exit(1);
}
