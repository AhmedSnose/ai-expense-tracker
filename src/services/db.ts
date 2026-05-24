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

export async function fetchAccounts(): Promise<Account[]> {
  const { data, error } = await supabase
    .from("accounts")
    .select("*")
    .eq("archived", false)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Account[];
}

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("archived", false)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Category[];
}

export async function fetchTransactions(): Promise<Transaction[]> {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .order("occurred_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []) as Transaction[];
}

export async function createTransaction(
  familyId: string,
  userId: string,
  input: NewTransaction
): Promise<Transaction> {
  const { data, error } = await supabase
    .from("transactions")
    .insert({
      family_id: familyId,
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
  familyId: string,
  input: NewCategory
): Promise<Category> {
  const { data, error } = await supabase
    .from("categories")
    .insert({
      family_id: familyId,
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
  familyId: string,
  defaultCurrency: string
): Promise<void> {
  const [accounts, categories] = await Promise.all([
    fetchAccounts(),
    fetchCategories(),
  ]);

  const tasks: Promise<unknown>[] = [];

  if (accounts.length === 0) {
    tasks.push(
      supabase.from("accounts").insert(
        DEFAULT_ACCOUNTS.map((a) => ({
          family_id: familyId,
          currency: defaultCurrency,
          ...a,
        }))
      )
    );
  }

  if (categories.length === 0) {
    tasks.push(
      supabase.from("categories").insert(
        DEFAULT_CATEGORIES.map((c) => ({
          family_id: familyId,
          name: c.i18n_key,
          ...c,
        }))
      )
    );
  }

  if (tasks.length === 0) return;
  const results = await Promise.all(tasks);
  for (const r of results as { error: { message: string } | null }[]) {
    if (r?.error) throw new Error(r.error.message);
  }
}
