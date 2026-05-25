import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { ArrowDownLeft, ArrowUpRight, Wallet } from "lucide-react-native";

import { CategoryIcon } from "@/components/CategoryIcon";
import { PeriodPicker } from "@/components/PeriodPicker";
import { IconBadge, ScreenHeader, SectionLabel } from "@/components/ui";
import { View, Text, Pressable } from "@/tw";
import { dayKey, formatAmount, formatDayLabel } from "@/lib/format";
import { inRange, periodFor, type PeriodRange } from "@/lib/period";
import { useResponsive } from "@/lib/responsive";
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

function HeroBalance({
  balance,
  income,
  expense,
  currency,
  locale,
}: {
  balance: number;
  income: number;
  expense: number;
  currency: string;
  locale: string;
}) {
  const { t } = useTranslation();
  const r = useResponsive();
  return (
    <View
      className="overflow-hidden bg-brand-600"
      style={{
        marginHorizontal: r.gutter,
        marginTop: r.lerp(6, 10),
        padding: r.hero.paddingV,
        paddingHorizontal: r.hero.paddingH,
        borderRadius: r.card.radius,
      }}
    >
      <View className="flex-row items-center justify-between">
        <Text
          className="font-semibold uppercase tracking-wider text-white/70"
          style={{ fontSize: r.hero.subLabel }}
        >
          {t("period.balance")}
        </Text>
        <Wallet size={r.hero.iconSize} color="rgba(255,255,255,0.7)" />
      </View>
      <Text
        className="font-bold text-white"
        style={{ fontSize: r.hero.balanceFont, marginTop: r.lerp(2, 4) }}
      >
        {formatAmount(balance, currency, locale)}
      </Text>
      <View
        className="flex-row"
        style={{ marginTop: r.lerp(10, 14), gap: r.lerp(6, 8) }}
      >
        <View
          className="flex-1 flex-row items-center bg-white/10"
          style={{
            paddingHorizontal: r.hero.subPadH,
            paddingVertical: r.hero.subPadV,
            borderRadius: r.lerp(8, 12),
            gap: 6,
          }}
        >
          <ArrowDownLeft size={r.lerp(11, 14)} color="#86efac" />
          <View className="flex-1">
            <Text
              className="font-medium uppercase tracking-wide text-white/60"
              style={{ fontSize: r.hero.subLabel }}
            >
              {t("period.income")}
            </Text>
            <Text
              className="font-semibold text-white"
              style={{ fontSize: r.hero.subValue }}
            >
              {formatAmount(income, currency, locale)}
            </Text>
          </View>
        </View>
        <View
          className="flex-1 flex-row items-center bg-white/10"
          style={{
            paddingHorizontal: r.hero.subPadH,
            paddingVertical: r.hero.subPadV,
            borderRadius: r.lerp(8, 12),
            gap: 6,
          }}
        >
          <ArrowUpRight size={r.lerp(11, 14)} color="#fca5a5" />
          <View className="flex-1">
            <Text
              className="font-medium uppercase tracking-wide text-white/60"
              style={{ fontSize: r.hero.subLabel }}
            >
              {t("period.expense")}
            </Text>
            <Text
              className="font-semibold text-white"
              style={{ fontSize: r.hero.subValue }}
            >
              {formatAmount(expense, currency, locale)}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

export default function TransactionsTab() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const router = useRouter();
  const r = useResponsive();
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
    () => (txQ.data ?? []).filter((tx) => inRange(tx.occurred_at, range)),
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
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg" style={{ flex: 1 }}>
      <ScreenHeader
        subtitle={t("app.name")}
        title={t("tabs.transactions")}
      />
      <HeroBalance
        balance={income - expense}
        income={income}
        expense={expense}
        currency={currency}
        locale={lang}
      />
      <View style={{ marginTop: r.lerp(4, 8) }}>
        <PeriodPicker range={range} onChange={setRange} />
      </View>

      <View
        className="flex-row items-center justify-between"
        style={{
          marginTop: r.lerp(12, 20),
          marginBottom: 6,
          paddingHorizontal: r.gutter,
        }}
      >
        <SectionLabel>{t("tabs.transactions")}</SectionLabel>
        <Text
          className="text-fg-muted"
          style={{ fontSize: r.text.xs }}
        >
          {rows.filter((row) => row.kind === "tx").length}
        </Text>
      </View>

      {rows.length === 0 ? (
        <View className="flex-1 items-center justify-center px-8">
          <View
            className="items-center justify-center rounded-full bg-bg-elevated"
            style={{ width: r.lerp(56, 72), height: r.lerp(56, 72) }}
          >
            <Wallet size={r.lerp(24, 32)} color="#94a3b8" />
          </View>
          <Text
            className="text-center text-fg-muted"
            style={{ marginTop: 12, fontSize: r.text.base }}
          >
            {t("common.empty")}
          </Text>
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(row) => row.key}
          contentContainerStyle={{
            paddingBottom: 120,
            paddingHorizontal: r.gutter,
          }}
          renderItem={({ item }) => {
            if (item.kind === "header") {
              return (
                <View style={{ paddingTop: 10, paddingBottom: 6 }}>
                  <Text
                    className="font-semibold uppercase tracking-wider text-fg-subtle"
                    style={{ fontSize: r.text.xs }}
                  >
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
            const badgeSize = r.lerp(34, 40);
            return (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/transaction/[id]",
                    params: { id: tx.id },
                  })
                }
                className="flex-row items-center bg-bg-elevated active:bg-bg-muted border border-border"
                style={{
                  marginBottom: 6,
                  paddingHorizontal: r.lerp(10, 12),
                  paddingVertical: r.lerp(8, 10),
                  borderRadius: r.lerp(12, 16),
                  gap: 10,
                }}
              >
                <IconBadge color={cat?.color ?? "#64748b"} size={badgeSize}>
                  <CategoryIcon name={cat?.icon ?? null} size={r.lerp(14, 18)} />
                </IconBadge>
                <View className="flex-1">
                  <Text
                    className="font-semibold text-fg"
                    style={{ fontSize: r.text.sm }}
                  >
                    {label}
                  </Text>
                  <Text
                    className="text-fg-muted"
                    style={{ fontSize: r.text.xs }}
                    numberOfLines={1}
                  >
                    {acc?.name ?? ""}
                    {tx.note ? ` · ${tx.note}` : ""}
                  </Text>
                </View>
                <Text
                  className={`font-semibold ${amountColor}`}
                  style={{ fontSize: r.text.sm }}
                >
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
