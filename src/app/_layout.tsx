import "@/global.css";
import "@/i18n";

import { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { queryClient } from "@/lib/queryClient";
import {
  hydrateActiveAccountId,
  isActiveAccountHydrated,
  setActiveAccountId,
  useActiveAccountId,
} from "@/lib/activeAccount";
import { useAccounts } from "@/hooks/useData";

function ActiveAccountGate() {
  const activeId = useActiveAccountId();
  const accountsQ = useAccounts();
  const accounts = accountsQ.data ?? [];
  const [accountReady, setAccountReady] = useState<boolean>(
    isActiveAccountHydrated()
  );

  useEffect(() => {
    if (isActiveAccountHydrated()) {
      setAccountReady(true);
      return;
    }
    let cancelled = false;
    hydrateActiveAccountId().finally(() => {
      if (!cancelled) setAccountReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!accountReady || accountsQ.isLoading) return;
    if (accounts.length === 0) {
      if (activeId) setActiveAccountId(null);
      return;
    }
    if (!activeId || !accounts.some((a) => a.id === activeId)) {
      setActiveAccountId(accounts[0].id);
    }
  }, [accountReady, accountsQ.isLoading, accounts, activeId]);

  return null;
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <ActiveAccountGate />
        <Stack screenOptions={{ headerShown: false }} />
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
