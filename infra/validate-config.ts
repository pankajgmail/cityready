// Sanity-checks config/ before it is seeded. Run: npm run validate:config
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { assessAudit, runHealth } from "../packages/core/src/index.ts";
import type { AppConfig, Jurisdiction } from "../packages/core/src/index.ts";

const root = join(import.meta.dirname, "..", "config");
const errors: string[] = [];
const fail = (m: string) => errors.push(m);

const app = JSON.parse(readFileSync(join(root, "app.json"), "utf8")) as AppConfig;
if (!app.version) fail("app.version missing");
if (!app.ai?.modelId) fail("app.ai.modelId missing");
if (!app.jurisdictions?.some((j) => j.id === app.defaultJurisdiction)) fail("defaultJurisdiction not in jurisdictions list");

for (const entry of app.jurisdictions) {
  const file = join(root, "jurisdictions", `${entry.id}.json`);
  if (!existsSync(file)) {
    if (entry.status !== "planned") fail(`${entry.id}: missing ${file}`);
    continue;
  }
  const j = JSON.parse(readFileSync(file, "utf8")) as Jurisdiction;
  const p = `${j.id}:`;
  if (j.id !== entry.id) fail(`${p} id does not match file name`);
  if (!/^[a-z0-9-]{2,64}$/.test(j.id)) fail(`${p} bad id`);
  if (!["US", "CA"].includes(j.country)) fail(`${p} country must be US or CA`);

  // Every question option referenced by outcomes must exist.
  const opts = new Map(j.audit.questions.map((q) => [q.id, new Set(q.options.map((o) => o.value))]));
  for (const [oi, o] of j.audit.outcomes.entries()) {
    for (const [qid, cond] of Object.entries(o.when ?? {})) {
      const vals = Array.isArray(cond) ? cond : [cond];
      if (!opts.has(qid)) fail(`${p} outcome # references unknown question ${qid}`);
      else for (const v of vals) if (!opts.get(qid)!.has(String(v))) fail(`${p} outcome #: ${qid}=${v} is not an option`);
    }
  }
  // Every full combination of answers must produce an outcome.
  const combos = (qs: typeof j.audit.questions): Record<string, string>[] =>
    qs.length === 0 ? [{}] : combos(qs.slice(1)).flatMap((rest) => qs[0].options.map((o) => ({ [qs[0].id]: o.value, ...rest })));
  for (const answers of combos(j.audit.questions)) {
    try {
      if (!assessAudit(j.audit, answers, 2026, 6)) fail(`${p} no audit outcome for ${JSON.stringify(answers)}`);
    } catch (e) {
      fail(`${p} audit threw for ${JSON.stringify(answers)}: ${(e as Error).message}`);
    }
  }
  const zero = runHealth(j.health, {});
  if (zero.ok) fail(`${p} health should reject empty input`);

  const sectionIds = new Set<string>();
  for (const s of j.checklist.sections) {
    if (sectionIds.has(s.id)) fail(`${p} duplicate checklist section ${s.id}`);
    sectionIds.add(s.id);
    if (!s.items.length) fail(`${p} checklist section ${s.id} is empty`);
  }
  if (j.ai?.kb?.key && !existsSync(join(root, `kb-${j.id}.json`))) fail(`${p} knowledge base file config/kb-${j.id}.json missing`);
}

for (const f of readdirSync(join(root, "jurisdictions"))) {
  if (!app.jurisdictions.some((j) => `${j.id}.json` === f)) fail(`jurisdictions/${f} is not listed in app.json`);
}

if (errors.length) {
  console.error(`Config invalid:\n - ${errors.join("\n - ")}`);
  process.exit(1);
}
console.log(`Config OK: app ${app.version}, ${app.jurisdictions.length} jurisdiction(s).`);
