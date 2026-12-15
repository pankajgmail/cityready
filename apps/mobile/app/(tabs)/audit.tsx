import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { monthName, relDays, fmtDate, visibleQuestions, remainingQuestions, daysUntil, type Level } from "@cityready/core";
import { useApp } from "../../src/state/AppState";
import { ActionTile, Banner, Button, Card, Chip, Collapse, Icon, Pill, ProgressBar, Screen, T, TileRow, useAccordion, type Tone } from "../../src/components/ui";
import { JurisdictionButton } from "../../src/components/JurisdictionButton";
import { addToDeviceCalendar, openUrl, shareIcs } from "../../src/lib/export";
import { isWeb, notify } from "../../src/lib/platform";
import { accentFor, space, toneColorsFor, useTheme } from "../../src/theme";

const levelTone: Record<Level, Tone> = { required: "req", warning: "warn", ok: "ok" };
const levelIcon: Record<Level, string> = { required: "file-text", warning: "alert-triangle", ok: "check-circle" };

export default function AuditScreen() {
  const t = useTheme();
  const router = useRouter();
  const { jurisdiction, data, setAnswer, setFy, fyYear, fyMonth, audit, requestAsk } = useApp();
  const [calBusy, setCalBusy] = useState(false);
  const firstOpen = jurisdiction ? remainingQuestions(jurisdiction.audit, data.answers)[0]?.id ?? null : null;
  const acc = useAccordion(firstOpen);
  if (!jurisdiction) return null;
  const cfg = jurisdiction.audit;
  const questions = visibleQuestions(cfg, data.answers);
  const answered = questions.filter((q) => data.answers[q.id] !== undefined).length;
  const thisYear = new Date().getFullYear();
  const years = [thisYear - 2, thisYear - 1, thisYear, thisYear + 1, thisYear + 2];
  const a = accentFor(t, "audit");

  const events = audit ? audit.deadlines.filter((d) => d.calendarTitle).map((d) => ({ date: d.date, title: d.calendarTitle! })) : [];
  const nextDate = audit?.deadlines.find((d) => daysUntil(d.date) >= 0);

  /** Answer, then jump straight to the next unanswered question (or close everything to reveal the result). */
  const answer = (qid: string, value: string) => {
    setAnswer(qid, value);
    const next = remainingQuestions(cfg, { ...data.answers, [qid]: value })[0];
    setTimeout(() => acc.openOnly(next ? next.id : null), 180);
  };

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
    <Screen accent="audit" hero={{ title: cfg.title, subtitle: cfg.subtitle, right: <JurisdictionButton /> }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: space.md }}>
        <View style={{ flex: 1 }}><ProgressBar value={questions.length ? (answered / questions.length) * 100 : 0} color={a.c} height={8} /></View>
        <T size={12} weight="800" color={a.c}>{answered}/{questions.length} answered</T>
      </View>

      {questions.map((q, i) => {
        const sel = q.options.find((o) => o.value === data.answers[q.id]);
        return (
          <Collapse key={q.id} title={`${i + 1}. ${q.label}${q.optional ? " (optional)" : ""}`} icon="help-circle" done={!!sel}
            summary={sel ? sel.label : "Tap to answer"} open={acc.isOpen(q.id)} onToggle={() => acc.toggle(q.id)}>
            <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
              {q.options.map((o) => (
                <Chip key={o.value} label={o.label} hint={o.hint} selected={data.answers[q.id] === o.value} onPress={() => answer(q.id, o.value)} />
              ))}
            </View>
          </Collapse>
        );
      })}

      <Collapse title="Fiscal year end" icon="calendar" summary={`${monthName(fyMonth)} ${fyYear}`} open={acc.isOpen("fy")} onToggle={() => acc.toggle("fy")}>
        <T size={13} color={t.muted} style={{ marginBottom: space.sm }}>The month your financial year ends.</T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {cfg.fiscalYearEndMonths.map((m) => (
            <Chip key={m} radio={false} label={monthName(m).slice(0, 3)} selected={fyMonth === m} onPress={() => setFy(fyYear, m)} style={{ width: "23.5%", alignItems: "center", paddingHorizontal: 4 }} />
          ))}
        </View>
        <View style={{ flexDirection: "row", gap: 6, marginTop: space.sm }}>
          {years.map((y) => (
            <Chip key={y} radio={false} label={String(y)} selected={fyYear === y} onPress={() => setFy(y, fyMonth)} style={{ flex: 1, alignItems: "center", paddingHorizontal: 2 }} />
          ))}
        </View>
      </Collapse>

      {!audit ? (
        <Banner tone="neutral" icon="help-circle">Answer the questions above to see your result and deadlines.</Banner>
      ) : (
        <>
          <View accessibilityLiveRegion="polite" style={{ borderRadius: 22, padding: space.lg, marginTop: space.sm, marginBottom: space.sm, backgroundColor: tc.bg, borderWidth: 1.5, borderColor: tc.fg + "66" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: tc.fg, alignItems: "center", justifyContent: "center" }}>
                <Icon name={levelIcon[audit.level]} size={22} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <T size={11} weight="800" color={tc.fg} style={{ textTransform: "uppercase", letterSpacing: 0.8 }}>Your result</T>
                <T size={19} weight="800" color={tc.fg} accessibilityRole="header">{audit.status}</T>
              </View>
            </View>
            <T size={14} style={{ marginTop: space.sm }}>{audit.text}</T>
          </View>

          {cfg.annualStatement && audit.annualStatementRequired !== null ? (
            <Card tone={audit.annualStatementRequired ? "teal" : "neutral"} style={{ padding: space.md, marginBottom: space.sm }}>
              <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                <Icon name={audit.annualStatementRequired ? "clipboard" : "check"} size={20} color={audit.annualStatementRequired ? t.teal : t.muted} />
                <View style={{ flex: 1 }}>
                  <T weight="800">{audit.annualStatementRequired ? cfg.annualStatement.requiredTitle : cfg.annualStatement.notRequiredTitle}</T>
                  <T size={13} style={{ marginTop: 2 }}>{audit.annualStatementRequired ? cfg.annualStatement.requiredText : cfg.annualStatement.notRequiredText}</T>
                  {audit.annualStatementRequired && cfg.annualStatement.link ? (
                    <Button variant="ghost" label={cfg.annualStatement.link.label} icon="external-link" onPress={() => openUrl(cfg.annualStatement!.link!.url)} style={{ alignSelf: "flex-start", marginTop: 2, paddingHorizontal: 0, minHeight: 36 }} />
                  ) : null}
                </View>
              </View>
            </Card>
          ) : null}

          {audit.deadlines.length ? (
            <Collapse title="Key dates" icon="clock" color={t.orange} open={acc.isOpen("dates")} onToggle={() => acc.toggle("dates")}
              summary={nextDate ? `Next: ${fmtDate(nextDate.date)} · ${relDays(nextDate.date)}` : `${audit.deadlines.length} dates`}
              right={<Pill label={String(audit.deadlines.length)} tone="warn" />}>
              {audit.deadlines.map((d, i) => {
                const past = daysUntil(d.date) < 0;
                const last = i === audit.deadlines.length - 1;
                return (
                  <View key={d.id} accessible accessibilityLabel={`${d.label}, ${fmtDate(d.date)}, ${relDays(d.date)}${d.key ? ", key deadline" : ""}`} style={{ flexDirection: "row", gap: 12, opacity: past ? 0.55 : 1 }}>
                    <View style={{ alignItems: "center", width: 18 }}>
                      <View style={{ width: d.key ? 18 : 12, height: d.key ? 18 : 12, borderRadius: 9, marginTop: 3, backgroundColor: d.key ? t.orange : past ? t.muted : a.c, borderWidth: d.key ? 4 : 0, borderColor: t.warnBg }} />
                      {!last ? <View style={{ flex: 1, width: 2, backgroundColor: t.border, marginVertical: 2 }} /> : null}
                    </View>
                    <View style={{ flex: 1, paddingBottom: last ? 0 : space.md }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <T weight="800" size={d.key ? 16 : 15}>{fmtDate(d.date)}</T>
                        <Pill label={relDays(d.date)} tone={past ? "neutral" : d.key ? "warn" : "req"} />
                      </View>
                      <T size={13} color={t.muted} style={{ marginTop: 2 }}>{d.label}</T>
                    </View>
                  </View>
                );
              })}
            </Collapse>
          ) : null}

          <TileRow>
            {events.length ? <ActionTile filled label={isWeb ? "Download calendar" : "Add to calendar"} icon="calendar" onPress={addCal} loading={calBusy} accessibilityHint="Adds each deadline with a reminder 14 days before" /> : null}
            <ActionTile label="Ask AI what to do" icon="message-circle" color={accentFor(t, "ai").c} onPress={askAi} />
            <ActionTile label="Next: Health check" icon="arrow-right" color={accentFor(t, "health").c} onPress={() => router.navigate("/health")} />
          </TileRow>
          {events.length && !isWeb ? <Button label="Share calendar file (.ics)" variant="ghost" icon="share" onPress={() => shareIcs(events).catch(() => notify("Couldn't share the file"))} /> : null}
        </>
      )}
    </Screen>
  );
}
