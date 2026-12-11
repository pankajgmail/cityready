// Hero phone demo: the same outcome + deadline rules as the app, from config/*.json.
import { outcomeFor, deadlinesFor, DEFAULT_ANSWERS, EXAMPLE_FY_END } from "../lib/audit";

const root = document.querySelector<HTMLElement>("[data-demo]");
if (root) {
  const answers = { ...DEFAULT_ANSWERS };
  const res = root.querySelector<HTMLElement>("[data-res]")!;
  const title = root.querySelector<HTMLElement>("[data-title]")!;
  const text = root.querySelector<HTMLElement>("[data-text]")!;
  const tl = root.querySelector<HTMLElement>("[data-tl]")!;

  const render = () => {
    const o = outcomeFor(answers);
    res.dataset.level = o.level;
    title.textContent = o.status;
    text.textContent = o.text;
    tl.replaceChildren();
    for (const d of deadlinesFor(o.level, o.kind ?? "", EXAMPLE_FY_END)) {
      const li = document.createElement("li");
      if (d.key) li.className = "key";
      const s = document.createElement("span");
      s.textContent = d.label.replace(/ \(attach.*\)$/, "");
      const b = document.createElement("b");
      b.textContent = d.date;
      li.append(s, b);
      tl.append(li);
    }
  };

  root.querySelectorAll<HTMLElement>(".seg").forEach((seg) => {
    seg.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-v]");
      if (!btn) return;
      answers[seg.dataset.q!] = btn.dataset.v!;
      seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      render();
    });
  });
}
