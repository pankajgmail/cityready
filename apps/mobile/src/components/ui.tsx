import React from "react";
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View,
  type StyleProp, type TextStyle, type ViewStyle,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MAX_WIDTH, MIN_TOUCH, radius, space, toneColorsFor, useTheme } from "../theme";

// ---------- Icon ----------
type FeatherName = keyof typeof Feather.glyphMap;
/** Accepts any icon name from config; unknown names fall back to a generic icon. */
export function Icon({ name, size = 20, color }: { name: string; size?: number; color?: string }) {
  const t = useTheme();
  const n = (name in Feather.glyphMap ? name : "file-text") as FeatherName;
  return <Feather name={n} size={size} color={color ?? t.ink} accessible={false} />;
}

// ---------- Text ----------
export function T({ children, style, size = 15, weight = "400", color, heading, ...rest }: {
  children: React.ReactNode; style?: StyleProp<TextStyle>; size?: number; weight?: TextStyle["fontWeight"]; color?: string; /** Montserrat, for titles */ heading?: boolean;
} & Omit<React.ComponentProps<typeof Text>, "style">) {
  const t = useTheme();
  const font = heading ? { fontFamily: "Montserrat_800ExtraBold", fontWeight: "normal" as const } : { fontWeight: weight };
  return <Text {...rest} style={[{ fontSize: size, color: color ?? t.ink, lineHeight: Math.round(size * 1.38) }, font, style]}>{children}</Text>;
}

// ---------- Screen ----------
export type ScrollViewHandle = React.ComponentRef<typeof ScrollView>;
export function Screen({ children, scroll = true, footer, scrollRef, wide }: { children: React.ReactNode; wide?: boolean; scroll?: boolean; footer?: React.ReactNode; scrollRef?: React.RefObject<ScrollViewHandle | null> }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const inner = (
    <View style={{ width: "100%", maxWidth: wide ? 1040 : MAX_WIDTH, alignSelf: "center", paddingHorizontal: space.lg }}>{children}</View>
  );
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {scroll ? (
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingBottom: space.xxl * 2 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          contentInsetAdjustmentBehavior="never"
        >
          {inner}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingTop: insets.top + space.sm }}>{inner}</View>
      )}
      {footer}
    </KeyboardAvoidingView>
  );
}

// ---------- Header ----------
export function BackButton({ label = "Back" }: { label?: string }) {
  const t = useTheme();
  const router = useRouter();
  return (
    <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} accessibilityRole="button" accessibilityLabel={label}
      style={{ minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: 4, paddingRight: 12 }}>
      <Feather name="chevron-left" size={22} color={t.tint} /><T weight="700" color={t.tint}>{label}</T>
    </Pressable>
  );
}

export function ScreenHeader({ title, subtitle, right, back }: { title: string; subtitle?: string; right?: React.ReactNode; back?: boolean }) {
  const muted = useTheme().muted;
  return (
    <View style={{ paddingTop: space.sm, paddingBottom: space.lg }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: space.sm }}>
        <View style={{ flex: 1 }}>{back ? <BackButton /> : null}</View>
        {right}
      </View>
      <T size={26} heading accessibilityRole="header" style={{ letterSpacing: -0.4 }}>{title}</T>
      {subtitle ? <T color={muted} style={{ marginTop: 4 }}>{subtitle}</T> : null}
    </View>
  );
}

// ---------- Card ----------
export function Card({ children, style, tone }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tone?: Tone }) {
  const t = useTheme();
  const tc = tone ? toneColors(t, tone) : null;
  return (
    <View
      style={[{
        backgroundColor: tc ? tc.bg : t.card, borderRadius: radius.lg, padding: space.lg, marginBottom: space.md,
        borderWidth: StyleSheet.hairlineWidth * 2, borderColor: tc ? tc.fg + "55" : t.border,
        shadowColor: t.shadow, shadowOpacity: t.scheme === "dark" ? 0 : 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: t.scheme === "dark" ? 0 : 1,
      }, style]}
    >
      {children}
    </View>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <T size={12} weight="700" color={t.muted} style={{ textTransform: "uppercase", letterSpacing: 0.8, marginBottom: space.sm, marginTop: space.sm }} accessibilityRole="header">{children}</T>;
}

// ---------- Tones ----------
export type Tone = "ok" | "warn" | "bad" | "req" | "teal" | "neutral";
export const toneColors = toneColorsFor;

export function Pill({ label, tone = "neutral", icon }: { label: string; tone?: Tone; icon?: string }) {
  const t = useTheme();
  const c = toneColors(t, tone);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: c.bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: "flex-start" }}>
      {icon ? <Icon name={icon} size={12} color={c.fg} /> : null}
      <T size={12} weight="700" color={c.fg}>{label}</T>
    </View>
  );
}

