import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, TextInput, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import type { AdminStats, AdminUserFilter, UserProfile } from "@cityready/core";
import { useAuth } from "../../src/state/AuthState";
import { api, aiErrorMessage } from "../../src/lib/api";
import { relTime } from "../../src/lib/format";
import { PROVIDER_LABEL } from "../../src/lib/auth";
import { UserBadges } from "../../src/components/UserBadges";
import { Banner, Button, Card, Chip, ChipRow, Icon, Screen, ScreenHeader, T } from "../../src/components/ui";
import { MIN_TOUCH, radius, space, useTheme } from "../../src/theme";

const FILTERS: { value: AdminUserFilter; label: string }[] = [
  { value: "all", label: "All" }, { value: "flagged", label: "Flagged" }, { value: "blocked", label: "Blocked" }, { value: "admins", label: "Admins" },
];

export default function AdminHome() {
  const t = useTheme();
  const router = useRouter();
  const { status, profile } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [cursor, setCursor] = useState<string | undefined>();
  const [filter, setFilter] = useState<AdminUserFilter>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const load = useCallback(async (f: AdminUserFilter, q: string) => {
    const my = ++seq.current;
    setLoading(true); setError(null);
    try {
      const r = await api.admin.users({ filter: f, search: q.trim() || undefined });
      if (my !== seq.current) return;
      setUsers(r.users); setCursor(r.cursor);
    } catch (e) { if (my === seq.current) setError(aiErrorMessage(e).text); }
    finally { if (my === seq.current) setLoading(false); }
  }, []);

  const isAdmin = status === "signedIn" && !!profile?.isAdmin;
  useEffect(() => { if (isAdmin) api.admin.stats().then(setStats).catch((e) => setError(aiErrorMessage(e).text)); }, [isAdmin]);
  useEffect(() => {
    if (!isAdmin) return;
    const id = setTimeout(() => void load(filter, search), search ? 350 : 0);
    return () => clearTimeout(id);
  }, [isAdmin, filter, search, load]);

  if (status === "loading") return null;
  if (!isAdmin) return <Redirect href="/account" />;

  const loadMore = async () => {
    if (!cursor) return;
    setMore(true);
    try { const r = await api.admin.users({ filter, search: search.trim() || undefined, cursor }); setUsers((u) => [...u, ...r.users]); setCursor(r.cursor); }
    catch (e) { setError(aiErrorMessage(e).text); }
    finally { setMore(false); }
  };

  const cards: { label: string; value: number | undefined; icon: string; tone?: string }[] = [
    { label: "Users", value: stats?.users, icon: "users" },
    { label: "Active today", value: stats?.activeToday, icon: "activity" },
    { label: "AI calls today", value: stats?.aiToday, icon: "message-circle" },
    { label: "Flagged", value: stats?.flagged, icon: "flag", tone: t.warn },
    { label: "Blocked", value: stats?.blocked, icon: "slash", tone: t.bad },
  ];

  return (
    <Screen wide>
      <ScreenHeader title="Admin" subtitle="Users, moderation and usage" back />
      {error ? <Banner tone="bad" icon="alert-circle">{error}</Banner> : null}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginBottom: space.md }}>
        {cards.map((c) => (
          <View key={c.label} accessible accessibilityLabel={`${c.label}: ${c.value ?? "loading"}`} style={{ flexGrow: 1, flexBasis: 150, backgroundColor: t.card, borderRadius: radius.lg, borderWidth: 1, borderColor: t.border, padding: space.md }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Icon name={c.icon} size={14} color={c.tone ?? t.muted} /><T size={12} weight="700" color={t.muted}>{c.label}</T></View>
            <T size={28} heading style={{ marginTop: 4 }} color={c.tone ?? t.ink}>{c.value == null ? "–" : c.value.toLocaleString()}</T>
          </View>
        ))}
      </View>

      <ChipRow>{FILTERS.map((f) => <Chip key={f.value} radio={false} label={f.label} selected={filter === f.value} onPress={() => setFilter(f.value)} />)}</ChipRow>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: MIN_TOUCH, marginVertical: space.md, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: t.border, backgroundColor: t.inputBg }}>
        <Icon name="search" size={16} color={t.muted} />
        <TextInput value={search} onChangeText={setSearch} placeholder="Search by email prefix" placeholderTextColor={t.muted} autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
          accessibilityLabel="Search users by email prefix" style={{ flex: 1, color: t.ink, fontSize: 16, minHeight: MIN_TOUCH }} />
      </View>

      {loading ? <ActivityIndicator style={{ marginVertical: space.xl }} color={t.tint} /> : null}
      {!loading && users.length === 0 ? <T color={t.muted} style={{ textAlign: "center", marginVertical: space.xl }}>No users match.</T> : null}

      {users.map((u) => (
        <Pressable key={u.sub} onPress={() => router.push({ pathname: "/admin/[sub]", params: { sub: u.sub } })} accessibilityRole="button"
          accessibilityLabel={`${u.email}. ${u.strikes} strikes. ${u.status}. Last seen ${relTime(u.lastSeenAt)}.`} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
          <Card style={{ marginBottom: space.sm, paddingVertical: space.md }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flex: 1, gap: 6 }}>
                <T weight="700" numberOfLines={1}>{u.email}</T>
                <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                  <T size={12} color={t.muted}>{PROVIDER_LABEL[u.provider] ?? u.provider}</T>
                  <T size={12} color={u.strikes ? t.warn : t.muted} weight={u.strikes ? "700" : "400"}>{u.strikes} strike{u.strikes === 1 ? "" : "s"}</T>
                  <T size={12} color={t.muted}>{u.aiCalls} AI calls</T>
                  <T size={12} color={t.muted}>seen {relTime(u.lastSeenAt)}</T>
                </View>
                <UserBadges u={u} />
              </View>
              <Icon name="chevron-right" size={18} color={t.muted} />
            </View>
          </Card>
        </Pressable>
      ))}
      {cursor && !loading ? <Button label="Load more" variant="secondary" loading={more} onPress={loadMore} /> : null}
    </Screen>
  );
}
