import { useSyncExternalStore } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

export type VoiceLanguage = "en" | "ar";
export type ParserMode = "ai" | "regex";

export type AppSettings = {
  voiceLanguage: VoiceLanguage;
  parserMode: ParserMode;
};

const KEYS = {
  voiceLanguage: "settings.voice.language",
  parserMode: "settings.parser.mode",
} as const;

const DEFAULTS: AppSettings = {
  voiceLanguage: "en",
  parserMode: "ai",
};

function readKey(key: string): string | null {
  if (Platform.OS === "web") {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(key);
  }
  return SecureStore.getItem(key);
}

function writeKey(key: string, value: string) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.localStorage.setItem(key, value);
    return;
  }
  SecureStore.setItem(key, value);
}

function loadSettings(): AppSettings {
  const v = readKey(KEYS.voiceLanguage);
  const p = readKey(KEYS.parserMode);
  return {
    voiceLanguage: v === "ar" || v === "en" ? v : DEFAULTS.voiceLanguage,
    parserMode: p === "ai" || p === "regex" ? p : DEFAULTS.parserMode,
  };
}

let current: AppSettings = loadSettings();
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function getSettings(): AppSettings {
  return current;
}

export function setVoiceLanguage(lang: VoiceLanguage) {
  if (current.voiceLanguage === lang) return;
  current = { ...current, voiceLanguage: lang };
  writeKey(KEYS.voiceLanguage, lang);
  emit();
}

export function setParserMode(mode: ParserMode) {
  if (current.parserMode === mode) return;
  current = { ...current, parserMode: mode };
  writeKey(KEYS.parserMode, mode);
  emit();
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useSettings(): AppSettings {
  return useSyncExternalStore(subscribe, getSettings, getSettings);
}
