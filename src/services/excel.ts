import { Platform } from "react-native";
import * as XLSX from "xlsx";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as DocumentPicker from "expo-document-picker";

import {
  createCategory,
  createTransaction,
  fetchAccounts,
  fetchAllTransactions,
  fetchCategories,
} from "@/services/db";
import { dayKey } from "@/lib/format";
import type { Account, Category, TransactionType } from "@/types/db";

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const HEADER = [
  "Date",
  "Type",
  "Amount",
  "Currency",
  "Category",
  "Account",
  "Note",
] as const;

type SheetRow = Record<string, unknown>;

// --- helpers ---------------------------------------------------------------

function categoryNameFor(
  categoryId: string | null,
  byId: Map<string, Category>
): string {
  if (!categoryId) return "";
  return byId.get(categoryId)?.name ?? "";
}

/** Lowercase a row's header keys so lookups are case-insensitive. */
function normalizeKeys(row: SheetRow): SheetRow {
  const out: SheetRow = {};
  for (const k of Object.keys(row)) out[k.trim().toLowerCase()] = row[k];
  return out;
}

/** Build a timezone-safe ISO timestamp (local noon) from a sheet date cell. */
function toOccurredIso(value: unknown): string {
  let y: number;
  let m: number;
  let d: number;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    y = value.getFullYear();
    m = value.getMonth();
    d = value.getDate();
  } else {
    const s = String(value ?? "").trim();
    const match = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      y = Number(match[1]);
      m = Number(match[2]) - 1;
      d = Number(match[3]);
    } else {
      const parsed = new Date(s);
      const base = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
      y = base.getFullYear();
      m = base.getMonth();
      d = base.getDate();
    }
  }
  return new Date(y, m, d, 12, 0, 0).toISOString();
}

function dedupeKey(
  amount: number,
  day: string,
  categoryName: string,
  note: string
): string {
  return `${amount}|${day}|${categoryName.trim().toLowerCase()}|${note
    .trim()
    .toLowerCase()}`;
}

// --- export ----------------------------------------------------------------

export async function exportTransactionsXlsx(): Promise<{ count: number }> {
  const [transactions, accounts, categories] = await Promise.all([
    fetchAllTransactions(),
    fetchAccounts(),
    fetchCategories(),
  ]);

  if (transactions.length === 0) return { count: 0 };

  const accountById = new Map<string, Account>(accounts.map((a) => [a.id, a]));
  const categoryById = new Map<string, Category>(
    categories.map((c) => [c.id, c])
  );

  const rows = transactions.map((tx) => ({
    Date: dayKey(tx.occurred_at),
    Type: tx.type,
    Amount: tx.amount,
    Currency: tx.currency,
    Category: categoryNameFor(tx.category_id, categoryById),
    Account: accountById.get(tx.account_id)?.name ?? "",
    Note: tx.note ?? "",
  }));

  const ws = XLSX.utils.json_to_sheet(rows, { header: [...HEADER] });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Transactions");

  const filename = `transactions-${new Date().toISOString().slice(0, 10)}.xlsx`;

  if (Platform.OS === "web") {
    const out = XLSX.write(wb, { type: "array", bookType: "xlsx" });
    const blob = new Blob([out], { type: XLSX_MIME });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } else {
    const b64 = XLSX.write(wb, { type: "base64", bookType: "xlsx" });
    const uri = FileSystem.cacheDirectory + filename;
    await FileSystem.writeAsStringAsync(uri, b64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: XLSX_MIME,
        dialogTitle: "Export transactions",
        UTI: "org.openxmlformats.spreadsheetml.sheet",
      });
    }
  }

  return { count: rows.length };
}

// --- import ----------------------------------------------------------------

