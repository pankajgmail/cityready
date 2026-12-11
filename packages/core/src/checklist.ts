import type { ChecklistSection } from "./types";

export type ChecklistState = Record<string, boolean>;
export const itemKey = (sectionId: string, i: number) => `${sectionId}-${i}`;

export function checklistProgress(sections: ChecklistSection[], state: ChecklistState) {
  let total = 0, done = 0;
  const bySection = sections.map((s) => {
    const d = s.items.filter((_, i) => state[itemKey(s.id, i)]).length;
    total += s.items.length; done += d;
    return { id: s.id, done: d, total: s.items.length, complete: d === s.items.length };
  });
  const percent = total ? Math.round((done / total) * 100) : 0;
  const mood = percent === 100 ? "Monitoring-ready!" : percent >= 67 ? "Almost there" : percent >= 34 ? "Making progress" : "Getting started";
  return { total, done, percent, mood, bySection };
}

export function checklistGaps(sections: ChecklistSection[], state: ChecklistState) {
  return sections
    .map((section) => ({ section, missing: section.items.filter((_, i) => !state[itemKey(section.id, i)]) }))
    .filter((g) => g.missing.length);
}
