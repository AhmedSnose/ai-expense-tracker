import { DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES } from "@/data/defaults";
import {
  getDb,
  LOCAL_PROFILE_ID,
  LOCAL_USER_ID,
  newId,
} from "@/services/database";
import type {
  Account,
  Category,
  CategoryType,
  NewTransaction,
  Profile,
  Transaction,
} from "@/types/db";

export type NewCategory = {
  name: string;
  type: CategoryType;
  icon: string | null;
  color: string | null;
};

function nowIso(): string {
  return new Date().toISOString();
}

// --- Row → typed model mappers ---------------------------------------------
// SQLite has no boolean type; `archived` is stored as 0/1.

type AccountRow = Omit<Account, "archived"> & { archived: number };
type CategoryRow = Omit<Category, "archived"> & { archived: number };

function mapAccount(r: AccountRow): Account {
  return { ...r, archived: !!r.archived };
}

function mapCategory(r: CategoryRow): Category {
  return { ...r, archived: !!r.archived };
}

// --- Profile ---------------------------------------------------------------

export async function fetchProfile(): Promise<Profile> {
  const db = await getDb();
  const row = await db.getFirstAsync<Profile>(
    "SELECT id, display_name, language, default_currency, gemini_api_key FROM profiles WHERE id = ?",
    [LOCAL_PROFILE_ID]
  );
  if (!row) throw new Error("Local profile row is missing");
  return row;
}

export async function updateGeminiKey(key: string | null): Promise<void> {
  const trimmed = key?.trim() || null;
  const db = await getDb();
  await db.runAsync(
    "UPDATE profiles SET gemini_api_key = ?, updated_at = ? WHERE id = ?",
    [trimmed, nowIso(), LOCAL_PROFILE_ID]
  );
}

// --- Accounts --------------------------------------------------------------

export async function fetchAccounts(): Promise<Account[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<AccountRow>(
    `SELECT id, user_id, name, type, currency, initial_balance, icon, color, archived
     FROM accounts
     WHERE user_id = ? AND archived = 0
     ORDER BY created_at ASC`,
    [LOCAL_USER_ID]
  );
  return rows.map(mapAccount);
}

// --- Categories ------------------------------------------------------------

export async function fetchCategories(): Promise<Category[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<CategoryRow>(
    `SELECT id, user_id, parent_id, name, i18n_key, type, icon, color, archived
     FROM categories
     WHERE user_id = ? AND archived = 0
     ORDER BY created_at ASC`,
    [LOCAL_USER_ID]
  );
  return rows.map(mapCategory);
}

export async function createCategory(input: NewCategory): Promise<Category> {
  const db = await getDb();
  const id = newId();
  const ts = nowIso();
  await db.runAsync(
    `INSERT INTO categories (id, user_id, parent_id, name, i18n_key, type, icon, color, archived, created_at, updated_at)
     VALUES (?, ?, NULL, ?, NULL, ?, ?, ?, 0, ?, ?)`,
    [id, LOCAL_USER_ID, input.name, input.type, input.icon, input.color, ts, ts]
  );
  return {
    id,
    user_id: LOCAL_USER_ID,
    parent_id: null,
    name: input.name,
    i18n_key: null,
    type: input.type,
    icon: input.icon,
    color: input.color,
    archived: false,
  };
}

// --- Transactions ----------------------------------------------------------

export async function fetchTransactions(): Promise<Transaction[]> {
  const db = await getDb();
  return db.getAllAsync<Transaction>(
    `SELECT id, user_id, account_id, transfer_account_id, category_id, type,
            amount, currency, occurred_at, note, source, created_by, created_at
     FROM transactions
     WHERE user_id = ?
     ORDER BY occurred_at DESC
     LIMIT 200`,
    [LOCAL_USER_ID]
  );
}

/** Like fetchTransactions but returns every row (no LIMIT). Used for export. */
export async function fetchAllTransactions(): Promise<Transaction[]> {
  const db = await getDb();
  return db.getAllAsync<Transaction>(
    `SELECT id, user_id, account_id, transfer_account_id, category_id, type,
            amount, currency, occurred_at, note, source, created_by, created_at
     FROM transactions
     WHERE user_id = ?
     ORDER BY occurred_at DESC`,
    [LOCAL_USER_ID]
  );
}

