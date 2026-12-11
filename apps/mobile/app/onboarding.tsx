import React, { useState } from "react";
import { Image, Pressable, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { useApp } from "../src/state/AppState";
import { api, aiErrorMessage, moderationHit, type ModerationHit } from "../src/lib/api";
import { useAuth } from "../src/state/AuthState";
import { SignInCard } from "../src/components/SignIn";
import { FieldNote, useIsClean, useLiveClean } from "../src/components/Moderation";
import { Banner, Button, Card, Chip, ChipRow, Icon, Pill, Screen, SectionLabel, T } from "../src/components/ui";
import { MIN_TOUCH, radius, space, useTheme } from "../src/theme";

export default function Onboarding() {
  const t = useTheme();
  const router = useRouter();
  const { appConfig, jurisdiction, selectJurisdiction } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const pick = async (id: string) => {
    setBusy(id); setError(null);
    const ok = await selectJurisdiction(id);
    setBusy(null);
    if (!ok) return setError("Couldn't load that location. It isn't saved on this device yet, so connect to the internet and try again.");
    if (router.canGoBack()) router.back(); else router.replace("/audit");
  };

  const live = appConfig.jurisdictions.filter((j) => j.status === "live");
  const soon = appConfig.jurisdictions.filter((j) => j.status !== "live");

  return (
    <Screen>
      <View style={{ alignItems: "center", paddingTop: space.xl, paddingBottom: space.lg }}>
        <Image source={require("../assets/icon.png")} style={{ width: 84, height: 84, borderRadius: 20 }} accessibilityIgnoresInvertColors accessibilityLabel="CityReady logo" />
        <T size={30} heading style={{ marginTop: space.md, letterSpacing: -0.5 }} accessibilityRole="header">{appConfig.appName}</T>
        <T color={t.muted} style={{ textAlign: "center", marginTop: 4, maxWidth: 420 }}>{appConfig.tagline}</T>
      </View>

      <SectionLabel>{jurisdiction ? "Change your location" : "Where is your funder?"}</SectionLabel>
      {error ? <Banner tone="bad" icon="alert-circle" title="Not available">{error}</Banner> : null}
      <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
        {live.map((j) => (
          <Chip key={j.id} selected={jurisdiction?.id === j.id} onPress={() => pick(j.id)}
            label={`${j.name}, ${j.region}`} hint={busy === j.id ? "Loading…" : j.country === "US" ? "United States" : "Canada"} />
        ))}
        {soon.map((j) => (
          <View key={j.id} accessible accessibilityLabel={`${j.name}, ${j.region}. Coming soon.`} style={{ minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: t.border, opacity: 0.7 }}>
            <T>{j.name}, {j.region}</T><Pill label="Coming soon" />
          </View>
        ))}
      </View>

      {appConfig.features.jurisdictionRequests ? (
        <View style={{ marginTop: space.lg }}>
          {showForm ? <RequestForm onDone={() => setShowForm(false)} /> : (
            <Pressable onPress={() => setShowForm(true)} accessibilityRole="button" style={{ minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "center" }}>
              <Icon name="plus-circle" size={18} color={t.tint} />
              <T weight="700" color={t.tint}>My county isn&apos;t listed</T>
            </Pressable>
          )}
        </View>
      ) : null}

      {jurisdiction ? <Button label="Done" variant="secondary" onPress={() => router.back()} style={{ marginTop: space.lg }} /> : null}
      <T size={12} color={t.muted} style={{ textAlign: "center", marginTop: space.xl }}>{appConfig.privacyNote}</T>
    </Screen>
  );
}

export function RequestForm({ onDone, initialPlace = "" }: { onDone: () => void; initialPlace?: string }) {
  const t = useTheme();
  const { status } = useAuth();
  const [place, setPlace] = useState(initialPlace.slice(0, 120));
  const [country, setCountry] = useState<"US" | "CA">("US");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [hit, setHit] = useState<ModerationHit | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "warn" | "bad"; text: string } | null>(null);
  const placeClean = useLiveClean(place);
  const noteClean = useLiveClean(note);
  const isClean = useIsClean();

  const input = { minHeight: MIN_TOUCH, borderRadius: radius.md, borderWidth: 1, borderColor: t.border, backgroundColor: t.inputBg, color: t.ink, paddingHorizontal: 12, fontSize: 16 } as const;

  if (status !== "signedIn") {
    return (
      <View>
        <SignInCard title="Sign in to request a county" compact />
        <Button label="Close" variant="ghost" onPress={onDone} />
      </View>
    );
  }

  const submit = async () => {
    if (place.trim().length < 2) return setMsg({ tone: "warn", text: "Please tell us the county or city." });
    if (!isClean(place) || !isClean(note)) return setHit({ strikes: 0, flagged: false, message: "" });
    setBusy(true); setMsg(null); setHit(null);
    try {
      await api.requestJurisdiction({ place: place.trim(), country, note: note.trim() || undefined });
      setMsg({ tone: "ok", text: "Thanks! We've noted your request. We add places based on demand." });
      setPlace(""); setNote("");
    } catch (e) {
      const h = moderationHit(e);
      if (h) setHit(h);
      else { const m = aiErrorMessage(e); setMsg({ tone: m.offline ? "warn" : "bad", text: m.offline ? "You appear to be offline (or the service isn't live yet). Please try again later." : m.text }); }
    } finally { setBusy(false); }
  };

  return (
    <Card>
      <T weight="800" size={17}>Request your county or city</T>
      <T size={13} color={t.muted} style={{ marginBottom: space.md }}>CityReady is adding places based on demand.</T>
      <TextInput value={place} onChangeText={(v) => { setPlace(v); setHit(null); }} placeholder="County or city, state/province" placeholderTextColor={t.muted} style={input} accessibilityLabel="County or city" autoCapitalize="words" />
      <FieldNote clean={placeClean} hit={hit && (hit.field === "place" || !hit.field) ? hit : null} />
      <View style={{ height: space.sm }} />
      <ChipRow>
        <Chip radio label="United States" selected={country === "US"} onPress={() => setCountry("US")} />
        <Chip radio label="Canada" selected={country === "CA"} onPress={() => setCountry("CA")} />
      </ChipRow>
      <View style={{ height: space.sm }} />
      <TextInput value={note} onChangeText={(v) => { setNote(v); setHit(null); }} placeholder="Anything we should know? (optional)" placeholderTextColor={t.muted} multiline maxLength={500} style={[input, { minHeight: 80, paddingTop: 10 }]} accessibilityLabel="Note, optional" textAlignVertical="top" />
      <FieldNote clean={noteClean} hit={hit?.field === "note" ? hit : null} />
      {msg ? <Banner tone={msg.tone} icon={msg.tone === "ok" ? "check-circle" : "alert-circle"}>{msg.text}</Banner> : null}
      <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.sm }}>
        <Button label="Send request" onPress={submit} loading={busy} disabled={!placeClean || !noteClean} style={{ flex: 1 }} />
        <Button label="Close" variant="ghost" onPress={onDone} />
      </View>
    </Card>
  );
}
