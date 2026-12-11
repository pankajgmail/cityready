import React from "react";
import { Linking, View } from "react-native";
import { useApp } from "../state/AppState";
import { useAuth } from "../state/AuthState";
import { Button, Card, Icon, Screen, T } from "./ui";
import { space, useTheme } from "../theme";

/** Full-screen state shown when the server reports the account as suspended. */
export function BlockedScreen() {
  const t = useTheme();
  const { appConfig } = useApp();
  const { blocked, signOut } = useAuth();
  const email = appConfig.links.supportEmail;
  return (
    <Screen>
      <View style={{ alignItems: "center", paddingTop: space.xxl, paddingBottom: space.lg }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: t.badBg, alignItems: "center", justifyContent: "center" }}>
          <Icon name="slash" size={34} color={t.bad} />
        </View>
        <T size={24} heading style={{ marginTop: space.lg, textAlign: "center" }} accessibilityRole="header">Account suspended</T>
        <T color={t.muted} style={{ textAlign: "center", marginTop: 6, maxWidth: 420 }}>
          Your CityReady account has been suspended, so CityReady AI is turned off for you. The audit, health check, checklist and resources still work.
        </T>
      </View>
      {blocked?.reason ? (
        <Card>
          <T size={12} weight="700" color={t.muted} style={{ textTransform: "uppercase", letterSpacing: 0.8 }}>Reason</T>
          <T style={{ marginTop: 4 }}>{blocked.reason}</T>
        </Card>
      ) : null}
      <View style={{ gap: space.sm }}>
        <Button label={`Contact support (${email})`} icon="mail" variant="primary" onPress={() => void Linking.openURL(`mailto:${email}?subject=${encodeURIComponent("CityReady account suspended")}`)} />
        <Button label="Sign out" icon="log-out" variant="secondary" onPress={() => void signOut()} />
      </View>
    </Screen>
  );
}
