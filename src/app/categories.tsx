import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { ChevronLeft, Plus, Tags } from "lucide-react-native";

import {
  CATEGORY_ICON_CHOICES,
  CategoryIcon,
  type CategoryIconName,
} from "@/components/CategoryIcon";
import { Button, Card, IconBadge, SectionLabel } from "@/components/ui";
import { Pressable, ScrollView, Text, TextInput, View } from "@/tw";
import { useAddCategory, useCategories } from "@/hooks/useData";
import { useResponsive } from "@/lib/responsive";
import type { CategoryType } from "@/types/db";

const COLOR_CHOICES = [
  "#ef4444", "#f97316", "#f59e0b", "#eab308",
  "#84cc16", "#22c55e", "#10b981", "#14b8a6",
  "#06b6d4", "#0ea5e9", "#3b82f6", "#6366f1",
  "#8b5cf6", "#a855f7", "#d946ef", "#ec4899",
  "#f43f5e", "#64748b",
];

const TYPES: CategoryType[] = ["expense", "income"];

export default function CategoriesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const r = useResponsive();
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

  const swatchSize = r.lerp(28, 36);
  const iconTile = r.lerp(38, 44);

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg" style={{ flex: 1 }}>
      <View
        className="flex-row items-center justify-between"
        style={{
          paddingHorizontal: 12,
          paddingTop: 10,
          paddingBottom: 8,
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
            {t("categories.title")}
          </Text>
        </View>
        {!adding ? (
          <Pressable
            onPress={() => setAdding(true)}
            className="flex-row items-center rounded-full bg-brand-600 active:bg-brand-700"
            style={{
              height: r.button.heightSm,
              paddingHorizontal: r.lerp(12, 14),
              gap: 6,
            }}
          >
            <Plus size={r.lerp(14, 16)} color="#fff" strokeWidth={2.4} />
            <Text
              className="font-semibold text-white"
              style={{ fontSize: r.text.sm }}
            >
              {t("categories.add")}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {catQ.isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : (
        <ScrollView className="flex-1" contentContainerClassName="pb-10">
          {adding ? (
            <View style={{ marginHorizontal: r.gutter, marginTop: 12 }}>
              <Card>
                <Text
                  className="font-semibold text-fg"
                  style={{ fontSize: r.text.lg }}
                >
                  {t("categories.add")}
                </Text>

                <View style={{ marginTop: r.lerp(12, 16) }}>
                  <SectionLabel className="mb-2">
                    {t("categories.type")}
                  </SectionLabel>
                  <View
                    className="flex-row bg-bg-muted"
                    style={{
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
                </View>

                <View style={{ marginTop: r.lerp(12, 16) }}>
                  <SectionLabel className="mb-2">
                    {t("categories.name")}
                  </SectionLabel>
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder={t("categories.name_placeholder")}
                    placeholderTextColor="#94a3b8"
                    className="border border-border bg-bg text-fg"
                    style={{
                      borderRadius: r.lerp(10, 12),
                      paddingHorizontal: r.lerp(12, 14),
                      paddingVertical: r.lerp(8, 12),
                      fontSize: r.text.base,
                    }}
                  />
                </View>

                <View
                  className="items-center"
                  style={{ marginTop: r.lerp(12, 16) }}
                >
                  <IconBadge color={color} size={r.lerp(52, 64)}>
                    <CategoryIcon name={icon} size={r.lerp(22, 28)} />
                  </IconBadge>
                </View>

                <View style={{ marginTop: r.lerp(12, 16) }}>
                  <SectionLabel className="mb-2">
                    {t("categories.color")}
                  </SectionLabel>
                  <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                    {COLOR_CHOICES.map((c) => {
                      const active = c === color;
                      return (
                        <Pressable
                          key={c}
                          onPress={() => setColor(c)}
                          className="rounded-full"
                          style={{
                            width: swatchSize,
                            height: swatchSize,
                            backgroundColor: c,
                            borderWidth: active ? 3 : 0,
                            borderColor: "#0f172a",
                          }}
                        />
                      );
                    })}
                  </View>
                </View>

                <View style={{ marginTop: r.lerp(12, 16) }}>
                  <SectionLabel className="mb-2">
                    {t("categories.icon")}
                  </SectionLabel>
                  <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                    {CATEGORY_ICON_CHOICES.map((iconName) => {
                      const active = iconName === icon;
                      return (
                        <Pressable
                          key={iconName}
                          onPress={() => setIcon(iconName)}
                          className="items-center justify-center"
                          style={{
                            width: iconTile,
                            height: iconTile,
                            borderRadius: r.lerp(10, 12),
                            backgroundColor: active ? color : "#e2e8f0",
                          }}
                        >
                          <CategoryIcon
                            name={iconName}
                            size={r.lerp(16, 20)}
                            color={active ? "#fff" : "#64748b"}
                          />
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View
                  className="flex-row"
                  style={{ marginTop: r.lerp(16, 22), gap: 8 }}
                >
                  <Button
                    label={t("common.cancel")}
                    variant="secondary"
                    onPress={() => {
                      setAdding(false);
                      setName("");
                    }}
                  />
                  <Button
                    label={t("categories.save")}
                    onPress={save}
                    loading={addMut.isPending}
                  />
                </View>
              </Card>
            </View>
          ) : null}

          {(["expense", "income"] as const).map((kind) => {
            const list = grouped[kind];
            return (
              <View key={kind} style={{ marginTop: r.lerp(18, 24) }}>
                <View
                  style={{
                    marginHorizontal: r.gutter,
                    marginBottom: 8,
                  }}
                >
                  <SectionLabel>{t(`transaction.type.${kind}`)}</SectionLabel>
                </View>
                {list.length === 0 ? (
                  <View
                    className="items-center border border-dashed border-border"
                    style={{
                      marginHorizontal: r.gutter,
                      borderRadius: r.card.radius,
                      paddingVertical: r.lerp(18, 28),
                    }}
                  >
                    <View
                      className="items-center justify-center rounded-full bg-bg-elevated"
                      style={{ width: r.lerp(40, 48), height: r.lerp(40, 48) }}
                    >
                      <Tags size={r.lerp(18, 22)} color="#94a3b8" />
                    </View>
                    <Text
                      className="text-fg-muted"
                      style={{ marginTop: 10, fontSize: r.text.sm }}
                    >
                      {t("common.empty")}
                    </Text>
                  </View>
                ) : (
                  <View
                    className="overflow-hidden border border-border bg-bg-elevated"
                    style={{
                      marginHorizontal: r.gutter,
                      borderRadius: r.card.radius,
                    }}
                  >
                    {list.map((c, idx) => (
                      <View
                        key={c.id}
                        className={`flex-row items-center ${
                          idx > 0 ? "border-t border-border" : ""
                        }`}
                        style={{
                          paddingHorizontal: r.lerp(12, 16),
                          paddingVertical: r.lerp(8, 12),
                          gap: 10,
                        }}
                      >
                        <IconBadge color={c.color ?? "#64748b"} size={r.lerp(34, 40)}>
                          <CategoryIcon name={c.icon} size={r.lerp(15, 18)} />
                        </IconBadge>
                        <Text
                          className="flex-1 text-fg"
                          style={{ fontSize: r.text.base }}
                        >
                          {c.i18n_key ? t(c.i18n_key) : c.name}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
