// Builds the policy knowledge base (static resource SfnpPolicyKB) from the PDFs in salesforce/policies.
// One chunk per PDF page, so the agent can cite "policy, page N". Needs pdftotext (poppler).
// Usage: node salesforce/scripts/build-kb.mjs
// The tokenizer below must stay identical to SfnpComplianceAgent.tokenize() in Apex.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const pdfDir = join(here, "../policies");
const outFile = join(here, "../force-app/main/default/staticresources/SfnpPolicyKB.resource");

const DOCS = [
  { file: "audit-requirements-policy.pdf", title: "Audit Requirements Policy (Dec 2024)",
    url: "https://www.sfhsa.org/sites/default/files/media/document/2024-12/policy_audit_requirements_for_nonprofits_12.24.pdf" },
  { file: "corrective-action-policy.pdf", title: "Corrective Action Policy (Dec 2024)",
    url: "https://www.sf.gov/file/corrective-action-policy" },
  { file: "contract-monitoring-policy.pdf", title: "Contract Monitoring Standards Policy",
    url: "https://www.sf.gov/file/contract-monitoring-policy" },
  { file: "fy27-standard-monitoring-form.pdf", title: "FY26-27 Standard Monitoring Form",
    url: "https://media.api.sf.gov/documents/FY27_Standard_Monitoring_Form.pdf" }
];

const STOP = new Set(("a an and are as at be by can do does for from has have how i if in is it its may must not of on or our " +
  "should that the their them then there these this to us was we what when where which who will with within you your").split(" "));
export function tokenize(text) {
  return text.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w)).map((w) => {
    if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
    if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
    return w;
  });
}

const chunks = [];
DOCS.forEach((doc, d) => {
  const text = execFileSync("pdftotext", [join(pdfDir, doc.file), "-"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  text.split("\f").forEach((page, i) => {
    const t = page.replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
    if (t.length > 80) chunks.push({ d, p: i + 1, t });
  });
});

// Inverted index: term -> "chunk:tf,chunk:tf" (a flat string keeps Apex JSON parsing cheap).
const postings = {};
const len = chunks.map((c, i) => {
  const toks = tokenize(c.t);
  const tf = {};
  toks.forEach((w) => { tf[w] = (tf[w] || 0) + 1; });
  Object.entries(tf).forEach(([w, n]) => { (postings[w] ||= []).push(`${i}:${n}`); });
  return toks.length;
});
const idx = Object.fromEntries(Object.entries(postings).map(([w, list]) => [w, list.join(",")]));
const kb = {
  docs: DOCS.map(({ title, url }) => ({ title, url })),
  chunks,
  len,
  avgdl: len.reduce((a, b) => a + b, 0) / len.length,
  idx
};
writeFileSync(outFile, JSON.stringify(kb));
console.log(`KB: ${chunks.length} pages, ${Object.keys(idx).length} terms, ${(JSON.stringify(kb).length / 1024).toFixed(0)} KB -> ${outFile}`);
