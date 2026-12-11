// Config schema shared by the backend, mobile app and website.
// Jurisdiction rules live in config/jurisdictions/*.json and are served from DynamoDB.

export type Level = "required" | "warning" | "ok";
export type Match = Record<string, string | string[]>;

export interface Option { value: string; label: string; short?: string; hint?: string }
export interface Question { id: string; label: string; options: Option[]; showIf?: Match; optional?: boolean }

export interface Outcome {
  when: Match;
  level: Level;
  kind: string | null;
  status: string;
  text: string;
  textIfAes?: string;
  textIfNoAes?: string;
}

export interface DeadlineRule {
  id: string;
  monthsAfterFyEnd: number;
  offsetDays?: number;
  levels: Level[];
  key?: boolean;
  label: string;          // {kind} = lower case, {Kind} = as written
  calendarTitle?: string; // omitted = not added to calendar
}

export interface AuditConfig {
  title: string;
  subtitle: string;
  questions: Question[];
  fiscalYearEndMonths: number[];
  defaultFiscalYearEndMonth: number;
  outcomes: Outcome[];
  annualStatement?: {
    requiredWhen: Match;
    requiredTitle: string; requiredText: string;
    notRequiredTitle: string; notRequiredText: string;
    link?: { label: string; url: string };
  };
  deadlines: DeadlineRule[];
}

export interface HealthField { id: string; label: string; hint?: string; allowNegative?: boolean }
export type HealthTest =
  | { id: string; type: "ratio"; icon: string; name: string; numerator: string; denominator: string; min: number; inclusive?: boolean; need: string }
  | { id: string; type: "daysCash"; icon: string; name: string; cash: string; expenses: string; nonCash?: string; min: number; need: string }
  | { id: string; type: "nonNegative"; icon: string; name: string; field: string; need: string }
  | { id: string; type: "share"; icon: string; name: string; part: string; total: string; minPercent: number; need: string };

export interface HealthConfig {
  title: string; subtitle: string;
  groups: { label: string; fields: HealthField[] }[];
  tests: HealthTest[];
}

export interface ChecklistSection { id: string; icon: string; title: string; items: string[]; docs: string; tip?: string }
export interface ReviewType { id: string; icon: string; label: string; standards: string[]; sample?: string }
export interface DraftKind { id: string; icon: string; label: string; hint: string; instruction: string }
export interface Resource { title: string; meta: string; icon: string; url: string }

export interface Jurisdiction {
  id: string;
  version: string;
  status: "live" | "beta" | "planned";
  name: string;
  fullName: string;
  region: string;
  country: "US" | "CA";
  funderLabel: string;
  policyAsOf: string;
  agency: { name: string; email?: string; url?: string };
  audit: AuditConfig;
  health: HealthConfig;
  checklist: { title: string; subtitle: string; sections: ChecklistSection[] };
  review: { types: ReviewType[] };
  draft: { kinds: DraftKind[] };
  resources: Resource[];
  tiers?: { title: string; subtitle: string; items: { level: number; name: string; text: string; points: string[] }[] };
  ai: {
    persona: string; reviewerPersona: string; drafterPersona: string; reviewGuidance: string;
    rules: string;
    kb?: { key: string; reviewDocIndex?: number };
    greeting: string;
    suggestions: string[];
  };
  disclaimer: string;
}

export interface JurisdictionSummary { id: string; name: string; region: string; country: "US" | "CA"; status: Jurisdiction["status"] }

export interface AppConfig {
  version: string;
  appName: string;
  tagline: string;
  defaultJurisdiction: string;
  jurisdictions: JurisdictionSummary[];
  languages: { code: string; label: string; model: string }[];
  ai: {
    enabled: boolean;
    modelId: string;
    temperature: number;
    maxTokens: { ask: number; review: number; draft: number };
    limits: { question: number; document: number; context: number; details: number; historyTurns: number; pageChars: number };
    quota: { perIpPerDay: number; globalPerDay: number };
  };
  features: { jurisdictionRequests: boolean };
  links: { website: string; webApp: string; privacy: string; terms: string; support: string; supportEmail: string };
  minAppVersion: string;
  privacyNote: string;
}

/** The public view of AppConfig (no model id or quotas). */
export type PublicAppConfig = Omit<AppConfig, "ai"> & { ai: { enabled: boolean; limits: AppConfig["ai"]["limits"] } };

// ---------- AI API ----------
export interface ChatTurn { role: "user" | "assistant"; content: string }
export interface Citation { tag: string; title: string; page: number; url: string }
export interface AskRequest { jurisdiction: string; question: string; history?: ChatTurn[]; context?: unknown; language?: string }
export interface AskResponse { answer: string; citations: Citation[] }
export interface ReviewRequest { jurisdiction: string; reviewType: string; document: string; language?: string }
export interface ReviewItem { code: string; standard: string; status: "met" | "missing" | "risk"; evidence: string; fix: string }
export interface ReviewResponse { summary: string; items: ReviewItem[] }
export interface DraftRequest { jurisdiction: string; kind: string; orgName?: string; details?: string; context?: unknown; language?: string }
export interface DraftResponse { text: string; citations: Citation[] }
export interface JurisdictionRequest { place: string; country: "US" | "CA"; email?: string; note?: string }
