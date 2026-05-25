import { supabase } from "@/services/supabase";
import { DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES } from "@/data/defaults";
import type {
  Account,
  Category,
  CategoryType,
  NewTransaction,
  Profile,
  Transaction,
} from "@/types/db";

function throwIfMissingUserColumn(error: unknown): void {
  const msg = (error as { message?: string } | null)?.message ?? "";
  if (msg.includes(".user_id does not exist")) {
    throw new Error(
      "Database schema is outdated. Run supabase migration 0005_remove_family_scope.sql."
    );
  }
}

export type NewCategory = {
  name: string;
  type: CategoryType;
  icon: string | null;
  color: string | null;
};

export async function fetchProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();
  if (error) throw error;
  return data as Profile;
}

export async function updateGeminiKey(
  userId: string,
  key: string | null
): Promise<void> {
  const trimmed = key?.trim() || null;
  const { error } = await supabase
    .from("profiles")
    .update({ gemini_api_key: trimmed })
    .eq("id", userId);
  if (error) throw error;
}

export async function fetchAccounts(userId: string): Promise<Account[]> {
  const { data, error } = await supabase
    .from("accounts")
    .select("id,user_id,name,type,currency,initial_balance,icon,color,archived")
    .eq("user_id", userId)
    .eq("archived", false)
    .order("created_at", { ascending: true });
  if (error) {
    throwIfMissingUserColumn(error);
    throw error;
  }
  return (data ?? []) as Account[];
}

export async function fetchCategories(userId: string): Promise<Category[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("user_id", userId)
    .eq("archived", false)
    .order("created_at", { ascending: true });
  if (error) {
    throwIfMissingUserColumn(error);
    throw error;
  }
  return (data ?? []) as Category[];
}

export async function fetchTransactions(userId: string): Promise<Transaction[]> {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("user_id", userId)
    .order("occurred_at", { ascending: false })
    .limit(200);
  if (error) {
    throwIfMissingUserColumn(error);
    throw error;
  }
  return (data ?? []) as Transaction[];
}

export async function createTransaction(
  userId: string,
  input: NewTransaction
): Promise<Transaction> {
  const { data, error } = await supabase
    .from("transactions")
    .insert({
      user_id: userId,
      created_by: userId,
      occurred_at: input.occurred_at ?? new Date().toISOString(),
      source: input.source ?? "manual",
      ...input,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as Transaction;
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

export async function updateTransaction(
  id: string,
  patch: TransactionPatch
): Promise<Transaction> {
  const { data, error } = await supabase
    .from("transactions")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data as Transaction;
}

export async function deleteTransaction(id: string): Promise<void> {
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) throw error;
}

export async function createCategory(
  userId: string,
  input: NewCategory
): Promise<Category> {
  const { data, error } = await supabase
    .from("categories")
    .insert({
      user_id: userId,
      name: input.name,
      type: input.type,
      icon: input.icon,
      color: input.color,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as Category;
}

export async function seedDefaultsIfEmpty(
  userId: string,
  defaultCurrency: string
): Promise<void> {
  const [accounts, categories] = await Promise.all([
    fetchAccounts(userId),
    fetchCategories(userId),
  ]);

  const tasks: PromiseLike<unknown>[] = [];

  if (accounts.length === 0) {
    tasks.push(
      supabase
        .from("accounts")
        .insert(
          DEFAULT_ACCOUNTS.map((a) => ({
            user_id: userId,
            currency: defaultCurrency,
            ...a,
          }))
        )
        .then()
    );
  }

  if (categories.length === 0) {
    tasks.push(
      supabase
        .from("categories")
        .insert(
          DEFAULT_CATEGORIES.map((c) => ({
            user_id: userId,
            name: c.i18n_key,
            ...c,
          }))
        )
        .then()
    );
  }

  if (tasks.length === 0) return;
  const results = await Promise.all(tasks);
  for (const r of results as { error: { message: string } | null }[]) {
    if (r?.error) throw new Error(r.error.message);
  }
}
