# Privacy answers (must match `ios.privacyManifests` in app.config.ts and the website privacy policy)

## What the service stores

| Data | Where | Why | Retention |
| --- | --- | --- | --- |
| Email, name, sign-in provider, Cognito user ID | Cognito + users table | Account, abuse control | Until the user deletes the account |
| AI usage: counts, timestamps, jurisdiction, text length | Users/activity table | Fair-use limits, abuse control | Until the account is deleted |
| Moderation events: category and a short excerpt of blocked text | Activity table | Admin review of abuse | 90 days, or until the account is deleted |
| Questions, documents and drafts sent to the AI | Processed in memory by the AI service | Answering the request | **Not stored** |
| Audit answers, health numbers, checklist | Device only | App function | Never leaves the device (except text the user chooses to send to the AI as context) |

No advertising, no analytics SDKs, no tracking, no data sale. Tokens are kept in the device Keychain/Keystore (expo-secure-store).

## Apple: App Privacy ("nutrition label")

Data used to track you: **None**.

Data linked to you:
- **Contact Info > Email Address**: App Functionality
- **Contact Info > Name**: App Functionality
- **Identifiers > User ID**: App Functionality
- **User Content > Other User Content** (excerpts of text rejected by moderation): App Functionality
- **Usage Data > Product Interaction** (AI usage counts and timestamps): App Functionality

Not collected: location, contacts, photos, health, financial info, browsing history, diagnostics, advertising data.
Questions and documents sent to the AI are processed to produce an answer and not retained, so they are not declared as collected.

Account deletion: in app, Resources > Account > Delete my account (guideline 5.1.1(v)).
Sign in with Apple is offered alongside Google (guideline 4.8).

## Google Play: Data safety

- Collects data: **Yes**. Shares data: **No** (the AI provider and cloud host act as service providers processing data on our behalf; not "sharing").
- Data encrypted in transit: **Yes** (HTTPS). Users can request data deletion: **Yes**, in app and at https://cityready.life/support/ . Deletion URL: https://cityready.life/support/
- Data types collected:
  - Personal info > **Email address**, **Name**, **User IDs**. Purpose: App functionality, Account management. Required (not optional) when signing in.
  - App activity > **Other user-generated content** (only excerpts of text rejected by moderation). Purpose: App functionality, Fraud prevention/security.
  - App activity > **App interactions** (AI usage counts). Purpose: App functionality, Fraud prevention/security.
- Not collected: location, financial info, health, photos/files, contacts, device or other IDs, web history, audio, calendar contents (the calendar is only written to, on the device).
- Security practices: data encrypted in transit; deletion available; follows Play Families policy: not applicable (not child-directed).
