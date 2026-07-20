import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createCategory,
  createTransaction,
  deleteTransaction,
  fetchAccounts,
  fetchCategories,
  fetchProfile,
  fetchTransactions,
  seedDefaultsIfEmpty,
  updateGeminiKey,
  updateTransaction,
  type NewCategory,
  type TransactionPatch,
} from "@/services/db";
import type { NewTransaction } from "@/types/db";

export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: () => fetchProfile(),
  });
}

export function useAccounts() {
  return useQuery({
    queryKey: ["accounts"],
    queryFn: () => fetchAccounts(),
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: () => fetchCategories(),
  });
}

export function useTransactions() {
  return useQuery({
    queryKey: ["transactions"],
    queryFn: () => fetchTransactions(),
  });
}

export function useAddTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: NewTransaction) => createTransaction(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}

export function useUpdateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: TransactionPatch }) =>
      updateTransaction(id, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteTransaction(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}

export function useUpdateGeminiKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (key: string | null) => updateGeminiKey(key),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}

export function useAddCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: NewCategory) => createCategory(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
    },
  });
}

export function useSeedDefaults() {
  const qc = useQueryClient();
  const { data: profile } = useProfile();

  return useMutation({
    mutationFn: async () => {
      await seedDefaultsIfEmpty(profile?.default_currency ?? "EGP");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["accounts"] });
      qc.invalidateQueries({ queryKey: ["categories"] });
    },
  });
}
