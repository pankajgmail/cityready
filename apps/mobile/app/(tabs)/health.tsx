import React, { useRef } from "react";
import { Platform, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { parseAmount } from "@cityready/core";
import { useApp } from "../../src/state/AppState";
import { Banner, Button, Card, Icon, Pill, Screen, ScreenHeader, SectionLabel, T } from "../../src/components/ui";
import { JurisdictionButton } from "../../src/components/JurisdictionButton";
import { haptic } from "../../src/lib/platform";
import { MIN_TOUCH, radius, space, useTheme } from "../../src/theme";

export default function HealthScreen() {
  const t = useTheme();
  const router = useRouter();
  const { jurisdiction, data, setHealthValue, healthOutcome, checkHealth, clearHealth, requestAsk } = useApp();
  const resultY = useRef(0);
  if (!jurisdiction) return null;
  const cfg = jurisdiction.health;

  const run = () => {
    checkHealth();
    void haptic("light");
  };

  return (
    <Screen>
      <ScreenHeader title={cfg.title} subtitle={cfg.subtitle} right={<JurisdictionButton />} />

      {cfg.groups.map((g) => (
        <Card key={g.label}>
          <T weight="800" size={16} accessibilityRole="header" style={{ marginBottom: space.md }}>{g.label}</T>
          {g.fields.map((f) => {
            const text = data.health[f.id] ?? "";
            const parsed = parseAmount(text);
            const bad = text.trim() !== "" && Number.isNaN(parsed);
            return (
              <View key={f.id} style={{ marginBottom: space.md }}>
                <T size={14} weight="700" nativeID={`lbl-${f.id}`}>{f.label}</T>
                {f.hint ? <T size={12} color={t.muted}>{f.hint}</T> : null}
                <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6, minHeight: MIN_TOUCH, borderRadius: radius.md, borderWidth: 1.5, borderColor: bad ? t.bad : t.border, backgroundColor: t.inputBg, paddingHorizontal: 12 }}>
                  <T color={t.muted} weight="700">$</T>
                  <TextInput
                    value={text}
                    onChangeText={(v) => setHealthValue(f.id, v)}
                    placeholder="0"
                    placeholderTextColor={t.muted}
                    keyboardType={f.allowNegative && Platform.OS === "ios" ? "numbers-and-punctuation" : "decimal-pad"}
                    inputMode="decimal"
                    returnKeyType="done"
                    accessibilityLabel={f.label + (f.hint ? `. ${f.hint}` : "")}
                    accessibilityHint={f.allowNegative ? "Negative numbers allowed" : undefined}
                    style={{ flex: 1, color: t.ink, fontSize: 17, paddingVertical: 10, paddingLeft: 6, fontVariant: ["tabular-nums"] }}
                  />
                </View>
                {bad ? <T size={12} color={t.bad} style={{ marginTop: 4 }}>Numbers only, please.</T> : null}
              </View>
            );
          })}
        </Card>
      ))}

      <View style={{ flexDirection: "row", gap: space.sm }}>
        <Button label="Check" icon="check-circle" onPress={run} style={{ flex: 2 }} />
        <Button label="Clear" variant="secondary" onPress={clearHealth} style={{ flex: 1 }} />
      </View>

      <View onLayout={(e) => { resultY.current = e.nativeEvent.layout.y; }} style={{ marginTop: space.lg }}>
        {healthOutcome && !healthOutcome.ok ? <Banner tone="warn" icon="alert-circle">{healthOutcome.error}</Banner> : null}
        {healthOutcome && healthOutcome.ok ? (
          <View accessibilityLiveRegion="polite">
            <SectionLabel>Results</SectionLabel>
            <Banner tone={healthOutcome.passed === healthOutcome.tests.length ? "ok" : "warn"} icon={healthOutcome.passed === healthOutcome.tests.length ? "check-circle" : "alert-triangle"}
              title={`${healthOutcome.passed} of ${healthOutcome.tests.length} tests passed`} />
            {healthOutcome.tests.map((r) => (
              <Card key={r.id} tone={r.pass ? "ok" : "bad"} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View accessible accessibilityLabel={`${r.name}: ${r.value}. ${r.pass ? "Passes" : "Below standard"}. Standard: ${r.need}`} style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
                  <Icon name={r.icon} size={22} color={r.pass ? t.ok : t.bad} />
                  <View style={{ flex: 1 }}>
                    <T weight="800">{r.name}</T>
                    <T size={12} color={t.muted}>Standard: {r.need}</T>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    <T size={18} weight="800" color={r.pass ? t.ok : t.bad}>{r.value}</T>
                    <Pill label={r.pass ? "Pass" : "Below"} tone={r.pass ? "ok" : "bad"} icon={r.pass ? "check" : "x"} />
                  </View>
                </View>
              </Card>
            ))}
            <Button label="Ask AI how to improve" variant="accent" icon="message-circle" style={{ marginTop: space.sm }}
              onPress={() => { requestAsk("Explain my financial health check results in plain words and what I can do to improve any that fell short."); router.navigate("/ai"); }} />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
