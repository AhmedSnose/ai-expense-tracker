import "@/global.css";
import "@/i18n";

import { useEffect, useState } from "react";
import { Stack, usePathname, useRouter } from "expo-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { queryClient } from "@/lib/queryClient";
import {
  hydrateActiveAccountId,
  isActiveAccountHydrated,
  setActiveAccountId,
  useActiveAccountId,
} from "@/lib/activeAccount";
import { useAuth } from "@/hooks/useAuth";
import { useAccounts } from "@/hooks/useData";

function ActiveAccountGate() {
  const router = useRouter();
  const pathname = usePathname();
  const activeId = useActiveAccountId();
  const { ready, session } = useAuth();
  const accountsQ = useAccounts();
  const accounts = accountsQ.data ?? [];
  const [accountReady, setAccountReady] = useState<boolean>(
    isActiveAccountHydrated()
  );

  useEffect(() => {
    let cancelled = false;
    if (isActiveAccountHydrated()) {
      setAccountReady(true);
      return () => {
        cancelled = true;
      };
    }
    hydrateActiveAccountId().finally(() => {
      if (!cancelled) setAccountReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [session?.user.id]);

  useEffect(() => {
    if (!ready || !accountReady || !session || accountsQ.isLoading) return;
    if (accounts.length === 0) {
      if (activeId) setActiveAccountId(null);
      return;
    }
    if (!activeId || !accounts.some((a) => a.id === activeId)) {
      setActiveAccountId(accounts[0].id);
    }
  }, [
    ready,
    accountReady,
    session,
    accountsQ.isLoading,
    accounts,
    activeId,
  ]);

  useEffect(() => {
    if (!ready || !accountReady) return;
    const onSignIn = pathname.startsWith("/sign-in");
    const onPicker = pathname.startsWith("/select-account");
    if (!session) {
      if (!onSignIn) router.replace("/sign-in");
      return;
    }
    if (onSignIn || onPicker) {
      router.replace("/(tabs)");
    }
  }, [ready, accountReady, session, pathname, router]);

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
