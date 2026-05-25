import { useMemo, useState } from "react";
import { ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { PieChart as PieIcon } from "lucide-react-native";

import { CategoryIcon } from "@/components/CategoryIcon";
import { PeriodPicker } from "@/components/PeriodPicker";
import { PieChart, type PieSlice } from "@/components/PieChart";
import {
  Card,
  IconBadge,
  ScreenHeader,
  SectionLabel,
} from "@/components/ui";
import { ScrollView, Text, View, Pressable } from "@/tw";
import { formatAmount } from "@/lib/format";
import { inRange, periodFor, type PeriodRange } from "@/lib/period";
import { useResponsive } from "@/lib/responsive";
import { useCategories, useTransactions } from "@/hooks/useData";
import type { Category, TransactionType } from "@/types/db";

const TYPES: TransactionType[] = ["expense", "income"];

export default function StatsTab() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const r = useResponsive();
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
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg" style={{ flex: 1 }}>
      <ScreenHeader subtitle={t("stats.by_category")} title={t("stats.title")} />

      <ScrollView
        className="flex-1"
        contentContainerClassName="pb-32"
      >
        <PeriodPicker range={range} onChange={setRange} />

        <View
          className="flex-row bg-bg-muted"
          style={{
            marginHorizontal: r.gutter,
            marginTop: r.lerp(12, 18),
            height: r.segmented.height,
            borderRadius: r.segmented.radius,
            padding: 3,
          }}
        >
          {TYPES.map((tt) => {
            const active = tt === type;
            return (
              <Pressable
                key={tt}
                onPress={() => setType(tt)}
                className={`flex-1 items-center justify-center ${
                  active ? "bg-bg-elevated" : ""
                }`}
                style={{ borderRadius: r.segmented.radius }}
              >
                <Text
                  className={
                    active
                      ? "font-semibold text-fg"
                      : "font-medium text-fg-muted"
                  }
                  style={{ fontSize: r.segmented.fontSize }}
                >
                  {t(`transaction.type.${tt}`)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View
          style={{
            marginHorizontal: r.gutter,
            marginTop: r.lerp(14, 20),
          }}
        >
          <Card>
            <View className="items-center" style={{ paddingVertical: 6 }}>
              <PieChart
                data={slices}
                size={r.lerp(180, 240)}
                thickness={r.lerp(26, 34)}
                centerLabel={t(`transaction.type.${type}`)}
                centerValue={formatAmount(total, currency, lang)}
              />
            </View>
          </Card>
        </View>

        {slices.length === 0 ? (
          <View
            className="items-center"
            style={{ paddingHorizontal: 32, paddingVertical: r.lerp(28, 40) }}
          >
            <View
              className="items-center justify-center rounded-full bg-bg-elevated"
              style={{ width: r.lerp(56, 72), height: r.lerp(56, 72) }}
            >
              <PieIcon size={r.lerp(24, 32)} color="#94a3b8" />
            </View>
            <Text
              className="text-center text-fg-muted"
              style={{ marginTop: 12, fontSize: r.text.base }}
            >
              {t("stats.no_data")}
            </Text>
          </View>
        ) : (
          <View style={{ marginTop: r.lerp(18, 24) }}>
            <View
              style={{ paddingHorizontal: r.gutter, marginBottom: 10 }}
            >
              <SectionLabel>{t("stats.by_category")}</SectionLabel>
            </View>
            <View
              className="overflow-hidden bg-bg-elevated border border-border"
              style={{
                marginHorizontal: r.gutter,
                borderRadius: r.card.radius,
              }}
            >
              {slices.map((s, idx) => {
                const pct = total > 0 ? (s.value / total) * 100 : 0;
                const cat =
                  s.key === "__uncategorized__"
                    ? null
                    : categoryById.get(s.key);
                return (
                  <View
                    key={s.key}
                    className={`flex-row items-center ${
                      idx > 0 ? "border-t border-border" : ""
                    }`}
                    style={{
                      paddingHorizontal: r.lerp(12, 16),
                      paddingVertical: r.lerp(10, 14),
                      gap: 10,
                    }}
                  >
                    <IconBadge color={s.color} size={r.lerp(34, 42)}>
                      <CategoryIcon
                        name={cat?.icon ?? null}
                        size={r.lerp(15, 18)}
                      />
                    </IconBadge>
                    <View className="flex-1" style={{ gap: 4 }}>
                      <View className="flex-row items-center justify-between">
                        <Text
                          className="font-semibold text-fg"
                          style={{ fontSize: r.text.sm }}
                        >
                          {s.label}
                        </Text>
                        <Text
                          className="font-semibold text-fg"
                          style={{ fontSize: r.text.sm }}
                        >
                          {formatAmount(s.value, currency, lang)}
                        </Text>
                      </View>
                      <View
                        className="overflow-hidden rounded-full bg-bg-muted"
                        style={{ height: 6 }}
                      >
                        <View
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(2, pct)}%`,
                            backgroundColor: s.color,
                          }}
                        />
                      </View>
                      <Text
                        className="text-fg-muted"
                        style={{ fontSize: r.text.xs }}
                      >
                        {pct.toFixed(1)}%
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
