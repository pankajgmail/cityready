/** Tiny parser for the AI's limited markdown: paragraphs, "- " bullets, **bold** and [S1] citation tags. */
export type Inline = { text: string; bold?: boolean; cite?: string };
export type Block = { type: "p"; parts: Inline[] } | { type: "ul"; items: Inline[][] };

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*(.+?)\*\*|\[(S\d+)\]/g;
  let last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ text: s.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ text: m[1], bold: true });
    else out.push({ text: m[2], cite: m[2] });
    last = re.lastIndex;
  }
  if (last < s.length) out.push({ text: s.slice(last) });
  return out;
}

export function parseMarkdown(text: string): Block[] {
  const blocks: Block[] = [];
  let list: Inline[][] | null = null;
  for (const line of String(text).split(/\n/)) {
    const t = line.trim();
    const b = t.match(/^[-*•]\s+(.*)/);
    if (b) { if (!list) { list = []; blocks.push({ type: "ul", items: list }); } list.push(parseInline(b[1])); continue; }
    list = null;
    if (t) blocks.push({ type: "p", parts: parseInline(t.replace(/^#+\s*/, "")) });
  }
  return blocks;
}
