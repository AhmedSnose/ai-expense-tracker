#!/usr/bin/env node
// ---------------------------------------------------------------------------
// Convert a Supabase `--data-only` SQL dump into src/data/seed.json, which the
// app imports into local SQLite on first launch (see src/services/database.ts).
//
// Usage:
//   1) Export data-only from your project (schema already lives in the app):
//        supabase db dump --db-url "<SESSION_POOLER_URI>" -f supabase-data.sql --data-only
//      (Get the URI from Dashboard → Project Settings → Database → Connection
//       string → Session pooler. It includes your DB password.)
//   2) node scripts/import-supabase-dump.mjs supabase-data.sql
//   3) Launch the app once against a fresh DB — the rows load automatically.
//
// Only public.profiles / accounts / categories / transactions are imported.
// All user_id / created_by values are dropped; the app owns every row as the
// single local user.
// ---------------------------------------------------------------------------

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const inputPath = resolve(process.cwd(), process.argv[2] ?? "supabase-data.sql");
const outputPath = resolve(__dirname, "../src/data/seed.json");

const WANTED = new Set(["profiles", "accounts", "categories", "transactions"]);

function decodeField(v) {
  if (v === "\\N") return null;
  return v.replace(/\\(.)/g, (_, c) => {
    switch (c) {
      case "t": return "\t";
      case "n": return "\n";
      case "r": return "\r";
      case "\\": return "\\";
      default: return c;
    }
  });
}

/** Parse all `COPY public.<table> (...) FROM stdin;` blocks into row objects. */
function parseCopyBlocks(sql) {
  const lines = sql.split(/\r?\n/);
  const tables = {};
  const copyRe = /^COPY\s+(?:public\.)?"?(\w+)"?\s*\(([^)]+)\)\s+FROM\s+stdin;/i;

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(copyRe);
    if (!m) continue;
    const table = m[1];
    const cols = m[2].split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const rows = [];
    i++;
    for (; i < lines.length && lines[i] !== "\\."; i++) {
      const fields = lines[i].split("\t");
      const row = {};
      cols.forEach((col, idx) => (row[col] = decodeField(fields[idx])));
      rows.push(row);
    }
    if (WANTED.has(table)) tables[table] = rows;
  }
  return tables;
}

const num = (v) => (v == null ? null : Number(v));
const bool = (v) => v === "t" || v === "true" || v === true;

const sql = readFileSync(inputPath, "utf8");
const t = parseCopyBlocks(sql);

const profileRow = (t.profiles ?? [])[0] ?? null;
const seed = {
  profile: profileRow
    ? {
        display_name: profileRow.display_name ?? "You",
        language: profileRow.language ?? "en",
        default_currency: profileRow.default_currency ?? "EGP",
        gemini_api_key: profileRow.gemini_api_key ?? null,
      }
    : null,
  accounts: (t.accounts ?? []).map((a) => ({
    id: a.id,
    name: a.name,
    type: a.type,
    currency: a.currency ?? "EGP",
    initial_balance: num(a.initial_balance) ?? 0,
    icon: a.icon ?? null,
    color: a.color ?? null,
    archived: bool(a.archived),
    created_at: a.created_at ?? null,
    updated_at: a.updated_at ?? null,
  })),
  categories: (t.categories ?? []).map((c) => ({
    id: c.id,
    parent_id: c.parent_id ?? null,
    name: c.name,
    i18n_key: c.i18n_key ?? null,
    type: c.type,
    icon: c.icon ?? null,
    color: c.color ?? null,
    archived: bool(c.archived),
    created_at: c.created_at ?? null,
    updated_at: c.updated_at ?? null,
  })),
  transactions: (t.transactions ?? []).map((x) => ({
    id: x.id,
    account_id: x.account_id,
    transfer_account_id: x.transfer_account_id ?? null,
    category_id: x.category_id ?? null,
    type: x.type,
    amount: num(x.amount),
    currency: x.currency ?? "EGP",
    occurred_at: x.occurred_at ?? null,
    note: x.note ?? null,
    source: x.source ?? "manual",
    created_at: x.created_at ?? null,
    updated_at: x.updated_at ?? null,
  })),
};

writeFileSync(outputPath, JSON.stringify(seed, null, 2) + "\n");

console.log(`Wrote ${outputPath}`);
console.log(
  `  profile:      ${seed.profile ? "1" : "0"}\n` +
    `  accounts:     ${seed.accounts.length}\n` +
    `  categories:   ${seed.categories.length}\n` +
    `  transactions: ${seed.transactions.length}`
);
if (
  !seed.profile &&
  !seed.accounts.length &&
  !seed.categories.length &&
  !seed.transactions.length
) {
  console.warn(
    "\n⚠  No matching COPY blocks found. Make sure the dump was created with" +
      " `--data-only` and contains public.profiles/accounts/categories/transactions."
  );
}
