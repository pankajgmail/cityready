import React from "react";
import { Linking, Pressable, View } from "react-native";
import Constants from "expo-constants";
import { useApp } from "../../src/state/AppState";
import { Button, Card, Collapse, Icon, Pill, Screen, T, useAccordion } from "../../src/components/ui";
import { JurisdictionButton } from "../../src/components/JurisdictionButton";
import { useAuth } from "../../src/state/AuthState";
import { useRouter } from "expo-router";
import { openUrl } from "../../src/lib/export";
import { ICON_COLORS, MIN_TOUCH, accentFor, radius, space, useTheme } from "../../src/theme";

export default function ResourcesScreen() {
  const t = useTheme();
  const { jurisdiction, appConfig } = useApp();
  const { status, claims } = useAuth();
  const router = useRouter();
  const acc = useAccordion(null);
  if (!jurisdiction) return null;
  const { agency, tiers } = jurisdiction;
  const links = appConfig.links;
  const a = accentFor(t, "resources");

  return (
    <Screen accent="resources" hero={{ title: "Resources", subtitle: `Official ${jurisdiction.name} documents and contacts`, right: <JurisdictionButton /> }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginBottom: space.md }}>
        {jurisdiction.resources.map((r, i) => {
          const c = ICON_COLORS[i % ICON_COLORS.length];
          return (
            <Pressable key={r.url} onPress={() => openUrl(r.url)} accessibilityRole="link" accessibilityLabel={`${r.title}. ${r.meta}. Opens in browser.`}
              style={({ pressed }) => ({ width: "48.5%", flexGrow: 1, minHeight: 112, borderRadius: radius.lg, padding: space.md, gap: 6, backgroundColor: t.card, borderWidth: 1.5, borderColor: c + "40", transform: [{ scale: pressed ? 0.97 : 1 }] })}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c, alignItems: "center", justifyContent: "center" }}><Icon name={r.icon} size={20} color="#fff" /></View>
                <Icon name="arrow-up-right" size={16} color={c} />
              </View>
              <T size={14} weight="800" numberOfLines={2}>{r.title}</T>
              <T size={11.5} color={t.muted} numberOfLines={1}>{r.meta}</T>
            </Pressable>
          );
        })}
      </View>

      <Pressable onPress={() => router.push("/account")} accessibilityRole="button" accessibilityLabel={status === "signedIn" ? `Account: ${claims?.email ?? "signed in"}` : "Account: sign in"}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: MIN_TOUCH + 16, padding: space.md, marginBottom: space.sm, borderRadius: radius.lg, backgroundColor: a.from, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "#ffffff33", alignItems: "center", justifyContent: "center" }}><Icon name="user" size={20} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <T weight="800" color="#fff">{status === "signedIn" ? "Account" : "Sign in"}</T>
          <T size={12} color="#ffffffcc" numberOfLines={1}>{status === "signedIn" ? claims?.email ?? "Signed in" : "Needed only for CityReady AI"}</T>
        </View>
        <Icon name="chevron-right" size={18} color="#fff" />
      </Pressable>

      <Collapse title={`Contact the ${jurisdiction.funderLabel}`} icon="phone" summary={agency.name} open={acc.isOpen("contact")} onToggle={() => acc.toggle("contact")}>
        <View style={{ gap: space.sm }}>
          {agency.email ? <Button label={agency.email} icon="mail" variant="secondary" onPress={() => Linking.openURL(`mailto:${agency.email}`)} /> : null}
          {agency.url ? <Button label="Agency website" icon="globe" variant="secondary" onPress={() => openUrl(agency.url!)} /> : null}
        </View>
      </Collapse>

      {tiers ? (
        <Collapse title={tiers.title} icon="layers" color={t.orange} summary={`${tiers.items.length} levels`} open={acc.isOpen("tiers")} onToggle={() => acc.toggle("tiers")}>
          <T size={13} color={t.muted} style={{ marginBottom: space.sm }}>{tiers.subtitle}</T>
          {tiers.items.map((tier) => (
            <Card key={tier.level} style={{ padding: space.md, marginBottom: space.sm }}>
              <Pill label={tier.name} tone={tier.level >= 3 ? "bad" : tier.level === 2 ? "warn" : "req"} />
              <T weight="700" size={14} style={{ marginTop: 6 }}>{tier.text}</T>
              <View style={{ marginTop: 4, gap: 2 }}>{tier.points.map((p) => <T key={p} size={13} color={t.muted}>{"•  "}{p}</T>)}</View>
            </Card>
          ))}
        </Collapse>
      ) : null}

      <Collapse title="About CityReady" icon="info" color={t.muted} summary="Disclaimer, privacy, terms and support" open={acc.isOpen("about")} onToggle={() => acc.toggle("about")}>
        <T size={13} color={t.muted}>{jurisdiction.disclaimer}</T>
        <T size={13} style={{ marginTop: space.sm }}>{appConfig.privacyNote}</T>
        <T size={12} color={t.muted} style={{ marginTop: space.sm }}>Policy information as of {jurisdiction.policyAsOf}.</T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.md }}>
          <Button variant="secondary" label="Privacy" icon="lock" onPress={() => openUrl(links.privacy)} style={{ flexGrow: 1 }} />
          <Button variant="secondary" label="Terms" icon="file-text" onPress={() => openUrl(links.terms)} style={{ flexGrow: 1 }} />
          <Button variant="secondary" label="Support" icon="life-buoy" onPress={() => openUrl(links.support)} style={{ flexGrow: 1 }} />
        </View>
      </Collapse>

      <T size={12} color={t.muted} style={{ textAlign: "center", marginTop: space.lg }}>
        {appConfig.appName} {Constants.expoConfig?.version ?? "1.0.0"} · Free · no ads · no tracking
      </T>
    </Screen>
  );
}
