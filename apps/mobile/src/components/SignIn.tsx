import React from "react";
import { ActivityIndicator, Platform, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import type { Provider } from "@cityready/core";
import { useAuth } from "../state/AuthState";
import { Banner, Card, Icon, T } from "./ui";
import { MIN_TOUCH, space, useTheme } from "../theme";

function GoogleG({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18" accessibilityElementsHidden>
      <Path d="M17.64 9.2045c0-.6381-.0573-1.2518-.1636-1.8409H9v3.4814h4.8436c-.2086 1.125-.8427 2.0782-1.7959 2.7164v2.2581h2.9087c1.7018-1.5668 2.6836-3.874 2.6836-6.615z" fill="#4285F4" />
      <Path d="M9 18c2.43 0 4.4673-.806 5.9564-2.1805l-2.9087-2.2581c-.8059.54-1.8368.859-3.0477.859-2.344 0-4.3282-1.5831-5.036-3.7104H.9574v2.3318C2.4382 15.9832 5.4818 18 9 18z" fill="#34A853" />
      <Path d="M3.964 10.71c-.18-.54-.2822-1.1168-.2822-1.71s.1023-1.17.2823-1.71V4.9582H.9573A8.9965 8.9965 0 0 0 0 9c0 1.4523.3477 2.8268.9573 4.0418L3.964 10.71z" fill="#FBBC05" />
      <Path d="M9 3.5795c1.3214 0 2.5077.4541 3.4405 1.346l2.5813-2.5814C13.4632.8918 11.426 0 9 0 5.4818 0 2.4382 2.0168.9573 4.9582L3.964 7.29C4.6718 5.1627 6.6559 3.5795 9 3.5795z" fill="#EA4335" />
    </Svg>
  );
}

/** Official-style "Sign in with Apple" / "Sign in with Google" buttons (per each brand's guidelines). */
export function ProviderButton({ provider, onPress, busy, disabled }: { provider: Provider; onPress: () => void; busy?: boolean; disabled?: boolean }) {
  const t = useTheme();
  const dark = t.scheme === "dark";
  const apple = provider === "SignInWithApple";
  const s = apple
    ? { bg: dark ? "#ffffff" : "#000000", fg: dark ? "#000000" : "#ffffff", border: dark ? "#ffffff" : "#000000" }
    : { bg: dark ? "#131314" : "#ffffff", fg: dark ? "#e3e3e3" : "#1f1f1f", border: dark ? "#8e918f" : "#747775" };
  const label = apple ? "Sign in with Apple" : "Sign in with Google";
  const off = disabled || busy;
  return (
    <Pressable
      onPress={onPress} disabled={off} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!off, busy: !!busy }}
      style={({ pressed }) => ({
        minHeight: 48, borderRadius: apple ? 8 : 20, backgroundColor: s.bg, borderWidth: 1, borderColor: s.border,
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 16, opacity: off ? 0.55 : pressed ? 0.85 : 1,
      })}
    >
      {busy ? <ActivityIndicator color={s.fg} /> : apple ? <Ionicons name="logo-apple" size={22} color={s.fg} style={{ marginTop: -2 }} /> : <GoogleG />}
      <T size={17} weight="600" color={s.fg} style={Platform.OS === "web" ? { fontFamily: "system-ui, -apple-system, Roboto, sans-serif" } : undefined}>{label}</T>
    </Pressable>
  );
}

/** Apple first on iOS, Google first elsewhere. */
export function SignInButtons() {
  const { config, signIn, signingIn, error } = useAuth();
  if (!config) return null;
  const order: Provider[] = Platform.OS === "ios" ? ["SignInWithApple", "Google"] : ["Google", "SignInWithApple"];
  const providers = order.filter((p) => config.providers.includes(p));
  return (
    <View style={{ gap: space.sm }}>
      {providers.map((p) => <ProviderButton key={p} provider={p} busy={signingIn} onPress={() => void signIn(p)} />)}
      {error ? <Banner tone="bad" icon="alert-circle">{error}</Banner> : null}
    </View>
  );
}

export const WHY_SIGN_IN =
  "Signing in keeps the free AI safe from abuse. We store your email, your name and a count of how often you use the AI. We do not store your questions or documents.";

/** Full sign-in card (explainer plus buttons), or "coming soon" when sign-in isn't configured yet. */
export function SignInCard({ title = "Sign in to use CityReady AI", compact }: { title?: string; compact?: boolean }) {
  const t = useTheme();
  const { config, status } = useAuth();
  if (!config) {
    return (
      <Card>
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center", marginBottom: 6 }}>
          <Icon name="clock" size={20} color={t.warn} />
          <T weight="800" size={17} style={{ flex: 1 }}>Sign-in is coming soon</T>
        </View>
        <T color={t.muted}>CityReady AI needs a free account, and sign-in isn&apos;t switched on yet. The audit, health check, checklist and resources work without an account.</T>
      </Card>
    );
  }
  return (
    <Card style={{ alignItems: "stretch" }}>
      <View style={{ alignItems: "center", marginBottom: space.md }}>
        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: t.tealBg, alignItems: "center", justifyContent: "center", marginBottom: space.sm }}>
          <Icon name="lock" size={24} color={t.teal} />
        </View>
        <T weight="800" size={compact ? 17 : 20} style={{ textAlign: "center" }} accessibilityRole="header">{title}</T>
        {!compact ? <T color={t.muted} style={{ textAlign: "center", marginTop: 6 }}>{WHY_SIGN_IN}</T> : null}
      </View>
      {status === "loading" ? <ActivityIndicator /> : <SignInButtons />}
      {compact ? <T size={12} color={t.muted} style={{ textAlign: "center", marginTop: space.sm, minHeight: MIN_TOUCH / 2 }}>{WHY_SIGN_IN}</T> : null}
    </Card>
  );
}

/** Renders children only for signed-in users; otherwise the sign-in card. */
export function AuthGate({ children, title }: { children: React.ReactNode; title?: string }) {
  const { status } = useAuth();
  if (status === "signedIn") return <>{children}</>;
  return <SignInCard title={title} />;
}

