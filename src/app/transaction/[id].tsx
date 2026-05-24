import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft, Trash2 } from "lucide-react-native";

import { CategoryIcon } from "@/components/CategoryIcon";
import { Pressable, ScrollView, Text, TextInput, View } from "@/tw";
import {
  useAccounts,
  useCategories,
  useDeleteTransaction,
  useTransactions,
  useUpdateTransaction,
} from "@/hooks/useData";
import type { TransactionType } from "@/types/db";

const TYPES: TransactionType[] = ["expense", "income"];

export default function EditTransactionScreen() {
  const { t } = useTranslation();
  const router = useRouter();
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

  useEffect(() => {
    if (!tx) return;
    setType(tx.type === "transfer" ? "expense" : tx.type);
    setAmountStr(String(tx.amount));
    setCategoryId(tx.category_id);
    setAccountId(tx.account_id);
    setNote(tx.note ?? "");
  }, [tx]);

  const accounts = accountsQ.data ?? [];
  const categories = useMemo(
    () => (categoriesQ.data ?? []).filter((c) => c.type === type),
    [categoriesQ.data, type]
  );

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
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: doDelete,
      },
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
      <SafeAreaView className="flex-1 bg-bg" style={{ flex: 1 }}>
        <View className="flex-row items-center gap-2 px-3 pt-4 pb-2">
          <Pressable
            onPress={() => router.back()}
            className="h-9 w-9 items-center justify-center rounded-full active:bg-bg-muted"
          >
            <ChevronLeft size={22} color="#9ca3af" />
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
    <SafeAreaView className="flex-1 bg-bg" style={{ flex: 1 }}>
      <View className="flex-row items-center justify-between gap-2 px-3 pt-4 pb-2">
        <View className="flex-row items-center gap-2 flex-1">
          <Pressable
            onPress={() => router.back()}
            className="h-9 w-9 items-center justify-center rounded-full active:bg-bg-muted"
          >
            <ChevronLeft size={22} color="#9ca3af" />
          </Pressable>
          <Text className="text-2xl font-semibold text-fg">
            {t("transaction.edit_title")}
          </Text>
        </View>
        <Pressable
          onPress={confirmDelete}
          disabled={deleteMut.isPending}
          className="h-9 w-9 items-center justify-center rounded-full active:bg-bg-muted disabled:opacity-40"
        >
          <Trash2 size={20} color="#ef4444" />
        </Pressable>
      </View>

      <ScrollView contentContainerClassName="pb-10">
        {/* Type toggle */}
        <View className="mx-5 mt-3 flex-row gap-2">
          {TYPES.map((tt) => {
            const active = tt === type;
            return (
              <Pressable
                key={tt}
                onPress={() => {
                  setType(tt);
                  setCategoryId(null);
                }}
                className={`flex-1 items-center rounded-xl border py-3 ${
                  active
                    ? "bg-brand-600 border-brand-600"
                    : "bg-bg-elevated border-border"
                }`}
              >
                <Text
                  className={
                    active
                      ? "text-base font-medium text-white"
                      : "text-base text-fg"
                  }
                >
                  {t(`transaction.type.${tt}`)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Amount */}
        <View className="mx-5 mt-5">
          <Text className="mb-2 text-sm text-fg-muted">
            {t("transaction.amount")}
          </Text>
          <TextInput
            value={amountStr}
            onChangeText={setAmountStr}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor="#9ca3af"
            className="rounded-xl border border-border bg-bg-elevated px-4 py-4 text-3xl text-fg"
          />
        </View>

        {/* Category */}
        <View className="mt-6">
          <Text className="mx-5 mb-2 text-sm text-fg-muted">
            {t("transaction.category")}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="px-5 gap-3"
          >
            {categories.map((c) => {
              const active = c.id === categoryId;
              const label = c.i18n_key ? t(c.i18n_key) : c.name;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => setCategoryId(c.id)}
                  className={`items-center gap-1.5 ${active ? "opacity-100" : "opacity-70"}`}
                >
                  <View
                    className="h-14 w-14 items-center justify-center rounded-2xl"
                    style={{
                      backgroundColor: c.color ?? "#64748b",
                      borderWidth: active ? 2 : 0,
                      borderColor: "#1f2937",
                    }}
                  >
                    <CategoryIcon name={c.icon} size={24} />
                  </View>
                  <Text className="text-xs text-fg">{label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Account */}
        <View className="mt-6">
          <Text className="mx-5 mb-2 text-sm text-fg-muted">
            {t("transaction.account")}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="px-5 gap-2"
          >
            {accounts.map((a) => {
              const active = a.id === accountId;
              return (
                <Pressable
                  key={a.id}
                  onPress={() => setAccountId(a.id)}
                  className={`rounded-full border px-4 py-2 ${
                    active
                      ? "bg-brand-600 border-brand-600"
                      : "bg-bg-elevated border-border"
                  }`}
                >
                  <Text className={active ? "text-white" : "text-fg"}>
                    {a.name} · {a.currency}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Note */}
        <View className="mx-5 mt-6">
          <Text className="mb-2 text-sm text-fg-muted">
            {t("transaction.note")}
          </Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="…"
            placeholderTextColor="#9ca3af"
            className="rounded-xl border border-border bg-bg-elevated px-4 py-3 text-base text-fg"
          />
        </View>

        {/* Actions */}
        <View className="mx-5 mt-8 gap-3">
          <Pressable
            onPress={save}
            disabled={updateMut.isPending}
            className="items-center rounded-xl bg-brand-600 py-4 active:bg-brand-700 disabled:opacity-60"
          >
            {updateMut.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text className="text-base font-medium text-white">
                {t("transaction.save")}
              </Text>
            )}
          </Pressable>
          <Pressable
            onPress={confirmDelete}
            disabled={deleteMut.isPending}
            className="flex-row items-center justify-center gap-2 rounded-xl border border-danger py-3 active:bg-bg-muted disabled:opacity-60"
          >
            {deleteMut.isPending ? (
              <ActivityIndicator color="#ef4444" />
            ) : (
              <>
                <Trash2 size={18} color="#ef4444" />
                <Text className="text-base font-medium text-danger">
                  {t("transaction.delete")}
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
