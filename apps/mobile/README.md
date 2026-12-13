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
### Sign-in and AI

Sign-in (Google and Sign in with Apple through Amazon Cognito managed login, authorization code + PKCE) is needed only for the AI tab and the county request form. Settings come from `auth` in `GET /api/v1/config` (`domain`, `clientId`, `providers`, `redirectUris`). For local development before the backend publishes them, set `EXPO_PUBLIC_AUTH_DOMAIN` and `EXPO_PUBLIC_AUTH_CLIENT_ID`. Without either, the app shows "Sign-in is coming soon" and keeps AI off.

- Redirect URIs to register in the Cognito app client: `cityready://auth` (native), `https://cityready.life/app/auth` (web). Sign-out URLs: `cityready://signout`, `https://cityready.life/app/`. For web dev on localhost add `http://localhost:8081/app/auth`.
- Tokens are kept in expo-secure-store (Keychain/Keystore) on native and localStorage on web. The ID token is refreshed 2 minutes before it expires; refresh tokens rotate.
- Account screen (Resources > Account): sign out and **Delete account**. Admins (`me.isAdmin`) also get the admin dashboard at `/app/admin` (stats, users, block/unblock, strikes, admin role).
- Free text is checked for profanity with `checkText` from `@cityready/core` (live and before sending); the server re-checks and returns 422 `moderation` with strike counts. A 403 `blocked` shows the "Account suspended" screen.

Calendar, document picker and share features need a real device or simulator; the web build downloads an `.ics` file instead.

Useful scripts: `npm run typecheck`, `node scripts/verify-web.mjs` (headless-Chrome checks of the web export against a mocked API; needs puppeteer-core via `PUPPETEER_DIR`), `node scripts/store-screenshots.mjs`, `npm run icons` (regenerates `assets/*.png` from `brand/cityready-icon.svg` with `@resvg/resvg-js`), `node scripts/serve-web.mjs` (serves `dist/` under `/app/` for a local check).

## Build with EAS (App Store / Play Store)

You need an Expo account, an Apple Developer account and a Google Play Console account.

```bash
npm i -g eas-cli && eas login
cd apps/mobile
eas init                                  # links the project, writes extra.eas.projectId
eas build --profile preview --platform all        # internal test builds
eas build --profile production --platform all     # store builds (build numbers auto-increment)
eas submit --platform ios                 # set submit.production.ios.ascAppId in eas.json first
eas submit --platform android             # put the Play service-account key at secrets/play-service-account.json (gitignored); first upload must be manual
```

Profiles are in `eas.json` (development / preview / production; all set `EXPO_PUBLIC_API_BASE`).
Bundle ID / package: `life.cityready.app`.

### Store listing checklist

- Privacy policy URL: https://cityready.life/privacy/
- Support URL: https://cityready.life/support/ (support email cityready.help@gmail.com)
- App Privacy (Apple) / Data safety (Google): email, name, user ID, AI usage counts and moderation excerpts, no tracking. See `store/APP_PRIVACY.md`. AI text is processed, not stored.
- Encryption: `ITSAppUsesNonExemptEncryption=false` is set (HTTPS only).
- Permissions: calendar (to add deadlines; usage strings in `app.config.ts`). Android declares READ/WRITE_CALENDAR.
- Listing copy, privacy/data-safety answers, age rating and review notes are in `store/`; screenshots (iPhone 6.9" 1320x2868, Play phone 1080x1920, feature graphic) are in `store/screenshots/`. v1 is iPhone-only (`supportsTablet: false`), so no iPad screenshots are needed.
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
