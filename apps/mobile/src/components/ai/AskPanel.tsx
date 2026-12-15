import React, { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, TextInput, View } from "react-native";
import type { Citation } from "@cityready/core";
import { Icon, Pill, T, useAccent } from "../ui";
import { Markdown } from "../Markdown";
import { FieldNote, useLiveClean } from "../Moderation";
import type { ChatMsg } from "../../lib/useChat";
import type { ModerationHit } from "../../lib/api";
import { openUrl } from "../../lib/export";
import { MIN_TOUCH, radius, space, useTheme } from "../../theme";

export function TypingDots() {
  const t = useTheme();
  const vals = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current;
  useEffect(() => {
    const loops = vals.map((v, i) => Animated.loop(Animated.sequence([
      Animated.delay(i * 160),
      Animated.timing(v, { toValue: 1, duration: 350, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0.3, duration: 350, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.delay(300),
    ])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [vals]);
  return (
    <View accessible accessibilityLabel="CityReady AI is typing" accessibilityLiveRegion="polite" style={{ flexDirection: "row", gap: 5, padding: 14, alignSelf: "flex-start", backgroundColor: t.card, borderRadius: radius.lg, borderWidth: 1, borderColor: t.border }}>
      {vals.map((v, i) => <Animated.View key={i} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.teal, opacity: v }} />)}
    </View>
  );
}

function Sources({ citations }: { citations: Citation[] }) {
  const t = useTheme();
  return (
    <View style={{ marginTop: space.sm, gap: 6 }}>
      <T size={11} weight="800" color={t.muted} style={{ textTransform: "uppercase", letterSpacing: 0.6 }}>Sources</T>
      {citations.map((c) => (
        <Pressable key={c.tag} onPress={() => openUrl(c.url)} accessibilityRole="link" accessibilityLabel={`${c.tag}: ${c.title}, page ${c.page}. Opens in browser.`}
          style={{ minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: radius.md, backgroundColor: t.tealBg }}>
          <Pill label={c.tag} tone="teal" />
          <T size={13} style={{ flex: 1 }} numberOfLines={2}>{c.title} · p. {c.page}</T>
          <Icon name="external-link" size={14} color={t.teal} />
        </Pressable>
      ))}
    </View>
  );
}

export function ChatBubble({ m }: { m: ChatMsg }) {
  const t = useTheme();
  const a = useAccent();
  const user = m.role === "user";
  if (user) {
    return (
      <View style={{ alignSelf: "flex-end", maxWidth: "88%", backgroundColor: a.from, borderRadius: radius.lg, borderBottomRightRadius: 6, padding: 12 }}>
        <T color="#fff">{m.content}</T>
      </View>
    );
  }
  return (
    <View style={{ alignSelf: "flex-start", maxWidth: "94%", backgroundColor: m.error ? t.warnBg : t.card, borderRadius: radius.lg, borderBottomLeftRadius: 6, padding: 14, borderWidth: 1, borderColor: m.error ? t.warn + "55" : t.border }}>
      {m.error ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Icon name={m.offline ? "wifi-off" : "alert-circle"} size={18} color={t.warn} />
          <T style={{ flex: 1 }} color={t.ink}>{m.content}</T>
        </View>
      ) : <Markdown text={m.content} citations={m.citations} />}
      {m.citations?.length ? <Sources citations={m.citations} /> : null}
    </View>
  );
}

export function AskMessages({ greeting, suggestions, messages, busy, onSuggest }: {
  greeting: string; suggestions: string[]; messages: ChatMsg[]; busy: boolean; onSuggest: (q: string) => void;
}) {
  const t = useTheme();
  return (
    <View style={{ gap: space.md }}>
      <ChatBubble m={{ id: 0, role: "assistant", content: greeting }} />
      {messages.length === 0 ? (
        <View style={{ gap: space.sm }}>
          {suggestions.map((s) => (
            <Pressable key={s} onPress={() => onSuggest(s)} accessibilityRole="button" accessibilityLabel={`Ask: ${s}`}
              style={({ pressed }) => ({ minHeight: MIN_TOUCH, borderRadius: radius.pill, borderWidth: 1.5, borderColor: t.teal + "88", paddingHorizontal: 16, paddingVertical: 10, backgroundColor: pressed ? t.tealBg : t.card, flexDirection: "row", alignItems: "center", gap: 8 })}>
              <Icon name="corner-down-right" size={14} color={t.teal} />
              <T size={14} weight="600" color={t.ink} style={{ flex: 1 }}>{s}</T>
            </Pressable>
          ))}
        </View>
      ) : null}
      {messages.map((m) => <ChatBubble key={m.id} m={m} />)}
      {busy ? <TypingDots /> : null}
    </View>
  );
}

export function Composer({ value, onChange, onSend, busy, max, note }: { value: string; onChange: (v: string) => void; onSend: () => void; busy: boolean; max: number; note?: ModerationHit | null }) {
  const t = useTheme();
  const a = useAccent();
  const clean = useLiveClean(value);
  const can = value.trim().length > 0 && !busy && clean;
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: t.border, backgroundColor: t.card }}>
    {clean && !note ? null : <View style={{ paddingHorizontal: 12, paddingTop: 6 }}><FieldNote clean={clean} hit={note} /></View>}
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 10 }}>
      <TextInput
        value={value} onChangeText={onChange} placeholder="Ask a question…" placeholderTextColor={t.muted} multiline maxLength={max}
        accessibilityLabel="Your question" returnKeyType="send" blurOnSubmit
        onSubmitEditing={() => can && onSend()}
        style={{ flex: 1, maxHeight: 120, minHeight: MIN_TOUCH, borderRadius: 22, borderWidth: 1, borderColor: t.border, backgroundColor: t.inputBg, color: t.ink, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontSize: 16 }}
      />
      <Pressable onPress={onSend} disabled={!can} accessibilityRole="button" accessibilityLabel="Send question" accessibilityState={{ disabled: !can }}
        style={{ width: MIN_TOUCH + 4, height: MIN_TOUCH + 4, borderRadius: (MIN_TOUCH + 4) / 2, backgroundColor: can ? a.from : t.cardAlt, alignItems: "center", justifyContent: "center" }}>
        <Icon name="send" size={20} color={can ? "#fff" : t.muted} />
      </Pressable>
    </View>
    </View>
  );
}
