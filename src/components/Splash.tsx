import { ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { View, Text } from "@/tw";

export function Splash({ error }: { error?: string | null }) {
  const { t } = useTranslation();
  return (
    <SafeAreaView className="flex-1 bg-bg" style={{ flex: 1 }}>
      <View className="flex-1 items-center justify-center gap-4 px-6">
        <Text className="text-2xl font-semibold text-fg">{t("app.name")}</Text>
        {error ? (
          <Text className="text-base text-danger text-center">{error}</Text>
        ) : (
          <ActivityIndicator />
        )}
      </View>
    </SafeAreaView>
  );
}
