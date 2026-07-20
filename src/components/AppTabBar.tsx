import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import {
  ListOrdered,
  PieChart,
  Plus,
  Settings as SettingsIcon,
  Tags,
} from "lucide-react-native";

import { Pressable, Text, View } from "@/tw";
import { useResponsive } from "@/lib/responsive";

type NavItem = {
  key: string;
  label: string;
  icon: typeof Plus;
  onPress: () => void;
  active: boolean;
};

type TabRoute = { key: string; name: string };
type TabBarProps = {
  state: { index: number; routes: TabRoute[]; routeNames: string[] };
  navigation: {
    emit: (event: {
      type: "tabPress";
      target: string;
      canPreventDefault: true;
    }) => { defaultPrevented: boolean };
    navigate: (target: { name: string; merge?: boolean }) => void;
  };
};

export function AppTabBar({ state, navigation }: TabBarProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const r = useResponsive();

  const routeNames = state.routeNames;
  const focusedRoute = state.routes[state.index]?.name;
  const focused = (name: string) => focusedRoute === name;

  function go(routeName: string) {
    const route = state.routes.find((rt: TabRoute) => rt.name === routeName);
    if (!route) return;
    const event = navigation.emit({
      type: "tabPress",
      target: route.key,
      canPreventDefault: true,
    });
    if (!event.defaultPrevented) {
      navigation.navigate({ name: route.name, merge: true });
    }
  }

  const left: NavItem[] = [
    {
      key: "index",
      label: t("tabs.transactions"),
      icon: ListOrdered,
      onPress: () => go("index"),
      active: focused("index"),
    },
    {
      key: "stats",
      label: t("tabs.stats"),
      icon: PieChart,
      onPress: () => go("stats"),
      active: focused("stats"),
    },
  ];

  const right: NavItem[] = [
    {
      key: "categories-nav",
      label: t("settings.categories"),
      icon: Tags,
      onPress: () =>
        routeNames.includes("categories")
          ? go("categories")
          : router.push("/categories"),
      active: false,
    },
    {
      key: "settings",
      label: t("tabs.settings"),
      icon: SettingsIcon,
      onPress: () => go("settings"),
      active: focused("settings"),
    },
  ];

  const barHeight = r.tabBar.height;
  const fab = r.tabBar.fabSize;

  return (
    <View
      style={{
        paddingBottom: Math.max(insets.bottom, 10),
        paddingHorizontal: 12,
        paddingTop: 8,
      }}
      className="bg-bg"
    >
      <View
        className="flex-row items-center rounded-full border border-border bg-bg-elevated"
        style={{
          height: barHeight,
          paddingHorizontal: 6,
          shadowColor: "#000",
          shadowOpacity: Platform.OS === "ios" ? 0.06 : 0.14,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 4 },
          elevation: 6,
        }}
      >
        {left.map((it) => (
          <TabItem key={it.key} item={it} />
        ))}
        <View style={{ width: fab + 8 }} />
        {right.map((it) => (
          <TabItem key={it.key} item={it} />
        ))}
      </View>

      {/* Center FAB */}
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: -r.tabBar.fabOffset + 8,
          alignItems: "center",
        }}
      >
        <Pressable
          onPress={() => router.push("/add")}
          className="items-center justify-center rounded-full bg-brand-600 active:bg-brand-700"
          style={{
            width: fab,
            height: fab,
            shadowColor: "#000",
            shadowOpacity: 0.22,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
            elevation: 10,
          }}
        >
          <Plus size={r.lerp(20, 26)} color="#fff" strokeWidth={2.5} />
        </Pressable>
      </View>
    </View>
  );
}

function TabItem({ item }: { item: NavItem }) {
  const Icon = item.icon;
  const r = useResponsive();
  return (
    <Pressable
      onPress={item.onPress}
      className="flex-1 items-center justify-center"
      style={{ height: r.tabBar.height - 12 }}
    >
      <Icon
        size={r.tabBar.iconSize}
        color={item.active ? "#6d4ee8" : "#94a3b8"}
        strokeWidth={item.active ? 2.4 : 2}
      />
      <Text
        className={
          item.active ? "font-semibold text-brand-600" : "text-fg-subtle"
        }
        style={{ marginTop: 2, fontSize: r.tabBar.labelSize }}
        numberOfLines={1}
      >
        {item.label}
      </Text>
    </Pressable>
  );
}
