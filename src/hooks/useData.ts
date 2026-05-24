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
  return useQuery({
    queryKey: ["accounts", session?.user.id],
    queryFn: fetchAccounts,
    enabled: !!session,
  });
}

export function useCategories() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ["categories", session?.user.id],
    queryFn: fetchCategories,
    enabled: !!session,
  });
}

export function useTransactions() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ["transactions", session?.user.id],
    queryFn: fetchTransactions,
    enabled: !!session,
  });
}

export function useAddTransaction() {
  const qc = useQueryClient();
  const { session } = useAuth();
  const { data: profile } = useProfile();

  return useMutation({
    mutationFn: (input: NewTransaction) => {
      if (!session || !profile?.default_family_id) {
        throw new Error("Not ready");
      }
      return createTransaction(profile.default_family_id, session.user.id, input);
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
  const { data: profile } = useProfile();

  return useMutation({
    mutationFn: (input: NewCategory) => {
      if (!profile?.default_family_id) throw new Error("No family");
      return createCategory(profile.default_family_id, input);
    },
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
      if (!profile?.default_family_id) throw new Error("No family");
      await seedDefaultsIfEmpty(
        profile.default_family_id,
        profile.default_currency
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["accounts"] });
      qc.invalidateQueries({ queryKey: ["categories"] });
    },
  });
}
