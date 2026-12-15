import React from "react";
import { Pressable } from "react-native";
import { useRouter } from "expo-router";
import { useApp } from "../state/AppState";
import { MIN_TOUCH, radius, useTheme } from "../theme";
import { Icon, T } from "./ui";

/** Header pill showing the current jurisdiction; tapping it opens the picker. `onDark` for the gradient header. */
export function JurisdictionButton({ onDark = true }: { onDark?: boolean }) {
  const t = useTheme();
  const router = useRouter();
  const { jurisdiction } = useApp();
  if (!jurisdiction) return null;
  const fg = onDark ? "#ffffff" : t.ink;
  return (
    <Pressable
      onPress={() => router.push("/onboarding")}
      accessibilityRole="button"
      accessibilityLabel={`Location: ${jurisdiction.name}, ${jurisdiction.region}. Tap to change.`}
      style={({ pressed }) => ({
        minHeight: MIN_TOUCH - 4, maxWidth: 170, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, borderRadius: radius.pill,
        backgroundColor: onDark ? "#ffffff2e" : t.card, borderWidth: 1, borderColor: onDark ? "#ffffff55" : t.border, opacity: pressed ? 0.8 : 1,
      })}
    >
      <Icon name="map-pin" size={14} color={onDark ? "#fff" : t.orange} />
      <T size={13} weight="800" color={fg} numberOfLines={1} style={{ flexShrink: 1 }}>{jurisdiction.name}</T>
      <Icon name="chevron-down" size={14} color={onDark ? "#ffffffcc" : t.muted} />
    </Pressable>
  );
}
