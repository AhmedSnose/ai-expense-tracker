import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft, Trash2 } from "lucide-react-native";

import { CategoryIcon } from "@/components/CategoryIcon";
import { DateField } from "@/components/DateField";
import { Button, SectionLabel } from "@/components/ui";
import { Pressable, ScrollView, Text, TextInput, View } from "@/tw";
import {
  useAccounts,
  useCategories,
  useDeleteTransaction,
  useTransactions,
  useUpdateTransaction,
} from "@/hooks/useData";
import { useResponsive } from "@/lib/responsive";
import type { TransactionType } from "@/types/db";

const TYPES: TransactionType[] = ["expense", "income"];

export default function EditTransactionScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const r = useResponsive();
  const { id } = useLocalSearchParams<{ id: string }>();

  const txQ = useTransactions();
  const accountsQ = useAccounts();
  const categoriesQ = useCategories();
  const updateMut = useUpdateTransaction();
  const deleteMut = useDeleteTransaction();

  const tx = useMemo(
    () => (txQ.data ?? []).find((x) => x.id === id),
    [txQ.data, id]
  );

  const [type, setType] = useState<TransactionType>("expense");
  const [amountStr, setAmountStr] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [occurredAt, setOccurredAt] = useState<string>("");

  useEffect(() => {
    if (!tx) return;
    setType(tx.type === "transfer" ? "expense" : tx.type);
    setAmountStr(String(tx.amount));
    setCategoryId(tx.category_id);
    setAccountId(tx.account_id);
    setNote(tx.note ?? "");
    setOccurredAt(tx.occurred_at);
  }, [tx]);

  const accounts = accountsQ.data ?? [];
  const categories = useMemo(
    () => (categoriesQ.data ?? []).filter((c) => c.type === type),
    [categoriesQ.data, type]
  );
  const selectedAccount = accounts.find((a) => a.id === accountId);

  function notify(msg: string) {
    if (Platform.OS === "web") window.alert(msg);
    else Alert.alert("", msg);
  }

  async function save() {
    if (!tx) return;
    const amount = parseFloat(amountStr.replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) {
      notify(t("transaction.amount"));
      return;
    }
    if (!accountId) {
      notify(t("transaction.account"));
      return;
    }
    const acc = accounts.find((a) => a.id === accountId);
    try {
      await updateMut.mutateAsync({
        id: tx.id,
        patch: {
          type,
          amount,
          currency: acc?.currency ?? tx.currency,
          account_id: accountId,
          category_id: categoryId,
          note: note.trim() || null,
          occurred_at: occurredAt,
        },
      });
      router.back();
    } catch (e) {
      notify((e as Error).message);
    }
  }

  function confirmDelete() {
    if (!tx) return;
    const title = t("transaction.delete_confirm_title");
    const msg = t("transaction.delete_confirm");

    if (Platform.OS === "web") {
      if (window.confirm(`${title}\n\n${msg}`)) doDelete();
      return;
    }
    Alert.alert(title, msg, [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("common.delete"), style: "destructive", onPress: doDelete },
    ]);
  }

  async function doDelete() {
    if (!tx) return;
    try {
      await deleteMut.mutateAsync(tx.id);
      router.back();
    } catch (e) {
      notify((e as Error).message);
    }
  }

  if (txQ.isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-bg" style={{ flex: 1 }}>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      </SafeAreaView>
    );
  }

  if (!tx) {
    return (
      <SafeAreaView edges={["top"]} className="flex-1 bg-bg" style={{ flex: 1 }}>
        <View className="flex-row items-center gap-2 px-3 pt-3 pb-2">
          <Pressable
            onPress={() => router.back()}
            className="h-10 w-10 items-center justify-center rounded-full active:bg-bg-muted"
          >
            <ChevronLeft size={22} color="#64748b" />
          </Pressable>
        </View>
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-base text-fg-muted text-center">
            {t("transaction.not_found")}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg" style={{ flex: 1 }}>
      {/* Header */}
      <View
        className="flex-row items-center justify-between"
        style={{
          paddingHorizontal: 12,
          paddingTop: 10,
          paddingBottom: 4,
          gap: 6,
        }}
      >
        <View className="flex-row items-center flex-1" style={{ gap: 6 }}>
          <Pressable
            onPress={() => router.back()}
            className="items-center justify-center rounded-full active:bg-bg-muted"
            style={{ width: r.lerp(36, 40), height: r.lerp(36, 40) }}
          >
            <ChevronLeft size={r.lerp(20, 22)} color="#64748b" />
          </Pressable>
          <Text
            className="font-semibold text-fg"
            style={{ fontSize: r.text.lg }}
          >
            {t("transaction.edit_title")}
          </Text>
        </View>
        <Pressable
          onPress={confirmDelete}
          disabled={deleteMut.isPending}
          className="items-center justify-center rounded-full active:bg-bg-muted disabled:opacity-40"
          style={{ width: r.lerp(36, 40), height: r.lerp(36, 40) }}
        >
          <Trash2 size={r.lerp(18, 20)} color="#ef4444" />
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="pb-32"
        keyboardShouldPersistTaps="handled"
      >
        {/* Type segmented */}
        <View
          className="flex-row bg-bg-muted"
          style={{
            marginHorizontal: r.gutter,
            marginTop: r.lerp(10, 14),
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
                onPress={() => {
                  setType(tt);
                  setCategoryId(null);
                }}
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

        {/* Big amount display */}
        <View
          className="items-center"
          style={{
            marginHorizontal: r.gutter,
            marginTop: r.lerp(14, 22),
          }}
        >
          <Text
            className="font-semibold uppercase tracking-wider text-fg-subtle"
            style={{ fontSize: r.amountInput.labelSize }}
          >
            {t("transaction.amount")} ·{" "}
            {selectedAccount?.currency ?? tx.currency}
          </Text>
          <TextInput
            value={amountStr}
            onChangeText={(v) => setAmountStr(v.replace(/[^0-9.,]/g, ""))}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor="#cbd5e1"
            className="w-full text-center font-bold text-fg"
            style={{
              marginTop: 8,
              fontSize: r.amountInput.fontSizeBig,
              paddingVertical: 6,
            }}
          />
          <View
            className="bg-border"
            style={{ height: 1, width: r.lerp(96, 140) }}
          />
        </View>

        {/* Category */}
        <View style={{ marginTop: r.lerp(20, 28) }}>
          <View style={{ paddingHorizontal: r.gutter, marginBottom: 10 }}>
            <SectionLabel>{t("transaction.category")}</SectionLabel>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: r.gutter,
              gap: r.lerp(10, 14),
            }}
          >
            {categories.map((c) => {
              const active = c.id === categoryId;
              const label = c.i18n_key ? t(c.i18n_key) : c.name;
              const tile = r.lerp(52, 64);
              return (
                <Pressable
                  key={c.id}
                  onPress={() => setCategoryId(c.id)}
                  className="items-center"
                  style={{ width: r.lerp(64, 76), gap: 6 }}
                >
                  <View
                    className="items-center justify-center"
                    style={{
                      width: tile,
                      height: tile,
                      borderRadius: r.lerp(14, 18),
                      backgroundColor: c.color ?? "#64748b",
                      opacity: active ? 1 : 0.55,
                      borderWidth: active ? 3 : 0,
                      borderColor: "#fff",
                    }}
                  >
                    <CategoryIcon name={c.icon} size={r.lerp(22, 26)} />
                  </View>
                  <Text
                    numberOfLines={1}
                    className={
                      active ? "font-semibold text-fg" : "text-fg-muted"
                    }
                    style={{ fontSize: r.text.xs }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Account */}
        <View style={{ marginTop: r.lerp(20, 28) }}>
          <View style={{ paddingHorizontal: r.gutter, marginBottom: 10 }}>
            <SectionLabel>{t("transaction.account")}</SectionLabel>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: r.gutter,
              gap: 8,
            }}
          >
            {accounts.map((a) => {
              const active = a.id === accountId;
              return (
                <Pressable
                  key={a.id}
                  onPress={() => setAccountId(a.id)}
                  className={`rounded-full border ${
                    active
                      ? "bg-brand-600 border-brand-600"
                      : "bg-bg-elevated border-border"
                  }`}
                  style={{
                    paddingHorizontal: r.lerp(14, 16),
                    paddingVertical: r.lerp(8, 10),
                  }}
                >
                  <Text
                    className={
                      active
                        ? "font-semibold text-white"
                        : "font-medium text-fg"
                    }
                    style={{ fontSize: r.text.sm }}
                  >
                    {a.name} · {a.currency}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Date */}
        <View
          style={{
            marginHorizontal: r.gutter,
            marginTop: r.lerp(20, 28),
          }}
        >
          <DateField value={occurredAt} onChange={setOccurredAt} />
        </View>

        {/* Note */}
        <View
          style={{
            marginHorizontal: r.gutter,
            marginTop: r.lerp(20, 28),
          }}
        >
          <SectionLabel className="mb-2">{t("transaction.note")}</SectionLabel>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder={t("transaction.note")}
            placeholderTextColor="#94a3b8"
            className="border border-border bg-bg-elevated text-fg"
            style={{
              borderRadius: r.lerp(14, 18),
              paddingHorizontal: r.lerp(12, 16),
              paddingVertical: r.lerp(10, 14),
              fontSize: r.text.base,
            }}
          />
        </View>
      </ScrollView>

      {/* Sticky actions */}
      <View
        className="absolute left-0 right-0 bottom-0 border-t border-border bg-bg"
        style={{
          paddingHorizontal: r.gutter,
          paddingTop: 10,
          paddingBottom: Platform.OS === "ios" ? 28 : 14,
          gap: 8,
        }}
      >
        <Button
          label={t("transaction.save")}
          onPress={save}
          loading={updateMut.isPending}
          size="lg"
        />
        <Button
          label={t("transaction.delete")}
          variant="danger"
          icon={<Trash2 size={16} color="#ef4444" />}
          onPress={confirmDelete}
          loading={deleteMut.isPending}
        />
      </View>
    </SafeAreaView>
  );
}
