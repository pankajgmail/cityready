// Server-side moderation of free text: the shared word filter, then a Bedrock Guardrail
// (managed profanity list + hate/insults/sexual/violence/prompt-attack filters).
import { ApplyGuardrailCommand, BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";
import { checkText, MODERATION_MESSAGE, type AppConfig } from "@cityready/core";
import { HttpError } from "./http";

const bedrock = new BedrockRuntimeClient({ maxAttempts: 2 });
/** Guardrail text is billed and rate-limited per 1,000 characters, so long documents are sampled. */
const GUARDRAIL_MAX_CHARS = 10_000;

export interface TextField { field: string; text: string }
export interface Violation { field: string; category: string; excerpt: string }

type Guard = (text: string, source: "INPUT" | "OUTPUT") => Promise<string | null>;

let guard: Guard | null | undefined;
/** Test hook. */
export function setGuard(g: Guard | null) { guard = g; }

function guardrail(): Guard | null {
  if (guard !== undefined) return guard;
  const id = process.env.GUARDRAIL_ID, version = process.env.GUARDRAIL_VERSION;
  if (!id || !version) return (guard = null);
  guard = async (text, source) => {
    const r = await bedrock.send(new ApplyGuardrailCommand({
      guardrailIdentifier: id, guardrailVersion: version, source, content: [{ text: { text } }],
    }));
    if (r.action !== "GUARDRAIL_INTERVENED") return null;
    const a = r.assessments?.[0];
    if (a?.wordPolicy?.managedWordLists?.length || a?.wordPolicy?.customWords?.length) return "profanity";
    const f = a?.contentPolicy?.filters?.find((x) => x.action === "BLOCKED") || a?.contentPolicy?.filters?.[0];
    return f?.type ? String(f.type).toLowerCase() : "blocked";
  };
  return guard;
}

/** Returns the first violation in the fields, or null. Guardrail errors fail open (the word filter still applies). */
export async function findViolation(cfg: AppConfig, fields: TextField[]): Promise<Violation | null> {
  const mod = cfg.moderation;
  if (mod && mod.enabled === false) return null;
  const present = fields.filter((f) => f.text && f.text.trim());
  for (const f of present) {
    if (!checkText(f.text, mod).ok) return { field: f.field, category: "profanity", excerpt: f.text };
  }
  const g = guardrail();
  if (!g || !present.length) return null;
  const results = await Promise.all(present.map(async (f) => {
    try {
      const category = await g(f.text.slice(0, GUARDRAIL_MAX_CHARS), "INPUT");
      return category ? { field: f.field, category, excerpt: f.text } : null;
    } catch (e) {
      console.error(JSON.stringify({ msg: "guardrail_error", name: (e as Error).name, error: (e as Error).message }));
      return null;
    }
  }));
  return results.find(Boolean) || null;
}

/** Checks AI output; returns false if it should not be shown. Fails open. */
export async function outputAllowed(text: string): Promise<boolean> {
  if (!checkText(text).ok) return false;
  const g = guardrail();
  if (!g) return true;
  try { return !(await g(text.slice(0, GUARDRAIL_MAX_CHARS), "OUTPUT")); } catch { return true; }
}

export function moderationError(v: Violation, strikes: number, flagged: boolean, strikesToFlag: number): HttpError {
  const warn = flagged
    ? " Your account has been flagged for review."
    : ` (Strike ${strikes} of ${strikesToFlag}.)`;
  return new HttpError(422, MODERATION_MESSAGE + warn, "moderation", { field: v.field, strikes, flagged });
}
