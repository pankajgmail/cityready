// Generates favicons, touch icons and the Open Graph image from the brand icon.
// Runs before every build (npm run build). Output goes to public/ (committed or regenerated, both fine).
import sharp from "sharp";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pub = join(root, "public");
mkdirSync(pub, { recursive: true });
const iconSvg = readFileSync(join(root, "../../brand/cityready-icon.svg"));

const png = (size, name) => sharp(iconSvg, { density: 384 }).resize(size, size).png({ compressionLevel: 9 }).toFile(join(pub, name));
await Promise.all([png(16, "favicon-16.png"), png(32, "favicon-32.png"), png(180, "apple-touch-icon.png"), png(192, "icon-192.png"), png(512, "icon-512.png")]);

// favicon.ico (PNG-in-ICO, 32x32)
const ico32 = await sharp(iconSvg, { density: 384 }).resize(32, 32).png().toBuffer();
const hdr = Buffer.alloc(22);
hdr.writeUInt16LE(0, 0); hdr.writeUInt16LE(1, 2); hdr.writeUInt16LE(1, 4);
hdr.writeUInt8(32, 6); hdr.writeUInt8(32, 7); hdr.writeUInt16LE(1, 10); hdr.writeUInt16LE(32, 12);
hdr.writeUInt32LE(ico32.length, 14); hdr.writeUInt32LE(22, 18);
writeFileSync(join(pub, "favicon.ico"), Buffer.concat([hdr, ico32]));

// Open Graph / Twitter card image, 1200x630
const iconB64 = (await sharp(iconSvg, { density: 384 }).resize(220, 220).png().toBuffer()).toString("base64");
const font = "Montserrat, Helvetica Neue, Helvetica, Arial, sans-serif";
const og = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0e2247"/><stop offset="1" stop-color="#16305c"/></linearGradient>
<radialGradient id="o" cx="1" cy="0" r="0.8"><stop offset="0" stop-color="#f2552c" stop-opacity="0.55"/><stop offset="1" stop-color="#f2552c" stop-opacity="0"/></radialGradient>
<radialGradient id="g" cx="0.9" cy="1" r="0.7"><stop offset="0" stop-color="#4cc77a" stop-opacity="0.45"/><stop offset="1" stop-color="#4cc77a" stop-opacity="0"/></radialGradient>
</defs>
<rect width="1200" height="630" fill="url(#bg)"/><rect width="1200" height="630" fill="url(#o)"/><rect width="1200" height="630" fill="url(#g)"/>
<image x="80" y="80" width="120" height="120" xlink:href="data:image/png;base64,${iconB64}"/>
<text x="220" y="158" font-family="${font}" font-size="54" font-weight="800" fill="#ffffff">City<tspan fill="#4cc77a">Ready</tspan></text>
<text x="80" y="326" font-family="${font}" font-size="68" font-weight="800" fill="#ffffff">Know your audit deadline.</text>
<text x="80" y="406" font-family="${font}" font-size="68" font-weight="800" fill="#ffffff">Be ready for monitoring.</text>
<text x="80" y="480" font-family="${font}" font-size="30" fill="#c9d6ea">Free compliance help for nonprofits funded by local government.</text>
<rect x="80" y="528" rx="26" width="300" height="52" fill="#ffffff" fill-opacity="0.12"/>
<text x="106" y="563" font-family="${font}" font-size="26" font-weight="700" fill="#ffffff">cityready.life</text>
<text x="1120" y="563" text-anchor="end" font-family="${font}" font-size="24" fill="#c9d6ea">Free · US &amp; Canada · No account</text>
</svg>`;
await sharp(Buffer.from(og)).png({ compressionLevel: 9 }).toFile(join(pub, "og-image.png"));
console.log("assets generated");
