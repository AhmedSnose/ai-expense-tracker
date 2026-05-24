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
  const interimRef = useRef("");
  const finalRef = useRef("");

  const supported = Platform.OS === "web" && getWebRecognition() !== null;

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

  const start = useCallback(async () => {
    setError(null);
    setInterim("");
    setFinalText("");
    interimRef.current = "";
    finalRef.current = "";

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
      // If we ended without anything finalized, promote whatever interim we have.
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
  }, [voiceLanguage, setupAudio, teardownAudio]);

  const stop = useCallback(() => {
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
      try {
        recognitionRef.current?.abort();
      } catch {
        /* noop */
      }
      teardownAudio();
    },
    [teardownAudio]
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
