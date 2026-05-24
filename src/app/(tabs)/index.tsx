import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";

import { CategoryIcon } from "@/components/CategoryIcon";
import { PeriodPicker } from "@/components/PeriodPicker";
import { View, Text, Pressable } from "@/tw";
import { dayKey, formatAmount, formatDayLabel } from "@/lib/format";
import { inRange, periodFor, type PeriodRange } from "@/lib/period";
import { useAccounts, useCategories, useTransactions } from "@/hooks/useData";
import type { Account, Category, Transaction } from "@/types/db";

type Row =
  | { kind: "header"; key: string; iso: string }
  | { kind: "tx"; key: string; tx: Transaction };

function buildRows(items: Transaction[]): Row[] {
  const out: Row[] = [];
  let last = "";
  for (const tx of items) {
    const k = dayKey(tx.occurred_at);
    if (k !== last) {
      out.push({ kind: "header", key: `h-${k}`, iso: tx.occurred_at });
      last = k;
    }
    out.push({ kind: "tx", key: tx.id, tx });
  }
  return out;
}

function TotalsBar({
  income,
  expense,
  currency,
  locale,
}: {
  income: number;
  expense: number;
  currency: string;
  locale: string;
}) {
  const { t } = useTranslation();
  const balance = income - expense;
  return (
    <View className="mx-5 mt-3 flex-row gap-2">
      <View className="flex-1 rounded-2xl bg-bg-elevated border border-border p-3">
        <Text className="text-[10px] uppercase text-fg-subtle">
          {t("period.income")}
        </Text>
        <Text className="mt-1 text-sm font-semibold text-success">
          {formatAmount(income, currency, locale)}
        </Text>
      </View>
      <View className="flex-1 rounded-2xl bg-bg-elevated border border-border p-3">
        <Text className="text-[10px] uppercase text-fg-subtle">
          {t("period.expense")}
        </Text>
        <Text className="mt-1 text-sm font-semibold text-danger">
          {formatAmount(expense, currency, locale)}
        </Text>
      </View>
      <View className="flex-1 rounded-2xl bg-bg-elevated border border-border p-3">
        <Text className="text-[10px] uppercase text-fg-subtle">
          {t("period.balance")}
        </Text>
        <Text
          className={`mt-1 text-sm font-semibold ${
            balance >= 0 ? "text-fg" : "text-danger"
          }`}
        >
          {formatAmount(balance, currency, locale)}
        </Text>
      </View>
    </View>
  );
}

export default function TransactionsTab() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const router = useRouter();
  const txQ = useTransactions();
  const catQ = useCategories();
  const accQ = useAccounts();

  const [range, setRange] = useState<PeriodRange>(() =>
    periodFor("month", new Date())
  );

  const categoryById = useMemo(() => {
    const m = new Map<string, Category>();
    catQ.data?.forEach((c) => m.set(c.id, c));
    return m;
  }, [catQ.data]);

  const accountById = useMemo(() => {
    const m = new Map<string, Account>();
    accQ.data?.forEach((a) => m.set(a.id, a));
    return m;
  }, [accQ.data]);

  const filtered = useMemo(
    () =>
      (txQ.data ?? []).filter((tx) => inRange(tx.occurred_at, range)),
    [txQ.data, range]
  );

  const { income, expense, currency } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    let cur = "EGP";
    for (const tx of filtered) {
      cur = tx.currency;
      if (tx.type === "income") inc += Number(tx.amount);
      else if (tx.type === "expense") exp += Number(tx.amount);
    }
    return { income: inc, expense: exp, currency: cur };
  }, [filtered]);

  const rows = useMemo(() => buildRows(filtered), [filtered]);

  if (txQ.isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-bg" style={{ flex: 1 }}>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-bg" style={{ flex: 1 }}>
      <View className="px-5 pt-4 pb-2">
        <Text className="text-2xl font-semibold text-fg">
          {t("tabs.transactions")}
        </Text>
      </View>
      <PeriodPicker range={range} onChange={setRange} />
      <TotalsBar
        income={income}
        expense={expense}
        currency={currency}
        locale={lang}
      />
      {rows.length === 0 ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-base text-fg-muted text-center">
            {t("common.empty")}
          </Text>
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.key}
          contentContainerStyle={{ paddingBottom: 24, paddingTop: 8 }}
          renderItem={({ item }) => {
            if (item.kind === "header") {
              return (
                <View className="px-5 pt-4 pb-1">
                  <Text className="text-xs font-medium uppercase text-fg-subtle">
                    {formatDayLabel(item.iso, lang)}
                  </Text>
                </View>
              );
            }
            const tx = item.tx;
            const cat = tx.category_id
              ? categoryById.get(tx.category_id)
              : undefined;
            const acc = accountById.get(tx.account_id);
            const label = cat?.i18n_key ? t(cat.i18n_key) : cat?.name ?? "—";
            const sign = tx.type === "income" ? "+" : "-";
            const amountColor =
              tx.type === "income" ? "text-success" : "text-fg";
            return (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/transaction/[id]",
                    params: { id: tx.id },
                  })
                }
                className="flex-row items-center gap-3 px-5 py-3 active:bg-bg-muted"
              >
                <View
                  className="h-10 w-10 items-center justify-center rounded-full"
                  style={{ backgroundColor: cat?.color ?? "#64748b" }}
                >
                  <CategoryIcon name={cat?.icon ?? null} />
                </View>
                <View className="flex-1 gap-0.5">
                  <Text className="text-base text-fg">{label}</Text>
                  <Text className="text-xs text-fg-muted">
                    {acc?.name ?? ""}
                    {tx.note ? ` · ${tx.note}` : ""}
                  </Text>
                </View>
                <Text className={`text-base font-medium ${amountColor}`}>
                  {sign}
                  {formatAmount(tx.amount, tx.currency, lang)}
                </Text>
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}
