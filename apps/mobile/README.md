# CityReady mobile app (iOS, Android, web)

Expo SDK 58 + Expo Router (typed routes), TypeScript strict, New Architecture. Part of the CityReady npm-workspaces monorepo; shares rules and API client with `@cityready/core`.

Everything jurisdiction-specific (questions, deadlines, health tests, checklist, resources, AI persona) comes from `config/jurisdictions/*.json`. The app bundles `config/app.json` and the San Francisco config so it **works fully offline**; it refreshes both from the API in the background and caches them in AsyncStorage. AI features show a friendly "unavailable" state when the API can't be reached.

## Run

```bash
npm install                      # from the repo root
cd apps/mobile
npx expo start                   # press i / a / w, or scan the QR code with Expo Go
```

`EXPO_PUBLIC_API_BASE` sets the API origin (default `https://cityready.life`; routes live under `/api/v1`).
Calendar, document picker and share features need a real device or simulator; the web build downloads an `.ics` file instead.

Useful scripts: `npm run typecheck`, `npm run icons` (regenerates `assets/*.png` from `brand/cityready-icon.svg` with `@resvg/resvg-js`), `node scripts/serve-web.mjs` (serves `dist/` under `/app/` for a local check).

## Build with EAS (App Store / Play Store)

You need an Expo account, an Apple Developer account and a Google Play Console account.

```bash
npm i -g eas-cli && eas login
cd apps/mobile
eas init                                  # links the project, writes extra.eas.projectId
eas build --profile preview --platform all        # internal test builds
eas build --profile production --platform all     # store builds (build numbers auto-increment)
eas submit --platform ios                 # needs App Store Connect app record
eas submit --platform android             # needs a Play service-account key; first upload is manual
```

Profiles are in `eas.json` (development / preview / production; all set `EXPO_PUBLIC_API_BASE`).
Bundle ID / package: `life.cityready.app`.

### Store listing checklist

- Privacy policy URL: https://cityready.life/privacy/
- Support URL: https://cityready.life/support/ (support email hello@cityready.life)
- App Privacy (Apple) / Data safety (Google): **no data collected, no tracking, no accounts**. The only data leaving the device is text the user chooses to send to CityReady AI (questions, pasted documents, drafting details, audit/health summary as context); it is not stored. Declare it as "processed, not retained" where the form allows.
- Encryption: `ITSAppUsesNonExemptEncryption=false` is set (HTTPS only).
- Permissions: calendar (to add deadlines; usage strings in `app.config.ts`). Android declares READ/WRITE_CALENDAR.
- Screenshots: 6.9" and 6.5" iPhone, 13" iPad (tablet is supported), and phone + 7"/10" tablet for Play.
- Content rating: no user-generated content, no ads. Add the "not legal advice / unofficial guide" disclaimer to the description.

## Web export (hosted at https://cityready.life/app/)

`app.config.ts` sets `web.output: "single"` and `experiments.baseUrl: "/app"`.

```bash
cd apps/mobile
npx expo export --platform web     # -> apps/mobile/dist (assets referenced under /app/)
```

Upload `dist/` to the site's `/app/` path and make unknown `/app/*` paths fall back to `/app/index.html` (single-page app).

## Layout

```
app/                 Expo Router routes: onboarding (modal) + (tabs)/ audit, health, checklist, ai, resources
src/components/      ui primitives, ProgressRing, Markdown (AI answers), ai/ Ask, Review, Draft panels
src/state/AppState   context: jurisdiction, answers, health, checklist, language (persisted per jurisdiction)
src/lib/             bundled config, api client, storage, calendar/ics/share/print helpers, chat hook
src/theme/           light + dark palettes from the CityReady brand
scripts/             icon generator, local web server
```
