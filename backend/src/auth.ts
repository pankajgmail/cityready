// Verifies Cognito ID tokens (Google / Sign in with Apple users) sent as "Authorization: Bearer <token>".
import { CognitoJwtVerifier } from "aws-jwt-verify";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import type { Provider } from "@cityready/core";
import { HttpError } from "./http";

export interface Identity {
  sub: string;
  /** Cognito username (e.g. "google_1234"), needed for admin actions on the user pool. */
  username: string;
  email: string;
  name?: string;
  provider: Provider | "Unknown";
}

type Verify = (token: string) => Promise<Record<string, unknown>>;
let verify: Verify | null = null;

/** Test hook: replace token verification. */
export function setVerifier(v: Verify | null) { verify = v; }

function verifier(): Verify {
  if (verify) return verify;
  const userPoolId = process.env.USER_POOL_ID, clientId = process.env.USER_POOL_CLIENT_ID;
  if (!userPoolId || !clientId) throw new HttpError(503, "Sign-in isn't available yet. Please try again later.", "auth_unavailable");
  const v = CognitoJwtVerifier.create({ userPoolId, clientId, tokenUse: "id" });
  verify = (t) => v.verify(t) as Promise<Record<string, unknown>>;
  return verify;
}

const PROVIDERS = new Set(["Google", "SignInWithApple"]);

export async function authenticate(event: APIGatewayProxyEventV2): Promise<Identity> {
  const m = /^Bearer\s+(\S+)$/i.exec(event.headers?.authorization || "");
  if (!m) throw new HttpError(401, "Please sign in to use this feature.", "auth_required");
  let p: Record<string, unknown>;
  try {
    p = await verifier()(m[1]);
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(401, "Your sign-in has expired. Please sign in again.", "auth_invalid");
  }
  const ids = Array.isArray(p.identities) ? (p.identities as { providerName?: string }[]) : [];
  const providerName = ids[0]?.providerName || "";
  const name = typeof p.name === "string" ? p.name
    : [p.given_name, p.family_name].filter((x) => typeof x === "string" && x).join(" ") || undefined;
  return {
    sub: String(p.sub),
    username: String(p["cognito:username"] || p.sub),
    email: typeof p.email === "string" ? p.email.toLowerCase() : "",
    name: name ? name.slice(0, 120) : undefined,
    provider: PROVIDERS.has(providerName) ? (providerName as Provider) : "Unknown",
  };
}

/** Admins configured at deploy time (ADMIN_EMAILS); they can't be demoted from the app. */
export function isBootstrapAdmin(email: string): boolean {
  if (!email) return false;
  return (process.env.ADMIN_EMAILS || "").toLowerCase().split(/[\s,]+/).filter(Boolean).includes(email.toLowerCase());
}
