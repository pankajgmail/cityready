import React from "react";
import {
  ActivityIndicator, KeyboardAvoidingView, LayoutAnimation, Platform, Pressable, ScrollView, StyleSheet, Text, UIManager, View,
  type StyleProp, type TextStyle, type ViewStyle,
} from "react-native";
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MAX_WIDTH, MIN_TOUCH, accentFor, radius, space, toneColorsFor, useTheme, type Accent, type AccentName } from "../theme";

if (Platform.OS === "android") UIManager.setLayoutAnimationEnabledExperimental?.(true);

/** Smoothly animates the next layout change (expand/collapse). */
export function animateLayout() {
  LayoutAnimation.configureNext(LayoutAnimation.create(220, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity));
}

// ---------- Accent (per-tab colour) ----------
const AccentContext = React.createContext<AccentName>("brand");
export function useAccent(): Accent {
  return accentFor(useTheme(), React.useContext(AccentContext));
}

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
export interface HeroProps { title: string; subtitle?: string; right?: React.ReactNode }
export function Screen({ children, scroll = true, footer, scrollRef, wide, accent = "brand", hero }: {
  children: React.ReactNode; wide?: boolean; scroll?: boolean; footer?: React.ReactNode; scrollRef?: React.RefObject<ScrollViewHandle | null>;
  /** Colour family for this screen; buttons, chips and the header pick it up. */ accent?: AccentName;
  /** Fixed gradient header (tab screens). Without it the screen starts below the status bar. */ hero?: HeroProps;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const top = hero ? space.md : insets.top + space.sm;
  const inner = (
    <View style={{ width: "100%", maxWidth: wide ? 1040 : MAX_WIDTH, alignSelf: "center", paddingHorizontal: space.lg }}>{children}</View>
  );
  return (
    <AccentContext.Provider value={accent}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {hero ? <Hero {...hero} /> : null}
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingTop: top, paddingBottom: space.xxl }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
            contentInsetAdjustmentBehavior="never"
          >
            {inner}
          </ScrollView>
        ) : (
          <View style={{ flex: 1, paddingTop: top }}>{inner}</View>
        )}
        {footer}
      </KeyboardAvoidingView>
    </AccentContext.Provider>
  );
}

/** Gradient header with the screen title; sits above the scroll area so it never scrolls away. */
export function Hero({ title, subtitle, right }: HeroProps) {
  const a = useAccent();
  const insets = useSafeAreaInsets();
  const id = React.useId().replace(/:/g, "");
  return (
    <View style={{ borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: "hidden", backgroundColor: a.from }}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={a.from} /><Stop offset="1" stopColor={a.to} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#g${id})`} />
        <Circle cx="92%" cy="10%" r="70" fill="#ffffff" fillOpacity={0.1} />
        <Circle cx="78%" cy="105%" r="46" fill="#ffffff" fillOpacity={0.08} />
      </Svg>
      <View style={{ width: "100%", maxWidth: MAX_WIDTH, alignSelf: "center", paddingTop: insets.top + space.sm, paddingBottom: space.lg, paddingHorizontal: space.lg }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <T size={title.length > 18 ? 21 : 24} heading color={a.on} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ letterSpacing: -0.4 }}>{title}</T>
          </View>
          {right}
        </View>
        {subtitle ? <T size={14} color={a.on} numberOfLines={2} style={{ opacity: 0.88, marginTop: 4 }}>{subtitle}</T> : null}
      </View>
    </View>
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
  const a = useAccent();
  const palette = {
    primary: { bg: a.from, fg: a.on, border: a.from },
    accent: { bg: t.orange, fg: "#ffffff", border: t.orange },
    secondary: { bg: a.soft, fg: a.c, border: a.c + "33" },
    ghost: { bg: "transparent", fg: a.c, border: "transparent" },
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
  const a = useAccent();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={radio ? "radio" : "button"}
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={hint ? `${label}. ${hint}` : label}
      style={({ pressed }) => [{
        minHeight: MIN_TOUCH, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10, justifyContent: "center",
        borderWidth: 1.5, borderColor: selected ? a.c : t.border, backgroundColor: selected ? a.soft : t.card,
        opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }],
      }, style]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {radio ? (
          <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: selected ? a.c : t.muted, alignItems: "center", justifyContent: "center" }}>
            {selected ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: a.c }} /> : null}
          </View>
        ) : null}
        <View style={{ flexShrink: 1 }}>
          <T weight={selected ? "800" : "600"} color={selected ? a.c : t.ink}>{label}</T>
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
  const a = useAccent();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: t.card, borderRadius: radius.pill, padding: 4, marginBottom: space.md, borderWidth: 1, borderColor: t.border }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => { animateLayout(); onChange(o.value); }} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={o.label}
            style={{ flex: 1, minHeight: MIN_TOUCH, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6, paddingHorizontal: 6, backgroundColor: on ? a.from : "transparent" }}>
            {o.icon ? <Icon name={o.icon} size={16} color={on ? a.on : t.muted} /> : null}
            <T size={14} weight={on ? "800" : "600"} color={on ? a.on : t.muted} numberOfLines={1}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Collapsible section ----------
