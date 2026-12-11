// Serves the web export under /app/ (like https://cityready.life/app/) with SPA fallback.
// Usage: node scripts/serve-web.mjs [port]
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "../dist");
const port = Number(process.argv[2] || 8099);
const types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".ico": "image/x-icon", ".ttf": "font/ttf", ".css": "text/css" };

createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (!url.pathname.startsWith("/app")) { res.writeHead(302, { location: "/app/" }); return res.end(); }
  const rel = normalize(decodeURIComponent(url.pathname.slice(4))).replace(/^(\.\.[/\\])+/, "");
  let file = join(root, rel);
  try {
    const data = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch {
    const data = await readFile(join(root, "index.html"));
    res.writeHead(200, { "content-type": "text/html" });
    res.end(data);
  }
}).listen(port, () => console.log(`http://localhost:${port}/app/`));
