// Offline profanity / slur check for free text. Runs on the device (instant feedback) and again on the
// server (authoritative). The server also runs a Bedrock Guardrail with broader, context-aware filters.
//
// Matching is per word, so "assessment", "Scunthorpe", "cocktail" and "Maricopa" are fine.
// Words are normalized first: lowercase, accents removed, common character swaps (sh1t, a$$),
// stretched letters (fuuuck), spaced or dotted letters (f u c k, f.u.c.k) and masked letters (f*ck).
// A trailing "*" on a term means "this word and anything that starts with it".
import type { ModerationConfig } from "./types";

// Kept deliberately to clear profanity and slurs. Words with legitimate uses in nonprofit work
// (e.g. "rape" in "rape crisis center", "sex", "drugs", "kill", "abuse") are left to the
// context-aware server-side guardrail instead.
const WORDS = [
  // English
  "fuck*", "fck", "fcking", "fuk*", "motherfuck*", "mofo", "shit*", "bullshit*", "horseshit*", "bitch*", "bastard*",
  "asshole*", "ass", "asses", "arse", "arsehole*", "jackass*", "dumbass*", "dick", "dicks", "dickhead*", "cock", "cocks",
  "cocksuck*", "cunt*", "pussy", "pussies", "prick", "pricks", "twat*", "wank*", "slut*", "whore*", "douche*",
  "retard", "retards", "retarded", "faggot*", "fag", "fags", "nigger*", "nigga*", "chink", "chinks", "spic", "spics",
  "kike", "kikes", "wetback*", "tranny", "trannies", "dyke", "dykes", "gook", "gooks", "beaner*", "coon", "coons",
  "raghead*", "towelhead*", "paki", "pakis", "porn", "porno*", "kys", "stfu", "wtf",
  // Spanish
  "puta", "putas", "puto", "putos", "pendejo*", "pendeja*", "cabron*", "chinga*", "chingada*", "verga", "mierda*",
  "culero*", "joto", "jotos", "marica", "maricon", "maricones", "gilipollas", "hijueputa", "hijoputa",
  // French
  "merde*", "putain*", "connard*", "connasse*", "salope*", "encule*", "batard*", "niquer", "nique",
  // Filipino / Tagalog
  "putangina*", "tangina*", "gago", "ulol", "tarantado*", "pakyu", "kupal", "pokpok", "hinayupak",
];
// Multi-word phrases (matched on whole normalized words).
const PHRASES = ["kill yourself", "go to hell", "son of a bitch", "dit me", "du ma", "dit con me"];
// Chinese has no spaces, so these are matched as substrings.
const CJK = ["他媽的", "他妈的", "幹你娘", "干你娘", "操你媽", "操你妈", "肏", "傻逼", "傻屄", "王八蛋", "婊子", "屌你", "賤人", "贱人"];

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "!": "i" };

export interface ModerationResult {
  ok: boolean;
  /** The words that matched, as typed (for highlighting). */
  matches: string[];
}

interface Term { word: string; prefix: boolean }
const parse = (t: string): Term => {
  const w = norm(t.replace(/\*$/, ""));
  return { word: w, prefix: t.endsWith("*") };
};

function norm(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
}
const collapse = (s: string) => s.replace(/(.)\1+/g, "$1");

/** Splits text into raw word tokens (keeping leet/mask characters inside words). */
function tokens(text: string): string[] {
  return norm(text).split(/[^a-z0-9@$!*]+/).map((t) => t.replace(/^[*!]+|[*!]+$/g, "")).filter(Boolean);
}

/** Joins runs of single letters ("f u c k" / "f.u.c.k") into one word. */
function joinSpelled(ts: string[]): string[] {
  const out: string[] = [];
  let run = "";
  for (const t of ts) {
    if (/^[a-z]$/.test(t)) { run += t; continue; }
    if (run.length >= 3) out.push(run);
    run = "";
  }
  if (run.length >= 3) out.push(run);
  return out;
}

function compile(cfg?: Partial<ModerationConfig>) {
  const allow = new Set((cfg?.allowTerms || []).map(norm));
  const terms = [...WORDS, ...(cfg?.extraTerms || [])].map(parse).filter((t) => t.word && !allow.has(t.word));
  return { terms, allow };
}
let compiled: { key: string; c: ReturnType<typeof compile> } | null = null;
function getCompiled(cfg?: Partial<ModerationConfig>) {
  const key = JSON.stringify([cfg?.extraTerms || [], cfg?.allowTerms || []]);
  if (!compiled || compiled.key !== key) compiled = { key, c: compile(cfg) };
  return compiled.c;
}

function hit(word: string, terms: Term[]): boolean {
  for (const t of terms) if (t.prefix ? word.startsWith(t.word) : word === t.word) return true;
  return false;
}

function wordMatches(raw: string, terms: Term[], allow: Set<string>): boolean {
  if (allow.has(raw)) return false;
  const hasLetter = /[a-z]/.test(raw);
  const plain = raw.replace(/[^a-z]/g, "");
  const leet = hasLetter ? raw.replace(/[013457@$!]/g, (c) => LEET[c]).replace(/[^a-z*]/g, "") : "";
  const candidates = new Set([plain, leet.replace(/\*/g, "")].filter(Boolean));
  for (const c of candidates) {
    if (allow.has(c)) continue;
    if (hit(c, terms)) return true;
    // Stretched letters: only when the word really had a run of 3+ (so "as" never matches "ass").
    if (/(.)\1\1/.test(c) && terms.some((t) => (t.prefix ? collapse(c).startsWith(collapse(t.word)) : collapse(c) === collapse(t.word)))) return true;
  }
  // Masked letters inside a word: f*ck, sh*t, f**k.
  if (hasLetter && /[a-z]\*+[a-z]?/.test(leet)) {
    const re = new RegExp("^" + leet.split(/\*+/).map((p) => p.replace(/[^a-z]/g, "")).join("[a-z]{1,3}") + "$");
    if (terms.some((t) => !t.prefix && t.word.length >= 4 && re.test(t.word)) || terms.some((t) => t.prefix && re.test(t.word))) return true;
  }
  return false;
}

/** Checks free text for profanity and slurs. Fast enough for 30,000-character documents. */
export function checkText(text: string | null | undefined, cfg?: Partial<ModerationConfig>): ModerationResult {
  if (!text || cfg?.enabled === false) return { ok: true, matches: [] };
  const { terms, allow } = getCompiled(cfg);
  const matches = new Set<string>();
  const ts = tokens(text);
  for (const t of ts) if (wordMatches(t, terms, allow)) matches.add(t);
  for (const w of joinSpelled(ts)) if (wordMatches(w, terms, allow)) matches.add(w);
  const words = " " + ts.map((t) => t.replace(/[^a-z]/g, "")).join(" ") + " ";
  for (const p of PHRASES) if (words.includes(` ${p} `)) matches.add(p);
  for (const c of CJK) if (text.includes(c)) matches.add(c);
  return { ok: matches.size === 0, matches: [...matches] };
}

/** The message shown when text is blocked. */
export const MODERATION_MESSAGE = "Please rephrase without profanity or offensive language. CityReady is a shared, respectful space.";
