import type { HealthConfig } from "./types";
import { fmtMoney } from "./dates";

export type HealthValues = Record<string, number | null>;
export interface HealthTestResult { id: string; icon: string; name: string; value: string; pass: boolean; need: string }
export type HealthOutcome = { ok: true; tests: HealthTestResult[]; passed: number } | { ok: false; error: string };

/** Parses a user-typed number: allows $, commas, spaces, and the unicode minus sign. Empty = null, junk = NaN. */
export function parseAmount(s: string | null | undefined): number | null {
  if (s == null) return null;
  const t = String(s).trim().replace(/[$,\s]/g, "").replace(/[−–]/g, "-");
  if (t === "") return null;
  return /^-?\d*\.?\d+$/.test(t) ? Number(t) : NaN;
}

export function runHealth(cfg: HealthConfig, v: HealthValues): HealthOutcome {
  if (Object.values(v).some((x) => x !== null && x !== undefined && !Number.isFinite(x))) {
    return { ok: false, error: "Please enter numbers only." };
  }
  const get = (k: string) => (v[k] === undefined ? null : v[k]);
  const tests: HealthTestResult[] = [];
  for (const t of cfg.tests) {
    const base = { id: t.id, icon: t.icon, name: t.name, need: t.need };
    switch (t.type) {
      case "ratio": {
        const n = get(t.numerator), d = get(t.denominator);
        if (n === null || d === null) break;
        if (d === 0) { tests.push({ ...base, value: "No liabilities", pass: true }); break; }
        const r = n / d;
        tests.push({ ...base, value: r.toFixed(2), pass: t.inclusive ? r >= t.min : r > t.min });
        break;
      }
      case "daysCash": {
        const cash = get(t.cash), ex = get(t.expenses);
        if (cash === null || ex === null) break;
        const daily = (ex - ((t.nonCash && get(t.nonCash)) || 0)) / 365;
        if (daily <= 0) return { ok: false, error: "Operating expenses must be larger than bad debt + depreciation." };
        const days = cash / daily;
        tests.push({ ...base, value: `${Math.floor(days)} days`, pass: days >= t.min });
        break;
      }
      case "nonNegative": {
        const x = get(t.field);
        if (x === null) break;
        tests.push({ ...base, value: fmtMoney(x), pass: x >= 0 });
        break;
      }
      case "share": {
        const p = get(t.part), tot = get(t.total);
        if (p === null || !tot) break;
        if (p > tot) return { ok: false, error: "Non-City revenue can't be more than total revenue." };
        const pct = (p / tot) * 100;
        tests.push({ ...base, value: `${pct.toFixed(1)}%`, pass: pct >= t.minPercent });
        break;
      }
    }
  }
  if (!tests.length) return { ok: false, error: "Enter at least one pair of numbers, e.g. current assets and current liabilities." };
  return { ok: true, tests, passed: tests.filter((t) => t.pass).length };
}

export function healthContext(tests: HealthTestResult[]): string[] {
  return tests.map((t) => `${t.name}: ${t.value} (${t.pass ? "meets" : "below"} standard: ${t.need})`);
}
