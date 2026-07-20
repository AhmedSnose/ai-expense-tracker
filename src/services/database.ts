import * as SQLite from "expo-sqlite";

import seed from "@/data/seed.json";

// ---------------------------------------------------------------------------
// Local-first SQLite database.
//
// Replaces the former Supabase backend. The app is now single-user and fully
// offline: there is exactly one implicit local user. We keep the `user_id`
// columns (mirroring the old Postgres schema) so a future sync layer stays
// possible, but every row is owned by LOCAL_USER_ID.
// ---------------------------------------------------------------------------

export const DB_NAME = "expense.db";

/** The single implicit owner of all local rows (was auth.users(id)). */
export const LOCAL_USER_ID = "local-user";

/** The one profile row's id === the local user id. */
export const LOCAL_PROFILE_ID = LOCAL_USER_ID;

const DATABASE_VERSION = 1;

function nowIso(): string {
  return new Date().toISOString();
}

/**
 * RFC4122-ish v4 id. Not cryptographically strong, but ids only need to be
 * unique within one device's SQLite file, so Math.random is sufficient here.
 */
export function newId(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version"
  );
  let version = row?.user_version ?? 0;

  if (version === 0) {
    await db.execAsync(`
      PRAGMA journal_mode = 'wal';
      PRAGMA foreign_keys = ON;

      CREATE TABLE profiles (
        id              TEXT PRIMARY KEY NOT NULL,
        display_name    TEXT,
        language        TEXT NOT NULL DEFAULT 'en',
        default_currency TEXT NOT NULL DEFAULT 'EGP',
        gemini_api_key  TEXT,
        created_at      TEXT NOT NULL,
        updated_at      TEXT NOT NULL
      );

      CREATE TABLE accounts (
        id              TEXT PRIMARY KEY NOT NULL,
        user_id         TEXT NOT NULL,
        name            TEXT NOT NULL,
        type            TEXT NOT NULL,
        currency        TEXT NOT NULL DEFAULT 'EGP',
        initial_balance REAL NOT NULL DEFAULT 0,
        icon            TEXT,
        color           TEXT,
        archived        INTEGER NOT NULL DEFAULT 0,
        created_at      TEXT NOT NULL,
        updated_at      TEXT NOT NULL
      );

      CREATE TABLE categories (
        id          TEXT PRIMARY KEY NOT NULL,
        user_id     TEXT NOT NULL,
        parent_id   TEXT REFERENCES categories(id) ON DELETE SET NULL,
        name        TEXT NOT NULL,
        i18n_key    TEXT,
        type        TEXT NOT NULL,
        icon        TEXT,
        color       TEXT,
        archived    INTEGER NOT NULL DEFAULT 0,
        created_at  TEXT NOT NULL,
        updated_at  TEXT NOT NULL
      );

      CREATE TABLE transactions (
        id                  TEXT PRIMARY KEY NOT NULL,
        user_id             TEXT NOT NULL,
        account_id          TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
        transfer_account_id TEXT REFERENCES accounts(id) ON DELETE RESTRICT,
        category_id         TEXT REFERENCES categories(id) ON DELETE SET NULL,
        type                TEXT NOT NULL,
        amount              REAL NOT NULL,
        currency            TEXT NOT NULL DEFAULT 'EGP',
        occurred_at         TEXT NOT NULL,
        note                TEXT,
        source              TEXT NOT NULL DEFAULT 'manual',
        created_by          TEXT NOT NULL,
        created_at          TEXT NOT NULL,
        updated_at          TEXT NOT NULL
      );

      CREATE INDEX accounts_user_idx ON accounts(user_id) WHERE archived = 0;
      CREATE INDEX categories_user_idx ON categories(user_id) WHERE archived = 0;
      CREATE INDEX categories_parent_idx ON categories(parent_id);
      CREATE INDEX transactions_user_date_idx ON transactions(user_id, occurred_at DESC);
      CREATE INDEX transactions_account_idx ON transactions(account_id);
      CREATE INDEX transactions_category_idx ON transactions(category_id);
    `);
    version = 1;
  }

  // Future schema bumps go here: `if (version === 1) { ...; version = 2; }`

  // Ensure the single local profile row always exists.
  const ts = nowIso();
  await db.runAsync(
    `INSERT INTO profiles (id, display_name, language, default_currency, created_at, updated_at)
     VALUES (?, ?, 'en', 'EGP', ?, ?)
     ON CONFLICT(id) DO NOTHING`,
    [LOCAL_PROFILE_ID, "You", ts, ts]
  );

  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}

