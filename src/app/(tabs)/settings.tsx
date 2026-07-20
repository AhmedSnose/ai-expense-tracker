import { useState } from "react";
import { Alert, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react-native";

import { GeminiKeyRow } from "@/components/GeminiKeyRow";
import { ScreenHeader, SectionLabel } from "@/components/ui";
import { Pressable, ScrollView, Text, View } from "@/tw";
import { setAppLanguage, type AppLanguage } from "@/i18n";
import {
  exportTransactionsXlsx,
  importTransactionsXlsx,
} from "@/services/excel";
import {
  setParserMode,
  setVoiceLanguage,
  useSettings,
  type ParserMode,
  type VoiceLanguage,
} from "@/lib/settings";
import { useResponsive, type Responsive } from "@/lib/responsive";

function Section({
  title,
  children,
  r,
}: {
  title: string;
  children: React.ReactNode;
  r: Responsive;
}) {
  return (
    <View style={{ marginTop: r.lerp(14, 18) }}>
      <View style={{ marginHorizontal: r.gutter, marginBottom: 6 }}>
        <SectionLabel>{title}</SectionLabel>
      </View>
      <View
        className="overflow-hidden border border-border bg-bg-elevated"
        style={{ marginHorizontal: r.gutter, borderRadius: r.lerp(14, 18) }}
      >
        {children}
      </View>
    </View>
  );
}

function Divider() {
  return <View className="bg-border" style={{ height: 1 }} />;
}

function NavRow({
  label,
  value,
  onPress,
  destructive,
  r,
}: {
  label: string;
  value?: string;
  onPress?: () => void;
  destructive?: boolean;
  r: Responsive;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center justify-between active:bg-bg-muted"
      style={{
        paddingHorizontal: r.lerp(12, 16),
        paddingVertical: r.lerp(10, 14),
      }}
    >
      <Text
        className={`${destructive ? "text-danger" : "text-fg"} font-medium`}
        style={{ fontSize: r.text.sm }}
      >
        {label}
      </Text>
      <View className="flex-row items-center" style={{ gap: 4 }}>
        {value ? (
          <Text className="text-fg-muted" style={{ fontSize: r.text.sm }}>
            {value}
          </Text>
        ) : null}
        {onPress ? <ChevronRight size={16} color="#94a3b8" /> : null}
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
  r,
}: {
  label: string;
  hint?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
  r: Responsive;
}) {
  return (
    <View
      style={{
        paddingHorizontal: r.lerp(12, 16),
        paddingVertical: r.lerp(10, 14),
      }}
    >
      <View className="flex-row items-center justify-between" style={{ gap: 12 }}>
        <View className="flex-1">
          <Text className="font-medium text-fg" style={{ fontSize: r.text.sm }}>
            {label}
          </Text>
          {hint ? (
            <Text
              className="text-fg-muted"
              style={{ marginTop: 2, fontSize: r.text.xs }}
            >
              {hint}
            </Text>
          ) : null}
        </View>
        <View
          className="flex-row bg-bg-muted"
          style={{ borderRadius: 9999, padding: 2 }}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => onChange(opt.value)}
                className={active ? "bg-brand-600" : ""}
                style={{
                  borderRadius: 9999,
                  paddingHorizontal: r.lerp(10, 12),
                  paddingVertical: r.lerp(4, 6),
                }}
              >
                <Text
                  className={
                    active ? "font-semibold text-white" : "font-medium text-fg-muted"
                  }
                  style={{ fontSize: r.text.xs }}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export default function SettingsTab() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const r = useResponsive();
  const settings = useSettings();
  const queryClient = useQueryClient();
  const currentLang = i18n.language as AppLanguage;
  const [busy, setBusy] = useState<null | "export" | "import">(null);

  function notify(msg: string) {
    if (Platform.OS === "web") window.alert(msg);
    else Alert.alert("", msg);
  }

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

  async function handleExport() {
    if (busy) return;
    setBusy("export");
    try {
      const { count } = await exportTransactionsXlsx();
      notify(
        count === 0
          ? t("settings.export_empty")
          : t("settings.export_done", { count })
      );
    } catch {
      notify(t("settings.excel_error"));
    } finally {
      setBusy(null);
    }
  }

  async function handleImport() {
    if (busy) return;
    setBusy("import");
    try {
      const res = await importTransactionsXlsx();
      if (res) {
        notify(
          t("settings.import_done", { added: res.added, skipped: res.skipped })
        );
        queryClient.invalidateQueries({ queryKey: ["transactions"] });
        queryClient.invalidateQueries({ queryKey: ["categories"] });
      }
    } catch (e) {
      notify(
        (e as Error).message === "NO_ACCOUNTS"
          ? t("settings.import_no_accounts")
          : t("settings.excel_error")
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg" style={{ flex: 1 }}>
      <ScreenHeader title={t("tabs.settings")} />
      <ScrollView className="flex-1" contentContainerClassName="pb-32">
        <Section title={t("settings.section.appearance")} r={r}>
          <SegmentedRow<AppLanguage>
            label={t("settings.language")}
            hint={t("settings.language_hint")}
            value={currentLang === "ar" ? "ar" : "en"}
            options={[
              { value: "en", label: "EN" },
              { value: "ar", label: "AR" },
            ]}
            onChange={switchAppLanguage}
            r={r}
          />
        </Section>

        <Section title={t("settings.section.voice")} r={r}>
          <SegmentedRow<VoiceLanguage>
            label={t("settings.voice_language")}
            hint={t("settings.voice_language_hint")}
            value={settings.voiceLanguage}
            options={[
              { value: "en", label: "EN" },
              { value: "ar", label: "AR" },
            ]}
            onChange={setVoiceLanguage}
            r={r}
          />
          <Divider />
          <SegmentedRow<ParserMode>
            label={t("settings.parser_mode")}
            hint={t("settings.parser_mode_hint")}
            value={settings.parserMode}
            options={[
              { value: "ai", label: "AI" },
              { value: "regex", label: "Regex" },
            ]}
            onChange={setParserMode}
            r={r}
          />
          <Divider />
          <View
            style={{
              paddingHorizontal: r.lerp(12, 16),
              paddingVertical: r.lerp(10, 14),
            }}
          >
            <Text className="font-medium text-fg" style={{ fontSize: r.text.sm }}>
              {t("settings.gemini_key")}
            </Text>
            <View style={{ marginTop: 8 }}>
              <GeminiKeyRow />
            </View>
          </View>
        </Section>

        <Section title={t("settings.section.data")} r={r}>
          <NavRow
            label={t("settings.categories")}
            onPress={() => router.push("/categories")}
            r={r}
          />
          <Divider />
          <NavRow
            label={t("settings.export_excel")}
            value={busy === "export" ? t("common.loading") : undefined}
            onPress={handleExport}
            r={r}
          />
          <Divider />
          <NavRow
            label={t("settings.import_excel")}
            value={busy === "import" ? t("common.loading") : undefined}
            onPress={handleImport}
            r={r}
          />
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}
