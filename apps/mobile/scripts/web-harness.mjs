// Headless-Chrome harness for the web export: mocks the CityReady API and a signed-in session so screens
// that need an account (AI, admin, suspended) can be screenshotted and checked without a backend.
// Needs puppeteer-core (not a dependency of the app): set PUPPETEER_DIR to a folder whose node_modules has it.
// Usage: see store-screenshots.mjs and verify-web.mjs. Serve dist first: node scripts/serve-web.mjs 8099
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire((process.env.PUPPETEER_DIR || "/tmp/cdp") + "/");
const puppeteer = require("puppeteer-core");
export const CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export const BASE = process.env.WEB_BASE || "http://localhost:8099/app/";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const appJson = JSON.parse(readFileSync(resolve(here, "../../../config/app.json"), "utf8"));
const { ai, ...rest } = appJson;
export const publicConfig = (withAuth = true) => ({
  ...rest, ai: { enabled: ai.enabled, limits: ai.limits },
  ...(withAuth ? { auth: {
    region: "us-west-2", domain: "auth.cityready.life", clientId: "mock-client", providers: ["Google", "SignInWithApple"],
    redirectUris: { native: "cityready://auth", web: "https://cityready.life/app/auth" },
    signOutUris: { native: "cityready://signout", web: "https://cityready.life/app/" },
  } } : {}),
});

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
export const fakeToken = (claims = {}) =>
  `${b64({ alg: "none" })}.${b64({ sub: "u-me", email: "maria@example.org", name: "Maria Lopez", exp: Math.floor(Date.now() / 1000) + 3600 * 24, identities: [{ providerName: "Google" }], ...claims })}.sig`;

export const seedState = {
  jurisdictionId: "us-ca-san-francisco", language: "en",
  byJ: { "us-ca-san-francisco": { answers: { cityBand: "100to1m", revBand: "gte2m" }, fyMonth: 6, fyYear: 2027,
    health: { curAssets: "$500,000", curLiab: "200,000", cashInv: "300000", opEx: "1,200,000", badDebtDep: "20000", netAssets2y: "-50000", cash2y: "10000" },
    checklist: { "payroll-0": true, "payroll-1": true } } },
};

const now = Date.now();
const iso = (minAgo) => new Date(now - minAgo * 60000).toISOString();
const user = (o) => ({ sub: "u-x", email: "x@example.org", provider: "Google", status: "active", strikes: 0, flagged: false, isAdmin: false, aiCalls: 0, createdAt: iso(9000), lastSeenAt: iso(30), ...o });
export const USERS = [
  user({ sub: "u-me", email: "maria@example.org", name: "Maria Lopez", isAdmin: true, aiCalls: 42 }),
  user({ sub: "u-2", email: "dev@sunrisecenter.org", provider: "SignInWithApple", strikes: 3, flagged: true, aiCalls: 17, lastSeenAt: iso(300) }),
  user({ sub: "u-3", email: "spam@example.net", status: "blocked", strikes: 4, flagged: true, blockedReason: "Repeated abusive language", blockedAt: iso(120), aiCalls: 5, lastSeenAt: iso(2000) }),
  user({ sub: "u-4", email: "jordan@northsidehousing.org", aiCalls: 9, lastSeenAt: iso(5) }),
];
const ACTIVITY = [
  { at: iso(5), type: "ask", jurisdiction: "us-ca-san-francisco", chars: 84 },
  { at: iso(40), type: "moderation", field: "question", category: "profanity", excerpt: "why the f*** is the audit due so" },
  { at: iso(90), type: "review", jurisdiction: "us-ca-san-francisco", chars: 5210 },
  { at: iso(9000), type: "signup" },
];

export const ASK_ANSWER = {
  answer: "**Yes, most likely.** Your answers show total City funding of $2 million or more, so your organization needs an **audited financial statement** with a single audit if federal funds are included [S1].\n\nWhat to do next:\n- Hire an independent CPA firm early (many book up in the fall).\n- Plan to submit the audit within **9 months** of your fiscal year end [S1].\n- Tell your City program manager if you need an extension before the deadline.",
  citations: [{ tag: "S1", title: "Nonprofit Monitoring and Capacity Building Program: Fiscal and Compliance Policy", page: 12, url: "https://example.org/policy.pdf" }],
};

