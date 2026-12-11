import { EMAIL } from "../lib/config";

export interface Faq { q: string; a: string }

export const faqs: Faq[] = [
  { q: "Is CityReady really free?", a: "Yes. CityReady is free for nonprofits: no subscription, no paywall, no ads. It is built as a public good, in the spirit of free, mission-driven tools like Checkr.org rather than a paid SaaS product." },
  { q: "Who is it for?", a: "Small and mid-size nonprofits that receive county or city funding, and the people who support them: executive directors, finance staff, bookkeepers, board treasurers, fiscal sponsors and CPA firms." },
  { q: "Which cities and counties are covered?", a: "San Francisco is live now. Each jurisdiction is added as configuration (its audit thresholds, deadlines, monitoring checklist and policy documents), so new places can be added without rebuilding the app. We are starting in the US and expanding to Canada. Tell us where you are on the Request your county page." },
  { q: "Is CityReady official or endorsed by the City?", a: "No. CityReady is an unofficial guide based on public policies. It is not endorsed by any government and is not legal, tax or accounting advice. Always confirm with your funder or your CPA before you rely on an answer." },
  { q: "Do I need to create an account?", a: "No. There are no accounts and no sign-in. The calculators and your checklist progress run and stay on your device." },
  { q: "What happens to the text I type into CityReady AI?", a: "It is sent to AWS (Amazon Bedrock) to generate the answer, and CityReady does not store it. Please avoid pasting personal data such as Social Security numbers, bank account numbers or client records. The full details are in the privacy policy." },
  { q: "How accurate are the rules?", a: "The rules come straight from published city policies (for San Francisco: the Controller's Dec 2024 policies and the FY 2026-27 Monitoring Form), and the app shows which version it reflects. Policies change, so check the source document for anything high-stakes. If you spot something wrong, email us and we will fix it." },
  { q: "Can CityReady AI write documents for me?", a: "It can draft a starting point for an audit extension request, a corrective action plan, the text for an Annual Economic Statement web page, or a cost allocation plan. Always review and edit drafts before you send them. You are responsible for what you submit." },
  { q: "Which languages are supported?", a: "English, Spanish, Chinese, Filipino, Vietnamese and French. CityReady AI answers in the language you use." },
  { q: `Who do I contact?`, a: `Email ${EMAIL}. We read everything, and reports of wrong or outdated rules get priority.` },
];
