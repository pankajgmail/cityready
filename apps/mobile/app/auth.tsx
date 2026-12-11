import React, { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { T } from "../src/components/ui";
import { useTheme } from "../src/theme";

/** OAuth redirect target (https://cityready.life/app/auth and cityready://auth). */
export default function AuthRedirect() {
  const t = useTheme();
  const router = useRouter();
  useEffect(() => {
    // On web this runs inside the sign-in popup: it hands the result to the opener and closes the popup.
    WebBrowser.maybeCompleteAuthSession();
    // Opened directly (no opener) or on native: just go home.
    const id = setTimeout(() => router.replace("/"), 1200);
    return () => clearTimeout(id);
  }, [router]);
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: t.bg, gap: 12 }}>
      <ActivityIndicator color={t.tint} />
      <T color={t.muted}>Signing you in…</T>
    </View>
  );
}
