import React, { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useColorScheme } from "react-native";
import { useFonts, Montserrat_700Bold, Montserrat_800ExtraBold } from "@expo-google-fonts/montserrat";
import { AppStateProvider, useApp } from "../src/state/AppState";
import { AuthProvider, useAuth } from "../src/state/AuthState";
import { BlockedScreen } from "../src/components/BlockedScreen";
import { dark, light } from "../src/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

function Shell() {
  const { ready } = useApp();
  const { blocked, status } = useAuth();
  const [fontsLoaded, fontError] = useFonts({ Montserrat_700Bold, Montserrat_800ExtraBold });
  const scheme = useColorScheme();
  const p = scheme === "dark" ? dark : light;
  const go = ready && (fontsLoaded || !!fontError);
  useEffect(() => { if (go) SplashScreen.hideAsync().catch(() => {}); }, [go]);
  if (!go) return null;
  if (blocked && status === "signedIn") return <><StatusBar style={scheme === "dark" ? "light" : "dark"} /><BlockedScreen /></>;
  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: p.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ presentation: "modal" }} />
        <Stack.Screen name="account" />
        <Stack.Screen name="request" />
        <Stack.Screen name="auth" />
        <Stack.Screen name="admin/index" />
        <Stack.Screen name="admin/[sub]" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppStateProvider>
        <AuthProvider>
          <Shell />
        </AuthProvider>
      </AppStateProvider>
    </SafeAreaProvider>
  );
}