// ---------- Button ----------
export function Button({ label, onPress, variant = "primary", icon, loading, disabled, style, accessibilityHint }: {
  label: string; onPress: () => void; variant?: "primary" | "secondary" | "ghost" | "danger" | "accent"; icon?: string; loading?: boolean;
  disabled?: boolean; style?: StyleProp<ViewStyle>; accessibilityHint?: string;
}) {
  const t = useTheme();
  const palette = {
    primary: { bg: t.navy, fg: t.onNavy, border: t.navy },
    accent: { bg: t.orange, fg: "#ffffff", border: t.orange },
    secondary: { bg: t.card, fg: t.tint, border: t.border },
    ghost: { bg: "transparent", fg: t.tint, border: "transparent" },
    danger: { bg: "transparent", fg: t.bad, border: t.bad + "66" },
  }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={({ pressed }) => [{
        minHeight: MIN_TOUCH + 4, borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: space.sm,
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
        backgroundColor: palette.bg, borderWidth: 1, borderColor: palette.border, opacity: off ? 0.5 : pressed ? 0.85 : 1,
        transform: [{ scale: pressed ? 0.985 : 1 }],
      }, style]}
    >
      {loading ? <ActivityIndicator color={palette.fg} /> : icon ? <Icon name={icon} size={18} color={palette.fg} /> : null}
      <T size={16} weight="700" color={palette.fg} style={{ flexShrink: 1, textAlign: "center" }}>{label}</T>
    </Pressable>
  );
}

// ---------- Chip (radio-style) ----------
export function Chip({ label, hint, selected, onPress, radio = true, style }: {
  label: string; hint?: string; selected: boolean; onPress: () => void; radio?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={radio ? "radio" : "button"}
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={hint ? `${label}. ${hint}` : label}
      style={({ pressed }) => [{
        minHeight: MIN_TOUCH, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10, justifyContent: "center",
        borderWidth: 1.5, borderColor: selected ? t.navy : t.border, backgroundColor: selected ? (t.scheme === "dark" ? t.reqBg : t.reqBg) : t.card,
        opacity: pressed ? 0.85 : 1,
      }, style]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {radio ? (
          <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: selected ? t.tint : t.muted, alignItems: "center", justifyContent: "center" }}>
            {selected ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: t.tint }} /> : null}
          </View>
        ) : null}
        <View style={{ flexShrink: 1 }}>
          <T weight={selected ? "700" : "600"} color={selected ? t.req : t.ink}>{label}</T>
          {hint ? <T size={12} color={t.muted}>{hint}</T> : null}
        </View>
      </View>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>{children}</View>;
}

// ---------- Segmented control ----------
export function Segmented<V extends string>({ value, onChange, options }: { value: V; onChange: (v: V) => void; options: { value: V; label: string; icon?: string }[] }) {
  const t = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: t.cardAlt, borderRadius: radius.md, padding: 3, marginBottom: space.md }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={o.label}
            style={{ flex: 1, minHeight: MIN_TOUCH - 4, borderRadius: radius.md - 3, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6, backgroundColor: on ? t.card : "transparent" }}>
            {o.icon ? <Icon name={o.icon} size={15} color={on ? t.tint : t.muted} /> : null}
            <T size={14} weight={on ? "800" : "600"} color={on ? t.tint : t.muted}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Banner ----------
export function Banner({ tone, icon, title, children }: { tone: Tone; icon?: string; title?: string; children?: React.ReactNode }) {
  const t = useTheme();
  const c = toneColors(t, tone);
  return (
    <View accessibilityRole="alert" style={{ flexDirection: "row", gap: 10, backgroundColor: c.bg, borderRadius: radius.md, padding: space.md, marginBottom: space.md, borderWidth: 1, borderColor: c.fg + "44" }}>
      {icon ? <Icon name={icon} size={18} color={c.fg} /> : null}
      <View style={{ flex: 1 }}>
        {title ? <T weight="700" color={c.fg}>{title}</T> : null}
        {typeof children === "string" ? <T size={14} color={t.ink}>{children}</T> : children}
      </View>
    </View>
  );
}

export function ProgressBar({ value, color }: { value: number; color?: string }) {
  const t = useTheme();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value) }} style={{ height: 6, borderRadius: 3, backgroundColor: t.cardAlt, overflow: "hidden" }}>
      <View style={{ width: `${Math.max(0, Math.min(100, value))}%`, height: 6, backgroundColor: color ?? t.green }} />
    </View>
  );
}
