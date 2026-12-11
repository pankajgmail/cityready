// Crawls dist/ (static files): every internal href/src must resolve to a file. Usage: node scripts/check-links.mjs
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const dist = join(dirname(fileURLToPath(import.meta.url)), "../dist");
const pages = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".html") && pages.push(p); } })(dist);

const external = [/^https?:/, /^mailto:/, /^tel:/, /^data:/, /^#/, /^javascript:/];
const outside = ["/app/", "/api/"]; // served by other origins
const bad = []; let checked = 0;
for (const page of pages) {
  const html = readFileSync(page, "utf8");
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    let u = m[1];
    if (external.some((r) => r.test(u))) continue;
    const [path, hash] = u.split("#");
    if (outside.some((o) => path.startsWith(o))) continue;
    checked++;
    const clean = path.split("?")[0];
    const target = join(dist, clean.endsWith("/") ? clean + "index.html" : clean);
    if (!existsSync(target)) { bad.push(`${page.replace(dist, "")}: ${u} -> missing`); continue; }
    if (hash) {
      const dest = readFileSync(target, "utf8");
      if (!new RegExp(`\\sid="${hash}"`).test(dest)) bad.push(`${page.replace(dist, "")}: ${u} -> missing anchor`);
    }
  }
  // sitemap/canonical sanity
  if (!/rel="canonical" href="https:\/\/cityready\.life\//.test(html)) bad.push(`${page.replace(dist, "")}: canonical missing`);
}
console.log(`pages: ${pages.length}, internal refs checked: ${checked}`);
if (bad.length) { console.error(bad.join("\n")); process.exit(1); } else console.log("no broken internal links/assets");
