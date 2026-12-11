# CityReady

Free compliance help for nonprofits funded by local government in the US and Canada. It covers audit deadlines, fiscal-monitoring health tests, a monitoring-readiness checklist, and an AI assistant grounded in each jurisdiction's own policy documents. San Francisco is the first jurisdiction; more are added through configuration only.

- **Website:** https://cityready.life
- **Web app:** https://cityready.life/app/
- **iOS / Android:** Expo (React Native) app in `apps/mobile`

## Repository layout

| Path | What |
| --- | --- |
| `config/` | **All app configuration.** `app.json` (global: languages, AI model and limits, quotas, links) and `jurisdictions/<id>.json` (rules, deadlines, checklist, review standards, AI persona), plus `kb-<id>.json` (policy search index). |
| `packages/core` | `@cityready/core`: the deterministic rules engine (audit deadlines, health tests, checklist), shared types and API client. Used by app, backend and site. |
| `backend` | AWS Lambda API: config delivery, AI ask/review/draft on Amazon Bedrock (Claude Haiku 4.5) with BM25 retrieval and citations, county requests. |
| `apps/mobile` | Expo app for iOS, Android and the web build served at `/app/`. |
| `apps/site` | Astro marketing website served at `/`. |
| `infra` | CloudFormation template and deploy scripts (AWS `us-east-2`; certificate in `us-east-1`). |
| `brand` | Logo, icon, fonts, source policy PDFs. |

## Architecture

```
          cityready.life (Route 53)
                    │
              CloudFront ── /            → S3: website (Astro)
                    │     ── /app/*       → S3: web app (Expo web)
                    │     ── /api/*       → API Gateway (HTTP) → Lambda
                    │                                   ├─ DynamoDB: config, quotas, requests
iOS / Android app ──┘                                   ├─ S3: policy knowledge bases
                                                        └─ Bedrock: Claude Haiku 4.5
```

Nothing personal is stored. AI requests aren't logged. Per-IP and global daily quotas, plus API throttling, keep it free to run.

## Develop

```bash
npm install
npm test                 # core rules + backend unit tests
npm run typecheck
npm run validate:config  # run after editing config/
```

App: `cd apps/mobile && npx expo start`. Site: `cd apps/site && npm install && npm run dev`.

## Change configuration (no app release needed)

1. Edit `config/app.json` or `config/jurisdictions/<id>.json`.
2. `npm run validate:config`
3. `AWS_PROFILE=cityready infra/deploy.sh config`. Changes are live in about 6 minutes, because of the API cache plus the CloudFront cache.

**To add a jurisdiction:** add it to `app.json` → `jurisdictions` (status `planned` hides it). Then create `config/jurisdictions/<id>.json`. To build its knowledge base, use `infra/build-kb.reference.mjs` and save the result as `config/kb-<id>.json`.

## Deploy

```bash
export AWS_PROFILE=cityready
infra/deploy.sh            # stack + config + website + web app
infra/deploy.sh site       # just the website and web app
infra/domain.sh status     # DNS / certificate status
```

Before the first use of a custom domain, run `infra/domain.sh setup` and set the printed nameservers at the registrar. Once the certificate is issued, run `infra/deploy.sh stack && infra/domain.sh alias`.

Mobile builds and store submission: see `apps/mobile/README.md` (EAS Build / Submit).

## License

MIT. The policy content in `config/` and `brand/policies/` comes from public documents of the respective governments.
