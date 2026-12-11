import React from "react";
import { Pressable } from "react-native";
import { useRouter } from "expo-router";
import { useApp } from "../state/AppState";
import { MIN_TOUCH, radius, useTheme } from "../theme";
import { Icon, T } from "./ui";

/** Small header pill showing the current jurisdiction; tapping it opens the picker. */
export function JurisdictionButton() {
  const t = useTheme();
  const router = useRouter();
  const { jurisdiction } = useApp();
  if (!jurisdiction) return null;
  return (
    <Pressable
      onPress={() => router.push("/onboarding")}
      accessibilityRole="button"
      accessibilityLabel={`Location: ${jurisdiction.name}, ${jurisdiction.region}. Tap to change.`}
      style={{ minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: t.card, borderWidth: 1, borderColor: t.border }}
    >
      <Icon name="map-pin" size={14} color={t.orange} />
      <T size={13} weight="700">{jurisdiction.name}</T>
      <Icon name="chevron-down" size={14} color={t.muted} />
    </Pressable>
  );
}
