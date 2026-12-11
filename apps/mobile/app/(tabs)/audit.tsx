import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { monthName, relDays, fmtDate, visibleQuestions, daysUntil, type Level } from "@cityready/core";
import { useApp } from "../../src/state/AppState";
import { Banner, Button, Card, Chip, ChipRow, Icon, Pill, Screen, ScreenHeader, SectionLabel, T, type Tone } from "../../src/components/ui";
import { JurisdictionButton } from "../../src/components/JurisdictionButton";
import { addToDeviceCalendar, openUrl, shareIcs } from "../../src/lib/export";
import { isWeb, notify } from "../../src/lib/platform";
import { space, toneColorsFor, useTheme } from "../../src/theme";

const levelTone: Record<Level, Tone> = { required: "req", warning: "warn", ok: "ok" };
const levelIcon: Record<Level, string> = { required: "file-text", warning: "alert-triangle", ok: "check-circle" };

export default function AuditScreen() {
  const t = useTheme();
  const router = useRouter();
  const { jurisdiction, data, setAnswer, setFy, fyYear, fyMonth, audit, requestAsk } = useApp();
  const [calBusy, setCalBusy] = useState(false);
  if (!jurisdiction) return null;
  const cfg = jurisdiction.audit;
  const questions = visibleQuestions(cfg, data.answers);
  const thisYear = new Date().getFullYear();
  const years = [thisYear - 2, thisYear - 1, thisYear, thisYear + 1, thisYear + 2];

  const events = audit ? audit.deadlines.filter((d) => d.calendarTitle).map((d) => ({ date: d.date, title: d.calendarTitle! })) : [];

  const addCal = async () => {
    if (!events.length) return;
    setCalBusy(true);
    try {
      if (isWeb) { await shareIcs(events); return; }
      const n = await addToDeviceCalendar(events);
      if (n === null) {
        notify("Calendar access is off", "We'll share a calendar file instead. You can allow calendar access later in Settings.");
        await shareIcs(events);
      } else {
        notify(n ? `Added ${n} deadline${n === 1 ? "" : "s"} to your CityReady calendar` : "Already in your calendar", "Each has a reminder 14 days before.");
      }
    } catch {
      try { await shareIcs(events); } catch { notify("Couldn't add to calendar", "Please try again."); }
    } finally { setCalBusy(false); }
  };

  const askAi = () => {
    requestAsk("Explain my audit result in plain words and list what I should do next, with dates.");
    router.navigate("/ai");
  };

  const tone = audit ? levelTone[audit.level] : "neutral";
  const tc = toneColorsFor(t, tone);

  return (
    <Screen>
      <ScreenHeader title={cfg.title} subtitle={cfg.subtitle} right={<JurisdictionButton />} />

      {questions.map((q, i) => (
        <Card key={q.id}>
          <T weight="800" size={16} accessibilityRole="header">{i + 1}. {q.label}{q.optional ? "  (optional)" : ""}</T>
          <View accessibilityRole="radiogroup" style={{ gap: space.sm, marginTop: space.md }}>
            {q.options.map((o) => (
              <Chip key={o.value} label={o.label} hint={o.hint} selected={data.answers[q.id] === o.value} onPress={() => setAnswer(q.id, o.value)} />
            ))}
          </View>
        </Card>
      ))}

      <Card>
        <T weight="800" size={16} accessibilityRole="header">Fiscal year end</T>
        <T size={13} color={t.muted} style={{ marginBottom: space.md }}>The month your financial year ends.</T>
        <ChipRow>
          {cfg.fiscalYearEndMonths.map((m) => (
            <Chip key={m} radio={false} label={monthName(m)} selected={fyMonth === m} onPress={() => setFy(fyYear, m)} style={{ minWidth: 64, alignItems: "center" }} />
          ))}
        </ChipRow>
        <View style={{ height: space.md }} />
        <ChipRow>
          {years.map((y) => (
            <Chip key={y} radio={false} label={String(y)} selected={fyYear === y} onPress={() => setFy(y, fyMonth)} style={{ minWidth: 72, alignItems: "center" }} />
          ))}
        </ChipRow>
      </Card>

      {!audit ? (
        <Banner tone="neutral" icon="help-circle">Answer the questions above to see your result and deadlines.</Banner>
      ) : (
        <>
          <SectionLabel>Your result</SectionLabel>
          <View accessibilityLiveRegion="polite" style={{ borderRadius: 20, padding: space.lg, marginBottom: space.md, backgroundColor: tc.bg, borderWidth: 1.5, borderColor: tc.fg + "66" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Icon name={levelIcon[audit.level]} size={26} color={tc.fg} />
              <T size={20} weight="800" color={tc.fg} style={{ flex: 1 }} accessibilityRole="header">{audit.status}</T>
            </View>
            <T style={{ marginTop: space.sm }}>{audit.text}</T>
            <T size={13} color={t.muted} style={{ marginTop: space.sm }}>Fiscal year ends {fmtDate(audit.fiscalYearEnd)}</T>
          </View>

          {cfg.annualStatement && audit.annualStatementRequired !== null ? (
            <Card tone={audit.annualStatementRequired ? "teal" : "neutral"}>
              <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                <Icon name={audit.annualStatementRequired ? "clipboard" : "check"} size={20} color={audit.annualStatementRequired ? t.teal : t.muted} />
                <View style={{ flex: 1 }}>
                  <T weight="800">{audit.annualStatementRequired ? cfg.annualStatement.requiredTitle : cfg.annualStatement.notRequiredTitle}</T>
                  <T size={14} style={{ marginTop: 2 }}>{audit.annualStatementRequired ? cfg.annualStatement.requiredText : cfg.annualStatement.notRequiredText}</T>
                  {audit.annualStatementRequired && cfg.annualStatement.link ? (
                    <Button variant="ghost" label={cfg.annualStatement.link.label} icon="external-link" onPress={() => openUrl(cfg.annualStatement!.link!.url)} style={{ alignSelf: "flex-start", marginTop: 4, paddingHorizontal: 0 }} />
                  ) : null}
                </View>
              </View>
            </Card>
          ) : null}

          {audit.deadlines.length ? (
            <Card>
              <T weight="800" size={16} accessibilityRole="header" style={{ marginBottom: space.md }}>Key dates</T>
              {audit.deadlines.map((d, i) => {
                const past = daysUntil(d.date) < 0;
                const last = i === audit.deadlines.length - 1;
                return (
                  <View key={d.id} accessible accessibilityLabel={`${d.label}, ${fmtDate(d.date)}, ${relDays(d.date)}${d.key ? ", key deadline" : ""}`} style={{ flexDirection: "row", gap: 12, opacity: past ? 0.55 : 1 }}>
                    <View style={{ alignItems: "center", width: 18 }}>
                      <View style={{ width: d.key ? 18 : 12, height: d.key ? 18 : 12, borderRadius: 9, marginTop: 3, backgroundColor: d.key ? t.orange : past ? t.muted : t.tint, borderWidth: d.key ? 4 : 0, borderColor: t.warnBg }} />
                      {!last ? <View style={{ flex: 1, width: 2, backgroundColor: t.border, marginVertical: 2 }} /> : null}
                    </View>
                    <View style={{ flex: 1, paddingBottom: last ? 0 : space.lg }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <T weight="800" size={d.key ? 17 : 15}>{fmtDate(d.date)}</T>
                        <Pill label={relDays(d.date)} tone={past ? "neutral" : d.key ? "warn" : "req"} />
                        {d.key ? <Pill label="Key deadline" tone="warn" icon="flag" /> : null}
                      </View>
                      <T size={14} color={t.muted} style={{ marginTop: 2 }}>{d.label}</T>
                    </View>
                  </View>
                );
              })}
            </Card>
          ) : null}

          <View style={{ gap: space.sm }}>
            {events.length ? (
              <>
                <Button label={isWeb ? "Download calendar file (.ics)" : "Add to calendar"} icon="calendar" onPress={addCal} loading={calBusy} accessibilityHint="Adds each deadline with a reminder 14 days before" />
                {!isWeb ? <Button label="Share calendar file (.ics)" variant="secondary" icon="share" onPress={() => shareIcs(events).catch(() => notify("Couldn't share the file"))} /> : null}
              </>
            ) : null}
            <Button label="Ask AI what to do" variant="accent" icon="message-circle" onPress={askAi} />
            <Button label="Next: Financial health" variant="secondary" icon="arrow-right" onPress={() => router.navigate("/health")} />
          </View>
        </>
      )}
    </Screen>
  );
}
