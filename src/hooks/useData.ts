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
import { useAuth } from "@/hooks/useAuth";
import type { NewTransaction } from "@/types/db";

export function useProfile() {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: ["profile", userId],
    queryFn: () => fetchProfile(userId!),
    enabled: !!userId,
  });
}

export function useAccounts() {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: ["accounts", userId],
    queryFn: () => fetchAccounts(userId!),
    enabled: !!userId,
  });
}

export function useCategories() {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: ["categories", userId],
    queryFn: () => fetchCategories(userId!),
    enabled: !!userId,
  });
}

export function useTransactions() {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: ["transactions", userId],
    queryFn: () => fetchTransactions(userId!),
    enabled: !!userId,
  });
}

export function useAddTransaction() {
  const qc = useQueryClient();
  const { session } = useAuth();

  return useMutation({
    mutationFn: (input: NewTransaction) => {
      if (!session) throw new Error("Not signed in");
      return createTransaction(session.user.id, input);
    },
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
  const { session } = useAuth();

  return useMutation({
    mutationFn: async (key: string | null) => {
      if (!session) throw new Error("Not signed in");
      await updateGeminiKey(session.user.id, key);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}

export function useAddCategory() {
  const qc = useQueryClient();
  const { session } = useAuth();

  return useMutation({
    mutationFn: (input: NewCategory) => {
      if (!session) throw new Error("Not signed in");
      return createCategory(session.user.id, input);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
    },
  });
}

export function useSeedDefaults() {
  const qc = useQueryClient();
  const { session } = useAuth();
  const { data: profile } = useProfile();

  return useMutation({
    mutationFn: async () => {
      if (!session) throw new Error("Not signed in");
      await seedDefaultsIfEmpty(
        session.user.id,
        profile?.default_currency ?? "EGP"
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["accounts"] });
      qc.invalidateQueries({ queryKey: ["categories"] });
    },
  });
}
