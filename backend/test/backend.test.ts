import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { AppConfig, Jurisdiction } from "@cityready/core";
import { search, tokenize, citations } from "../src/kb.ts";
import { ask, review, draft, parseHistory, parseJsonObject, type Generate } from "../src/ai.ts";
import { clientIp, HttpError } from "../src/http.ts";
import { publicConfig } from "../src/handler.ts";
import type { KnowledgeBase } from "../src/store.ts";

const load = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const cfg: AppConfig = load("../../config/app.json");
const sf: Jurisdiction = load("../../config/jurisdictions/us-ca-san-francisco.json");
const kb: KnowledgeBase = load("../../config/kb-us-ca-san-francisco.json");

test("tokenize matches Apex rules", () => {
  assert.deepEqual(tokenize("What are the Policies for audits?"), ["policy", "audit"]);
  assert.deepEqual(tokenize("Business class"), ["business", "class"]);
});

test("BM25 finds the audit extension page", () => {
  const hits = search(kb, "audit extension request engagement letter", 3);
  assert.equal(hits.length, 3);
  assert.equal(kb.chunks[hits[0]].d, 0); // Audit Requirements Policy
});

test("search restricted to the monitoring form", () => {
  const hits = search(kb, "board minutes budget approval", 4, 3);
  assert.ok(hits.every((h) => kb.chunks[h].d === 3));
});

test("citations only for tags used", () => {
  const hits = search(kb, "audit due date", 3);
  const c = citations(kb, "Due in **9 months** [S2].", hits);
  assert.deepEqual(c.map((x) => x.tag), ["S2"]);
  assert.match(c[0].url, /#page=\d+$/);
  assert.equal(citations(kb, "See [S12]", hits).length, 0);
});

test("parseHistory trims, starts with user and alternates", () => {
  const h = parseHistory([{ role: "assistant", content: "hi" }, { role: "user", content: "a" }, { role: "user", content: "b" }, { role: "system", content: "x" }, { role: "assistant", content: "c" }], 6, 100);
  assert.deepEqual(h.map((t) => t.role), ["user", "assistant"]);
  assert.equal(h[0].content, "a\n\nb");
  assert.deepEqual(parseHistory("nope", 6, 100), []);
});

test("parseJsonObject tolerates fences", () => {
  assert.deepEqual(parseJsonObject('```json\n{"a":1}\n```'), { a: 1 });
  assert.equal(parseJsonObject("no json"), null);
});

test("ask builds grounded prompt and returns citations", async () => {
  let seen = "";
  const gen: Generate = async (system, turns) => { seen = system; assert.equal(turns[turns.length - 1].role, "user"); return "Due **9 months** after year-end [S1]."; };
  const r = await ask(cfg, sf, { question: "When is our audit due?", language: "es", context: { today: "Dec 11, 2026" } }, gen, kb);
  assert.match(seen, /<sources>[\s\S]*\[S1\]/);
  assert.match(seen, /Reply in Spanish/);
  assert.match(seen, /<context>/);
  assert.equal(r.citations.length, 1);
});

test("ask validates input", async () => {
  const gen: Generate = async () => "x";
  await assert.rejects(ask(cfg, sf, { question: "" }, gen, kb), HttpError);
  await assert.rejects(ask(cfg, sf, { question: "x".repeat(1001) }, gen, kb), /under 1000/);
});

test("review parses and normalizes items", async () => {
  const gen: Generate = async () => 'Here: {"summary":"ok","items":[{"code":"2a","standard":"Budget","status":"met","evidence":"x","fix":""},{"code":"2f","standard":"Mix","status":"weird"}]}';
  const r = await review(cfg, sf, { reviewType: "budget", document: "Budget text ".repeat(10) }, gen, kb);
  assert.equal(r.items.length, 2);
  assert.equal(r.items[1].status, "missing");
  await assert.rejects(review(cfg, sf, { reviewType: "nope", document: "abc" }, gen, kb), /choose/);
  const bad: Generate = async () => "sorry";
  await assert.rejects(review(cfg, sf, { reviewType: "budget", document: "abc" }, bad, kb), /could not be read/);
});

test("draft requires a known kind", async () => {
  const gen: Generate = async () => "Dear Controller... Sources: [S1]";
  const r = await draft(cfg, sf, { kind: "extension", details: "auditor delay" }, gen, kb);
  assert.ok(r.text.startsWith("Dear"));
  await assert.rejects(draft(cfg, sf, { kind: "poem" }, gen, kb), /choose what to draft/);
});

test("clientIp trusts CloudFront header only with the secret", () => {
  const ev = (h: Record<string, string>) => ({ headers: h, requestContext: { http: { sourceIp: "9.9.9.9" } } }) as any;
  assert.equal(clientIp(ev({ "cloudfront-viewer-address": "1.2.3.4:5555" }), "s3cret"), "9.9.9.9");
  assert.equal(clientIp(ev({ "cloudfront-viewer-address": "1.2.3.4:5555", "x-origin-verify": "s3cret" }), "s3cret"), "1.2.3.4");
  assert.equal(clientIp(ev({ "cloudfront-viewer-address": "2001:db8::1:443", "x-origin-verify": "s3cret" }), "s3cret"), "2001:db8::1");
});

test("public config hides model and quotas", () => {
  const p = publicConfig(cfg) as any;
  assert.equal(p.ai.modelId, undefined);
  assert.equal(p.ai.quota, undefined);
  assert.equal(p.ai.enabled, true);
});
