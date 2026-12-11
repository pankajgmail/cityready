import { test } from "node:test";
import assert from "node:assert/strict";
import sf from "../../../config/jurisdictions/us-ca-san-francisco.json" with { type: "json" };
import { assessAudit, runHealth, checklistProgress, checklistGaps, buildIcs, parseMarkdown, parseAmount, visibleQuestions, fmtDate } from "../src/index.ts";
import type { Jurisdiction } from "../src/index.ts";

const J = sf as unknown as Jurisdiction;
const A = J.audit;
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const local = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

test("needs all required answers", () => {
  assert.equal(assessAudit(A, { cityBand: "lt100" }, 2026, 6), null);
});

test("revenue >= $2M -> audit required, AES text appended", () => {
  const r = assessAudit(A, { cityBand: "100to1m", revBand: "gte2m" }, 2026, 6)!;
  assert.equal(r.level, "required");
  assert.equal(r.annualStatementRequired, true);
  assert.match(r.text, /Post it with your Annual Economic Statement/);
  // FY end Jun 30 2026: best practice Dec 31 2026, due Mar 31 2027, ext request Mar 1 2027, extended Jun 30 2027
  assert.deepEqual(r.deadlines.map((d) => [d.id, local(d.date)]), [
    ["bestPractice", "2026-12-31"], ["extensionRequest", "2027-03-01"], ["due", "2027-03-31"], ["extendedDue", "2027-06-30"],
  ]);
  assert.equal(r.deadlines.find((d) => d.id === "extendedDue")!.calendarTitle, undefined);
});

test("revenue >= $2M with small City funding -> no AES variant", () => {
  const r = assessAudit(A, { cityBand: "lt100", revBand: "gte2m" }, 2026, 12)!;
  assert.equal(r.annualStatementRequired, false);
  assert.match(r.text, /A City department may ask to see it/);
});

test("dept question only shows for $1M+ City and <$2M revenue", () => {
  assert.equal(visibleQuestions(A, { cityBand: "gte1m", revBand: "lt2m" }).length, 3);
  assert.equal(visibleQuestions(A, { cityBand: "gte1m", revBand: "gte2m" }).length, 2);
});

test("$1M+ City, dept pays -> audit required", () => {
  const r = assessAudit(A, { cityBand: "gte1m", revBand: "lt2m", deptFunds: "yes" }, 2026, 6)!;
  assert.equal(r.status, "Audit required");
  assert.equal(r.deadlines.length, 4);
});

test("$1M+ City, no dept -> unaudited statements (warning), 2 deadlines", () => {
  const r = assessAudit(A, { cityBand: "gte1m", revBand: "lt2m" }, 2026, 6)!;
  assert.equal(r.level, "warning");
  assert.deepEqual(r.deadlines.map((d) => d.id), ["bestPractice", "due"]);
  assert.equal(r.deadlines[1].label, "Financial statements due to the City (9 months)");
  assert.equal(r.deadlines[0].label, "Best practice: financial statements done");
});

test("hidden dept answer is ignored", () => {
  const r = assessAudit(A, { cityBand: "100to1m", revBand: "lt2m", deptFunds: "yes" }, 2026, 6)!;
  assert.equal(r.level, "ok");
  assert.equal(r.deadlines.length, 0);
});

test("Dec 31 fiscal year end dates", () => {
  const r = assessAudit(A, { cityBand: "lt100", revBand: "gte2m" }, 2026, 12)!;
  assert.equal(local(r.fiscalYearEnd), "2026-12-31");
  assert.equal(local(r.deadlines.find((d) => d.id === "due")!.date), "2027-09-30");
});

test("health tests match original thresholds", () => {
  const out = runHealth(J.health, { curAssets: 235000, curLiab: 275000, cashInv: 85000, opEx: 1300000, badDebtDep: 20000, netAssets2y: -36000, cash2y: -60000, nonCity: 160000, totalRev: 1280000 });
  assert.ok(out.ok);
  if (!out.ok) return;
  assert.deepEqual(out.tests.map((t) => [t.id, t.value, t.pass]), [
    ["workingCapital", "0.85", false], ["daysCash", "24 days", false], ["netAssets", "−$36,000", false],
    ["cashChange", "−$60,000", false], ["nonCityShare", "12.5%", false],
  ]);
  assert.equal(runHealth(J.health, { curAssets: 1, curLiab: 1 }).ok && (runHealth(J.health, { curAssets: 1, curLiab: 1 }) as any).tests[0].pass, false);
});

test("health errors", () => {
  assert.equal(runHealth(J.health, {}).ok, false);
  assert.equal(runHealth(J.health, { nonCity: 5, totalRev: 4 }).ok, false);
  assert.equal(runHealth(J.health, { cashInv: 5, opEx: 10, badDebtDep: 10 }).ok, false);
  assert.equal(runHealth(J.health, { curAssets: NaN, curLiab: 1 }).ok, false);
});

test("parseAmount", () => {
  assert.equal(parseAmount("$1,234"), 1234);
  assert.equal(parseAmount("−500"), -500);
  assert.equal(parseAmount(""), null);
  assert.ok(Number.isNaN(parseAmount("12abc")));
});

test("checklist progress and gaps", () => {
  const s = J.checklist.sections;
  const p = checklistProgress(s, { "payroll-0": true, "registry-0": true });
  assert.equal(p.total, 56);
  assert.equal(p.done, 2);
  assert.equal(checklistGaps(s, { "registry-0": true }).length, 9);
});

test("ics escapes and includes alarm", () => {
  const ics = buildIcs([{ date: new Date(2027, 2, 31), title: "Audit DUE, SF" }]);
  assert.match(ics, /DTSTART;VALUE=DATE:20270331/);
  assert.match(ics, /SUMMARY:Audit DUE\\, SF/);
  assert.match(ics, /TRIGGER:-P14D/);
});

test("markdown", () => {
  const b = parseMarkdown("Yes, **9 months** [S1].\n- one\n- two [S2]\nEnd");
  assert.equal(b.length, 3);
  assert.equal(b[1].type, "ul");
});
