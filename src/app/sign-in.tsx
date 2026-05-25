import { useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";

import { Button, Card } from "@/components/ui";
import { useAuth } from "@/hooks/useAuth";
import { useResponsive } from "@/lib/responsive";
import { Pressable, Text, TextInput, View } from "@/tw";

type AuthMode = "sign-in" | "sign-up";

export default function SignInScreen() {
  const { t } = useTranslation();
  const r = useResponsive();
  const router = useRouter();
  const { signInWithPassword, signUpWithPassword } = useAuth();
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError("Email and password are required.");
      return;
    }
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      if (mode === "sign-in") {
        await signInWithPassword(normalizedEmail, password);
        router.replace("/(tabs)");
      } else {
        const out = await signUpWithPassword(normalizedEmail, password);
        if (out.requiresEmailConfirmation) {
          setMessage(t("auth.check_email"));
        } else {
          router.replace("/(tabs)");
        }
      }
    } catch (e) {
      setError((e as Error)?.message ?? "Authentication failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-bg" style={{ flex: 1 }}>
      <View
        className="flex-1 justify-center"
        style={{
          paddingHorizontal: r.gutter,
          paddingVertical: r.lerp(20, 32),
        }}
      >
        <View style={{ marginBottom: r.lerp(14, 20) }}>
          <Text className="font-bold text-fg" style={{ fontSize: r.lerp(26, 34) }}>
            {t("auth.sign_in_title")}
          </Text>
          <Text
            className="text-fg-muted"
            style={{ fontSize: r.text.base, marginTop: 6 }}
          >
            {mode === "sign-in"
              ? "Use your email and password."
              : "Create an account to sync data across devices."}
          </Text>
        </View>

        <Card>
          <View style={{ gap: 10 }}>
            <View>
              <Text className="font-semibold text-fg" style={{ fontSize: r.text.sm }}>
                Email
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                placeholder={t("auth.email_placeholder")}
                placeholderTextColor="#94a3b8"
                className="border border-border bg-bg text-fg"
                style={{
                  marginTop: 6,
                  borderRadius: r.lerp(12, 14),
                  paddingHorizontal: r.lerp(12, 14),
                  paddingVertical: r.lerp(10, 12),
                  fontSize: r.text.base,
                }}
              />
            </View>

            <View>
              <Text className="font-semibold text-fg" style={{ fontSize: r.text.sm }}>
                Password
              </Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="********"
                placeholderTextColor="#94a3b8"
                className="border border-border bg-bg text-fg"
                style={{
                  marginTop: 6,
                  borderRadius: r.lerp(12, 14),
                  paddingHorizontal: r.lerp(12, 14),
                  paddingVertical: r.lerp(10, 12),
                  fontSize: r.text.base,
                }}
              />
            </View>

            <Button
              label={mode === "sign-in" ? "Sign in" : "Create account"}
              onPress={submit}
              loading={pending}
              size="md"
            />

            {message ? (
              <Text className="text-success" style={{ fontSize: r.text.sm }}>
                {message}
              </Text>
            ) : null}
            {error ? (
              <Text className="text-danger" style={{ fontSize: r.text.sm }}>
                {error}
              </Text>
            ) : null}

            <Pressable
              onPress={() => {
                setMode((m) => (m === "sign-in" ? "sign-up" : "sign-in"));
                setError(null);
                setMessage(null);
              }}
              className="items-center py-1"
            >
              <Text className="font-medium text-brand-600" style={{ fontSize: r.text.sm }}>
                {mode === "sign-in"
                  ? "Need an account? Sign up"
                  : "Already have an account? Sign in"}
              </Text>
            </Pressable>
          </View>
        </Card>
      </View>
    </SafeAreaView>
  );
}
