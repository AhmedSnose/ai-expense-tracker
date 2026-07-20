import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Linking, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { ChevronLeft, Mic, Square } from "lucide-react-native";

import { CategoryIcon } from "@/components/CategoryIcon";
import { DateField } from "@/components/DateField";
import { VoiceMeter } from "@/components/VoiceMeter";
import { Button, Card, SectionLabel } from "@/components/ui";
import { Pressable, ScrollView, Text, TextInput, View } from "@/tw";
import {
  useAccounts,
  useAddTransaction,
  useCategories,
  useProfile,
} from "@/hooks/useData";
import { useVoiceCapture } from "@/hooks/useVoiceCapture";
import { useActiveAccountId } from "@/lib/activeAccount";
import { useResponsive } from "@/lib/responsive";
import { useSettings } from "@/lib/settings";
import {
  MissingGeminiKeyError,
  parseTransactionFromVoice,
} from "@/services/gemini";
import { tryLocalParse } from "@/services/localParser";
import type { TransactionType } from "@/types/db";

const TYPES: TransactionType[] = ["expense", "income"];

export default function AddTab() {
  const { t } = useTranslation();
  const router = useRouter();
  const r = useResponsive();
  const [type, setType] = useState<TransactionType>("expense");
  const [amountStr, setAmountStr] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [occurredAt, setOccurredAt] = useState<string>(() =>
    new Date().toISOString()
  );
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const accountsQ = useAccounts();
  const categoriesQ = useCategories();
  const profileQ = useProfile();
  const addMut = useAddTransaction();
  const voice = useVoiceCapture();
  const { parserMode, voiceLanguage } = useSettings();
  const activeAccountId = useActiveAccountId();
  const geminiKey = profileQ.data?.gemini_api_key ?? null;

  const accounts = accountsQ.data ?? [];
  const categories = useMemo(
    () => (categoriesQ.data ?? []).filter((c) => c.type === type),
    [categoriesQ.data, type]
  );

  const effectiveAccountId = accountId ?? activeAccountId ?? accounts[0]?.id ?? null;
  const effectiveCategoryId = categoryId ?? categories[0]?.id ?? null;
  const selectedAccount = accounts.find((a) => a.id === effectiveAccountId);
  const selectedCategory = categories.find((c) => c.id === effectiveCategoryId);

  const voiceVisible = voice.supported;

  function notify(msg: string) {
    if (Platform.OS === "web") window.alert(msg);
    else Alert.alert("", msg);
  }

  async function commit(input: {
    type: TransactionType;
    amount: number;
    categoryId: string | null;
    accountId: string | null;
    note: string | null;
    source: "manual" | "voice";
    occurredAt: string;
  }) {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      notify(t("transaction.amount"));
      return;
    }
    if (!input.accountId) {
      notify(t("transaction.account"));
      return;
    }
    const acc = accounts.find((a) => a.id === input.accountId);
    try {
      await addMut.mutateAsync({
        type: input.type,
        amount: input.amount,
        currency: acc?.currency ?? "EGP",
        account_id: input.accountId,
        category_id: input.categoryId,
        note: input.note,
        source: input.source,
        occurred_at: input.occurredAt,
      });
      setAmountStr("");
      setNote("");
      setCategoryId(null);
      setOccurredAt(new Date().toISOString());
      voice.reset();
      router.push("/(tabs)");
    } catch (e: unknown) {
      notify((e as Error)?.message ?? "Error");
    }
  }

  useEffect(() => {
    const text = voice.finalText.trim();
    if (!text || voice.status === "listening") return;
    let cancelled = false;

    async function handleParsed(parsed: {
      type: TransactionType;
      amount: number;
      category_key: string | null;
      note: string | null;
    }) {
      setType(parsed.type);
      setAmountStr(String(parsed.amount));
      if (parsed.note) setNote(parsed.note);
      const matchingCats = (categoriesQ.data ?? []).filter(
        (c) => c.type === parsed.type
      );
      const catMatch = parsed.category_key
        ? matchingCats.find((c) => c.i18n_key === parsed.category_key)
        : undefined;
      const resolvedCategory = catMatch ?? matchingCats[0] ?? null;
      if (resolvedCategory) setCategoryId(resolvedCategory.id);
      const resolvedAccountId = effectiveAccountId ?? accounts[0]?.id ?? null;
      await commit({
        type: parsed.type,
        amount: parsed.amount,
        categoryId: resolvedCategory?.id ?? null,
        accountId: resolvedAccountId,
        note: parsed.note,
        occurredAt,
        source: "voice",
      });
    }

    if (parserMode === "regex") {
      const local = tryLocalParse(text);
      if (local) {
        setParseError(null);
        handleParsed(local).catch(() => {});
      } else {
        setParseError(t("voice.regex_failed"));
      }
      return;
    }

    (async () => {
      setParsing(true);
      setParseError(null);
      try {
        const parsed = await parseTransactionFromVoice(text, geminiKey);
        if (cancelled) return;
        await handleParsed(parsed);
      } catch (e) {
        if (cancelled) return;
        if (e instanceof MissingGeminiKeyError) {
          setParseError(t("voice.no_key"));
          return;
        }
        const msg = (e as Error).message;
        setParseError(
          msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")
            ? t("voice.ai_quota")
            : msg
        );
      } finally {
        if (!cancelled) setParsing(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.finalText, voice.status, parserMode, geminiKey]);

  function onSave() {
    const amount = parseFloat(amountStr.replace(",", "."));
    commit({
      type,
      amount,
      categoryId: effectiveCategoryId,
      accountId: effectiveAccountId,
      note: note.trim() || null,
      occurredAt,
      source: "manual",
    });
  }

  const micActive = voice.status === "listening";
  const displayAmount = amountStr || "0";

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg" style={{ flex: 1 }}>
      {/* Header */}
      <View
        className="flex-row items-center"
        style={{
          paddingHorizontal: 12,
          paddingTop: 10,
          paddingBottom: 4,
          gap: 6,
        }}
      >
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
          {t("common.add")}
        </Text>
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
            marginTop: r.lerp(6, 10),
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

        {/* Amount */}
        <View
          className="items-center"
          style={{
            marginHorizontal: r.gutter,
            marginTop: r.lerp(14, 20),
          }}
        >
          <Text
            className="font-semibold uppercase tracking-wider text-fg-subtle"
            style={{ fontSize: r.amountInput.labelSize }}
          >
            {t("transaction.amount")} ·{" "}
            {selectedAccount?.currency ?? "EGP"}
          </Text>
          <TextInput
            value={amountStr}
            onChangeText={(v) => setAmountStr(v.replace(/[^0-9.,]/g, ""))}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor="#cbd5e1"
            className="w-full text-center font-bold text-fg"
            style={{
              marginTop: 4,
              fontSize: r.amountInput.fontSize,
              paddingVertical: 4,
            }}
          />
          <View
            className="bg-border"
            style={{ height: 1, width: r.lerp(80, 110) }}
          />
        </View>

        {/* Voice card — only on platforms where it works */}
        {voiceVisible ? (
          <View
            style={{
              marginHorizontal: r.gutter,
              marginTop: r.lerp(14, 20),
            }}
          >
            <Card>
              <View
                className="flex-row items-center"
                style={{ gap: r.lerp(10, 12) }}
              >
                <Pressable
                  onPress={micActive ? voice.stop : voice.start}
                  className={`items-center justify-center rounded-full ${
                    micActive ? "bg-danger" : "bg-brand-600"
                  }`}
                  style={{
                    width: r.lerp(42, 48),
                    height: r.lerp(42, 48),
                  }}
                >
                  {micActive ? (
                    <Square size={r.lerp(16, 18)} color="#fff" />
                  ) : (
                    <Mic size={r.lerp(18, 20)} color="#fff" />
                  )}
                </Pressable>
                <View className="flex-1" style={{ gap: 6 }}>
                  <Text
                    className="text-fg-muted"
                    style={{ fontSize: r.text.sm }}
                  >
                    {micActive
                      ? voice.interim || voice.finalText || t("voice.listening")
                      : parsing
                        ? t("voice.understanding")
                        : voice.finalText
                          ? voice.finalText
                          : voiceLanguage === "ar"
                            ? t("voice.hint_ar")
                            : t("voice.hint_en")}
                  </Text>
                  <VoiceMeter levels={voice.levels} active={micActive} />
                  {voice.error ? (
                    <View style={{ gap: 4 }}>
                      <Text className="text-danger" style={{ fontSize: r.text.xs }}>
                        {voice.error.startsWith("mic.") ? t(voice.error) : voice.error}
                      </Text>
                      {voice.error === "mic.permission_blocked" && Platform.OS !== "web" ? (
                        <Pressable onPress={() => Linking.openSettings()}>
                          <Text className="font-semibold text-brand-600" style={{ fontSize: r.text.xs }}>
                            {t("mic.open_settings")}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : parseError ? (
                    <Text
                      className="text-danger"
                      style={{ fontSize: r.text.xs }}
                    >
                      {parseError}
                    </Text>
                  ) : null}
                </View>
                {parsing ? <ActivityIndicator /> : null}
              </View>
            </Card>
          </View>
        ) : null}

        {/* Category grid */}
        <View style={{ marginTop: r.lerp(14, 18) }}>
          <View
            className="flex-row items-center justify-between"
            style={{ paddingHorizontal: r.gutter, marginBottom: 8 }}
          >
            <SectionLabel>{t("transaction.category")}</SectionLabel>
            <Text
              className="font-medium text-fg-muted"
              style={{ fontSize: r.text.xs }}
            >
              {selectedCategory?.i18n_key
                ? t(selectedCategory.i18n_key)
                : selectedCategory?.name ?? "—"}
            </Text>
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
              const active = c.id === effectiveCategoryId;
              const label = c.i18n_key ? t(c.i18n_key) : c.name;
              const tile = r.lerp(44, 56);
              return (
                <Pressable
                  key={c.id}
                  onPress={() => setCategoryId(c.id)}
                  className="items-center"
                  style={{ width: r.lerp(56, 68), gap: 4 }}
                >
                  <View
                    className="items-center justify-center"
                    style={{
                      width: tile,
                      height: tile,
                      borderRadius: r.lerp(12, 16),
                      backgroundColor: c.color ?? "#64748b",
                      opacity: active ? 1 : 0.5,
                      borderWidth: active ? 2 : 0,
                      borderColor: "#fff",
                    }}
                  >
                    <CategoryIcon name={c.icon} size={r.lerp(18, 22)} />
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
        <View style={{ marginTop: r.lerp(14, 18) }}>
          <View
            style={{ paddingHorizontal: r.gutter, marginBottom: 8 }}
          >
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
              const active = a.id === effectiveAccountId;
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
                    paddingHorizontal: r.lerp(12, 14),
                    paddingVertical: r.lerp(6, 8),
                  }}
                >
                  <Text
                    className={
                      active
                        ? "font-semibold text-white"
                        : "font-medium text-fg"
                    }
                    style={{ fontSize: r.text.xs }}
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
            marginTop: r.lerp(14, 18),
          }}
        >
          <DateField value={occurredAt} onChange={setOccurredAt} />
        </View>

        {/* Note */}
        <View
          style={{
            marginHorizontal: r.gutter,
            marginTop: r.lerp(14, 18),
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

      {/* Sticky save */}
      <View
        className="absolute left-0 right-0 bottom-0 border-t border-border bg-bg"
        style={{
          paddingHorizontal: r.gutter,
          paddingTop: 8,
          paddingBottom: Platform.OS === "ios" ? 24 : 10,
        }}
      >
        <Button
          label={t("transaction.save")}
          onPress={onSave}
          loading={addMut.isPending}
          size="md"
        />
      </View>
    </SafeAreaView>
  );
}
