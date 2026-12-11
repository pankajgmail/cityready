import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, TextInput, View } from "react-native";
import { Redirect, useLocalSearchParams } from "expo-router";
import type { Activity, AdminUserDetail, UserProfile } from "@cityready/core";
import { useAuth } from "../../src/state/AuthState";
import { api, aiErrorMessage } from "../../src/lib/api";
import { fullTime, relTime } from "../../src/lib/format";
import { PROVIDER_LABEL } from "../../src/lib/auth";
import { confirm } from "../../src/lib/platform";
import { Banner, Button, Card, Icon, Pill, Screen, ScreenHeader, SectionLabel, T, type Tone } from "../../src/components/ui";
import { UserBadges } from "../../src/components/UserBadges";
import { radius, space, useTheme } from "../../src/theme";

const ACTIVITY: Record<string, { label: string; icon: string; tone: Tone }> = {
  signup: { label: "Signed up", icon: "user-plus", tone: "neutral" },
  ask: { label: "Asked AI", icon: "message-circle", tone: "teal" },
  review: { label: "Reviewed a document", icon: "search", tone: "teal" },
  draft: { label: "Drafted a document", icon: "edit-3", tone: "teal" },
  request: { label: "Requested a county", icon: "map-pin", tone: "neutral" },
  moderation: { label: "Text rejected", icon: "alert-triangle", tone: "warn" },
  blocked: { label: "Blocked by admin", icon: "slash", tone: "bad" },
  unblocked: { label: "Unblocked", icon: "unlock", tone: "ok" },
  strikes_cleared: { label: "Strikes cleared", icon: "rotate-ccw", tone: "ok" },
  admin_granted: { label: "Made admin", icon: "shield", tone: "req" },
  admin_revoked: { label: "Admin revoked", icon: "shield-off", tone: "neutral" },
};

function ActivityRow({ a }: { a: Activity }) {
  const t = useTheme();
  const m = ACTIVITY[a.type] ?? { label: a.type, icon: "circle", tone: "neutral" as Tone };
  const bits = [a.jurisdiction, a.field && `field: ${a.field}`, a.chars != null && `${a.chars.toLocaleString()} chars`, a.category && `category: ${a.category}`, a.by && `by ${a.by}`].filter(Boolean).join("  ·  ");
  return (
    <View style={{ flexDirection: "row", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: t.border }} accessible accessibilityLabel={`${m.label}, ${fullTime(a.at)}. ${bits}. ${a.excerpt ?? ""} ${a.note ?? ""}`}>
      <View style={{ paddingTop: 2 }}><Pill tone={m.tone} icon={m.icon} label={m.label} /></View>
      <View style={{ flex: 1 }}>
        <T size={12} color={t.muted}>{fullTime(a.at)}</T>
        {bits ? <T size={13} color={t.muted}>{bits}</T> : null}
        {a.excerpt ? <T size={13} style={{ marginTop: 4, fontStyle: "italic" }} color={t.bad}>&ldquo;{a.excerpt}&rdquo;</T> : null}
        {a.note ? <T size={13} style={{ marginTop: 4 }}>{a.note}</T> : null}
      </View>
    </View>
  );
}

