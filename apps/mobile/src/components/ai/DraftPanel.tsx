import React, { useState } from "react";
import { TextInput, View } from "react-native";
import type { Citation } from "@cityready/core";
import { Banner, Button, Card, Chip, Icon, SectionLabel, T } from "../ui";
import { Markdown } from "../Markdown";
import { useApp } from "../../state/AppState";
import { api, aiErrorMessage, moderationHit, type ModerationHit } from "../../lib/api";
import { FieldNote, useIsClean, useLiveClean } from "../Moderation";
import { copyText, shareText } from "../../lib/export";
import { radius, space, useTheme } from "../../theme";

export function DraftPanel() {
  const t = useTheme();
  const { jurisdiction, appConfig, language, aiContext } = useApp();
  const kinds = jurisdiction!.draft.kinds;
  const [kindId, setKindId] = useState(kinds[0]?.id ?? "");
  const [org, setOrg] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; offline: boolean } | null>(null);
  const [text, setText] = useState("");
  const [cites, setCites] = useState<Citation[]>([]);
  const [copied, setCopied] = useState(false);
  const [hit, setHit] = useState<ModerationHit | null>(null);
  const orgClean = useLiveClean(org);
  const detClean = useLiveClean(details);
  const isClean = useIsClean();
  const kind = kinds.find((k) => k.id === kindId);
  const input = { borderRadius: radius.md, borderWidth: 1, borderColor: t.border, backgroundColor: t.inputBg, color: t.ink, padding: 12, fontSize: 15 } as const;

  const run = async () => {
    if (!jurisdiction) return;
    if (!isClean(org) || !isClean(details)) return setHit({ strikes: 0, flagged: false, message: "" });
    setBusy(true); setError(null); setCopied(false); setHit(null);
    try {
      const r = await api.draft({ jurisdiction: jurisdiction.id, kind: kindId, orgName: org.trim() || undefined, details: details.trim() || undefined, context: aiContext(), language });
      setText(r.text); setCites(r.citations || []);
    } catch (e) { const h = moderationHit(e); if (h) setHit(h); else setError(aiErrorMessage(e)); }
    finally { setBusy(false); }
  };

  return (
    <View>
      <SectionLabel>What do you need drafted?</SectionLabel>
      <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
        {kinds.map((k) => <Chip key={k.id} label={k.label} hint={k.hint} selected={k.id === kindId} onPress={() => setKindId(k.id)} />)}
      </View>

      <SectionLabel>Details</SectionLabel>
      <TextInput value={org} onChangeText={(v) => { setOrg(v); setHit(null); }} placeholder="Organization name" placeholderTextColor={t.muted} accessibilityLabel="Organization name" style={[input, { minHeight: 48 }]} />
      <FieldNote clean={orgClean} hit={hit?.field === "orgName" ? hit : null} />
      <View style={{ height: space.sm }} />
      <TextInput value={details} onChangeText={(v) => { setDetails(v); setHit(null); }} placeholder={kind?.hint ?? "Anything specific to include"} placeholderTextColor={t.muted} multiline maxLength={appConfig.ai.limits.details}
        accessibilityLabel="Details to include" textAlignVertical="top" style={[input, { minHeight: 110 }]} />
      <FieldNote clean={detClean} hit={hit && hit.field !== "orgName" ? hit : null} />
      <T size={12} color={t.muted} style={{ marginVertical: space.sm }}>Don&apos;t include staff names, SSNs or individual salaries.</T>
      <Button label={busy ? "Drafting…" : "Generate draft"} icon="edit-3" variant="accent" onPress={run} loading={busy} disabled={!orgClean || !detClean} />

      {error ? <View style={{ marginTop: space.md }}><Banner tone="warn" icon={error.offline ? "wifi-off" : "alert-circle"} title={error.offline ? "AI is offline" : "Couldn't draft"}>{error.text}</Banner></View> : null}

      {text ? (
        <View style={{ marginTop: space.lg }}>
          <SectionLabel>Your draft (edit freely)</SectionLabel>
          <TextInput value={text} onChangeText={setText} multiline textAlignVertical="top" accessibilityLabel="Draft text, editable" style={[input, { minHeight: 240 }]} />
          <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.sm }}>
            <Button label={copied ? "Copied" : "Copy"} icon={copied ? "check" : "copy"} variant="secondary" style={{ flex: 1 }} onPress={async () => { await copyText(text); setCopied(true); }} />
            <Button label="Share" icon="share" variant="secondary" style={{ flex: 1 }} onPress={() => shareText(text, kind?.label)} />
          </View>
          {cites.length ? (
            <Card style={{ marginTop: space.md }}>
              <T size={12} weight="800" color={t.muted}>SOURCES USED</T>
              <Markdown text={cites.map((c) => `- [${c.tag}] ${c.title}, page ${c.page}`).join("\n")} citations={cites} size={13} />
            </Card>
          ) : null}
          <View style={{ flexDirection: "row", gap: 6, marginTop: space.md }}><Icon name="info" size={14} color={t.muted} /><T size={12} color={t.muted} style={{ flex: 1 }}>AI drafts can contain mistakes. Review and adapt before using.</T></View>
        </View>
      ) : null}
    </View>
  );
}
