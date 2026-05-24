import { useEffect, useRef } from "react";

import { useProfile, useUpdateGeminiKey } from "@/hooks/useData";

// One-time migration: if the DB profile has no Gemini key but the user still
// has EXPO_PUBLIC_GEMINI_API_KEY in .env, copy it over so the env var can be
// removed (and never baked into the APK). After the first successful write,
// the env var is no longer needed on any client.
const ENV_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? "";

export function BootstrapGeminiKey() {
  const { data: profile, isSuccess } = useProfile();
  const updateMut = useUpdateGeminiKey();
  const triggered = useRef(false);

  useEffect(() => {
    if (triggered.current) return;
    if (!isSuccess || !profile) return;
    if (profile.gemini_api_key && profile.gemini_api_key.length > 0) return;
    if (!ENV_KEY) return;
    triggered.current = true;
    updateMut.mutate(ENV_KEY);
  }, [isSuccess, profile, updateMut]);

  return null;
}
