import { Tabs } from "expo-router";

import { AppTabBar } from "@/components/AppTabBar";
import { BootstrapGeminiKey } from "@/components/BootstrapGeminiKey";
import { SeedDefaults } from "@/components/SeedDefaults";

export default function TabsLayout() {
  return (
    <>
      <SeedDefaults />
      <BootstrapGeminiKey />
      <Tabs
        tabBar={(props) => <AppTabBar {...props} />}
        screenOptions={{ headerShown: false }}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="add" options={{ href: null }} />
        <Tabs.Screen name="stats" />
        <Tabs.Screen name="settings" />
      </Tabs>
    </>
  );
}
