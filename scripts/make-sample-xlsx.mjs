#!/usr/bin/env node
// ---------------------------------------------------------------------------
// Generate a realistic sample .xlsx in the EXACT format the app's importer
// expects, so you can test Settings → Import from Excel without needing real
// Supabase data.
//
//   Date | Type | Amount | Currency | Category | Account | Note
//
// Most rows use the app's seeded category names ("category.food", …) and the
// default "Cash" account, so they map onto existing categories/accounts. One
// row uses a new category ("Coffee") to exercise the auto-create path.
//
// Usage:
//   node scripts/make-sample-xlsx.mjs [output.xlsx]
//
// Tips:
//   • Import the same file twice → the 2nd import should skip everything
//     (dedupe on amount + date + category + note).
//   • Dates span a few months so the Day/Month/Year period picker is testable.
// ---------------------------------------------------------------------------

import { resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx");

const CUR = "EGP";
const ACC = "Cash";

/** [Date, Type, Amount, Category, Note] — Currency/Account filled below. */
const DATA = [
  ["2026-07-18", "expense", 55, "category.food", "Lunch out"],
  ["2026-07-18", "expense", 30, "Coffee", "Latte"],
  ["2026-07-17", "expense", 240, "category.groceries", "Weekly shop"],
  ["2026-07-15", "expense", 80, "category.transport", "Uber"],
  ["2026-07-12", "expense", 650, "category.bills", "Electricity"],
  ["2026-07-10", "income", 15000, "category.salary", "July salary"],
  ["2026-07-05", "expense", 420, "category.shopping", "T-shirt"],
  ["2026-07-03", "expense", 120, "category.entertainment", "Cinema"],
  ["2026-06-28", "expense", 200, "category.health", "Pharmacy"],
  ["2026-06-25", "income", 500, "category.gift", "Birthday"],
  ["2026-06-20", "expense", 4500, "category.rent", "June rent"],
  ["2026-06-18", "expense", 75, "category.food", "Shawarma"],
  ["2026-06-14", "expense", 60, "category.transport", "Metro card"],
  ["2026-06-10", "income", 15000, "category.salary", "June salary"],
  ["2026-06-06", "expense", 900, "category.education", "Online course"],
  ["2026-05-30", "expense", 150, "category.groceries", "Snacks"],
  ["2026-05-22", "expense", 45, "Coffee", "Cappuccino"],
  ["2026-05-15", "income", 15000, "category.salary", "May salary"],
];

const rows = DATA.map(([Date, Type, Amount, Category, Note]) => ({
  Date,
  Type,
  Amount,
  Currency: CUR,
  Category,
  Account: ACC,
  Note,
}));

const ws = XLSX.utils.json_to_sheet(rows, {
  header: ["Date", "Type", "Amount", "Currency", "Category", "Account", "Note"],
});
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, "Transactions");

const outPath = resolve(process.cwd(), process.argv[2] ?? "sample-transactions.xlsx");
XLSX.writeFile(wb, outPath);

console.log(`✓ Wrote ${outPath} (${rows.length} transactions)`);
