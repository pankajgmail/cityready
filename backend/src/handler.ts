import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import type { AdminUserFilter, AppConfig, AuthConfig, PublicAppConfig } from "@cityready/core";
import { HttpError, clientIp, json, parseBody, required, str } from "./http";
import { consumeQuota, getAppConfig, getJurisdiction, requestAllowed } from "./store";
import { ask, bedrockGenerator, draft, review } from "./ai";
import { authenticate } from "./auth";
import { findViolation, moderationError, outputAllowed, type TextField } from "./moderate";
import * as users from "./users";

const PUBLIC_CACHE = { "cache-control": "public, max-age=300, stale-while-revalidate=3600" };
const PRIVATE = { "cache-control": "no-store" };

/** Sign-in settings for the apps, from the deploy-time environment. Absent until an identity provider is configured. */
export function authConfig(env: NodeJS.ProcessEnv = process.env): AuthConfig | undefined {
  const providers = (env.AUTH_PROVIDERS || "").split(",").map((s) => s.trim())
    .filter((p): p is AuthConfig["providers"][number] => p === "Google" || p === "SignInWithApple");
  if (!env.AUTH_DOMAIN || !env.USER_POOL_CLIENT_ID || !providers.length) return undefined;
  const site = env.SITE_URL || "https://cityready.life";
  return {
    region: env.AWS_REGION || "us-east-2", domain: env.AUTH_DOMAIN, clientId: env.USER_POOL_CLIENT_ID, providers,
    redirectUris: { native: "cityready://auth", web: `${site}/app/auth` },
    signOutUris: { native: "cityready://signout", web: `${site}/app/` },
  };
}

export function publicConfig(c: AppConfig, env: NodeJS.ProcessEnv = process.env): PublicAppConfig {
  const { moderation: _m, ...rest } = c;
  const auth = authConfig(env);
  return { ...rest, ai: { enabled: c.ai.enabled, limits: c.ai.limits }, ...(auth ? { auth } : {}) } as PublicAppConfig;
}

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  const method = event.requestContext.http.method;
  const path = (event.rawPath || "/").replace(/\/+$/, "") || "/";
  const started = Date.now();
  let status = 500;
  try {
    const res = await route(method, path, event);
    status = res.statusCode ?? 200;
    return res;
  } catch (e) {
    if (e instanceof HttpError) {
      status = e.status;
      return json(e.status, { message: e.message, code: e.code, ...(e.extra || {}) });
    }
    console.error(JSON.stringify({ msg: "unhandled", error: (e as Error).message, stack: (e as Error).stack }));
    return json(500, { message: "Something went wrong. Please try again.", code: "internal" });
  } finally {
    // No request bodies, tokens or IPs are logged.
    console.log(JSON.stringify({ msg: "request", method, path: path.replace(/\/users\/[^/]+/, "/users/:sub"), status, ms: Date.now() - started }));
  }
}

/** Signed-in user (registered on first call); throws 401, or 423 if blocked. */
async function signedIn(event: APIGatewayProxyEventV2) {
  return users.touchUser(await authenticate(event));
}

/** Blocks the request (and records a strike) if any field fails moderation. */
async function moderate(cfg: AppConfig, sub: string, fields: TextField[]) {
  const v = await findViolation(cfg, fields);
  if (!v) return;
  const toFlag = cfg.moderation?.strikesToFlag ?? 3;
  const { strikes, flagged } = await users.addStrike(sub, toFlag, v);
  throw moderationError(v, strikes, flagged, toFlag);
}

function historyText(h: unknown): string {
  if (!Array.isArray(h)) return "";
  return h.filter((t) => t && typeof t === "object" && (t as { role?: string }).role === "user")
    .map((t) => str((t as { content?: unknown }).content)).join("\n").slice(0, 20_000);
}

const WITHHELD = "The AI reply was withheld by our content filter. Please rephrase your request and try again.";

