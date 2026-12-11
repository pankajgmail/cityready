import { test } from "node:test";
import assert from "node:assert/strict";
import { checkText } from "../src/moderation.ts";

const blocked = (s: string) => assert.equal(checkText(s).ok, false, `should block: ${s}`);
const allowed = (s: string) => assert.equal(checkText(s).ok, true, `should allow: ${s}`);

test("blocks common profanity and evasions", () => {
  for (const s of ["this is bullshit", "WTF is this", "F*ck the deadline", "sh1t", "fuuuuck", "f u c k this",
    "f.u.c.k", "a$$hole", "what a b!tch", "puta madre", "putain de merde", "Tangina mo", "他媽的", "you should kill yourself"]) blocked(s);
});

test("allows normal compliance language (no Scunthorpe problem)", () => {
  for (const s of [
    "Our assessment found the class action settled.", "We passed the audit as expected.",
    "Maricopa County and Scunthorpe both have rules.", "Cocktail fundraiser on Dickens Street.",
    "Rape crisis center serving survivors of sexual assault and drug abuse.",
    "Working capital ratio is 1.4; cash covers 45 days.", "Assets: $1,250,000. Net assets increased 5%.",
    "**Bold** markdown and * bullets * are fine.", "con el informe anual", "Du marché local", "Các tổ chức phi lợi nhuận",
    "Shiitake mushrooms", "Essex and Middlesex counties", "I'm passing the class", "mass assess grass",
  ]) allowed(s);
});

test("config can extend and override", () => {
  assert.equal(checkText("darnit", { extraTerms: ["darn*"] }).ok, false);
  assert.equal(checkText("what the wtf", { allowTerms: ["wtf"] }).ok, true);
  assert.equal(checkText("bullshit", { enabled: false }).ok, true);
});

test("reports matches", () => {
  assert.deepEqual(checkText("total bullshit, really").matches, ["bullshit"]);
});

test("handles a long document quickly", () => {
  const doc = "Statement of Financial Position. Total assets 1,234,567. ".repeat(600);
  const t = Date.now();
  assert.equal(checkText(doc).ok, true);
  assert.ok(Date.now() - t < 200);
});
