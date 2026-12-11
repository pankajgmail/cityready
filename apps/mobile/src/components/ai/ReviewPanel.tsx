import React, { useState } from "react";
import { TextInput, View } from "react-native";
import type { ReviewResponse } from "@cityready/core";
import { Banner, Button, Card, Chip, ChipRow, Icon, Pill, SectionLabel, T } from "../ui";
import { useApp } from "../../state/AppState";
import { api, aiErrorMessage, moderationHit, type ModerationHit } from "../../lib/api";
import { FieldNote, useIsClean, useLiveClean } from "../Moderation";
import { isWeb, notify } from "../../lib/platform";
import { radius, space, useTheme } from "../../theme";

const MAX_FILE_BYTES = 200 * 1024;

async function readPicked(): Promise<{ name: string; text: string } | null> {
  const DocumentPicker = await import("expo-document-picker");
  const res = await DocumentPicker.getDocumentAsync({
    type: ["text/plain", "text/csv", "text/comma-separated-values", "application/csv", "text/*"],
    copyToCacheDirectory: true, multiple: false,
  });
  if (res.canceled || !res.assets?.length) return null;
  const a = res.assets[0];
  if (a.size && a.size > MAX_FILE_BYTES) { notify("That file is too big", "Please choose a .txt or .csv file under 200 KB, or paste the text instead."); return null; }
  let text: string;
  if (isWeb && a.file) text = await a.file.text();
  else { const { File } = await import("expo-file-system"); text = await new File(a.uri).text(); }
  return { name: a.name, text };
}

export function ReviewPanel() {
  const t = useTheme();
  const { jurisdiction, appConfig, language } = useApp();
  const types = jurisdiction!.review.types;
  const [typeId, setTypeId] = useState(types[0]?.id ?? "");
  const [doc, setDoc] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; offline: boolean } | null>(null);
  const [result, setResult] = useState<ReviewResponse | null>(null);
  const [hit, setHit] = useState<ModerationHit | null>(null);
  const clean = useLiveClean(doc);
  const isClean = useIsClean();
  const type = types.find((x) => x.id === typeId);
  const max = appConfig.ai.limits.document;

  const pick = async () => {
    try {
      const f = await readPicked();
      if (f) { setDoc(f.text.slice(0, max)); setFileName(f.name); setResult(null); setHit(null); if (f.text.length > max) notify("Long document", `Only the first ${max.toLocaleString()} characters will be reviewed.`); }
    } catch { notify("Couldn't read that file", "Try a plain .txt or .csv file, or paste the text."); }
  };

  const run = async () => {
    if (!jurisdiction || !doc.trim()) return;
    if (!isClean(doc)) return setHit({ strikes: 0, flagged: false, message: "" });
    setBusy(true); setError(null); setResult(null); setHit(null);
    try { setResult(await api.review({ jurisdiction: jurisdiction.id, reviewType: typeId, document: doc.slice(0, max), language })); }
    catch (e) { const h = moderationHit(e); if (h) setHit(h); else setError(aiErrorMessage(e)); }
    finally { setBusy(false); }
  };

  const counts = result ? { met: result.items.filter((i) => i.status === "met").length, risk: result.items.filter((i) => i.status === "risk").length, missing: result.items.filter((i) => i.status === "missing").length } : null;

  return (
    <View>
      <Banner tone="warn" icon="shield" title="Privacy first">Remove staff names, SSNs and individual salaries first.</Banner>
      <SectionLabel>What are you reviewing?</SectionLabel>
      <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
        {types.map((x) => <Chip key={x.id} label={x.label} hint={x.standards.length ? `${x.standards.length} standards checked` : undefined} selected={x.id === typeId} onPress={() => { setTypeId(x.id); setResult(null); }} />)}
      </View>

      <SectionLabel>Your document</SectionLabel>
      <View style={{ flexDirection: "row", gap: space.sm, marginBottom: space.sm }}>
        <Button label="Choose file" icon="upload" variant="secondary" onPress={pick} style={{ flex: 1 }} accessibilityHint="Pick a .txt or .csv file up to 200 kilobytes" />
        {type?.sample ? <Button label="Try a sample" icon="zap" variant="secondary" onPress={() => { setDoc(type.sample!); setFileName(null); setResult(null); }} style={{ flex: 1 }} /> : null}
      </View>
      {fileName ? <T size={12} color={t.muted} style={{ marginBottom: 4 }}>Loaded {fileName}</T> : null}
      <TextInput
        value={doc} onChangeText={(v) => { setDoc(v); setFileName(null); setHit(null); }} multiline maxLength={max} textAlignVertical="top"
        placeholder="…or paste the text of your policy or report here" placeholderTextColor={t.muted} accessibilityLabel="Document text"
        style={{ minHeight: 160, maxHeight: 320, borderRadius: radius.md, borderWidth: 1, borderColor: t.border, backgroundColor: t.inputBg, color: t.ink, padding: 12, fontSize: 15 }}
      />
      <FieldNote clean={clean} hit={hit && (!hit.field || hit.field === "document") ? hit : null} />
      <T size={11} color={t.muted} style={{ textAlign: "right", marginTop: 2, marginBottom: space.md }}>{doc.length.toLocaleString()} / {max.toLocaleString()}</T>
      <Button label={busy ? "Reviewing…" : "Review document"} icon="search" variant="accent" onPress={run} loading={busy} disabled={!doc.trim() || !clean} />

      {error ? <View style={{ marginTop: space.md }}><Banner tone="warn" icon={error.offline ? "wifi-off" : "alert-circle"} title={error.offline ? "AI is offline" : "Couldn't review"}>{error.text}</Banner></View> : null}

      {result && counts ? (
        <View style={{ marginTop: space.lg }} accessibilityLiveRegion="polite">
          <SectionLabel>Review results</SectionLabel>
          <Card>
            <T>{result.summary}</T>
            <View style={{ flexDirection: "row", gap: 8, marginTop: space.md, flexWrap: "wrap" }}>
              <Pill tone="ok" icon="check" label={`${counts.met} met`} />
              <Pill tone="warn" icon="alert-triangle" label={`${counts.risk} at risk`} />
              <Pill tone="bad" icon="x" label={`${counts.missing} missing`} />
            </View>
          </Card>
          {result.items.map((it, i) => {
            const tone = it.status === "met" ? "ok" : it.status === "risk" ? "warn" : "bad";
            return (
              <Card key={`${it.code}-${i}`} tone={tone}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <Pill tone={tone} label={it.status === "met" ? "Met" : it.status === "risk" ? "At risk" : "Missing"} />
                  <T size={12} weight="700" color={t.muted} style={{ flex: 1 }}>{it.code}</T>
                </View>
                <T weight="800">{it.standard}</T>
                {it.evidence ? <View style={{ flexDirection: "row", gap: 6, marginTop: 6 }}><Icon name="quote" size={14} color={t.muted} /><T size={13} color={t.muted} style={{ flex: 1, fontStyle: "italic" }}>{it.evidence}</T></View> : null}
                {it.fix && it.status !== "met" ? <T size={14} style={{ marginTop: 6 }}><T size={14} weight="800">Fix: </T>{it.fix}</T> : null}
              </Card>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
