import React from "react";
import { Linking, Pressable, View } from "react-native";
import Constants from "expo-constants";
import { useApp } from "../../src/state/AppState";
import { Button, Card, Icon, Pill, Screen, ScreenHeader, SectionLabel, T } from "../../src/components/ui";
import { JurisdictionButton } from "../../src/components/JurisdictionButton";
import { useAuth } from "../../src/state/AuthState";
import { useRouter } from "expo-router";
import { openUrl } from "../../src/lib/export";
import { MIN_TOUCH, space, useTheme } from "../../src/theme";

export default function ResourcesScreen() {
  const t = useTheme();
  const { jurisdiction, appConfig } = useApp();
  const { status, claims } = useAuth();
  const router = useRouter();
  if (!jurisdiction) return null;
  const { agency, tiers } = jurisdiction;
  const links = appConfig.links;

  return (
    <Screen>
      <ScreenHeader title="Resources" subtitle={`Official ${jurisdiction.name} documents and contacts`} right={<JurisdictionButton />} />

      {jurisdiction.resources.map((r) => (
        <Pressable key={r.url} onPress={() => openUrl(r.url)} accessibilityRole="link" accessibilityLabel={`${r.title}. ${r.meta}. Opens in browser.`}
          style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
          <Card style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: MIN_TOUCH + 16 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: t.cardAlt, alignItems: "center", justifyContent: "center" }}><Icon name={r.icon} size={20} color={t.tint} /></View>
            <View style={{ flex: 1 }}><T weight="800">{r.title}</T><T size={12} color={t.muted}>{r.meta}</T></View>
            <Icon name="external-link" size={16} color={t.muted} />
          </Card>
        </Pressable>
      ))}

      <Pressable onPress={() => router.push("/account")} accessibilityRole="button" accessibilityLabel={status === "signedIn" ? `Account: ${claims?.email ?? "signed in"}` : "Account: sign in"} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
        <Card style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: MIN_TOUCH + 16 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.cardAlt, alignItems: "center", justifyContent: "center" }}><Icon name="user" size={20} color={t.tint} /></View>
          <View style={{ flex: 1 }}>
            <T weight="800">{status === "signedIn" ? "Account" : "Sign in"}</T>
            <T size={12} color={t.muted} numberOfLines={1}>{status === "signedIn" ? claims?.email ?? "Signed in" : "Needed only for CityReady AI"}</T>
          </View>
          <Icon name="chevron-right" size={16} color={t.muted} />
        </Card>
      </Pressable>

      <SectionLabel>Contact the {jurisdiction.funderLabel}</SectionLabel>
      <Card>
        <T weight="800">{agency.name}</T>
        <View style={{ gap: space.sm, marginTop: space.md }}>
          {agency.email ? <Button label={agency.email} icon="mail" variant="secondary" onPress={() => Linking.openURL(`mailto:${agency.email}`)} /> : null}
          {agency.url ? <Button label="Agency website" icon="globe" variant="secondary" onPress={() => openUrl(agency.url!)} /> : null}
        </View>
      </Card>

      {tiers ? (
        <>
          <SectionLabel>{tiers.title}</SectionLabel>
          <T size={14} color={t.muted} style={{ marginBottom: space.md }}>{tiers.subtitle}</T>
          {tiers.items.map((tier) => (
            <Card key={tier.level}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
                <Pill label={tier.name} tone={tier.level >= 3 ? "bad" : tier.level === 2 ? "warn" : "req"} />
              </View>
              <T weight="700">{tier.text}</T>
              <View style={{ marginTop: 6, gap: 2 }}>{tier.points.map((p) => <T key={p} size={14} color={t.muted}>{"•  "}{p}</T>)}</View>
            </Card>
          ))}
        </>
      ) : null}

      <SectionLabel>About</SectionLabel>
      <Card>
        <T size={13} color={t.muted}>{jurisdiction.disclaimer}</T>
        <T size={13} style={{ marginTop: space.md }}>{appConfig.privacyNote}</T>
        <T size={12} color={t.muted} style={{ marginTop: space.sm }}>Policy information as of {jurisdiction.policyAsOf}.</T>
      </Card>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Button variant="secondary" label="Privacy" icon="lock" onPress={() => openUrl(links.privacy)} style={{ flexGrow: 1 }} />
        <Button variant="secondary" label="Terms" icon="file-text" onPress={() => openUrl(links.terms)} style={{ flexGrow: 1 }} />
        <Button variant="secondary" label="Support" icon="life-buoy" onPress={() => openUrl(links.support)} style={{ flexGrow: 1 }} />
      </View>
      <T size={12} color={t.muted} style={{ textAlign: "center", marginTop: space.xl }}>
        {appConfig.appName} {Constants.expoConfig?.version ?? "1.0.0"} · Free · no ads · no tracking
      </T>
    </Screen>
  );
}