export default function AdminUser() {
  const t = useTheme();
  const { sub } = useLocalSearchParams<{ sub: string }>();
  const { status, profile } = useAuth();
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [blocking, setBlocking] = useState(false);
  const [reason, setReason] = useState("");

  const isAdmin = status === "signedIn" && !!profile?.isAdmin;
  const load = useCallback(async () => {
    if (!sub) return;
    try { setDetail(await api.admin.user(String(sub))); setError(null); } catch (e) { setError(aiErrorMessage(e).text); }
  }, [sub]);
  useEffect(() => { if (isAdmin) void load(); }, [isAdmin, load]);

  if (status === "loading") return null;
  if (!isAdmin) return <Redirect href="/account" />;

  const u = detail?.user;
  const self = !!u && u.sub === profile?.sub;

  const act = async (name: string, fn: () => Promise<{ user: UserProfile }>) => {
    setBusy(name); setError(null);
    try { await fn(); await load(); } catch (e) { setError(aiErrorMessage(e).text); } finally { setBusy(null); }
  };

  return (
    <Screen wide>
      <ScreenHeader title={u?.email ?? "User"} subtitle={u ? `${PROVIDER_LABEL[u.provider] ?? u.provider} · joined ${relTime(u.createdAt)}` : undefined} back />
      {error ? <Banner tone="bad" icon="alert-circle">{error}</Banner> : null}
      {!u && !error ? <ActivityIndicator color={t.tint} style={{ marginVertical: space.xl }} /> : null}

      {u ? (
        <>
          <Card>
            <UserBadges u={u} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.lg, marginTop: space.md }}>
              {[
                ["Strikes", String(u.strikes)], ["AI calls", u.aiCalls.toLocaleString()], ["Last seen", relTime(u.lastSeenAt)], ["Joined", fullTime(u.createdAt)],
              ].map(([k, v]) => (
                <View key={k}><T size={12} weight="700" color={t.muted}>{k}</T><T weight="800" size={17}>{v}</T></View>
              ))}
            </View>
            {u.name ? <T size={13} color={t.muted} style={{ marginTop: space.md }}>Name: {u.name}</T> : null}
            {u.status === "blocked" ? (
              <View style={{ marginTop: space.md }}>
                <T size={13} weight="700" color={t.bad}>Blocked {u.blockedAt ? fullTime(u.blockedAt) : ""}</T>
                {u.blockedReason ? <T size={13}>Reason: {u.blockedReason}</T> : null}
              </View>
            ) : null}
          </Card>

          <SectionLabel>Actions</SectionLabel>
          {self ? <T size={13} color={t.muted} style={{ marginBottom: space.sm }}>This is your own account, so you can&apos;t block or demote yourself.</T> : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {u.status === "blocked" ? (
              <Button label="Unblock" icon="unlock" variant="secondary" loading={busy === "unblock"} onPress={() => act("unblock", () => api.admin.unblock(u.sub))} />
            ) : (
              <Button label="Block user" icon="slash" variant="danger" disabled={self} onPress={() => setBlocking((b) => !b)} />
            )}
            <Button label="Clear strikes" icon="rotate-ccw" variant="secondary" disabled={u.strikes === 0 && !u.flagged} loading={busy === "clear"} onPress={() => act("clear", () => api.admin.clearStrikes(u.sub))} />
            <Button label={u.isAdmin ? "Revoke admin" : "Grant admin"} icon="shield" variant="secondary" disabled={self} loading={busy === "admin"}
              onPress={() => confirm(u.isAdmin ? "Revoke admin?" : "Grant admin?", `${u.email} will ${u.isAdmin ? "lose" : "get"} access to the admin dashboard.`, u.isAdmin ? "Revoke" : "Grant", () => void act("admin", () => api.admin.setAdmin(u.sub, !u.isAdmin)))} />
          </View>

          {blocking && u.status !== "blocked" ? (
            <Card style={{ marginTop: space.md }}>
              <T weight="800">Block {u.email}</T>
              <T size={13} color={t.muted} style={{ marginVertical: 6 }}>They will be signed out of CityReady AI and see this reason on their suspended screen.</T>
              <TextInput value={reason} onChangeText={setReason} placeholder="Reason (required)" placeholderTextColor={t.muted} multiline maxLength={300} accessibilityLabel="Reason for blocking"
                style={{ minHeight: 70, borderRadius: radius.md, borderWidth: 1, borderColor: t.border, backgroundColor: t.inputBg, color: t.ink, padding: 12, fontSize: 15 }} textAlignVertical="top" />
              <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.sm }}>
                <Button label="Confirm block" icon="slash" variant="danger" disabled={reason.trim().length < 3} loading={busy === "block"}
                  onPress={() => confirm("Block this user?", `${u.email} will lose access to CityReady AI.`, "Block", () => void act("block", () => api.admin.block(u.sub, reason.trim())).then(() => { setBlocking(false); setReason(""); }))} />
                <Button label="Cancel" variant="ghost" onPress={() => setBlocking(false)} />
              </View>
            </Card>
          ) : null}

          <SectionLabel>Activity</SectionLabel>
          <Card>
            {detail && detail.activity.length === 0 ? <T color={t.muted}>No activity yet.</T> : null}
            {detail?.activity.map((a, i) => <ActivityRow key={`${a.at}-${i}`} a={a} />)}
          </Card>
          <View style={{ flexDirection: "row", gap: 6 }}><Icon name="info" size={13} color={t.muted} /><T size={12} color={t.muted} style={{ flex: 1 }}>User questions and documents are not stored. Only the length of each request and short excerpts of text rejected by moderation are kept.</T></View>
        </>
      ) : null}
    </Screen>
  );
}
