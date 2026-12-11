// Runs ask/review/draft against real Bedrock with local config. Usage: AWS_PROFILE=cityready AWS_REGION=us-east-2 tsx scripts/smoke-bedrock.ts
import { readFileSync } from "node:fs";
import { ask, review, draft, bedrockGenerator } from "../src/ai.ts";
const load = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const cfg = load("../../config/app.json"), sf = load("../../config/jurisdictions/us-ca-san-francisco.json"), kb = load("../../config/kb-us-ca-san-francisco.json");
const gen = bedrockGenerator(cfg);
const t = async (name: string, f: () => Promise<unknown>) => { const s = Date.now(); const r = await f(); console.log(`\n=== ${name} (${Date.now() - s} ms)\n` + JSON.stringify(r, null, 1).slice(0, 1400)); };
await t("ask", () => ask(cfg, sf, { question: "Our FY ends June 30 and revenue is $2.4M. Do we need an audit and when is it due?", context: { audit: { fiscalYearEnd: "Jun 30, 2026", keyDates: ["Audit DUE to SF City: Mar 31, 2027"] }, today: "Dec 11, 2026" } }, gen, kb));
await t("review", () => review(cfg, sf, { reviewType: "budget", document: sf.review.types[0].sample }, gen, kb));
await t("draft", () => draft(cfg, sf, { kind: "extension", orgName: "Mission Youth Center", details: "Our auditor needs more time because our bookkeeper left.", context: { audit: { fiscalYearEnd: "Jun 30, 2026", keyDates: ["Audit DUE to SF City: Mar 31, 2027"] } } }, gen, kb));