/** scenario: { signedIn, auth (config has auth), me (profile override), ask: "ok"|"moderation"|"blocked" } */
export async function open(scenario = {}, { width = 430, height = 932, dsf = 2, scheme = "light", path = "", state = seedState } = {}) {
  let b;
  for (let i = 0; i < 4 && !b; i++) {
    try { b = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: `/tmp/cdp/h-${Date.now()}-${Math.random().toString(36).slice(2)}`, args: ["--disable-gpu", "--no-sandbox"] }); }
    catch (e) { if (i === 3) throw e; await sleep(1500); } // Chrome occasionally fails to start on busy machines
  }
  const p = (await b.pages())[0];
  const logs = [];
  p.on("pageerror", (e) => logs.push("pageerror: " + e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|favicon/.test(m.text())) logs.push("console: " + m.text()); });
  await p.setViewport({ width, height, deviceScaleFactor: dsf, isMobile: width < 700, hasTouch: width < 700 });
  await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: scheme }]);
  const calls = [];
  await p.setRequestInterception(true);
  p.on("request", (req) => {
    const u = new URL(req.url());
    if (!u.pathname.startsWith("/api/v1/")) return req.continue();
    const path = u.pathname.slice("/api/v1".length);
    const method = req.method();
    const body = req.postData();
    calls.push({ method, path, body });
    const json = (status, data) => req.respond({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(data) });
    if (method === "OPTIONS") return req.respond({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (path === "/config") return json(200, publicConfig(scenario.auth !== false));
    if (path.startsWith("/jurisdictions/")) return json(404, { message: "not found" });
    if (path === "/me" && method === "GET") return scenario.me === "blocked" ? json(423, { message: "Account suspended", code: "blocked", reason: "Repeated abusive language in questions." }) : json(200, { user: USERS[scenario.admin === false ? 3 : 0] });
    if (path === "/me" && method === "DELETE") return json(204, null);
    if (path === "/ai/ask") {
      if (scenario.ask === "moderation") return json(422, { message: "Please rephrase without profanity or offensive language.", code: "moderation", field: "question", strikes: 2, flagged: false });
      if (scenario.ask === "blocked") return json(423, { message: "Account suspended", code: "blocked", reason: "Repeated abusive language in questions." });
      return json(200, ASK_ANSWER);
    }
    if (path === "/admin/stats") return json(200, { users: 128, activeToday: 21, blocked: 2, flagged: 5, aiToday: 163 });
    if (path === "/admin/users") {
      const f = u.searchParams.get("filter"), q = (u.searchParams.get("search") || "").toLowerCase();
      let list = USERS.filter((x) => (f === "flagged" ? x.flagged : f === "blocked" ? x.status === "blocked" : f === "admins" ? x.isAdmin : true) && x.email.startsWith(q));
      return json(200, { users: list });
    }
    const m = path.match(/^\/admin\/users\/([^/]+)(\/.*)?$/);
    if (m) {
      const usr = USERS.find((x) => x.sub === decodeURIComponent(m[1])) || USERS[1];
      if (method === "POST") return json(200, { user: usr });
      return json(200, { user: usr, activity: ACTIVITY });
    }
    return json(404, { message: "not mocked" });
  });
  await p.evaluateOnNewDocument((st, tok, signedIn) => {
    if (st) localStorage.setItem("cityready.state.v1", JSON.stringify(st));
    if (signedIn) localStorage.setItem("cityready.auth.v1", JSON.stringify({ idToken: tok, refreshToken: "r", expiresAt: Date.now() + 3600e3 * 12 }));
  }, state, fakeToken(), !!scenario.signedIn);
  await p.goto(BASE + path, { waitUntil: "load" });
  await sleep(1800);

  const api = {
    b, p, logs, calls,
    text: () => p.evaluate(() => document.body.innerText),
    click: (label) => p.evaluate((l) => { const e = [...document.querySelectorAll('[role=button],[role=tab],[role=radio],[role=link],a')].find((e) => ((e.getAttribute("aria-label") || e.innerText || "").trim().startsWith(l) || (e.innerText || "").includes(l))); e?.click(); return !!e; }, label),
    type: async (placeholderOrLabel, text) => {
      const sel = `[aria-label="${placeholderOrLabel}"],[placeholder="${placeholderOrLabel}"]`;
      await p.waitForSelector(sel, { timeout: 4000 });
      await p.click(sel); await p.type(sel, text, { delay: 5 });
    },
    scroll: (y) => p.evaluate((y) => { [...document.querySelectorAll("*")].filter((e) => e.scrollHeight > e.clientHeight + 100 && getComputedStyle(e).overflowY !== "visible").forEach((e) => (e.scrollTop = y)); }, y),
    shot: (file) => p.screenshot({ path: file }),
    close: () => b.close(),
  };
  return api;
}
