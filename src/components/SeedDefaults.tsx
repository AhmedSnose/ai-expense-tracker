import { useEffect, useRef } from "react";

import { useAccounts, useCategories, useSeedDefaults } from "@/hooks/useData";

export function SeedDefaults() {
  const triggered = useRef(false);
  const seed = useSeedDefaults();
  const { data: accounts, isSuccess: accountsReady } = useAccounts();
  const { data: categories, isSuccess: categoriesReady } = useCategories();

  useEffect(() => {
    if (triggered.current) return;
    if (!accountsReady || !categoriesReady) return;
    if ((accounts?.length ?? 0) > 0 && (categories?.length ?? 0) > 0) return;
    triggered.current = true;
    seed.mutate();
  }, [accountsReady, categoriesReady, accounts, categories, seed]);

  return null;
}
