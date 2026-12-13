# Store listing copy

Bundle ID / package: `life.cityready.app`. Privacy: https://cityready.life/privacy/ . Support: https://cityready.life/support/ (cityready.help@gmail.com). Marketing: https://cityready.life

## Apple App Store

- **Name:** CityReady
- **Subtitle (30):** Nonprofit audit & compliance  (28)
- **Promotional text (170):** Find out in two minutes whether your nonprofit needs an audit, see your deadlines, check your financial health and get plain-language answers about your funder's rules.
- **Keywords (100):** nonprofit,audit,compliance,grant,funder,city,county,monitoring,checklist,deadline,financial,health
  (98 characters; do not repeat the app name or subtitle words.)
- **Category:** Primary Business. Secondary Reference.
- **Support URL:** https://cityready.life/support/ . **Marketing URL:** https://cityready.life . **Privacy Policy URL:** https://cityready.life/privacy/
- **Copyright:** 2026 CityReady
- **Description (limit 4000):**

> CityReady helps nonprofits that receive city or county funding stay compliant, without needing a finance degree.
>
> Today it covers San Francisco's Nonprofit Monitoring and Capacity Building Program, with more places added based on demand.
>
> AUDIT: Answer a few questions to learn whether your organization needs an audit, a review or neither, whether you need an Annual Economic Statement, and the exact dates that apply to your fiscal year. Add the deadlines to your calendar with a reminder two weeks ahead, or share them as a calendar file.
>
> FINANCIAL HEALTH: Enter a few numbers from your statements and see in seconds whether you pass the funder's financial tests: current ratio, days of cash, net assets and more. Everything is calculated on your device.
>
> CHECKLIST: A step-by-step compliance checklist with the proof your funder expects for each item and a progress ring that shows where you are. Share it as a PDF or text.
>
> ASK CITYREADY AI (free account): Ask plain-language questions and get answers with links to the exact page of the official policy. Paste a policy or report and get it reviewed against your funder's standards. Draft board letters, corrective-action plans and more. Answers are available in English, Spanish, Chinese, Filipino, Vietnamese and French.
>
> RESOURCES: Official forms, policies and agency contacts in one place.
>
> PRIVATE BY DESIGN
> - The audit, health check and checklist work offline with no account, and your answers stay on your device.
> - No ads. No tracking. No analytics.
> - Signing in (Google or Apple) is needed only for the AI features and county requests. We store your email, name and how often you use the AI, never your questions or documents.
> - You can delete your account in the app at any time.
>
> CityReady is an unofficial guide based on public policies. It is not legal, tax or accounting advice and is not endorsed by any government agency. Always confirm requirements with your funder.

- **What's New (1.0.0):** First release: audit & deadlines, financial health check, compliance checklist, AI help, and San Francisco policies.

## Google Play

- **App name (30):** CityReady
- **Short description (80):** Nonprofit audit, deadlines and compliance help for city-funded groups. (70)
- **Full description (4000):** Use the App Store description above (Play allows the same text; "App Store" wording is not used in it).
- **Category:** Business. **Tags:** Nonprofit, Finance, Productivity.
- **Contact:** cityready.help@gmail.com, https://cityready.life, privacy policy https://cityready.life/privacy/
- **Release notes (500):** First release: audit & deadline finder, financial health check, compliance checklist, AI help with sources, San Francisco policies. Works offline; account only needed for AI.

## Graphics

- iOS screenshots: `screenshots/ios/*.png` (1320 x 2868, iPhone 6.9"). App Store scales these for smaller iPhones. The app is iPhone-only in v1 (`supportsTablet: false`), so no iPad screenshots are needed.
- Play phone screenshots: `screenshots/android/0*.png` (1080 x 1920). Feature graphic: `screenshots/android/feature-graphic-1024x500.png`. App icon: `assets/icon.png` (1024, App Store) and Play's 512 icon (export `assets/icon.png` resized to 512).
- Regenerate: `npx expo export --platform web && node scripts/serve-web.mjs 8099 & PUPPETEER_DIR=<dir with puppeteer-core> node scripts/store-screenshots.mjs`. The AI screenshot uses a mocked answer (see `scripts/web-harness.mjs`); replace it with a real capture if you prefer.
