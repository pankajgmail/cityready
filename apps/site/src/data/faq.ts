import { EMAIL } from "../lib/config";

export interface Faq { q: string; a: string }

export const supportFaqs: Faq[] = [
  { q: "Why do I need to sign in to use CityReady AI?", a: "Signing in, free with Google or Sign in with Apple, lets us keep the AI free for everyone: it prevents abuse and lets us enforce fair daily limits. It also lets us suspend accounts that misuse the service. We do not need a password and we do not sell your data. The audit check, health tests and checklist never require an account." },
  { q: "My message was blocked. Why?", a: "All text you send is checked for profanity, slurs, harassment and attempts to manipulate the AI, first on your device, then on our server and by an AWS Bedrock Guardrail. If your message was blocked, remove the flagged wording and try again. Each blocked message adds a strike, and after 3 strikes your account is flagged for review by an admin. If you think a message was blocked by mistake, email us with the approximate time and what you were trying to write." },
  { q: "My account was suspended. What can I do?", a: `Admins can suspend accounts that break the acceptable use rules in the terms. Email ${EMAIL} from the address on your account and tell us what happened. We will review it and reply.` },
  { q: "How do I delete my account?", a: `In the app, open Account and tap Delete account. You can also email ${EMAIL} from the address on your account. See the delete account page for what is removed.` },
];

export const faqs: Faq[] = [
  { q: "Is CityReady really free?", a: "Yes. CityReady is free for nonprofits: no subscription, no paywall, no ads. It is built as a public good, in the spirit of free, mission-driven tools like Checkr.org rather than a paid SaaS product." },
  { q: "Who is it for?", a: "Small and mid-size nonprofits that receive county or city funding, and the people who support them: executive directors, finance staff, bookkeepers, board treasurers, fiscal sponsors and CPA firms." },
  { q: "Which cities and counties are covered?", a: "San Francisco is live now. Each jurisdiction is added as configuration (its audit thresholds, deadlines, monitoring checklist and policy documents), so new places can be added without rebuilding the app. We are starting in the US and expanding to Canada. Tell us where you are on the Request your county page." },
  { q: "Is CityReady official or endorsed by the City?", a: "No. CityReady is an unofficial guide based on public policies. It is not endorsed by any government and is not legal, tax or accounting advice. Always confirm with your funder or your CPA before you rely on an answer." },
  { q: "Do I need to create an account?", a: "Not for the audit check, financial health tests or readiness checklist. Those work with no account and stay on your device. You sign in, free, with Google or Sign in with Apple only to use CityReady AI (Ask, Review and Draft) and to request your county." },
  { q: "What happens to the text I type into CityReady AI?", a: "It is sent to Amazon Bedrock (Anthropic Claude, running on AWS) to generate the answer, and CityReady does not store it. We keep only a record that you used the AI (type, jurisdiction and text length). Please avoid pasting personal data such as Social Security numbers, bank account numbers or client records. The full details are in the privacy policy." },
  { q: "How accurate are the rules?", a: "The rules come straight from published city policies (for San Francisco: the Controller's Dec 2024 policies and the FY 2026-27 Monitoring Form), and the app shows which version it reflects. Policies change, so check the source document for anything high-stakes. If you spot something wrong, email us and we will fix it." },
  { q: "Can CityReady AI write documents for me?", a: "It can draft a starting point for an audit extension request, a corrective action plan, the text for an Annual Economic Statement web page, or a cost allocation plan. Always review and edit drafts before you send them. You are responsible for what you submit." },
  { q: "Which languages are supported?", a: "English, Spanish, Chinese, Filipino, Vietnamese and French. CityReady AI answers in the language you use." },
  { q: `Who do I contact?`, a: `Email ${EMAIL}. We read everything, and reports of wrong or outdated rules get priority.` },
];
