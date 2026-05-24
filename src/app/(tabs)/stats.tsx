import { useMemo, useState } from "react";
import { ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { CategoryIcon } from "@/components/CategoryIcon";
import { PeriodPicker } from "@/components/PeriodPicker";
import { PieChart, type PieSlice } from "@/components/PieChart";
import { ScrollView, Text, View, Pressable } from "@/tw";
import { formatAmount } from "@/lib/format";
import { inRange, periodFor, type PeriodRange } from "@/lib/period";
import { useCategories, useTransactions } from "@/hooks/useData";
import type { Category, TransactionType } from "@/types/db";

const TYPES: TransactionType[] = ["expense", "income"];

export default function StatsTab() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const txQ = useTransactions();
  const catQ = useCategories();

  const [range, setRange] = useState<PeriodRange>(() =>
    periodFor("month", new Date())
  );
  const [type, setType] = useState<TransactionType>("expense");

  const categoryById = useMemo(() => {
    const m = new Map<string, Category>();
    catQ.data?.forEach((c) => m.set(c.id, c));
    return m;
  }, [catQ.data]);

  const { slices, total, currency } = useMemo(() => {
    const totals = new Map<string, number>();
    let cur = "EGP";
    for (const tx of txQ.data ?? []) {
      if (tx.type !== type) continue;
      if (!inRange(tx.occurred_at, range)) continue;
      cur = tx.currency;
      const key = tx.category_id ?? "__uncategorized__";
      totals.set(key, (totals.get(key) ?? 0) + Number(tx.amount));
    }
    const list: PieSlice[] = Array.from(totals.entries())
      .map(([key, value]) => {
        const cat = key === "__uncategorized__" ? null : categoryById.get(key);
        return {
          key,
          value,
          color: cat?.color ?? "#64748b",
          label: cat?.i18n_key ? t(cat.i18n_key) : cat?.name ?? "—",
        };
      })
      .sort((a, b) => b.value - a.value);
    const sum = list.reduce((s, x) => s + x.value, 0);
    return { slices: list, total: sum, currency: cur };
  }, [txQ.data, range, type, categoryById, t]);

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
          {t("stats.title")}
        </Text>
      </View>
      <PeriodPicker range={range} onChange={setRange} />

      <View className="mx-5 mt-3 flex-row gap-2">
        {TYPES.map((tt) => {
          const active = tt === type;
          return (
            <Pressable
              key={tt}
              onPress={() => setType(tt)}
              className={`flex-1 items-center rounded-xl border py-2 ${
                active
                  ? "bg-brand-600 border-brand-600"
                  : "bg-bg-elevated border-border"
              }`}
            >
              <Text
                className={
                  active
                    ? "text-sm font-medium text-white"
                    : "text-sm text-fg"
                }
              >
                {t(`transaction.type.${tt}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="pb-10 pt-4"
      >
        <View className="items-center px-5">
          <PieChart
            data={slices}
            centerLabel={t("stats.by_category")}
            centerValue={formatAmount(total, currency, lang)}
          />
        </View>

        {slices.length === 0 ? (
          <View className="px-6 py-8">
            <Text className="text-center text-base text-fg-muted">
              {t("stats.no_data")}
            </Text>
          </View>
        ) : (
          <View className="mt-6 mx-5 overflow-hidden rounded-2xl border border-border bg-bg-elevated">
            {slices.map((s, idx) => {
              const pct = total > 0 ? (s.value / total) * 100 : 0;
              const cat =
                s.key === "__uncategorized__"
                  ? null
                  : categoryById.get(s.key);
              return (
                <View
                  key={s.key}
                  className={`flex-row items-center gap-3 px-4 py-3 ${
                    idx > 0 ? "border-t border-border" : ""
                  }`}
                >
                  <View
                    className="h-9 w-9 items-center justify-center rounded-full"
                    style={{ backgroundColor: s.color }}
                  >
                    <CategoryIcon name={cat?.icon ?? null} size={16} />
                  </View>
                  <View className="flex-1 gap-0.5">
                    <Text className="text-sm text-fg">{s.label}</Text>
                    <Text className="text-xs text-fg-muted">
                      {pct.toFixed(1)}%
                    </Text>
                  </View>
                  <Text className="text-sm font-medium text-fg">
                    {formatAmount(s.value, currency, lang)}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