async function route(method: string, path: string, event: APIGatewayProxyEventV2) {
  if (method === "GET" && path === "/api/v1/health") return json(200, { ok: true });

  if (method === "GET" && path === "/api/v1/config") {
    return json(200, publicConfig(await getAppConfig()), PUBLIC_CACHE);
  }

  const jm = path.match(/^\/api\/v1\/jurisdictions\/([^/]+)$/);
  if (method === "GET" && jm) {
    return json(200, await getJurisdiction(decodeURIComponent(jm[1])), PUBLIC_CACHE);
  }

  const am = path.match(/^\/api\/v1\/ai\/(ask|review|draft)$/);
  if (method === "POST" && am) {
    const kind = am[1] as "ask" | "review" | "draft";
    const user = await signedIn(event);
    const body = parseBody(event);
    const cfg = await getAppConfig();
    if (!cfg.ai.enabled) throw new HttpError(503, "CityReady AI is turned off right now. The calculators and checklist still work.", "ai_disabled");
    const j = await getJurisdiction(required(body.jurisdiction, "Please choose your city or county first."));
    const fields: TextField[] = kind === "ask"
      ? [{ field: "question", text: str(body.question) }, { field: "history", text: historyText(body.history) }]
      : kind === "review" ? [{ field: "document", text: str(body.document) }]
      : [{ field: "details", text: str(body.details) }, { field: "orgName", text: str(body.orgName) }];
    await moderate(cfg, user.sub, fields);
    await consumeQuota(clientIp(event, process.env.ORIGIN_SECRET), cfg.ai.quota, user.sub);
    const gen = bedrockGenerator(cfg);
    const result = await { ask, review, draft }[kind](cfg, j, body, gen);
    const out = "answer" in result ? result.answer : "text" in result ? result.text
      : [result.summary, ...result.items.flatMap((i) => [i.evidence, i.fix])].join("\n");
    await users.countAiCall(user.sub, { type: kind, jurisdiction: j.id, chars: fields.reduce((n, f) => n + f.text.length, 0) });
    if (!(await outputAllowed(out))) throw new HttpError(422, WITHHELD, "ai_withheld");
    return json(200, result, PRIVATE);
  }

  if (method === "POST" && path === "/api/v1/requests") {
    const user = await signedIn(event);
    const cfg = await getAppConfig();
    if (!cfg.features.jurisdictionRequests) throw new HttpError(404, "Not found.", "not_found");
    const body = parseBody(event);
    const place = required(body.place, "Please tell us your city or county.").slice(0, 120);
    const country = str(body.country).toUpperCase();
    if (country !== "US" && country !== "CA") throw new HttpError(400, "Please choose the United States or Canada.");
    const note = str(body.note).trim().slice(0, 1000);
    await moderate(cfg, user.sub, [{ field: "place", text: place }, { field: "note", text: note }]);
    await requestAllowed(`U#${user.sub}`);
    await users.saveRequest(user.sub, user.email, { place, country, ...(note ? { note } : {}) });
    return json(201, { ok: true });
  }

  if (path === "/api/v1/me") {
    const user = await signedIn(event);
    if (method === "GET") {
      const { username: _u, ...profile } = user;
      return json(200, profile, PRIVATE);
    }
    if (method === "DELETE") {
      await users.deleteUser(user.sub, user.username);
      return { statusCode: 204, headers: PRIVATE };
    }
  }

  if (path.startsWith("/api/v1/admin/")) return admin(method, path, event);

  throw new HttpError(404, "Not found.", "not_found");
}

async function admin(method: string, path: string, event: APIGatewayProxyEventV2) {
  const me = await signedIn(event);
  // 404 rather than 403: CloudFront rewrites 403s to the HTML 404 page, and this hides the admin API anyway.
  if (!me.isAdmin) throw new HttpError(404, "Not found.", "not_found");
  const by = me.email || me.sub;

  if (method === "GET" && path === "/api/v1/admin/stats") return json(200, await users.stats(), PRIVATE);

  if (method === "GET" && path === "/api/v1/admin/users") {
    const q = event.queryStringParameters || {};
    const filter = (["all", "flagged", "blocked", "admins"].includes(q.filter || "") ? q.filter : "all") as AdminUserFilter;
    let cursor = q.cursor;
    if (cursor && !/^[A-Za-z0-9_-]{1,2000}$/.test(cursor)) cursor = undefined;
    try {
      return json(200, await users.listUsers(filter, (q.search || "").slice(0, 100), cursor), PRIVATE);
    } catch (e) {
      if (e instanceof SyntaxError || (e as Error).name === "ValidationException") throw new HttpError(400, "Invalid cursor.");
      throw e;
    }
  }

  const m = path.match(/^\/api\/v1\/admin\/users\/([^/]+)(?:\/(block|unblock|clear-strikes|admin))?$/);
  if (!m) throw new HttpError(404, "Not found.", "not_found");
  const sub = decodeURIComponent(m[1]);
  if (!/^[A-Za-z0-9-]{1,64}$/.test(sub)) throw new HttpError(404, "User not found.", "not_found");
  const action = m[2];

  if (method === "GET" && !action) return json(200, await users.userDetail(sub), PRIVATE);
  if (method !== "POST" || !action) throw new HttpError(404, "Not found.", "not_found");
  if (sub === me.sub && (action === "block" || action === "admin")) throw new HttpError(400, "You can't change your own access.");
  const body = event.body ? parseBody(event) : {};
  switch (action) {
    case "block": return json(200, await users.blockUser(sub, str(body.reason).trim() || "Violated community guidelines", by), PRIVATE);
    case "unblock": return json(200, await users.unblockUser(sub, by), PRIVATE);
    case "clear-strikes": return json(200, await users.clearStrikes(sub, by), PRIVATE);
    default: return json(200, await users.setAdmin(sub, body.admin === true, by), PRIVATE);
  }
}
