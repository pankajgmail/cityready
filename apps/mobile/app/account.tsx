import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../src/state/AuthState";
import { useApp } from "../src/state/AppState";
import { Banner, Button, Card, Icon, Pill, Screen, ScreenHeader, SectionLabel, T } from "../src/components/ui";
import { SignInCard, WHY_SIGN_IN } from "../src/components/SignIn";
import { PROVIDER_LABEL } from "../src/lib/auth";
import { confirm, notify } from "../src/lib/platform";
import { openUrl } from "../src/lib/export";
import { space, useTheme } from "../src/theme";

export default function AccountScreen() {
  const t = useTheme();
  const router = useRouter();
  const { appConfig } = useApp();
  const { status, claims, profile, signOut, deleteAccount } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const provider = profile?.provider && profile.provider !== "Unknown" ? profile.provider : claims?.provider;
  const email = profile?.email || claims?.email || "";
  const name = profile?.name || claims?.name;

  const doDelete = () =>
    confirm(
      "Delete your account?",
      "This permanently deletes your CityReady account and the data we keep about it. Your audit, health and checklist data stay on this device. This can't be undone.",
      "Delete account",
      async () => {
        setBusy(true); setError(null);
        const err = await deleteAccount();
        setBusy(false);
        if (err) setError(err);
        else { notify("Account deleted", "Your CityReady account has been deleted."); router.replace("/"); }
      },
    );

  return (
    <Screen>
      <ScreenHeader title="Account" subtitle="Only needed for CityReady AI and county requests" back />
      {status !== "signedIn" ? (
        <>
          <SignInCard title="Sign in to CityReady" />
        </>
      ) : (
        <>
          <Card>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: t.navy, alignItems: "center", justifyContent: "center" }}>
                <T size={22} weight="800" color="#fff">{(name || email || "?").charAt(0).toUpperCase()}</T>
              </View>
              <View style={{ flex: 1 }}>
                {name ? <T weight="800" size={17}>{name}</T> : null}
                <T color={t.muted} selectable>{email}</T>
              </View>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: space.md }}>
              {provider ? <Pill icon="user-check" label={`Signed in with ${PROVIDER_LABEL[provider] ?? provider}`} tone="teal" /> : null}
              {profile?.isAdmin ? <Pill icon="shield" label="Admin" tone="req" /> : null}
            </View>
          </Card>
          {profile?.isAdmin ? <Button label="Admin dashboard" icon="shield" variant="primary" onPress={() => router.push("/admin")} style={{ marginBottom: space.md }} /> : null}
          <Button label="Sign out" icon="log-out" variant="secondary" onPress={() => void signOut()} />

          <SectionLabel>Your data</SectionLabel>
          <Card>
            <T size={14} color={t.muted}>{WHY_SIGN_IN}</T>
            <Button label="Privacy policy" icon="lock" variant="ghost" onPress={() => openUrl(appConfig.links.privacy)} style={{ marginTop: space.sm }} />
          </Card>

          <SectionLabel>Delete account</SectionLabel>
          <Card>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Icon name="trash-2" size={18} color={t.bad} />
              <T size={14} style={{ flex: 1 }}>Permanently delete your account and the data we keep about it (email, name and AI usage counts).</T>
            </View>
            {error ? <View style={{ marginTop: space.md }}><Banner tone="bad" icon="alert-circle">{error}</Banner></View> : null}
            <Button label="Delete my account" icon="trash-2" variant="danger" loading={busy} onPress={doDelete} style={{ marginTop: space.md }} />
          </Card>
        </>
      )}
    </Screen>
  );
}
