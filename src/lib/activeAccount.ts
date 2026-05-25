import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";

let current: string | null = null;
let hydrated = false;
let hydratePromise: Promise<void> | null = null;
const listeners = new Set<() => void>();
const STORAGE_KEY = "active_account_id";

function emit() {
  for (const l of listeners) l();
}

async function readStored(): Promise<string | null> {
  if (Platform.OS === "web") {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(STORAGE_KEY);
  }
  return SecureStore.getItemAsync(STORAGE_KEY);
}

async function writeStored(id: string | null): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof window === "undefined") return;
    if (id) window.localStorage.setItem(STORAGE_KEY, id);
    else window.localStorage.removeItem(STORAGE_KEY);
    return;
  }
  if (id) await SecureStore.setItemAsync(STORAGE_KEY, id);
  else await SecureStore.deleteItemAsync(STORAGE_KEY);
}

export function isActiveAccountHydrated(): boolean {
  return hydrated;
}

export async function hydrateActiveAccountId(): Promise<void> {
  if (hydrated) return;
  if (!hydratePromise) {
    hydratePromise = (async () => {
      try {
        const stored = await readStored();
        current = stored ?? null;
      } finally {
        hydrated = true;
        emit();
        hydratePromise = null;
      }
    })();
  }
  await hydratePromise;
}

export function getActiveAccountId(): string | null {
  return current;
}

export function setActiveAccountId(id: string | null) {
  if (current === id) return;
  current = id;
  emit();
  void writeStored(id);
}

export function clearActiveAccountId() {
  setActiveAccountId(null);
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useActiveAccountId(): string | null {
  return useSyncExternalStore(subscribe, getActiveAccountId, getActiveAccountId);
}
