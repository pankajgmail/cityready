import type { Citation } from "@cityready/core";
import type { KnowledgeBase } from "./store";

// Ported from the Salesforce Apex agent. tokenize() must match scripts/build-kb.mjs.
const STOP = new Set(("a an and are as at be by can do does for from has have how i if in is it its may must not of on or our " +
  "should that the their them then there these this to us was we what when where which who will with within you your").split(" "));

export function tokenize(text: string): string[] {
  const out: string[] = [];
  for (let w of String(text || "").toLowerCase().split(/[^a-z0-9]+/)) {
    if (w.length <= 1 || STOP.has(w)) continue;
    if (w.length > 4 && w.endsWith("ies")) w = w.slice(0, -3) + "y";
    else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
    out.push(w);
  }
  return out;
}

/** BM25 (k1=1.2, b=0.75) over policy pages. Returns chunk indexes, best first. */
export function search(kb: KnowledgeBase, query: string, k: number, onlyDoc?: number): number[] {
  const n = kb.len.length;
  const scores = new Map<number, number>();
  for (const term of new Set(tokenize(query))) {
    const posting = kb.idx[term];
    if (!posting) continue;
    const entries = posting.split(",");
    const df = entries.length;
    const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
    for (const e of entries) {
      const [cs, tfs] = e.split(":");
      const c = Number(cs);
      if (onlyDoc !== undefined && kb.chunks[c].d !== onlyDoc) continue;
      const tf = Number(tfs);
      const s = (idf * tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * kb.len[c]) / kb.avgdl));
      scores.set(c, (scores.get(c) || 0) + s);
    }
  }
  return [...scores.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, k).map(([c]) => c);
}

export function sourcesBlock(kb: KnowledgeBase, hits: number[], pageChars: number): string {
  let out = "<sources>\n";
  hits.forEach((h, i) => {
    const c = kb.chunks[h];
    out += `[S${i + 1}] ${kb.docs[c.d].title}, page ${c.p}:\n${c.t.slice(0, pageChars)}\n\n`;
  });
  return out + "</sources>\n";
}

export function citations(kb: KnowledgeBase, text: string, hits: number[]): Citation[] {
  const out: Citation[] = [];
  hits.forEach((h, i) => {
    const tag = `S${i + 1}`;
    if (!new RegExp(`\\b${tag}\\b(?!\\d)`).test(text)) return;
    const c = kb.chunks[h];
    const d = kb.docs[c.d];
    out.push({ tag, title: d.title, page: c.p, url: `${d.url}#page=${c.p}` });
  });
  return out;
}
