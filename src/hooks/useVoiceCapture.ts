import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

import { useSettings } from "@/lib/settings";

type WebSpeechResult = { 0: { transcript: string }; isFinal: boolean };
type WebSpeechResultList = { length: number } & { [i: number]: WebSpeechResult };
type WebSpeechEvent = { resultIndex: number; results: WebSpeechResultList };

type WebSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: WebSpeechEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type Status = "idle" | "listening" | "error";

const LEVEL_BARS = 12;

function extractNativeTranscript(event: unknown): string {
  if (!event || typeof event !== "object") return "";

  const rowsRaw = (event as { results?: unknown }).results;
  if (!Array.isArray(rowsRaw)) {
    const direct = (event as { transcript?: unknown }).transcript;
    return typeof direct === "string" ? direct.trim() : "";
  }

  type Candidate = { text: string; confidence: number };
  const candidates: Candidate[] = [];

  for (const row of rowsRaw) {
    if (typeof row === "string") {
      const text = row.trim();
      if (text) candidates.push({ text, confidence: -1 });
      continue;
    }
    if (!row || typeof row !== "object") continue;

    const text = (row as { transcript?: unknown }).transcript;
    const confidenceRaw = (row as { confidence?: unknown }).confidence;
    const confidence =
      typeof confidenceRaw === "number" && Number.isFinite(confidenceRaw)
        ? confidenceRaw
        : -1;

    if (typeof text === "string") {
      const trimmed = text.trim();
      if (trimmed) candidates.push({ text: trimmed, confidence });
    }
  }

  if (candidates.length === 0) return "";
  candidates.sort((a, b) => b.confidence - a.confidence);
  return candidates[0].text;
}

