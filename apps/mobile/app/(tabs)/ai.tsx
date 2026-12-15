import React, { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useApp } from "../../src/state/AppState";
import { Icon, Screen, Segmented, T, ChipRow, Chip, type ScrollViewHandle } from "../../src/components/ui";
import { JurisdictionButton } from "../../src/components/JurisdictionButton";
import { AskMessages, Composer } from "../../src/components/ai/AskPanel";
import { ReviewPanel } from "../../src/components/ai/ReviewPanel";
import { DraftPanel } from "../../src/components/ai/DraftPanel";
import { useChat } from "../../src/lib/useChat";
import { useAuth } from "../../src/state/AuthState";
import { SignInCard } from "../../src/components/SignIn";
import { MIN_TOUCH, accentFor, radius, space, useTheme } from "../../src/theme";

type Seg = "ask" | "review" | "draft";

export default function AiScreen() {
  const t = useTheme();
  const { jurisdiction, appConfig, language, setLanguage, pendingAsk, requestAsk } = useApp();
  const [seg, setSeg] = useState<Seg>("ask");
  const [text, setText] = useState("");
  const [langOpen, setLangOpen] = useState(false);
  const chat = useChat();
  const { status } = useAuth();
  const signedIn = status === "signedIn";
  const scrollRef = useRef<ScrollViewHandle>(null);
  const jid = jurisdiction?.id;

  // Reset the conversation when the jurisdiction changes.
  useEffect(() => { chat.reset(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [jid]);

  // "Ask AI what to do" from other tabs.
  useEffect(() => {
    if (pendingAsk && signedIn) { setSeg("ask"); const q = pendingAsk; requestAsk(null); void chat.send(q); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAsk, signedIn]);

  useEffect(() => { if (seg === "ask" && chat.messages.length > 0) setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60); }, [chat.messages.length, chat.busy, seg]);

  if (!jurisdiction) return null;
  const lang = appConfig.languages.find((l) => l.code === language) ?? appConfig.languages[0];
  const send = async () => { const q = text; setText(""); const r = await chat.send(q); if (r === "moderation") setText(q); };

  return (
    <Screen
      accent="ai"
      hero={{ title: "Ask CityReady AI", subtitle: `Plain-language help with ${jurisdiction.name} rules`, right: <JurisdictionButton /> }}
      scrollRef={scrollRef}
      footer={signedIn && seg === "ask" ? <Composer value={text} onChange={(v) => { setText(v); chat.clearModHit(); }} onSend={send} busy={chat.busy} max={appConfig.ai.limits.question} note={chat.modHit} /> : null}
    >
      {!signedIn ? (
        <>
          <SignInCard />
          <View style={{ flexDirection: "row", gap: 8, marginTop: space.md }}>
            <Icon name="info" size={14} color={t.muted} />
            <T size={12} color={t.muted} style={{ flex: 1 }}>{jurisdiction.disclaimer}</T>
          </View>
        </>
      ) : null}

      {signedIn ? <Segmented value={seg} onChange={setSeg} options={[
        { value: "ask", label: "Ask", icon: "message-circle" },
        { value: "review", label: "Review", icon: "search" },
        { value: "draft", label: "Draft", icon: "edit-3" },
      ]} /> : null}

      {signedIn ? <View style={{ marginBottom: space.md }}>
        <Pressable onPress={() => setLangOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: langOpen }} accessibilityLabel={`Answer language: ${lang.label}. Tap to change.`}
          style={{ minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: t.card, borderWidth: 1, borderColor: t.border }}>
          <Icon name="globe" size={16} color={accentFor(t, "ai").c} /><T size={13} weight="700">{lang.label}</T><Icon name={langOpen ? "chevron-up" : "chevron-down"} size={14} color={t.muted} />
        </Pressable>
        {langOpen ? (
          <View style={{ marginTop: space.sm }}>
            <ChipRow>{appConfig.languages.map((l) => <Chip key={l.code} radio={false} label={l.label} selected={l.code === language} onPress={() => { setLanguage(l.code); setLangOpen(false); }} />)}</ChipRow>
          </View>
        ) : null}
      </View> : null}

      {signedIn && seg === "ask" ? <AskMessages greeting={jurisdiction.ai.greeting} suggestions={jurisdiction.ai.suggestions} messages={chat.messages} busy={chat.busy} onSuggest={(q) => void chat.send(q)} /> : null}
      {signedIn && seg === "review" ? <ReviewPanel key={jurisdiction.id} /> : null}
      {signedIn && seg === "draft" ? <DraftPanel key={jurisdiction.id} /> : null}

      {signedIn ? <View style={{ flexDirection: "row", gap: 8, marginTop: space.xl }}>
        <Icon name="info" size={14} color={t.muted} />
        <T size={12} color={t.muted} style={{ flex: 1 }}>{jurisdiction.disclaimer}</T>
      </View> : null}
    </Screen>
  );
}
