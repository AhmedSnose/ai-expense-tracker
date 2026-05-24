import { Tabs } from "expo-router";
import { useTranslation } from "react-i18next";
import { ListOrdered, PieChart, Plus, Settings } from "lucide-react-native";

import { BootstrapGeminiKey } from "@/components/BootstrapGeminiKey";
import { SeedDefaults } from "@/components/SeedDefaults";
import { useCSSVariable } from "@/tw";

export default function TabsLayout() {
  const { t } = useTranslation();
  const active = useCSSVariable("--color-brand-600") as string;
  const inactive = useCSSVariable("--color-fg-subtle") as string;
  const bg = useCSSVariable("--color-bg") as string;
  const border = useCSSVariable("--color-border") as string;

  return (
    <>
    <SeedDefaults />
    <BootstrapGeminiKey />
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: active,
        tabBarInactiveTintColor: inactive,
        tabBarStyle: {
          backgroundColor: bg,
          borderTopColor: border,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("tabs.transactions"),
          tabBarIcon: ({ color, size }) => (
            <ListOrdered color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="add"
        options={{
          title: t("common.add"),
          tabBarIcon: ({ color, size }) => <Plus color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: t("tabs.stats"),
          tabBarIcon: ({ color, size }) => (
            <PieChart color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t("tabs.settings"),
          tabBarIcon: ({ color, size }) => (
            <Settings color={color} size={size} />
          ),
        }}
      />
    </Tabs>
    </>
  );
}
