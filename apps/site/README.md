# CityReady marketing site (cityready.life)

Static Astro site: home, `/request/`, `/privacy/`, `/terms/`, `/support/`, `/delete-account/`, `/partners/`, `404`.
Hand-written CSS (no framework), self-hosted fonts, no analytics, no third-party requests.

This project is **not** part of the root npm workspaces. Run npm only inside `apps/site`.

## Commands

```sh
cd apps/site
npm install          # first time only
npm run dev          # http://localhost:4321
npm run build        # generates icons + OG image, then astro build -> dist/
npm run preview      # serve dist/
npm run check        # astro check (TypeScript + Astro diagnostics)
npm run linkcheck    # after a build: verifies every internal href/src and #anchor in dist/
```

Stack: Astro 7, @astrojs/sitemap, sharp (asset generation only), TypeScript. Node 22+.

## Structure

```
public/                 static files copied as-is (fonts, favicons, og-image.png, robots.txt, site.webmanifest)
scripts/make-assets.mjs generates favicon-16/32, favicon.ico, apple-touch-icon, icon-192/512 and og-image.png
                        (1200x630) from ../../brand/cityready-icon.svg. Runs automatically in `npm run build`.
scripts/check-links.mjs link/asset checker for dist/
src/layouts/Base.astro  <head> (SEO, OG/Twitter, canonical, JSON-LD slot), nav, footer
src/components/         Nav, Footer, Hero (interactive phone), Icon (inline SVG), PageHero
src/pages/              index, request, privacy, terms, support, delete-account, partners, 404
src/scripts/            site.ts (menu + scroll reveal), hero.ts (phone demo)
src/lib/                config.ts (JSON imports), audit.ts (outcome + deadline logic, same rules as the app)
src/data/faq.ts         FAQ shared by home + support (also emitted as FAQPage JSON-LD)
src/styles/global.css   all styling (tokens, light/dark via prefers-color-scheme, reduced-motion)
```

## Content from config (stays in sync)

`src/lib/config.ts` imports, at build time:

- `../../config/app.json` (tagline, languages, jurisdictions list, privacy note, support email)
- `../../config/jurisdictions/us-ca-san-francisco.json` (audit outcomes and deadlines, health tests, tiers,
  checklist sections, resources, policy as-of, disclaimer)

The "SF rules at a glance" section, the live-jurisdiction list, the language chips, the hero phone demo
(outcome text and dates computed by `src/lib/audit.ts`) and footer disclaimer all read from those files.
Editing config and rebuilding updates the site. A few headline figures ($100K, $2M, $1M) and the example AI
conversation are hand-written copy in `src/pages/index.astro`; check them if thresholds change.
When more jurisdictions are added, the "live" list renders them automatically (`status === "live"`).

## Request page, sign-in and store links

`/request/` makes no API call. It explains the flow and links to the app route `https://cityready.life/app/request`
(sign-in required; `/request/?place=Name` is passed on as `?place=`), with a mailto fallback to the support email.
`/delete-account/` is the public deletion URL for Google Play and is linked from privacy, support and the footer.

Store badges ("Coming soon" until launch) are rendered by `src/components/StoreBadges.astro`. To switch them on, add
`links.appStore` and/or `links.playStore` to `config/app.json`; each badge becomes a link when its URL is present.

## Security / CSP notes

Scripts are bundled as external files in `/_astro/` (`assetsInlineLimit: 0`); CSS is external too.
Inline pieces, if a CSP is added at CloudFront:

- one inline script in `<head>` (adds the `js` class so scroll-reveal does not flash):
  `document.documentElement.classList.add("js");` -> `script-src 'sha256-WZRJfWvsnNCPcxzZwvyhovnZGqhZaC+8gPGPRbx6wTk='`
- `<script type="application/ld+json">` blocks are data, not executed (no CSP entry needed)
- `style="..."` attributes are used in places (e.g. `--d` reveal delays), so `style-src` needs `'unsafe-inline'`
  or refactor them to classes
- no inline event handlers; `connect-src 'self'` (the site makes no API calls); fonts/images are same-origin
  (`font-src 'self'`, `img-src 'self' data:`)

Suggested baseline: `default-src 'self'; script-src 'self' 'sha256-WZRJ...'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`.

## Fonts

Montserrat variable (latin + vietnamese subsets, SIL OFL) from the `@fontsource-variable/montserrat` npm
package, copied into `public/fonts/` and preloaded. The static `brand/montserrat-600/700/800.woff2` files
did not render in Chrome (fell back to the system font), so they are not used here.

## Deploy

`npm run build`, then upload `dist/` to the **root of the S3 bucket** behind CloudFront (directory-style URLs:
`/privacy/` maps to `privacy/index.html`, so the distribution needs a default-document rewrite for trailing-slash
paths, e.g. a CloudFront Function that appends `index.html`). Set the custom error response for 403/404 to `/404.html`.
`/app/*` (web app) and `/api/*` (API) are separate origins/behaviors and are intentionally **not** in this site.
Cache: `/_astro/*` and `/fonts/*` are fingerprinted/static (long max-age); HTML short.

## `/.well-known/` (later; nothing is shipped now)

<!--
Add these to public/.well-known/ when the apps are published:
  apple-app-site-association   (iOS universal links, served as application/json, no extension)
  assetlinks.json              (Android app links / digital asset links)
-->
