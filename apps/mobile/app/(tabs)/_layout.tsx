import React from "react";
import { Platform } from "react-native";
import { Redirect, Tabs } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useApp } from "../../src/state/AppState";
import { useTheme } from "../../src/theme";

type IconName = React.ComponentProps<typeof Feather>["name"];
const tab = (icon: IconName) => ({ color, size }: { color: unknown; size: number }) => <Feather name={icon} size={size - 2} color={color as string} />;

export default function TabsLayout() {
  const t = useTheme();
  const { hasChosen } = useApp();
  if (!hasChosen) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.tint,
        tabBarInactiveTintColor: t.muted,
        tabBarStyle: { backgroundColor: t.card, borderTopColor: t.border, height: Platform.OS === "web" ? 60 : undefined },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "700" },
        sceneStyle: { backgroundColor: t.bg },
      }}
    >
      <Tabs.Screen name="audit" options={{ title: "Audit", tabBarIcon: tab("file-text") }} />
      <Tabs.Screen name="health" options={{ title: "Health", tabBarIcon: tab("activity") }} />
      <Tabs.Screen name="checklist" options={{ title: "Checklist", tabBarIcon: tab("check-square") }} />
      <Tabs.Screen name="ai" options={{ title: "Ask AI", tabBarIcon: tab("message-circle") }} />
      <Tabs.Screen name="resources" options={{ title: "Resources", tabBarIcon: tab("book-open") }} />
    </Tabs>
  );
}
