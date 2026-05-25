import { Redirect } from "expo-router";

import { Splash } from "@/components/Splash";
import { useAuth } from "@/hooks/useAuth";

export default function Gate() {
  const { ready, session, error } = useAuth();
  if (!ready) return <Splash error={error} />;
  if (!session) return <Redirect href="/sign-in" />;
  return <Redirect href="/(tabs)" />;
}