export async function createTransaction(
  input: NewTransaction
): Promise<Transaction> {
  const db = await getDb();
  const id = newId();
  const ts = nowIso();
  const row: Transaction = {
    id,
    user_id: LOCAL_USER_ID,
    account_id: input.account_id,
    transfer_account_id: input.transfer_account_id ?? null,
    category_id: input.category_id ?? null,
    type: input.type,
    amount: input.amount,
    currency: input.currency,
    occurred_at: input.occurred_at ?? ts,
    note: input.note ?? null,
    source: input.source ?? "manual",
    created_by: LOCAL_USER_ID,
    created_at: ts,
  };
  await db.runAsync(
    `INSERT INTO transactions
       (id, user_id, account_id, transfer_account_id, category_id, type, amount,
        currency, occurred_at, note, source, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      row.id,
      row.user_id,
      row.account_id,
      row.transfer_account_id,
      row.category_id,
      row.type,
      row.amount,
      row.currency,
      row.occurred_at,
      row.note,
      row.source,
      row.created_by,
      row.created_at,
      ts,
    ]
  );
  return row;
}

export type TransactionPatch = Partial<
  Pick<
    Transaction,
    | "type"
    | "amount"
    | "currency"
    | "account_id"
    | "category_id"
    | "note"
    | "occurred_at"
  >
>;

const PATCHABLE_COLUMNS: (keyof TransactionPatch)[] = [
  "type",
  "amount",
  "currency",
  "account_id",
  "category_id",
  "note",
  "occurred_at",
];

export async function updateTransaction(
  id: string,
  patch: TransactionPatch
): Promise<Transaction> {
  const db = await getDb();
  const cols = PATCHABLE_COLUMNS.filter((k) => k in patch);
  if (cols.length > 0) {
    const setClause = cols.map((c) => `${c} = ?`).join(", ");
    const values = cols.map((c) => patch[c] as string | number | null);
    await db.runAsync(
      `UPDATE transactions SET ${setClause}, updated_at = ? WHERE id = ?`,
      [...values, nowIso(), id]
    );
  }
  const updated = await db.getFirstAsync<Transaction>(
    `SELECT id, user_id, account_id, transfer_account_id, category_id, type,
            amount, currency, occurred_at, note, source, created_by, created_at
     FROM transactions WHERE id = ?`,
    [id]
  );
  if (!updated) throw new Error("Transaction not found");
  return updated;
}

export async function deleteTransaction(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync("DELETE FROM transactions WHERE id = ?", [id]);
}

// --- Seeding ---------------------------------------------------------------

export async function seedDefaultsIfEmpty(
  defaultCurrency: string
): Promise<void> {
  const db = await getDb();
  const [accounts, categories] = await Promise.all([
    fetchAccounts(),
    fetchCategories(),
  ]);

  await db.withTransactionAsync(async () => {
    if (accounts.length === 0) {
      for (const a of DEFAULT_ACCOUNTS) {
        const ts = nowIso();
        await db.runAsync(
          `INSERT INTO accounts (id, user_id, name, type, currency, initial_balance, icon, color, archived, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
          [
            newId(),
            LOCAL_USER_ID,
            a.name,
            a.type,
            defaultCurrency,
            a.initial_balance,
            a.icon,
            a.color,
            ts,
            ts,
          ]
        );
      }
    }

    if (categories.length === 0) {
      for (const c of DEFAULT_CATEGORIES) {
        const ts = nowIso();
        await db.runAsync(
          `INSERT INTO categories (id, user_id, parent_id, name, i18n_key, type, icon, color, archived, created_at, updated_at)
           VALUES (?, ?, NULL, ?, ?, ?, ?, ?, 0, ?, ?)`,
          [
            newId(),
            LOCAL_USER_ID,
            c.i18n_key,
            c.i18n_key,
            c.type,
            c.icon,
            c.color,
            ts,
            ts,
          ]
        );
      }
    }
  });
}