/** Card with a tappable header that expands to show its content. The summary line says what's inside while it's closed. */
export function Collapse({ title, icon, color, summary, right, open, onToggle, done, children, style }: {
  title: string; icon?: string; color?: string; summary?: string; right?: React.ReactNode; open: boolean; onToggle: () => void;
  /** Shows a green tick in place of the icon. */ done?: boolean; children: React.ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const a = useAccent();
  const c = done ? t.ok : color ?? a.c;
  return (
    <View style={[{
      backgroundColor: t.card, borderRadius: radius.lg, marginBottom: space.sm, overflow: "hidden",
      borderWidth: open ? 1.5 : StyleSheet.hairlineWidth * 2, borderColor: open ? c + "88" : t.border,
      shadowColor: t.shadow, shadowOpacity: t.scheme === "dark" ? 0 : open ? 0.1 : 0.04, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: open ? 2 : 0,
    }, style]}>
      <Pressable onPress={() => { animateLayout(); onToggle(); }} accessibilityRole="button" accessibilityState={{ expanded: open }}
        accessibilityLabel={summary ? `${title}. ${summary}` : title}
        style={({ pressed }) => ({ minHeight: MIN_TOUCH + 12, paddingHorizontal: space.md, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: pressed ? c + "0f" : "transparent" })}>
        {icon || done ? (
          <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: c + "1f", alignItems: "center", justifyContent: "center" }}>
            <Icon name={done ? "check" : icon!} size={19} color={c} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <T weight="800" size={15} numberOfLines={open ? undefined : 2}>{title}</T>
          {summary && !open ? <T size={13} color={done ? t.ok : t.muted} weight={done ? "700" : "400"} numberOfLines={1} style={{ marginTop: 1 }}>{summary}</T> : null}
        </View>
        {right}
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: open ? c : t.cardAlt, alignItems: "center", justifyContent: "center" }}>
          <Icon name={open ? "chevron-up" : "chevron-down"} size={16} color={open ? "#fff" : t.muted} />
        </View>
      </Pressable>
      {open ? <View style={{ paddingHorizontal: space.md, paddingBottom: space.md }}>{children}</View> : null}
    </View>
  );
}

/** One-open-at-a-time accordion state. */
export function useAccordion(initial: string | null = null) {
  const [openKey, setOpenKey] = React.useState<string | null>(initial);
  const toggle = React.useCallback((k: string) => setOpenKey((o) => (o === k ? null : k)), []);
  const openOnly = React.useCallback((k: string | null) => { animateLayout(); setOpenKey(k); }, []);
  return { openKey, toggle, openOnly, isOpen: (k: string) => openKey === k };
}

// ---------- Action tiles ----------
/** Compact square action button; use 2-3 in a row instead of a stack of full-width buttons. */
export function ActionTile({ label, icon, onPress, color, loading, filled, accessibilityHint }: {
  label: string; icon: string; onPress: () => void; color?: string; loading?: boolean; filled?: boolean; accessibilityHint?: string;
}) {
  const t = useTheme();
  const a = useAccent();
  const c = color ?? a.c;
  return (
    <Pressable onPress={onPress} disabled={loading} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={accessibilityHint} accessibilityState={{ busy: !!loading }}
      style={({ pressed }) => ({
        flex: 1, minHeight: 84, borderRadius: radius.lg, padding: 10, alignItems: "center", justifyContent: "center", gap: 6,
        backgroundColor: filled ? c : t.card, borderWidth: 1.5, borderColor: filled ? c : c + "44",
        opacity: loading ? 0.6 : 1, transform: [{ scale: pressed ? 0.96 : 1 }],
      })}>
      <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: filled ? "#ffffff33" : c + "1a", alignItems: "center", justifyContent: "center" }}>
        {loading ? <ActivityIndicator color={filled ? "#fff" : c} /> : <Icon name={icon} size={18} color={filled ? "#fff" : c} />}
      </View>
      <T size={12.5} weight="800" color={filled ? "#fff" : t.ink} numberOfLines={2} style={{ textAlign: "center" }}>{label}</T>
    </Pressable>
  );
}

export function TileRow({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: "row", gap: space.sm, marginBottom: space.md }}>{children}</View>;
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

export function ProgressBar({ value, color, height = 6 }: { value: number; color?: string; height?: number }) {
  const t = useTheme();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value) }} style={{ height, borderRadius: height / 2, backgroundColor: t.cardAlt, overflow: "hidden" }}>
      <View style={{ width: `${Math.max(0, Math.min(100, value))}%`, height, borderRadius: height / 2, backgroundColor: color ?? t.green }} />
    </View>
  );
}
