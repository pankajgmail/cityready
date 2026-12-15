import React, { useState } from "react";
import { Platform, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { parseAmount } from "@cityready/core";
import { useApp } from "../../src/state/AppState";
import { Banner, Button, Collapse, Icon, Pill, ProgressBar, Screen, T, useAccordion } from "../../src/components/ui";
import { JurisdictionButton } from "../../src/components/JurisdictionButton";
import { haptic } from "../../src/lib/platform";
import { MIN_TOUCH, accentFor, radius, space, useTheme } from "../../src/theme";

export default function HealthScreen() {
  const t = useTheme();
  const router = useRouter();
  const { jurisdiction, data, setHealthValue, healthOutcome, checkHealth, clearHealth, requestAsk } = useApp();
  const firstEmpty = jurisdiction?.health.groups.find((g) => g.fields.some((f) => !(data.health[f.id] ?? "").trim()))?.label ?? null;
  const acc = useAccordion(healthOutcome?.ok ? null : firstEmpty);
  const [focus, setFocus] = useState<string | null>(null);
  if (!jurisdiction) return null;
  const cfg = jurisdiction.health;
  const a = accentFor(t, "health");
  const all = cfg.groups.flatMap((g) => g.fields);
  const filled = all.filter((f) => (data.health[f.id] ?? "").trim() !== "").length;

  const run = () => {
    checkHealth();
    acc.openOnly(null); // close the inputs so the results fit on screen
    void haptic("light");
  };

  return (
    <Screen accent="health" hero={{ title: cfg.title, subtitle: cfg.subtitle, right: <JurisdictionButton /> }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: space.md }}>
        <View style={{ flex: 1 }}><ProgressBar value={all.length ? (filled / all.length) * 100 : 0} color={a.c} height={8} /></View>
        <T size={12} weight="800" color={a.c}>{filled}/{all.length} filled in</T>
      </View>

      {cfg.groups.map((g) => {
        const n = g.fields.filter((f) => (data.health[f.id] ?? "").trim() !== "").length;
        const complete = n === g.fields.length;
        return (
          <Collapse key={g.label} title={g.label} icon="dollar-sign" done={complete} open={acc.isOpen(g.label)} onToggle={() => acc.toggle(g.label)}
            summary={complete ? "All filled in" : `${n} of ${g.fields.length} filled in`}>
            {g.fields.map((f) => {
              const text = data.health[f.id] ?? "";
              const parsed = parseAmount(text);
              const bad = text.trim() !== "" && Number.isNaN(parsed);
              const on = focus === f.id;
              return (
                <View key={f.id} style={{ marginBottom: space.sm }}>
                  <T size={14} weight="700" nativeID={`lbl-${f.id}`}>{f.label}</T>
                  {f.hint ? <T size={12} color={t.muted}>{f.hint}</T> : null}
                  <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4, minHeight: MIN_TOUCH, borderRadius: radius.md, borderWidth: 1.5, borderColor: bad ? t.bad : on ? a.c : t.border, backgroundColor: on ? a.soft : t.inputBg, paddingHorizontal: 12 }}>
                    <T color={on ? a.c : t.muted} weight="800">$</T>
                    <TextInput
                      value={text}
                      onChangeText={(v) => setHealthValue(f.id, v)}
                      onFocus={() => setFocus(f.id)}
                      onBlur={() => setFocus((x) => (x === f.id ? null : x))}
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
          </Collapse>
        );
      })}

      <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.xs }}>
        <Button label="Check my numbers" icon="zap" onPress={run} style={{ flex: 2 }} />
        <Button label="Clear" variant="secondary" icon="rotate-ccw" onPress={clearHealth} style={{ flex: 1 }} />
      </View>

      <View style={{ marginTop: space.md }}>
        {healthOutcome && !healthOutcome.ok ? <Banner tone="warn" icon="alert-circle">{healthOutcome.error}</Banner> : null}
        {healthOutcome && healthOutcome.ok ? (
          <View accessibilityLiveRegion="polite">
            <Banner tone={healthOutcome.passed === healthOutcome.tests.length ? "ok" : "warn"} icon={healthOutcome.passed === healthOutcome.tests.length ? "award" : "alert-triangle"}
              title={`${healthOutcome.passed} of ${healthOutcome.tests.length} tests passed`} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              {healthOutcome.tests.map((r) => {
                const c = r.pass ? t.ok : t.bad;
                return (
                  <View key={r.id} accessible accessibilityLabel={`${r.name}: ${r.value}. ${r.pass ? "Passes" : "Below standard"}. Standard: ${r.need}`}
                    style={{ width: "48.5%", flexGrow: 1, borderRadius: radius.lg, padding: space.md, backgroundColor: r.pass ? t.okBg : t.badBg, borderWidth: 1.5, borderColor: c + "55", gap: 4 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c, alignItems: "center", justifyContent: "center" }}><Icon name={r.icon} size={16} color="#fff" /></View>
                      <Pill label={r.pass ? "Pass" : "Below"} tone={r.pass ? "ok" : "bad"} icon={r.pass ? "check" : "x"} />
                    </View>
                    <T size={20} weight="800" color={c}>{r.value}</T>
                    <T size={13} weight="800" numberOfLines={2}>{r.name}</T>
                    <T size={11} color={t.muted} numberOfLines={2}>Standard: {r.need}</T>
                  </View>
                );
              })}
            </View>
            <Button label="Ask AI how to improve" icon="message-circle" style={{ marginTop: space.md, backgroundColor: accentFor(t, "ai").from, borderColor: accentFor(t, "ai").from }}
              onPress={() => { requestAsk("Explain my financial health check results in plain words and what I can do to improve any that fell short."); router.navigate("/ai"); }} />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