/** Pick a workbook on web via a hidden file input; resolves null if canceled. */
function readWorkbookWeb(): Promise<XLSX.WorkBook | null> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const done = (
      fn: () => void,
      cleanup: () => void = () => {}
    ) => {
      if (settled) return;
      settled = true;
      window.removeEventListener("focus", onFocus);
      cleanup();
      fn();
    };

    const input = document.createElement("input");
    input.type = "file";
    input.accept = `.xlsx,${XLSX_MIME}`;
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        done(() => resolve(null));
        return;
      }
      const reader = new FileReader();
      reader.onload = () =>
        done(() => {
          try {
            const data = new Uint8Array(reader.result as ArrayBuffer);
            resolve(XLSX.read(data, { type: "array", cellDates: true }));
          } catch (e) {
            reject(e);
          }
        });
      reader.onerror = () => done(() => reject(reader.error));
      reader.readAsArrayBuffer(file);
    };

    // Detect a dismissed dialog: the window regains focus but no file was picked.
    const onFocus = () => {
      setTimeout(() => {
        if (!input.files || input.files.length === 0) {
          done(() => resolve(null));
        }
      }, 500);
    };
    window.addEventListener("focus", onFocus);

    input.click();
  });
}

async function readWorkbookNative(): Promise<XLSX.WorkBook | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: XLSX_MIME,
    copyToCacheDirectory: true,
  });
  if (res.canceled) return null;
  const asset = res.assets[0];
  const b64 = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return XLSX.read(b64, { type: "base64", cellDates: true });
}

export async function importTransactionsXlsx(): Promise<{
  added: number;
  skipped: number;
} | null> {
  const wb =
    Platform.OS === "web"
      ? await readWorkbookWeb()
      : await readWorkbookNative();
  if (!wb) return null;

  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) return { added: 0, skipped: 0 };
  const rawRows = XLSX.utils.sheet_to_json<SheetRow>(ws, { defval: "" });
  if (rawRows.length === 0) return { added: 0, skipped: 0 };

  const [accounts, categories, existing] = await Promise.all([
    fetchAccounts(),
    fetchCategories(),
    fetchAllTransactions(),
  ]);

  if (accounts.length === 0) throw new Error("NO_ACCOUNTS");

  const defaultAccount = accounts[0];
  const accountByName = new Map<string, Account>(
    accounts.map((a) => [a.name.trim().toLowerCase(), a])
  );
  const categoryById = new Map<string, Category>(
    categories.map((c) => [c.id, c])
  );
  const categoryByName = new Map<string, Category>(
    categories.map((c) => [`${c.type}|${c.name.trim().toLowerCase()}`, c])
  );

  const existingKeys = new Set<string>();
  for (const tx of existing) {
    existingKeys.add(
      dedupeKey(
        Number(tx.amount),
        dayKey(tx.occurred_at),
        categoryNameFor(tx.category_id, categoryById),
        tx.note ?? ""
      )
    );
  }

  let added = 0;
  let skipped = 0;

  for (const raw of rawRows) {
    const row = normalizeKeys(raw);

    const amount = Number(String(row["amount"] ?? "").replace(/,/g, ""));
    if (!Number.isFinite(amount) || amount <= 0) {
      skipped++;
      continue;
    }

    const type: TransactionType = String(row["type"] ?? "")
      .trim()
      .toLowerCase()
      .startsWith("inc")
      ? "income"
      : "expense";

    const occurredAt = toOccurredIso(row["date"]);
    const day = dayKey(occurredAt);
    const note = String(row["note"] ?? "").trim();

    const accountName = String(row["account"] ?? "").trim();
    const account =
      accountByName.get(accountName.toLowerCase()) ?? defaultAccount;

    const currency =
      String(row["currency"] ?? "").trim() || account.currency || "EGP";

    const rawCategory = String(row["category"] ?? "").trim();
    let categoryId: string | null = null;
    let categoryName = "";
    if (rawCategory) {
      const catKey = `${type}|${rawCategory.toLowerCase()}`;
      let cat = categoryByName.get(catKey);
      if (!cat) {
        cat = await createCategory({
          name: rawCategory,
          type: type as Category["type"],
          icon: null,
          color: null,
        });
        categoryByName.set(catKey, cat);
        categoryById.set(cat.id, cat);
      }
      categoryId = cat.id;
      categoryName = cat.name;
    }

    const key = dedupeKey(amount, day, categoryName, note);
    if (existingKeys.has(key)) {
      skipped++;
      continue;
    }

    await createTransaction({
      type,
      amount,
      currency,
      account_id: account.id,
      category_id: categoryId,
      note: note || null,
      occurred_at: occurredAt,
      source: "manual",
    });
    existingKeys.add(key);
    added++;
  }

  return { added, skipped };
}
