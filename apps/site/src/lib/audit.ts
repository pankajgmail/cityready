import { audit } from "../../../../config/jurisdictions/us-ca-san-francisco.json";

export type Answers = Record<string, string>;
type Outcome = (typeof audit.outcomes)[number];

const matches = (when: Record<string, string>, a: Answers) => Object.entries(when).every(([k, v]) => a[k] === v);

/** First outcome whose `when` matches wins (same order as the app). */
export function outcomeFor(a: Answers): Outcome {
  return audit.outcomes.find((o) => matches(o.when as Record<string, string>, a)) ?? audit.outcomes[audit.outcomes.length - 1];
}

export function addMonths(d: Date, m: number, offsetDays = 0): Date {
  const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + m + 1, 0)); // last day of target month
  r.setUTCDate(r.getUTCDate() + offsetDays);
  return r;
}

const fmt = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** Deadlines for a fiscal year that ended on `fyEnd` (a month-end date). */
export function deadlinesFor(level: string, kind: string, fyEnd: Date) {
  return audit.deadlines
    .filter((d) => (d.levels as string[]).includes(level))
    .map((d) => ({
      id: d.id,
      key: "key" in d && !!d.key,
      label: d.label.replace("{kind}", kind.toLowerCase()).replace("{Kind}", kind).replace(/^./, (c) => c.toUpperCase()),
      date: fmt(addMonths(fyEnd, d.monthsAfterFyEnd, "offsetDays" in d ? (d.offsetDays as number) : 0)),
    }));
}

export const EXAMPLE_FY_END = new Date(Date.UTC(2026, 5, 30));
export const DEFAULT_ANSWERS: Answers = { cityBand: "gte1m", revBand: "gte2m" };
