import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import type { AuthConfig, Provider, UserProfile } from "@cityready/core";
import { api, aiErrorMessage, onApiEvent, setTokenGetter } from "../lib/api";
import {
  REFRESH_MARGIN_MS, clearTokens, decodeJwt, discovery, exchangeCode, loadTokens, redirectUri, refreshTokens,
  resolveAuth, revokeToken, saveTokens, type Claims, type Tokens,
} from "../lib/auth";
import { useApp } from "./AppState";

WebBrowser.maybeCompleteAuthSession();

export type AuthStatus = "loading" | "signedOut" | "signedIn";

export interface AuthValue {
  /** Sign-in settings, or null when the backend hasn't published them yet ("coming soon"). */
  config: AuthConfig | null;
  status: AuthStatus;
  claims: Claims | null;
  profile: UserProfile | null;
  /** Set when the server says the account is suspended. */
  blocked: { reason?: string } | null;
  signingIn: boolean;
  error: string | null;
  signIn: (provider: Provider) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<string | null>;
  refreshProfile: () => Promise<void>;
  clearError: () => void;
}

const Ctx = createContext<AuthValue | null>(null);
export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside <AuthProvider>");
  return v;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { appConfig, ready } = useApp();
  const config = useMemo(() => resolveAuth(appConfig.auth), [appConfig.auth]);
  const cfgRef = useRef(config);
  cfgRef.current = config;

  const [status, setStatus] = useState<AuthStatus>("loading");
  const [tokens, setTokens] = useState<Tokens | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [blocked, setBlocked] = useState<{ reason?: string } | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tokensRef = useRef<Tokens | null>(null);
  const refreshing = useRef<Promise<Tokens | null> | null>(null);

  const claims = useMemo(() => (tokens ? decodeJwt(tokens.idToken) : null), [tokens]);

  const setSession = useCallback(async (t: Tokens | null) => {
    tokensRef.current = t; setTokens(t);
    if (t) await saveTokens(t); else await clearTokens();
  }, []);

  /** Local sign-out (no network): used for 401s and after account deletion. */
  const signOutLocal = useCallback(async () => {
    await setSession(null); setProfile(null); setBlocked(null); setStatus("signedOut");
  }, [setSession]);

  const refreshProfile = useCallback(async () => {
    try {
      const r = await api.me();
      setProfile(r.user);
      setBlocked(r.user.status === "blocked" ? { reason: r.user.blockedReason } : null);
    } catch (e) { aiErrorMessage(e); /* 401/423 handled by the listener; offline keeps the cached state */ }
  }, []);

  // Token access for the API client: refreshes ~2 minutes before expiry.
  const getToken = useCallback(async (): Promise<string | null> => {
    const cur = tokensRef.current;
    if (!cur) return null;
    if (cur.expiresAt - Date.now() > REFRESH_MARGIN_MS) return cur.idToken;
    const cfg = cfgRef.current;
    if (!cfg) return cur.expiresAt > Date.now() ? cur.idToken : null;
    if (!refreshing.current) {
      refreshing.current = (async () => {
        try {
          const next = await refreshTokens(cfg, cur.refreshToken);
          await setSession(next);
          return next;
        } catch (e) {
          if ((e as { invalid?: boolean }).invalid) { await signOutLocal(); return null; }
          return cur.expiresAt > Date.now() ? cur : null; // offline: use the token while it is still valid
        } finally { refreshing.current = null; }
      })();
    }
    const t = await refreshing.current;
    return t ? t.idToken : null;
  }, [setSession, signOutLocal]);

  useEffect(() => { setTokenGetter(getToken); }, [getToken]);
  useEffect(() => {
    onApiEvent((e) => {
      if (e.type === "signed_out") void signOutLocal();
      else setBlocked({ reason: e.reason });
    });
    return () => onApiEvent(null);
  }, [signOutLocal]);

  // Restore the session once the app state is ready.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    (async () => {
      const t = await loadTokens();
      if (cancelled) return;
      if (!t) { setStatus("signedOut"); return; }
      tokensRef.current = t; setTokens(t); setStatus("signedIn");
      void getToken().then((tok) => { if (tok && !cancelled) void refreshProfile(); });
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Proactive refresh timer.
  useEffect(() => {
    if (!tokens) return;
    const wait = Math.max(5_000, tokens.expiresAt - Date.now() - REFRESH_MARGIN_MS);
    const id = setTimeout(() => { void getToken(); }, Math.min(wait, 2 ** 31 - 1));
    return () => clearTimeout(id);
  }, [tokens, getToken]);

  const signIn = useCallback(async (provider: Provider) => {
    const cfg = cfgRef.current;
    if (!cfg || signingIn) return;
    setError(null); setSigningIn(true);
    try {
      const redirect = redirectUri(cfg);
      const req = new AuthSession.AuthRequest({
        clientId: cfg.clientId,
        redirectUri: redirect,
        scopes: ["openid", "email", "profile"],
        responseType: AuthSession.ResponseType.Code,
        usePKCE: true,
        extraParams: { identity_provider: provider },
      });
      const res = await req.promptAsync(discovery(cfg));
      if (res.type === "success" && res.params.code) {
        const t = await exchangeCode(cfg, res.params.code, req.codeVerifier || "", redirect);
        await setSession(t); setStatus("signedIn");
        await refreshProfile();
      } else if (res.type === "error") {
        setError(res.params?.error_description || "Sign-in didn't complete. Please try again.");
      }
      // "cancel" / "dismiss": the user closed the sheet; nothing to report.
    } catch (e) {
      setError((e as Error).message || "Sign-in didn't complete. Please try again.");
    } finally { setSigningIn(false); }
  }, [signingIn, setSession, refreshProfile]);

  const signOut = useCallback(async () => {
    const cfg = cfgRef.current, t = tokensRef.current;
    await signOutLocal();
    if (cfg && t) await revokeToken(cfg, t.refreshToken);
  }, [signOutLocal]);

  /** Returns an error message, or null on success. */
  const deleteAccount = useCallback(async (): Promise<string | null> => {
    try {
      await api.deleteMe();
    } catch (e) {
      return aiErrorMessage(e).text;
    }
    await signOut();
    return null;
  }, [signOut]);

  const value: AuthValue = {
    config, status, claims, profile, blocked, signingIn, error, signIn, signOut, deleteAccount, refreshProfile,
    clearError: () => setError(null),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
