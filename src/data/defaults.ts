import type { AccountType, CategoryType } from "@/types/db";

export const DEFAULT_ACCOUNTS: Array<{
  name: string;
  type: AccountType;
  icon: string;
  color: string;
  initial_balance: number;
}> = [
  { name: "Cash", type: "cash", icon: "Wallet", color: "#10b981", initial_balance: 0 },
];

export const DEFAULT_CATEGORIES: Array<{
  i18n_key: string;
  type: CategoryType;
  icon: string;
  color: string;
}> = [
  // Expenses
  { i18n_key: "category.food", type: "expense", icon: "Utensils", color: "#f97316" },
  { i18n_key: "category.groceries", type: "expense", icon: "ShoppingBasket", color: "#84cc16" },
  { i18n_key: "category.transport", type: "expense", icon: "Car", color: "#3b82f6" },
  { i18n_key: "category.bills", type: "expense", icon: "FileText", color: "#a855f7" },
  { i18n_key: "category.shopping", type: "expense", icon: "ShoppingBag", color: "#ec4899" },
  { i18n_key: "category.entertainment", type: "expense", icon: "Music", color: "#f43f5e" },
  { i18n_key: "category.health", type: "expense", icon: "Heart", color: "#ef4444" },
  { i18n_key: "category.rent", type: "expense", icon: "Home", color: "#06b6d4" },
  { i18n_key: "category.education", type: "expense", icon: "GraduationCap", color: "#6366f1" },
  { i18n_key: "category.other_expense", type: "expense", icon: "MoreHorizontal", color: "#64748b" },
  // Income
  { i18n_key: "category.salary", type: "income", icon: "Briefcase", color: "#22c55e" },
  { i18n_key: "category.gift", type: "income", icon: "Gift", color: "#14b8a6" },
  { i18n_key: "category.other_income", type: "income", icon: "Plus", color: "#0ea5e9" },
];
