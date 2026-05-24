import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Platform } from "react-native";
import { useTranslation } from "react-i18next";

import { Pressable, Text, TextInput, View } from "@/tw";
import { useProfile, useUpdateGeminiKey } from "@/hooks/useData";

export function GeminiKeyRow() {
  const { t } = useTranslation();
  const profileQ = useProfile();
  const updateMut = useUpdateGeminiKey();

  const saved = profileQ.data?.gemini_api_key ?? "";
  const [draft, setDraft] = useState<string>(saved);
  const [reveal, setReveal] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  // Sync local draft if the profile changes (e.g. bootstrap copy completes).
  useEffect(() => {
    setDraft(saved);
  }, [saved]);

  function notify(msg: string) {
    if (Platform.OS === "web") window.alert(msg);
    else Alert.alert("", msg);
  }

  async function save() {
    try {
      await updateMut.mutateAsync(draft.trim() || null);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1500);
    } catch (e) {
      notify((e as Error).message);
    }
  }

  async function clear() {
    setDraft("");
    try {
      await updateMut.mutateAsync(null);
    } catch (e) {
      notify((e as Error).message);
    }
  }

  const dirty = draft.trim() !== (saved ?? "");
  const hasSaved = saved.length > 0;

  return (
    <View className="px-5 py-4">
      <Text className="text-base text-fg">{t("settings.gemini_key")}</Text>
      <Text className="mt-1 text-xs text-fg-muted">
        {t("settings.gemini_key_hint")}
      </Text>

      <View className="mt-3 flex-row items-center gap-2">
        <TextInput
          value={draft}
          onChangeText={setDraft}
          secureTextEntry={!reveal}
          placeholder={t("settings.gemini_key_placeholder")}
          placeholderTextColor="#9ca3af"
          autoCapitalize="none"
          autoCorrect={false}
          className="flex-1 rounded-xl border border-border bg-bg px-3 py-2 text-sm text-fg"
        />
        <Pressable
          onPress={() => setReveal((r) => !r)}
          className="rounded-lg border border-border bg-bg px-3 py-2 active:bg-bg-muted"
        >
          <Text className="text-xs text-fg">
            {reveal ? t("settings.gemini_key_hide") : t("settings.gemini_key_show")}
          </Text>
        </Pressable>
      </View>

      {!hasSaved ? (
        <Text className="mt-2 text-xs text-danger">
          {t("settings.gemini_key_missing")}
        </Text>
      ) : null}

      <View className="mt-3 flex-row gap-2">
        <Pressable
          onPress={save}
          disabled={!dirty || updateMut.isPending}
          className="flex-1 items-center rounded-lg bg-brand-600 py-2 active:bg-brand-700 disabled:opacity-40"
        >
          {updateMut.isPending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text className="text-sm font-medium text-white">
              {savedFlash
                ? t("settings.gemini_key_saved")
                : t("settings.gemini_key_save")}
            </Text>
          )}
        </Pressable>
        {hasSaved ? (
          <Pressable
            onPress={clear}
            className="items-center rounded-lg border border-border bg-bg px-4 py-2 active:bg-bg-muted"
          >
            <Text className="text-sm text-fg">
              {t("settings.gemini_key_clear")}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
