import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { Mic, Square } from "lucide-react-native";

import { CategoryIcon } from "@/components/CategoryIcon";
import { VoiceMeter } from "@/components/VoiceMeter";
import { Pressable, ScrollView, Text, TextInput, View } from "@/tw";
import {
  useAccounts,
  useAddTransaction,
  useCategories,
  useProfile,
} from "@/hooks/useData";
import { useVoiceCapture } from "@/hooks/useVoiceCapture";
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
  const [type, setType] = useState<TransactionType>("expense");
  const [amountStr, setAmountStr] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const accountsQ = useAccounts();
  const categoriesQ = useCategories();
  const profileQ = useProfile();
  const addMut = useAddTransaction();
  const voice = useVoiceCapture();
  const { parserMode, voiceLanguage } = useSettings();
  const geminiKey = profileQ.data?.gemini_api_key ?? null;

  const accounts = accountsQ.data ?? [];
  const categories = useMemo(
    () => (categoriesQ.data ?? []).filter((c) => c.type === type),
    [categoriesQ.data, type]
  );

  const effectiveAccountId = accountId ?? accounts[0]?.id ?? null;
  const effectiveCategoryId = categoryId ?? categories[0]?.id ?? null;
  const selectedAccount = accounts.find((a) => a.id === effectiveAccountId);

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
      });
      setAmountStr("");
      setNote("");
      setCategoryId(null);
      voice.reset();
      router.push("/(tabs)");
    } catch (e: unknown) {
      notify((e as Error)?.message ?? "Error");
    }
  }

  // When STT finalizes a transcript: parse (local first, Gemini fallback) and
  // commit immediately — voice entries auto-save with no extra clicks.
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
      // Reflect parsed values in the form so user sees what was extracted.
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
      source: "manual",
    });
  }

  const micActive = voice.status === "listening";

  return (
    <SafeAreaView className="flex-1 bg-bg" style={{ flex: 1 }}>
      <ScrollView contentContainerClassName="pb-8">
        <View className="px-5 pt-4 pb-2">
          <Text className="text-2xl font-semibold text-fg">
            {t("common.add")}
          </Text>
        </View>

        {/* Voice */}
        <View className="mx-5 mt-3 rounded-2xl border border-border bg-bg-elevated p-4">
          <View className="flex-row items-center gap-3">
            <Pressable
              onPress={micActive ? voice.stop : voice.start}
              disabled={!voice.supported}
              className={`h-12 w-12 items-center justify-center rounded-full ${
                micActive ? "bg-danger" : "bg-brand-600"
              } disabled:opacity-40`}
            >
              {micActive ? (
                <Square size={20} color="#fff" />
              ) : (
                <Mic size={22} color="#fff" />
              )}
            </Pressable>
            <View className="flex-1 gap-2">
              <Text className="text-sm text-fg-muted">
                {!voice.supported
                  ? t("voice.unsupported")
                  : micActive
                    ? voice.interim || voice.finalText || t("voice.listening")
                    : parsing
                      ? t("voice.understanding")
                      : voice.finalText
                        ? voice.finalText
                        : voiceLanguage === "ar"
                          ? t("voice.hint_ar")
                          : t("voice.hint_en")}
              </Text>
              <Text className="text-[10px] uppercase text-fg-subtle">
                {t("settings.voice_language")}:{" "}
                {voiceLanguage === "ar" ? "العربية" : "English"} ·{" "}
                {parserMode === "ai"
                  ? t("settings.parser_ai")
                  : t("settings.parser_regex")}
              </Text>
              {voice.supported ? (
                <VoiceMeter levels={voice.levels} active={micActive} />
              ) : null}
              {parseError ? (
                <Text className="text-xs text-danger">{parseError}</Text>
              ) : null}
            </View>
            {parsing ? <ActivityIndicator /> : null}
          </View>
        </View>

        {/* Type toggle */}
        <View className="mx-5 mt-5 flex-row gap-2">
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
              const active = c.id === effectiveCategoryId;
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
              const active = a.id === effectiveAccountId;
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

        {/* Save */}
        <View className="mx-5 mt-8">
          <Pressable
            onPress={onSave}
            disabled={addMut.isPending}
            className="items-center rounded-xl bg-brand-600 py-4 active:bg-brand-700 disabled:opacity-60"
          >
            {addMut.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text className="text-base font-medium text-white">
                {t("transaction.save")}
              </Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
