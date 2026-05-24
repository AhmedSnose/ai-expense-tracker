import { I18nManager, Platform } from "react-native";
import * as Localization from "expo-localization";
import * as SecureStore from "expo-secure-store";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import ar from "./ar.json";
import en from "./en.json";

export type AppLanguage = "en" | "ar";

const LANG_KEY = "app.language";
const RTL_LANGS: AppLanguage[] = ["ar"];

function getStoredLanguage(): AppLanguage | null {
  if (Platform.OS === "web") {
    if (typeof window === "undefined") return null;
    const v = window.localStorage.getItem(LANG_KEY);
    return v === "en" || v === "ar" ? v : null;
  }
  const v = SecureStore.getItem(LANG_KEY);
  return v === "en" || v === "ar" ? v : null;
}

function persistLanguage(lang: AppLanguage) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined")
      window.localStorage.setItem(LANG_KEY, lang);
  } else {
    SecureStore.setItem(LANG_KEY, lang);
  }
}

function detectInitialLanguage(): AppLanguage {
  const stored = getStoredLanguage();
  if (stored) return stored;
  const deviceLocale = Localization.getLocales()[0]?.languageCode ?? "en";
  return deviceLocale === "ar" ? "ar" : "en";
}

const initialLanguage = detectInitialLanguage();

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ar: { translation: ar },
  },
  lng: initialLanguage,
  fallbackLng: "en",
  interpolation: { escapeValue: false },
  returnNull: false,
});

// Sync RTL on first load
const shouldBeRTL = RTL_LANGS.includes(initialLanguage);
if (Platform.OS !== "web" && I18nManager.isRTL !== shouldBeRTL) {
  I18nManager.allowRTL(shouldBeRTL);
  I18nManager.forceRTL(shouldBeRTL);
}
if (Platform.OS === "web" && typeof document !== "undefined") {
  document.documentElement.dir = shouldBeRTL ? "rtl" : "ltr";
  document.documentElement.lang = initialLanguage;
}

export async function setAppLanguage(lang: AppLanguage): Promise<{
  requiresReload: boolean;
}> {
  persistLanguage(lang);
  await i18n.changeLanguage(lang);

  const nextRTL = RTL_LANGS.includes(lang);

  if (Platform.OS === "web") {
    if (typeof document !== "undefined") {
      document.documentElement.dir = nextRTL ? "rtl" : "ltr";
      document.documentElement.lang = lang;
    }
    return { requiresReload: false };
  }

  if (I18nManager.isRTL !== nextRTL) {
    I18nManager.allowRTL(nextRTL);
    I18nManager.forceRTL(nextRTL);
    return { requiresReload: true };
  }
  return { requiresReload: false };
}

export default i18n;
