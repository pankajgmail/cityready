import type { AuditConfig, Level, Match, Outcome, Question } from "./types";
import { addDays, endOfMonthAfter, fmtDate } from "./dates";

export type Answers = Record<string, string | undefined>;

export function matches(when: Match, answers: Answers): boolean {
  return Object.entries(when).every(([k, v]) => {
    const a = answers[k];
    if (a === undefined) return false;
    return Array.isArray(v) ? v.includes(a) : a === v;
  });
}

/** Questions that apply given the current answers (showIf). */
export function visibleQuestions(cfg: AuditConfig, answers: Answers): Question[] {
  return cfg.questions.filter((q) => !q.showIf || matches(q.showIf, answers));
}

/** Answers with values for hidden questions removed. */
export function effectiveAnswers(cfg: AuditConfig, answers: Answers): Answers {
  const out: Answers = {};
  for (const q of visibleQuestions(cfg, answers)) if (answers[q.id] !== undefined) out[q.id] = answers[q.id];
  return out;
}

/** Required questions still unanswered. */
export function remainingQuestions(cfg: AuditConfig, answers: Answers): Question[] {
  return visibleQuestions(cfg, answers).filter((q) => !q.optional && !answers[q.id]);
}

export interface Deadline { id: string; date: Date; label: string; key: boolean; calendarTitle?: string }

export interface AuditResult {
  outcome: Outcome;
  level: Level;
  status: string;
  text: string;
  annualStatementRequired: boolean | null;
  fiscalYearEnd: Date;
  deadlines: Deadline[];
}

const fill = (tpl: string, kind: string) => tpl.replace(/\{kind\}/g, kind.toLowerCase()).replace(/\{Kind\}/g, kind);

/**
 * Evaluates the audit rules. Returns null while required questions are unanswered.
 * fyYear/fyMonth: fiscal year end (month 1-12).
 */
export function assessAudit(cfg: AuditConfig, rawAnswers: Answers, fyYear: number, fyMonth: number): AuditResult | null {
  if (remainingQuestions(cfg, rawAnswers).length) return null;
  const answers = effectiveAnswers(cfg, rawAnswers);
  const outcome = cfg.outcomes.find((o) => matches(o.when, answers));
  if (!outcome) return null;

  const aes = cfg.annualStatement ? matches(cfg.annualStatement.requiredWhen, answers) : null;
  let text = outcome.text;
  if (aes === true && outcome.textIfAes) text += outcome.textIfAes;
  if (aes === false && outcome.textIfNoAes) text += outcome.textIfNoAes;

  const deadlines: Deadline[] = [];
  if (outcome.kind) {
    for (const d of cfg.deadlines) {
      if (!d.levels.includes(outcome.level)) continue;
      let date = endOfMonthAfter(fyYear, fyMonth, d.monthsAfterFyEnd);
      if (d.offsetDays) date = addDays(date, d.offsetDays);
      deadlines.push({
        id: d.id, date, key: !!d.key,
        label: fill(d.label, outcome.kind),
        calendarTitle: d.calendarTitle ? fill(d.calendarTitle, outcome.kind) : undefined,
      });
    }
    deadlines.sort((a, b) => a.date.getTime() - b.date.getTime());
  }

  return {
    outcome, level: outcome.level, status: outcome.status, text,
    annualStatementRequired: aes,
    fiscalYearEnd: endOfMonthAfter(fyYear, fyMonth, 0),
    deadlines,
  };
}

/** Plain-object summary passed to the AI as <context>. */
export function auditContext(cfg: AuditConfig, answers: Answers, r: AuditResult) {
  const labels: Record<string, string> = {};
  for (const q of visibleQuestions(cfg, answers)) {
    const opt = q.options.find((o) => o.value === answers[q.id]);
    labels[q.label] = opt ? opt.label : "not answered";
  }
  return {
    answers: labels,
    fiscalYearEnd: fmtDate(r.fiscalYearEnd),
    result: r.status,
    annualEconomicStatementRequired: r.annualStatementRequired === null ? "n/a" : r.annualStatementRequired ? "yes" : "no",
    keyDates: r.deadlines.map((d) => `${d.calendarTitle || d.label}: ${fmtDate(d.date)}`),
  };
}
