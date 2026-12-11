// Generates store screenshots from the web export (headless Chrome, device emulation, mocked API).
//   node scripts/serve-web.mjs 8099 &   (after `npx expo export --platform web`)
//   PUPPETEER_DIR=/tmp/cdp node scripts/store-screenshots.mjs
// iOS 6.9" = 1320x2868 (440x956 @3x). Play phone = 1080x1920 (360x640 @3x). Plus the 1024x500 Play feature graphic.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { open, sleep, CHROME } from "./web-harness.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../store/screenshots");
const SIZES = { ios: { width: 440, height: 956, dsf: 3 }, android: { width: 360, height: 640, dsf: 3 } };

const SHOTS = [
  { file: "01-onboarding", scenario: {}, state: null, path: "" },
  { file: "02-audit-result", scenario: {}, path: "audit", run: async (h) => { await h.p.evaluate(() => { const e = [...document.querySelectorAll("*")].find((x) => x.children.length === 0 && /^Audit required/.test(x.textContent || "")); e?.scrollIntoView({ block: "start" }); }); } },
  { file: "03-health", scenario: {}, path: "health", run: async (h) => { await h.click("Check"); await sleep(500); await h.p.evaluate(() => { const e = [...document.querySelectorAll("*")].find((x) => x.children.length === 0 && /tests? passed|passed/i.test(x.textContent || "")); e?.scrollIntoView({ block: "start" }); }); } },
  { file: "04-checklist", scenario: {}, path: "checklist", run: async (h) => { await h.click("Payroll"); await sleep(400); } },
  { file: "05-ask-ai", scenario: { signedIn: true }, path: "ai", run: async (h) => { await h.click("Ask: Do we need an audit?"); await sleep(1500); await h.scroll(0); } },
  { file: "06-resources", scenario: {}, path: "resources" },
];

const out = (os) => { const d = resolve(root, os); mkdirSync(d, { recursive: true }); return d; };
for (const [os, size] of Object.entries(SIZES)) {
  for (const s of SHOTS) {
    const h = await open(s.scenario, { ...size, path: s.path, ...("state" in s ? { state: s.state } : {}) });
    if (s.run) await s.run(h);
    await sleep(500);
    await h.shot(resolve(out(os), `${s.file}.png`));
    if (h.logs.length) console.warn("console errors in", os, s.file, h.logs);
    await h.close();
    console.log("wrote", os, s.file);
  }
}

// Play feature graphic 1024x500 (brand navy, icon, name, tagline).
const require = createRequire((process.env.PUPPETEER_DIR || "/tmp/cdp") + "/");
const puppeteer = require("puppeteer-core");
const icon = readFileSync(resolve(here, "../assets/icon.png")).toString("base64");
const font = readFileSync(resolve(here, "../../../node_modules/@expo-google-fonts/montserrat/800ExtraBold/Montserrat_800ExtraBold.ttf")).toString("base64");
const font4 = readFileSync(resolve(here, "../../../node_modules/@expo-google-fonts/montserrat/500Medium/Montserrat_500Medium.ttf")).toString("base64");
const html = `<html><style>
@font-face{font-family:M;font-weight:800;src:url(data:font/ttf;base64,${font})}
@font-face{font-family:M;font-weight:500;src:url(data:font/ttf;base64,${font4})}
body{margin:0;width:1024px;height:500px;background:linear-gradient(135deg,#16305c 0%,#0e2247 100%);display:flex;align-items:center;font-family:M;color:#fff;overflow:hidden}
.i{width:210px;height:210px;border-radius:48px;margin:0 56px 0 90px;box-shadow:0 12px 40px rgba(0,0,0,.35)}
h1{font-weight:800;font-size:76px;margin:0 0 14px;letter-spacing:-1px}
p{font-weight:500;font-size:30px;line-height:1.35;margin:0;color:#cfe0ff;max-width:560px}
b{color:#f2552c}
</style><body><img class="i" src="data:image/png;base64,${icon}"><div><h1>City<b>Ready</b></h1><p>Free audit, health and compliance help for nonprofits funded by local government.</p></div></body></html>`;
const b = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: `/tmp/cdp/fg-${Date.now()}`, args: ["--disable-gpu", "--no-sandbox"] });
const p = (await b.pages())[0];
await p.setViewport({ width: 1024, height: 500, deviceScaleFactor: 1 });
await p.setContent(html); await sleep(400);
await p.screenshot({ path: resolve(out("android"), "feature-graphic-1024x500.png") });
await b.close();
console.log("wrote feature graphic");