function getWebRecognition(): (new () => WebSpeechRecognition) | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => WebSpeechRecognition;
    webkitSpeechRecognition?: new () => WebSpeechRecognition;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function useVoiceCapture() {
  const { voiceLanguage } = useSettings();
  const [status, setStatus] = useState<Status>("idle");
  const [interim, setInterim] = useState("");
  const [finalText, setFinalText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [levels, setLevels] = useState<number[]>(() =>
    new Array(LEVEL_BARS).fill(0)
  );

  const recognitionRef = useRef<WebSpeechRecognition | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const nativeListenersRef = useRef<{ remove: () => void }[]>([]);
  const interimRef = useRef("");
  const finalRef = useRef("");

  // Voice is supported on web (Web Speech API) and on iOS/Android (expo-speech-recognition).
  const supported =
    Platform.OS === "web"
      ? getWebRecognition() !== null
      : Platform.OS === "ios" || Platform.OS === "android";

  const teardownAudio = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      audioCtxRef.current.close().catch(() => {});
    }
    audioCtxRef.current = null;
    analyserRef.current = null;
    setLevels(new Array(LEVEL_BARS).fill(0));
  }, []);

  const setupAudio = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const Ctor =
        (window as unknown as { AudioContext?: typeof AudioContext })
          .AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.6;
      source.connect(analyser);
      analyserRef.current = analyser;

      const bins = analyser.frequencyBinCount;
      const data = new Uint8Array(bins);
      const groupSize = Math.max(1, Math.floor(bins / LEVEL_BARS));

      const tick = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(data);
        const out = new Array(LEVEL_BARS);
        for (let i = 0; i < LEVEL_BARS; i++) {
          let sum = 0;
          let count = 0;
          for (let j = 0; j < groupSize; j++) {
            const idx = i * groupSize + j;
            if (idx < bins) {
              sum += data[idx];
              count++;
            }
          }
          const avg = count > 0 ? sum / count : 0;
          out[i] = Math.min(1, avg / 180);
        }
        setLevels(out);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // Audio meter is best-effort; speech recognition still works without it.
    }
  }, []);

  const teardownNative = useCallback(() => {
    for (const sub of nativeListenersRef.current) {
      try { sub.remove(); } catch { /* noop */ }
    }
    nativeListenersRef.current = [];
    setLevels(new Array(LEVEL_BARS).fill(0));
  }, []);

  const startNative = useCallback(async () => {
    const mod = await import("expo-speech-recognition");
    const { ExpoSpeechRecognitionModule } = mod;
    teardownNative();

    // Android only needs microphone permission, and requesting it directly
    // is more reliable for first-time prompt behavior.
    const current =
      Platform.OS === "android"
        ? await ExpoSpeechRecognitionModule.getMicrophonePermissionsAsync()
        : await ExpoSpeechRecognitionModule.getPermissionsAsync();

    if (!current.granted) {
      const next =
        Platform.OS === "android"
          ? await ExpoSpeechRecognitionModule.requestMicrophonePermissionsAsync()
          : await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!next.granted) {
        setError(next.canAskAgain ? "mic.permission_denied" : "mic.permission_blocked");
        setStatus("error");
        return;
      }
    }

    if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
      setError("mic.service_unavailable");
      setStatus("error");
      return;
    }

    const lang = voiceLanguage === "ar" ? "ar-EG" : "en-US";

    const startSub = ExpoSpeechRecognitionModule.addListener("start", () => {
      setStatus("listening");
    });
    const onNativeResult = (e: { isFinal?: boolean; results?: unknown }) => {
      const text = extractNativeTranscript(e);
      if (!text) return;
      if (e.isFinal) {
        finalRef.current = (finalRef.current + " " + text).trim();
        setFinalText(finalRef.current);
        setInterim("");
        interimRef.current = "";
      } else {
        interimRef.current = text;
        setInterim(text);
      }
    };

    const resultSub = ExpoSpeechRecognitionModule.addListener("result", onNativeResult);
    let legacyResultsSub: { remove: () => void } | null = null;
    if (Platform.OS === "android") {
      try {
        legacyResultsSub = ExpoSpeechRecognitionModule.addListener(
          "results" as never,
          onNativeResult as never
        );
      } catch {
        legacyResultsSub = null;
      }
    }
    const errorSub = ExpoSpeechRecognitionModule.addListener("error", (e) => {
      const code = e.error;
      if (code === "no-speech" || code === "aborted" || code === "client") return;
      if (code === "not-allowed") {
        setError("mic.permission_denied");
      } else if (code === "service-not-allowed" || code === "language-not-supported") {
        setError("mic.service_unavailable");
      } else {
        setError(code || "Voice error");
      }
      setStatus("error");
      teardownNative();
    });
    const volSub = ExpoSpeechRecognitionModule.addListener("volumechange", (e) => {
      // value is 0..10; map to bars
      const v = Math.max(0, Math.min(1, (e.value ?? 0) / 10));
      const bars = new Array(LEVEL_BARS).fill(0).map((_, i) => {
        const phase = (Date.now() / 60 + i * 13) % 100;
        return Math.max(0, v * (0.5 + 0.5 * Math.sin(phase / 8)));
      });
      setLevels(bars);
    });
    const endSub = ExpoSpeechRecognitionModule.addListener("end", () => {
      if (!finalRef.current && interimRef.current) {
        finalRef.current = interimRef.current;
        setFinalText(interimRef.current);
      }
      setStatus((s) => (s === "listening" ? "idle" : s));
      teardownNative();
    });
    const nomatchSub = ExpoSpeechRecognitionModule.addListener("nomatch", () => {
      setStatus((s) => (s === "listening" ? "idle" : s));
    });
    nativeListenersRef.current = [startSub, resultSub, errorSub, volSub, endSub];
    if (legacyResultsSub) nativeListenersRef.current.push(legacyResultsSub);
    nativeListenersRef.current.push(nomatchSub);

    try {
      ExpoSpeechRecognitionModule.start({
        lang,
        interimResults: true,
        // Native dictation is more reliable for short commands in non-continuous mode.
        continuous: false,
        maxAlternatives: 1,
        volumeChangeEventOptions: { enabled: true, intervalMillis: 100 },
      });
    } catch (e) {
      setError((e as Error).message || "Voice error");
      setStatus("error");
      teardownNative();
    }
  }, [voiceLanguage, teardownNative]);

  const start = useCallback(async () => {
    setError(null);
    setInterim("");
    setFinalText("");
    interimRef.current = "";
    finalRef.current = "";

    if (Platform.OS !== "web") {
      try {
        await startNative();
      } catch (e) {
        const msg = (e as Error)?.message ?? "";
        // Module not linked = running in Expo Go without a dev build.
        const isModuleError =
          msg.includes("not found") ||
          msg.includes("not linked") ||
          msg.includes("ExpoSpeechRecognition");
        setError(
          isModuleError
            ? "Voice requires a development build — Expo Go is not supported."
            : msg || "Voice error"
        );
        setStatus("error");
      }
      return;
    }

    const Ctor = getWebRecognition();
    if (!Ctor) {
      setError("Voice not supported on this device yet");
      setStatus("error");
      return;
    }

    await setupAudio();

    const rec = new Ctor();
    rec.lang = voiceLanguage === "ar" ? "ar-EG" : "en-US";
    rec.interimResults = true;
    rec.continuous = true;
    rec.onstart = () => setStatus("listening");
    rec.onresult = (e) => {
      let interimAcc = "";
      let finalAcc = finalRef.current;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const text = r[0].transcript;
        if (r.isFinal) finalAcc += text;
        else interimAcc += text;
      }
      finalRef.current = finalAcc;
      interimRef.current = interimAcc;
      setFinalText(finalAcc);
      setInterim(interimAcc);
    };
    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      setError(e.error || "Voice error");
      setStatus("error");
      teardownAudio();
    };
    rec.onend = () => {
      teardownAudio();
      if (!finalRef.current && interimRef.current) {
        finalRef.current = interimRef.current;
        setFinalText(interimRef.current);
      }
      setStatus((s) => (s === "listening" ? "idle" : s));
    };
    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      // already started; ignore
    }
  }, [voiceLanguage, setupAudio, teardownAudio, startNative]);

  const stop = useCallback(() => {
    if (Platform.OS !== "web") {
      import("expo-speech-recognition")
        .then(({ ExpoSpeechRecognitionModule }) => {
          try { ExpoSpeechRecognitionModule.stop(); } catch { /* noop */ }
        })
        .catch(() => {});
      return;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      /* noop */
    }
  }, []);

  const reset = useCallback(() => {
    setFinalText("");
    setInterim("");
    finalRef.current = "";
    interimRef.current = "";
    setError(null);
  }, []);

  useEffect(
    () => () => {
      if (Platform.OS === "web") {
        try { recognitionRef.current?.abort(); } catch { /* noop */ }
        teardownAudio();
      } else {
        teardownNative();
        import("expo-speech-recognition")
          .then(({ ExpoSpeechRecognitionModule }) => {
            try { ExpoSpeechRecognitionModule.abort(); } catch { /* noop */ }
          })
          .catch(() => {});
      }
    },
    [teardownAudio, teardownNative]
  );

  return {
    status,
    interim,
    finalText,
    levels,
    error,
    supported,
    start,
    stop,
    reset,
  };
}

export const VOICE_LEVEL_BARS = LEVEL_BARS;