// ---------------------------------------------------------------------------
// One-time import of data exported from the old Supabase project.
//
// `src/data/seed.json` ships empty. To load your real data, run:
//   scripts/import-supabase-dump.mjs <supabase-data.sql>
// which fills seed.json. On the first launch against an empty DB, the rows are
// imported and every user_id / created_by is rewritten to LOCAL_USER_ID.
// ---------------------------------------------------------------------------

type SeedRow = Record<string, string | number | boolean | null>;
type SeedFile = {
  profile: SeedRow | null;
  accounts: SeedRow[];
  categories: SeedRow[];
  transactions: SeedRow[];
};

function toInt01(v: unknown): number {
  return v === true || v === 1 || v === "1" || v === "t" ? 1 : 0;
}

async function importSeedIfEmpty(db: SQLite.SQLiteDatabase): Promise<void> {
  const data = seed as SeedFile;
  const hasSeed =
    data.accounts.length > 0 ||
    data.categories.length > 0 ||
    data.transactions.length > 0;
  if (!hasSeed) return;

  const counts = await db.getFirstAsync<{ n: number }>(
    `SELECT
       (SELECT COUNT(*) FROM accounts) +
       (SELECT COUNT(*) FROM categories) +
       (SELECT COUNT(*) FROM transactions) AS n`
  );
  if ((counts?.n ?? 0) > 0) return; // DB already has data — never overwrite.

  const ts = nowIso();
  // FK targets (parent categories, accounts) may be inserted after their
  // referrers; defer enforcement for the bulk load. PRAGMA must be outside a tx.
  await db.execAsync("PRAGMA foreign_keys = OFF");
  try {
    await db.withTransactionAsync(async () => {
      if (data.profile) {
        const p = data.profile;
        await db.runAsync(
          `UPDATE profiles SET display_name = ?, language = ?, default_currency = ?, gemini_api_key = ?, updated_at = ?
           WHERE id = ?`,
          [
            (p.display_name as string) ?? "You",
            (p.language as string) ?? "en",
            (p.default_currency as string) ?? "EGP",
            (p.gemini_api_key as string) ?? null,
            ts,
            LOCAL_PROFILE_ID,
          ]
        );
      }

      for (const a of data.accounts) {
        await db.runAsync(
          `INSERT INTO accounts (id, user_id, name, type, currency, initial_balance, icon, color, archived, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            a.id as string,
            LOCAL_USER_ID,
            a.name as string,
            a.type as string,
            (a.currency as string) ?? "EGP",
            (a.initial_balance as number) ?? 0,
            (a.icon as string) ?? null,
            (a.color as string) ?? null,
            toInt01(a.archived),
            (a.created_at as string) ?? ts,
            (a.updated_at as string) ?? ts,
          ]
        );
      }

      for (const c of data.categories) {
        await db.runAsync(
          `INSERT INTO categories (id, user_id, parent_id, name, i18n_key, type, icon, color, archived, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            c.id as string,
            LOCAL_USER_ID,
            (c.parent_id as string) ?? null,
            c.name as string,
            (c.i18n_key as string) ?? null,
            c.type as string,
            (c.icon as string) ?? null,
            (c.color as string) ?? null,
            toInt01(c.archived),
            (c.created_at as string) ?? ts,
            (c.updated_at as string) ?? ts,
          ]
        );
      }

      for (const t of data.transactions) {
        await db.runAsync(
          `INSERT INTO transactions
             (id, user_id, account_id, transfer_account_id, category_id, type, amount,
              currency, occurred_at, note, source, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            t.id as string,
            LOCAL_USER_ID,
            t.account_id as string,
            (t.transfer_account_id as string) ?? null,
            (t.category_id as string) ?? null,
            t.type as string,
            t.amount as number,
            (t.currency as string) ?? "EGP",
            (t.occurred_at as string) ?? ts,
            (t.note as string) ?? null,
            (t.source as string) ?? "manual",
            LOCAL_USER_ID,
            (t.created_at as string) ?? ts,
            (t.updated_at as string) ?? ts,
          ]
        );
      }
    });
  } finally {
    await db.execAsync("PRAGMA foreign_keys = ON");
  }
}

let _db: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Returns the shared database handle, opening + migrating it on first call.
 * Safe to call concurrently: the init promise is memoized.
 */
export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!_db) {
    _db = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await migrate(db);
      await importSeedIfEmpty(db);
      return db;
    })();
  }
  return _db;
}
