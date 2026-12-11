import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import type { AppConfig } from "@cityready/core";
import { authenticate, isBootstrapAdmin, setVerifier } from "../src/auth.ts";
import { findViolation, moderationError, outputAllowed, setGuard } from "../src/moderate.ts";
import { authConfig, publicConfig, handler } from "../src/handler.ts";
import { HttpError } from "../src/http.ts";

const cfg: AppConfig = JSON.parse(readFileSync(new URL("../../config/app.json", import.meta.url), "utf8"));
const ev = (headers: Record<string, string>, extra: Partial<APIGatewayProxyEventV2> = {}) =>
  ({ headers, rawPath: "/", requestContext: { http: { method: "GET" } }, ...extra }) as unknown as APIGatewayProxyEventV2;

const rejects = async (p: Promise<unknown>, status: number, code: string) => {
  await assert.rejects(p, (e: unknown) => e instanceof HttpError && e.status === status && e.code === code);
};

test("authenticate: missing, invalid and valid tokens", async () => {
  setVerifier(async (t) => {
    if (t !== "good") throw new Error("bad signature");
    return { sub: "abc-123", "cognito:username": "google_999", email: "Pat@Example.org", name: "Pat Lee",
      identities: [{ providerName: "Google" }] };
  });
  await rejects(authenticate(ev({})), 401, "auth_required");
  await rejects(authenticate(ev({ authorization: "Basic xyz" })), 401, "auth_required");
  await rejects(authenticate(ev({ authorization: "Bearer nope" })), 401, "auth_invalid");
  const id = await authenticate(ev({ authorization: "Bearer good" }));
  assert.deepEqual(id, { sub: "abc-123", username: "google_999", email: "pat@example.org", name: "Pat Lee", provider: "Google" });
  setVerifier(async () => ({ sub: "s", identities: [{ providerName: "SignInWithApple" }], given_name: "Ana", family_name: "Ruiz" }));
  const apple = await authenticate(ev({ authorization: "Bearer x" }));
  assert.equal(apple.provider, "SignInWithApple");
  assert.equal(apple.name, "Ana Ruiz");
  assert.equal(apple.email, "");
  setVerifier(null);
});

test("authenticate without a configured pool is 503, not a crash", async () => {
  setVerifier(null);
  delete process.env.USER_POOL_ID;
  await rejects(authenticate(ev({ authorization: "Bearer x" })), 503, "auth_unavailable");
});

test("bootstrap admins come from ADMIN_EMAILS", () => {
  process.env.ADMIN_EMAILS = "Admin@CityReady.life, ops@example.org";
  assert.equal(isBootstrapAdmin("admin@cityready.life"), true);
  assert.equal(isBootstrapAdmin("OPS@example.org"), true);
  assert.equal(isBootstrapAdmin("someone@example.org"), false);
  assert.equal(isBootstrapAdmin(""), false);
  delete process.env.ADMIN_EMAILS;
});

test("auth config is published only once a provider is set up", () => {
  assert.equal(authConfig({ AUTH_DOMAIN: "auth.cityready.life", USER_POOL_CLIENT_ID: "c", AUTH_PROVIDERS: "COGNITO" }), undefined);
  assert.equal(authConfig({ AUTH_DOMAIN: "", USER_POOL_CLIENT_ID: "c", AUTH_PROVIDERS: "Google" }), undefined);
  const a = authConfig({ AUTH_DOMAIN: "auth.cityready.life", USER_POOL_CLIENT_ID: "c", AUTH_PROVIDERS: "Google,SignInWithApple", SITE_URL: "https://cityready.life" })!;
  assert.deepEqual(a.providers, ["Google", "SignInWithApple"]);
  assert.equal(a.redirectUris.web, "https://cityready.life/app/auth");
  assert.equal(a.redirectUris.native, "cityready://auth");
  const p = publicConfig(cfg, { AUTH_DOMAIN: "auth.cityready.life", USER_POOL_CLIENT_ID: "c", AUTH_PROVIDERS: "Google" }) as any;
  assert.equal(p.auth.clientId, "c");
  assert.equal(p.moderation, undefined, "moderation word lists stay server-side");
  assert.equal((publicConfig(cfg, {}) as any).auth, undefined);
});

test("moderation: word filter, guardrail, fail-open", async () => {
  setGuard(null);
  assert.equal(await findViolation(cfg, [{ field: "question", text: "When is our audit due?" }]), null);
  const v = await findViolation(cfg, [{ field: "question", text: "ok" }, { field: "orgName", text: "Bullshit Inc" }]);
  assert.equal(v?.field, "orgName");
  assert.equal(v?.category, "profanity");
  assert.equal(await findViolation({ ...cfg, moderation: { ...cfg.moderation!, enabled: false } }, [{ field: "q", text: "bullshit" }]), null);

  setGuard(async (t) => (t.includes("hateful") ? "hate" : null));
  assert.equal((await findViolation(cfg, [{ field: "document", text: "a hateful screed" }]))?.category, "hate");
  assert.equal(await findViolation(cfg, [{ field: "document", text: "Statement of activities" }]), null);
  assert.equal(await outputAllowed("A hateful reply"), false);
  assert.equal(await outputAllowed("Your audit is due June 30."), true);

  setGuard(async () => { throw new Error("throttled"); });
  assert.equal(await findViolation(cfg, [{ field: "question", text: "anything" }]), null, "guardrail errors fail open");
  assert.equal(await outputAllowed("fine"), true);
  setGuard(null);
});

test("moderation error carries field and strikes", () => {
  const e = moderationError({ field: "question", category: "profanity", excerpt: "x" }, 2, false, 3);
  assert.equal(e.status, 422);
  assert.equal(e.code, "moderation");
  assert.deepEqual(e.extra, { field: "question", strikes: 2, flagged: false });
  assert.match(e.message, /Strike 2 of 3/);
  assert.match(moderationError({ field: "q", category: "hate", excerpt: "" }, 3, true, 3).message, /flagged/);
});

test("signed-in routes reject anonymous calls before touching data", async () => {
  for (const [method, rawPath] of [["POST", "/api/v1/ai/ask"], ["POST", "/api/v1/requests"], ["GET", "/api/v1/me"],
    ["DELETE", "/api/v1/me"], ["GET", "/api/v1/admin/stats"], ["POST", "/api/v1/admin/users/abc/block"]]) {
    const res = await handler(ev({}, { rawPath, requestContext: { http: { method } } as any, body: "{}" }));
    assert.equal(res.statusCode, 401, `${method} ${rawPath}`);
    assert.equal(JSON.parse(String(res.body)).code, "auth_required");
  }
});
