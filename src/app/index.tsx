import { Redirect } from "expo-router";

import { Splash } from "@/components/Splash";
import { useAuth } from "@/hooks/useAuth";

export default function Gate() {
  const { ready, session, error } = useAuth();
  if (!ready) return <Splash error={error} />;
  if (!session) return <Splash error={error ?? "No session"} />;
  return <Redirect href="/(tabs)" />;
}
