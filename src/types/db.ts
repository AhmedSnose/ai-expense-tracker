export type TransactionType = "income" | "expense" | "transfer";
export type AccountType =
  | "cash"
  | "bank"
  | "credit_card"
  | "savings"
  | "wallet"
  | "other";
export type CategoryType = "income" | "expense";

export type Profile = {
  id: string;
  display_name: string | null;
  language: "en" | "ar";
  default_currency: string;
  default_family_id: string | null;
  gemini_api_key: string | null;
};

export type Account = {
  id: string;
  family_id: string;
  name: string;
  type: AccountType;
  currency: string;
  initial_balance: number;
  icon: string | null;
  color: string | null;
  archived: boolean;
};

export type Category = {
  id: string;
  family_id: string;
  parent_id: string | null;
  name: string;
  i18n_key: string | null;
  type: CategoryType;
  icon: string | null;
  color: string | null;
  archived: boolean;
};

export type Transaction = {
  id: string;
  family_id: string;
  account_id: string;
  transfer_account_id: string | null;
  category_id: string | null;
  type: TransactionType;
  amount: number;
  currency: string;
  occurred_at: string;
  note: string | null;
  source: "manual" | "voice";
  created_by: string;
  created_at: string;
};

export type NewTransaction = Pick<
  Transaction,
  "account_id" | "type" | "amount" | "currency"
> & {
  category_id?: string | null;
  transfer_account_id?: string | null;
  occurred_at?: string;
  note?: string | null;
  source?: "manual" | "voice";
};
