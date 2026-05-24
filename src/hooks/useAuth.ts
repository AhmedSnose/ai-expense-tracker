import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import { supabase } from "@/services/supabase";

type AuthState = {
  session: Session | null;
  ready: boolean;
  error: string | null;
};

let bootstrapPromise: Promise<void> | null = null;

async function ensureSession(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  if (data.session) return;
  const { error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
}

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({
    session: null,
    ready: false,
    error: null,
  });

  useEffect(() => {
    let mounted = true;

    if (!bootstrapPromise) {
      bootstrapPromise = ensureSession().catch((err) => {
        if (mounted) {
          setState((s) => ({ ...s, error: err?.message ?? "Sign-in failed" }));
        }
        bootstrapPromise = null;
        throw err;
      });
    }

    bootstrapPromise
      .then(async () => {
        const { data } = await supabase.auth.getSession();
        if (mounted) {
          setState({ session: data.session, ready: true, error: null });
        }
      })
      .catch(() => {
        if (mounted) setState((s) => ({ ...s, ready: true }));
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) setState({ session, ready: true, error: null });
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return state;
}
