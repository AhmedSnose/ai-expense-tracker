import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import { clearActiveAccountId } from "@/lib/activeAccount";
import { supabase } from "@/services/supabase";

type AuthState = {
  session: Session | null;
  ready: boolean;
  error: string | null;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signUpWithPassword: (
    email: string,
    password: string
  ) => Promise<{ requiresEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
};

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({
    session: null,
    ready: false,
    error: null,
    signInWithPassword: async () => {},
    signUpWithPassword: async () => ({ requiresEmailConfirmation: false }),
    signOut: async () => {},
  });
  const lastUserIdRef = useRef<string | null>(null);

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    if (!data.session) throw new Error("No active session");
  }, []);

  const signUpWithPassword = useCallback(
    async (email: string, password: string) => {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      return { requiresEmailConfirmation: !data.session };
    },
    []
  );

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    clearActiveAccountId();
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        lastUserIdRef.current = data.session?.user.id ?? null;
        setState((s) => ({
          ...s,
          session: data.session,
          ready: true,
          error: error?.message ?? null,
        }));
      })
      .catch((err) => {
        if (!mounted) return;
        setState((s) => ({
          ...s,
          ready: true,
          error: err?.message ?? "Auth bootstrap failed",
        }));
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const prevUserId = lastUserIdRef.current;
      const nextUserId = session?.user.id ?? null;
      if (prevUserId !== nextUserId) {
        clearActiveAccountId();
      }
      lastUserIdRef.current = nextUserId;
      setState((s) => ({ ...s, session, ready: true, error: null }));
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return {
    ...state,
    signInWithPassword,
    signUpWithPassword,
    signOut,
  };
}
