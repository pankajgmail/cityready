// Checks the web export end to end against a mocked API. Usage: node scripts/serve-web.mjs 8099 & node scripts/verify-web.mjs
import { mkdirSync } from "node:fs";
import { open, sleep } from "./web-harness.mjs";

const out = process.env.OUT || "/tmp/cityready-verify";
mkdirSync(out, { recursive: true });
const results = [];
const check = (name, ok, extra = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); };

// 1. Signed out: AI tab shows the sign-in gate.
{
  const h = await open({ signedIn: false }, { path: "ai" });
  const t = await h.text();
  check("signed-out AI tab shows sign-in gate", /Sign in to use CityReady AI/.test(t) && /Sign in with Google/.test(t) && /Sign in with Apple/.test(t));
  check("signed-out AI tab hides the composer", !/Your question/.test(t) && !(await h.p.$('[aria-label="Your question"]')));
  await h.shot(`${out}/ai-signed-out.png`);
  check("no JS errors (signed out)", h.logs.length === 0, h.logs.join(" | "));
  await h.close();
}
// 2. No auth config: "coming soon".
{
  const h = await open({ signedIn: false, auth: false }, { path: "ai" });
  const t = await h.text();
  check("auth not configured shows coming soon, no crash", /Sign-in is coming soon/.test(t) && !/Sign in with Google/.test(t));
  await h.shot(`${out}/ai-coming-soon.png`);
  await h.close();
}
// 3. Signed in: ask works, moderation inline (live and server), disabled send.
{
  const h = await open({ signedIn: true }, { path: "ai" });
  const t = await h.text();
  check("signed-in AI tab shows composer and segments", /Ask/.test(t) && !!(await h.p.$('[aria-label="Your question"]')));
  await h.type("Your question", "what the fuck is an audit");
  await sleep(500);
  const live = await h.text();
  check("live moderation message under the field", /rephrase without profanity/.test(live));
  const disabled = await h.p.evaluate(() => document.querySelector('[aria-label="Send question"]')?.getAttribute("aria-disabled"));
  check("send button disabled while text is blocked", disabled === "true", `aria-disabled=${disabled}`);
  await h.shot(`${out}/ai-moderation-live.png`);
  check("no API call was made for blocked text", !h.calls.some((c) => c.path === "/ai/ask"));
  check("no JS errors (signed in)", h.logs.length === 0, h.logs.join(" | "));
  await h.close();
}
{
  const h = await open({ signedIn: true, ask: "moderation" }, { path: "ai" });
  await h.type("Your question", "Do we need an audit?");
  await h.click("Send question");
  await sleep(900);
  const t = await h.text();
  check("server 422 shows inline error with strike count", /rephrase without profanity/.test(t) && /Strike 2 of 3/.test(t), (t.match(/Strike[^.]*/) || [""])[0]);
  check("rejected question is restored to the input, not left in the chat", await h.p.evaluate(() => document.querySelector('[aria-label="Your question"]')?.value === "Do we need an audit?"));
  await h.shot(`${out}/ai-moderation-server.png`);
  await h.close();
}
// 4. Blocked: full-screen suspended state.
{
  const h = await open({ signedIn: true, me: "blocked" }, { path: "ai" });
  await sleep(600);
  const t = await h.text();
  check("blocked account shows suspended screen with reason and support email", /Account suspended/.test(t) && /Repeated abusive language/.test(t) && /hello@cityready\.life/.test(t) && /Sign out/.test(t));
  await h.shot(`${out}/blocked.png`);
  await h.close();
}
{
  const h = await open({ signedIn: true, ask: "blocked" }, { path: "ai" });
  await h.type("Your question", "Do we need an audit?");
  await h.click("Send question");
  await sleep(900);
  check("423 blocked on ask switches to suspended screen", /Account suspended/.test(await h.text()));
  await h.close();
}
// 5. Admin list and detail (desktop width).
{
  const h = await open({ signedIn: true }, { path: "admin", width: 1100, height: 900, dsf: 1 });
  await sleep(500);
  let t = await h.text();
  check("admin list shows stats and users", /Users/.test(t) && /128/.test(t) && /dev@sunrisecenter\.org/.test(t) && /Blocked/.test(t));
  await h.shot(`${out}/admin-list.png`);
  await h.click("Flagged");
  await sleep(500);
  t = await h.text();
  check("admin filter chips filter the list", /dev@sunrisecenter\.org/.test(t) && !/jordan@northsidehousing\.org/.test(t));
  await h.click("dev@sunrisecenter.org");
  await sleep(900);
  t = await h.text();
  check("admin user detail shows activity timeline and actions", /activity/i.test(t) && /Text rejected/.test(t) && /Block user/.test(t) && /Clear strikes/.test(t) && /profanity/.test(t));
  await h.shot(`${out}/admin-detail.png`);
  check("no JS errors (admin)", h.logs.length === 0, h.logs.join(" | "));
  await h.close();
}
{
  const h = await open({ signedIn: true, admin: false }, { path: "admin" });
  await sleep(600);
  check("non-admin is redirected away from /admin", !/Users, moderation and usage/.test(await h.text()));
  await h.close();
}
// 6. Account screen.
{
  const h = await open({ signedIn: true }, { path: "account" });
  const t = await h.text();
  check("account screen shows email, provider, sign out, delete", /maria@example\.org/.test(t) && /Signed in with Google/.test(t) && /Sign out/.test(t) && /Delete my account/.test(t) && /Admin dashboard/.test(t));
  await h.shot(`${out}/account.png`);
  await h.close();
}
// 7. County request form needs sign-in.
{
  const h = await open({ signedIn: false }, { path: "onboarding" });
  await h.click("My county");
  await sleep(400);
  check("county request form gated by sign-in", /Sign in to request a county/i.test(await h.text()));
  await h.close();
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} checks passed. Screenshots in ${out}`);
process.exit(failed ? 1 : 0);
