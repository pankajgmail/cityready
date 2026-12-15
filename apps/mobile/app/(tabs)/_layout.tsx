import React from "react";
import { Platform, Pressable, View } from "react-native";
import { Redirect, Tabs } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "../../src/state/AppState";
import { T } from "../../src/components/ui";
import { haptic } from "../../src/lib/platform";
import { accentFor, useTheme, type AccentName } from "../../src/theme";

type BottomTabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>>[0];
type IconName = React.ComponentProps<typeof Feather>["name"];
const TABS: Record<string, { title: string; icon: IconName; accent: AccentName }> = {
  audit: { title: "Audit", icon: "file-text", accent: "audit" },
  health: { title: "Health", icon: "activity", accent: "health" },
  checklist: { title: "Checklist", icon: "check-square", accent: "checklist" },
  ai: { title: "Ask AI", icon: "message-circle", accent: "ai" },
  resources: { title: "Resources", icon: "book-open", accent: "resources" },
};

/** Large, colourful tab bar: each tab lights up in its own colour with a pill behind the icon. */
function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={{
      flexDirection: "row", backgroundColor: t.card, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 10), paddingHorizontal: 6,
      borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: Platform.OS === "web" ? 1 : 0, borderColor: t.border,
      shadowColor: t.shadow, shadowOpacity: t.scheme === "dark" ? 0.4 : 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: -4 }, elevation: 12,
    }}>
      {state.routes.map((route, i) => {
        const meta = TABS[route.name];
        if (!meta) return null;
        const focused = state.index === i;
        const a = accentFor(t, meta.accent);
        const onPress = () => {
          const e = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!focused && !e.defaultPrevented) { void haptic("light"); navigateToTab(route.key); }
        };
        return (
          <Pressable key={route.key} onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={meta.title}
            style={({ pressed }) => ({ flex: 1, alignItems: "center", gap: 4, paddingVertical: 2, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
            <View style={{ width: 56, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: focused ? a.from : "transparent" }}>
              <Feather name={meta.icon} size={24} color={focused ? "#fff" : t.muted} />
            </View>
            <T size={12.5} weight={focused ? "800" : "600"} color={focused ? a.c : t.muted} numberOfLines={1}>{meta.title}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const t = useTheme();
  const { hasChosen } = useApp();
  if (!hasChosen) return <Redirect href="/onboarding" />;
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: t.bg } }}>
      {Object.entries(TABS).map(([name, m]) => <Tabs.Screen key={name} name={name} options={{ title: m.title }} />)}
    </Tabs>
  );
}
