import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { ChevronLeft, Plus } from "lucide-react-native";

import {
  CATEGORY_ICON_CHOICES,
  CategoryIcon,
  type CategoryIconName,
} from "@/components/CategoryIcon";
import { Pressable, ScrollView, Text, TextInput, View } from "@/tw";
import { useAddCategory, useCategories } from "@/hooks/useData";
import type { CategoryType } from "@/types/db";

const COLOR_CHOICES = [
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#eab308",
  "#84cc16",
  "#22c55e",
  "#10b981",
  "#14b8a6",
  "#06b6d4",
  "#0ea5e9",
  "#3b82f6",
  "#6366f1",
  "#8b5cf6",
  "#a855f7",
  "#d946ef",
  "#ec4899",
  "#f43f5e",
  "#64748b",
];

const TYPES: CategoryType[] = ["expense", "income"];

export default function CategoriesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const catQ = useCategories();
  const addMut = useAddCategory();

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<CategoryType>("expense");
  const [color, setColor] = useState<string>(COLOR_CHOICES[6]);
  const [icon, setIcon] = useState<CategoryIconName>("ShoppingBag");

  const grouped = useMemo(() => {
    const expense = (catQ.data ?? []).filter((c) => c.type === "expense");
    const income = (catQ.data ?? []).filter((c) => c.type === "income");
    return { expense, income };
  }, [catQ.data]);

  function notify(msg: string) {
    if (Platform.OS === "web") window.alert(msg);
    else Alert.alert("", msg);
  }

  async function save() {
    const trimmed = name.trim();
    if (!trimmed) {
      notify(t("categories.name_required"));
      return;
    }
    try {
      await addMut.mutateAsync({
        name: trimmed,
        type,
        color,
        icon,
      });
      setName("");
      setAdding(false);
    } catch (e) {
      notify((e as Error).message);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-bg" style={{ flex: 1 }}>
      <View className="flex-row items-center gap-2 px-3 pt-4 pb-2">
        <Pressable
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center rounded-full active:bg-bg-muted"
        >
          <ChevronLeft size={22} color="#9ca3af" />
        </Pressable>
        <Text className="text-2xl font-semibold text-fg">
          {t("categories.title")}
        </Text>
      </View>

      {catQ.isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : (
        <ScrollView className="flex-1" contentContainerClassName="pb-10">
          {(["expense", "income"] as const).map((kind) => {
            const list = grouped[kind];
            return (
              <View key={kind} className="mt-6">
                <Text className="mx-5 mb-2 text-xs font-semibold uppercase text-fg-subtle">
                  {t(`transaction.type.${kind}`)}
                </Text>
                <View className="border-y border-border bg-bg-elevated">
                  {list.length === 0 ? (
                    <View className="px-5 py-4">
                      <Text className="text-sm text-fg-muted">
                        {t("common.empty")}
                      </Text>
                    </View>
                  ) : (
                    list.map((c, idx) => (
                      <View
                        key={c.id}
                        className={`flex-row items-center gap-3 px-5 py-3 ${
                          idx > 0 ? "border-t border-border" : ""
                        }`}
                      >
                        <View
                          className="h-9 w-9 items-center justify-center rounded-full"
                          style={{ backgroundColor: c.color ?? "#64748b" }}
                        >
                          <CategoryIcon name={c.icon} size={16} />
                        </View>
                        <Text className="flex-1 text-base text-fg">
                          {c.i18n_key ? t(c.i18n_key) : c.name}
                        </Text>
                      </View>
                    ))
                  )}
                </View>
              </View>
            );
          })}

          <View className="mx-5 mt-8">
            {!adding ? (
              <Pressable
                onPress={() => setAdding(true)}
                className="flex-row items-center justify-center gap-2 rounded-xl border border-dashed border-border py-4 active:bg-bg-muted"
              >
                <Plus size={18} color="#9ca3af" />
                <Text className="text-base text-fg">
                  {t("categories.add")}
                </Text>
              </Pressable>
            ) : (
              <View className="rounded-2xl border border-border bg-bg-elevated p-4">
                <Text className="text-lg font-semibold text-fg">
                  {t("categories.add")}
                </Text>

                <View className="mt-4">
                  <Text className="mb-2 text-sm text-fg-muted">
                    {t("categories.type")}
                  </Text>
                  <View className="flex-row gap-2">
                    {TYPES.map((tt) => {
                      const active = tt === type;
                      return (
                        <Pressable
                          key={tt}
                          onPress={() => setType(tt)}
                          className={`flex-1 items-center rounded-xl border py-2 ${
                            active
                              ? "bg-brand-600 border-brand-600"
                              : "bg-bg border-border"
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
                </View>

                <View className="mt-4">
                  <Text className="mb-2 text-sm text-fg-muted">
                    {t("categories.name")}
                  </Text>
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder={t("categories.name_placeholder")}
                    placeholderTextColor="#9ca3af"
                    className="rounded-xl border border-border bg-bg px-4 py-3 text-base text-fg"
                  />
                </View>

                <View className="mt-4">
                  <Text className="mb-2 text-sm text-fg-muted">
                    {t("categories.color")}
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {COLOR_CHOICES.map((c) => {
                      const active = c === color;
                      return (
                        <Pressable
                          key={c}
                          onPress={() => setColor(c)}
                          className="h-9 w-9 items-center justify-center rounded-full"
                          style={{
                            backgroundColor: c,
                            borderWidth: active ? 3 : 0,
                            borderColor: "#1f2937",
                          }}
                        />
                      );
                    })}
                  </View>
                </View>

                <View className="mt-4">
                  <Text className="mb-2 text-sm text-fg-muted">
                    {t("categories.icon")}
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {CATEGORY_ICON_CHOICES.map((iconName) => {
                      const active = iconName === icon;
                      return (
                        <Pressable
                          key={iconName}
                          onPress={() => setIcon(iconName)}
                          className="h-10 w-10 items-center justify-center rounded-xl"
                          style={{
                            backgroundColor: active ? color : "#1f2937",
                            opacity: active ? 1 : 0.5,
                          }}
                        >
                          <CategoryIcon name={iconName} size={18} />
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View className="mt-6 flex-row gap-2">
                  <Pressable
                    onPress={() => {
                      setAdding(false);
                      setName("");
                    }}
                    className="flex-1 items-center rounded-xl border border-border bg-bg py-3 active:bg-bg-muted"
                  >
                    <Text className="text-base text-fg">
                      {t("common.cancel")}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={save}
                    disabled={addMut.isPending}
                    className="flex-1 items-center rounded-xl bg-brand-600 py-3 active:bg-brand-700 disabled:opacity-60"
                  >
                    {addMut.isPending ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text className="text-base font-medium text-white">
                        {t("categories.save")}
                      </Text>
                    )}
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
