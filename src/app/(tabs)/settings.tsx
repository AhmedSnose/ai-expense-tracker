import { Alert, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { ChevronRight } from "lucide-react-native";

import { GeminiKeyRow } from "@/components/GeminiKeyRow";
import { Pressable, ScrollView, Text, View } from "@/tw";
import { setAppLanguage, type AppLanguage } from "@/i18n";
import {
  setParserMode,
  setVoiceLanguage,
  useSettings,
  type ParserMode,
  type VoiceLanguage,
} from "@/lib/settings";
import { supabase } from "@/services/supabase";

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View className="mt-6">
      <Text className="mx-5 mb-2 text-xs font-semibold uppercase text-fg-subtle">
        {title}
      </Text>
      <View className="border-y border-border bg-bg-elevated">{children}</View>
    </View>
  );
}

function NavRow({
  label,
  value,
  onPress,
  destructive,
}: {
  label: string;
  value?: string;
  onPress?: () => void;
  destructive?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center justify-between px-5 py-4 active:bg-bg-muted"
    >
      <Text
        className={`text-base ${destructive ? "text-danger" : "text-fg"}`}
      >
        {label}
      </Text>
      <View className="flex-row items-center gap-1">
        {value ? (
          <Text className="text-base text-fg-muted">{value}</Text>
        ) : null}
        {onPress ? <ChevronRight size={18} color="#9ca3af" /> : null}
      </View>
    </Pressable>
  );
}

function SegmentedRow<T extends string>({
  label,
  hint,
  value,
  options,
  onChange,
}: {
  label: string;
  hint?: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (next: T) => void;
}) {
  return (
    <View className="px-5 py-4">
      <Text className="text-base text-fg">{label}</Text>
      {hint ? (
        <Text className="mt-1 text-xs text-fg-muted">{hint}</Text>
      ) : null}
      <View className="mt-3 flex-row gap-2">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => onChange(opt.value)}
              className={`flex-1 items-center rounded-lg border py-2 ${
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
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function SettingsTab() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const settings = useSettings();
  const currentLang = i18n.language as AppLanguage;

  async function switchAppLanguage(next: AppLanguage) {
    if (next === currentLang) return;
    const { requiresReload } = await setAppLanguage(next);
    if (requiresReload) {
      const msg =
        next === "ar"
          ? "أعد تشغيل التطبيق لتفعيل اتجاه الكتابة من اليمين لليسار."
          : "Please restart the app for the layout direction to update.";
      if (Platform.OS === "web") window.alert(msg);
      else Alert.alert(t("settings.language"), msg);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-bg" style={{ flex: 1 }}>
      <View className="px-5 pt-4 pb-2">
        <Text className="text-2xl font-semibold text-fg">
          {t("tabs.settings")}
        </Text>
      </View>
      <ScrollView className="flex-1" contentContainerClassName="pb-10">
        <Section title={t("settings.section.appearance")}>
          <SegmentedRow<AppLanguage>
            label={t("settings.language")}
            hint={t("settings.language_hint")}
            value={currentLang === "ar" ? "ar" : "en"}
            options={[
              { value: "en", label: "English" },
              { value: "ar", label: "العربية" },
            ]}
            onChange={switchAppLanguage}
          />
        </Section>

        <Section title={t("settings.section.voice")}>
          <SegmentedRow<VoiceLanguage>
            label={t("settings.voice_language")}
            hint={t("settings.voice_language_hint")}
            value={settings.voiceLanguage}
            options={[
              { value: "en", label: "English" },
              { value: "ar", label: "العربية" },
            ]}
            onChange={setVoiceLanguage}
          />
          <View className="h-px bg-border" />
          <SegmentedRow<ParserMode>
            label={t("settings.parser_mode")}
            hint={t("settings.parser_mode_hint")}
            value={settings.parserMode}
            options={[
              { value: "ai", label: t("settings.parser_ai") },
              { value: "regex", label: t("settings.parser_regex") },
            ]}
            onChange={setParserMode}
          />
          <View className="h-px bg-border" />
          <GeminiKeyRow />
        </Section>

        <Section title={t("settings.section.data")}>
          <NavRow
            label={t("settings.categories")}
            onPress={() => router.push("/categories")}
          />
        </Section>

        <Section title={t("settings.section.account")}>
          <NavRow
            label={t("auth.sign_out")}
            destructive
            onPress={() => supabase.auth.signOut()}
          />
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}
