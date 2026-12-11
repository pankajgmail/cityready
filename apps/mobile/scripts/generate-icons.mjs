// Generates app icons from ../../brand/cityready-icon.svg using @resvg/resvg-js.
// Usage: npm run icons -w @cityready/mobile
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const here = dirname(fileURLToPath(import.meta.url));
const svg = readFileSync(resolve(here, "../../../brand/cityready-icon.svg"), "utf8");
const out = resolve(here, "../assets");
mkdirSync(out, { recursive: true });

const NAVY = "#16305c";
// The shield artwork is the <g> group; the first <rect> is the rounded background.
const group = svg.slice(svg.indexOf("<g "), svg.lastIndexOf("</svg>"));
const wrap = (inner, size = 100) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${inner}</svg>`;
// Scale artwork about the centre so it fits inside the Android adaptive-icon safe zone.
const scaled = (k) => `<g transform="translate(50 50) scale(${k}) translate(-50 -50)">${group}</g>`;

const render = (s, px, file) => {
  const png = new Resvg(s, { fitTo: { mode: "width", value: px } }).render().asPng();
  writeFileSync(resolve(out, file), png);
  console.log("wrote", file, px + "px");
};

// iOS / store icon: full-bleed square (the OS applies the rounded mask), no transparency.
render(wrap(`<rect width="100" height="100" fill="${NAVY}"/>${group}`), 1024, "icon.png");
// Android adaptive icon foreground (transparent), background colour is set in app.config.ts.
render(wrap(scaled(0.74)), 1024, "adaptive-icon.png");
// Splash logo (transparent, the splash background is navy).
render(wrap(scaled(0.9)), 1024, "splash-icon.png");
// Web favicon.
render(wrap(`<rect width="100" height="100" rx="22" fill="${NAVY}"/>${group}`), 96, "favicon.png");
// Android 13+ themed icon: alpha-only silhouette (the OS tints it). The shield is solid and the
// building/checkmark details are knocked out of it with a mask.
const shieldEnd = group.indexOf("</path>") + "</path>".length;
const shield = group.slice(group.indexOf("<path"), shieldEnd);
const detailsSrc = group.slice(shieldEnd, group.lastIndexOf("</g>"));
const knock = detailsSrc.replace(/fill="(?!none)[^"]*"/g, 'fill="#000"').replace(/stroke="[^"]*"/g, 'stroke="#000"');
const mono = `<defs><mask id="k" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect width="100" height="100" fill="#fff"/><g>${knock}</g></mask></defs>` +
  `<g transform="translate(50 50) scale(0.74) translate(-50 -50)"><g transform="translate(9 9) scale(.82)" mask="url(#k)">${shield.replace(/fill="[^"]*"/, 'fill="#000"').replace(/stroke="[^"]*"/, 'stroke="#000"')}</g></g>`;
render(wrap(mono), 1024, "monochrome-icon.png");
