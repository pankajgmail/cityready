// Cognito managed login (authorization code + PKCE) helpers. No client secret is used.
import { Platform } from "react-native";
import type { AuthConfig, Provider } from "@cityready/core";
import { secureDelete, secureGet, secureSet } from "./secure";

export interface Tokens { idToken: string; refreshToken: string; /** ms epoch of ID token expiry */ expiresAt: number }
export interface Claims { sub: string; email?: string; name?: string; exp: number; provider?: Provider }

const TOKEN_KEY = "cityready.auth.v1";
/** Refresh this long before the ID token expires. */
export const REFRESH_MARGIN_MS = 2 * 60 * 1000;

export const PROVIDER_LABEL: Record<string, string> = { Google: "Google", SignInWithApple: "Apple" };

/** Auth settings: server config wins; EXPO_PUBLIC_AUTH_* env vars allow local development before it is deployed. */
export function resolveAuth(cfg?: AuthConfig): AuthConfig | null {
  if (cfg && cfg.domain && cfg.clientId) return cfg;
  const domain = process.env.EXPO_PUBLIC_AUTH_DOMAIN;
  const clientId = process.env.EXPO_PUBLIC_AUTH_CLIENT_ID;
  if (!domain || !clientId) return null;
  return {
    region: process.env.EXPO_PUBLIC_AUTH_REGION || "us-west-2", domain, clientId,
    providers: ["Google", "SignInWithApple"],
    redirectUris: { native: "cityready://auth", web: "https://cityready.life/app/auth" },
    signOutUris: { native: "cityready://signout", web: "https://cityready.life/app/" },
  };
}

export const redirectUri = (a: AuthConfig) =>
  Platform.OS === "web" && typeof window !== "undefined" ? `${window.location.origin}/app/auth` : a.redirectUris.native;

const base = (a: AuthConfig) => `https://${a.domain.replace(/^https?:\/\//, "")}`;
export const discovery = (a: AuthConfig) => ({
  authorizationEndpoint: `${base(a)}/oauth2/authorize`,
  tokenEndpoint: `${base(a)}/oauth2/token`,
  revocationEndpoint: `${base(a)}/oauth2/revoke`,
});

export function decodeJwt(token: string): Claims | null {
  try {
    const part = token.split(".")[1];
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
    const json = decodeURIComponent(
      atob(b64).split("").map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0")).join(""),
    );
    const p = JSON.parse(json) as Record<string, unknown>;
    let provider: Provider | undefined;
    const ids = p.identities as { providerName?: string }[] | undefined;
    const pn = ids?.[0]?.providerName || String(p["cognito:username"] || "").split("_")[0];
    if (/google/i.test(pn)) provider = "Google"; else if (/apple/i.test(pn)) provider = "SignInWithApple";
    return { sub: String(p.sub || ""), email: p.email as string | undefined, name: (p.name as string) || undefined, exp: Number(p.exp) || 0, provider };
  } catch { return null; }
}

export async function loadTokens(): Promise<Tokens | null> {
  const raw = await secureGet(TOKEN_KEY);
  if (!raw) return null;
  try {
    const t = JSON.parse(raw) as Tokens;
    return t.idToken && t.refreshToken ? t : null;
  } catch { return null; }
}
export const saveTokens = (t: Tokens) => secureSet(TOKEN_KEY, JSON.stringify(t));
export const clearTokens = () => secureDelete(TOKEN_KEY);

interface TokenResponse { id_token?: string; refresh_token?: string; error?: string }

async function tokenCall(a: AuthConfig, params: Record<string, string>): Promise<TokenResponse & { status: number }> {
  const res = await fetch(discovery(a).tokenEndpoint, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: a.clientId, ...params }).toString(),
  });
  const data = (await res.json().catch(() => ({}))) as TokenResponse;
  return { ...data, status: res.status };
}

function toTokens(r: TokenResponse, fallbackRefresh?: string): Tokens {
  if (!r.id_token) throw new Error("Sign-in failed. Please try again.");
  const claims = decodeJwt(r.id_token);
  // Refresh-token rotation is on: always keep the newest refresh token.
  return { idToken: r.id_token, refreshToken: r.refresh_token || fallbackRefresh || "", expiresAt: (claims?.exp || 0) * 1000 };
}

export async function exchangeCode(a: AuthConfig, code: string, verifier: string, redirect: string): Promise<Tokens> {
  const r = await tokenCall(a, { grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: redirect });
  return toTokens(r);
}

/** Throws {invalid:true} when the refresh token is no longer valid (sign the user out); other failures are transient. */
export async function refreshTokens(a: AuthConfig, refreshToken: string): Promise<Tokens> {
  let r: TokenResponse & { status: number };
  try { r = await tokenCall(a, { grant_type: "refresh_token", refresh_token: refreshToken }); }
  catch { throw Object.assign(new Error("network"), { invalid: false }); }
  if (r.error === "invalid_grant" || r.status === 400 || r.status === 401) throw Object.assign(new Error("expired"), { invalid: true });
  if (!r.id_token) throw Object.assign(new Error("network"), { invalid: false });
  return toTokens(r, refreshToken);
}

export async function revokeToken(a: AuthConfig, refreshToken: string): Promise<void> {
  try {
    await fetch(discovery(a).revocationEndpoint, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: refreshToken, client_id: a.clientId }).toString(),
    });
  } catch { /* best effort */ }
}
