import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://cityready.life",
  output: "static",
  trailingSlash: "always",
  build: { format: "directory", inlineStylesheets: "auto" },
  integrations: [sitemap()],
  vite: {
    // config/*.json lives two levels above this project
    server: { fs: { allow: ["../.."] } },
    build: { assetsInlineLimit: 0 }, // keep scripts external so a CSP can use script-src 'self'
  },
  devToolbar: { enabled: false },
});
