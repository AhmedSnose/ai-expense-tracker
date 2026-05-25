import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Platform } from "react-native";
import { useTranslation } from "react-i18next";

import { Pressable, Text, TextInput, View } from "@/tw";
import { useProfile, useUpdateGeminiKey } from "@/hooks/useData";
import { useResponsive } from "@/lib/responsive";

export function GeminiKeyRow() {
  const { t } = useTranslation();
  const r = useResponsive();
  const profileQ = useProfile();
  const updateMut = useUpdateGeminiKey();

  const saved = profileQ.data?.gemini_api_key ?? "";
  const [draft, setDraft] = useState<string>(saved);
  const [reveal, setReveal] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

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

  const padX = r.lerp(8, 10);
  const padY = r.lerp(6, 8);
  const radius = r.lerp(8, 10);

  return (
    <View style={{ gap: 6 }}>
      <Text className="text-fg-muted" style={{ fontSize: r.text.xs }}>
        {t("settings.gemini_key_hint")}
      </Text>
      <View className="flex-row items-center" style={{ gap: 6 }}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          secureTextEntry={!reveal}
          placeholder={t("settings.gemini_key_placeholder")}
          placeholderTextColor="#94a3b8"
          autoCapitalize="none"
          autoCorrect={false}
          className="flex-1 border border-border bg-bg text-fg"
          style={{
            borderRadius: radius,
            paddingHorizontal: padX,
            paddingVertical: padY,
            fontSize: r.text.xs,
          }}
        />
        <Pressable
          onPress={() => setReveal((p) => !p)}
          className="border border-border bg-bg active:bg-bg-muted"
          style={{
            borderRadius: radius,
            paddingHorizontal: padX,
            paddingVertical: padY,
          }}
        >
          <Text
            className="font-medium text-fg"
            style={{ fontSize: r.text.xs }}
          >
            {reveal ? t("settings.gemini_key_hide") : t("settings.gemini_key_show")}
          </Text>
        </Pressable>
      </View>
      {!hasSaved ? (
        <Text className="text-danger" style={{ fontSize: r.text.xs }}>
          {t("settings.gemini_key_missing")}
        </Text>
      ) : null}
      <View className="flex-row" style={{ gap: 6, marginTop: 2 }}>
        <Pressable
          onPress={save}
          disabled={!dirty || updateMut.isPending}
          className="flex-1 items-center bg-brand-600 active:bg-brand-700 disabled:opacity-40"
          style={{
            borderRadius: radius,
            paddingVertical: padY,
          }}
        >
          {updateMut.isPending ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text
              className="font-semibold text-white"
              style={{ fontSize: r.text.xs }}
            >
              {savedFlash
                ? t("settings.gemini_key_saved")
                : t("settings.gemini_key_save")}
            </Text>
          )}
        </Pressable>
        {hasSaved ? (
          <Pressable
            onPress={clear}
            className="items-center border border-border bg-bg active:bg-bg-muted"
            style={{
              borderRadius: radius,
              paddingHorizontal: r.lerp(10, 12),
              paddingVertical: padY,
            }}
          >
            <Text
              className="font-medium text-fg"
              style={{ fontSize: r.text.xs }}
            >
              {t("settings.gemini_key_clear")}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
