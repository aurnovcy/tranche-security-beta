// Demo accounts. The emails and the shared password are fixed here on purpose: this is a school
// project that shows only invented companies, so the password is public and documented in the README.
// Setting a DEMO_PASSWORD secret overrides it. Demo accounts are read-only.

import { DEMO_COMPANIES } from "./demo-data.generated.mjs";

export const DEFAULT_DEMO_PASSWORD = "tranche-demo-2026";
// Signs demo session cookies when no SESSION_SECRET is set (demo-only mode, no KV). It is public like the
// password, so the Worker accepts a cookie signed with it only for the read-only demo roles.
export const DEMO_ONLY_SESSION_SECRET = "demo-only-session-key-not-a-secret-0123456789";

export const DEMO_AS_OF = "2026-11-29T00:00:00Z"; // fixed so certificate dates in the demo do not drift
const NOTE = "Every company, supplier, and vulnerability ID is invented. Scores are as of November 29, 2026. This account is read-only.";

export const DEMO_ACCOUNTS = {
  "demo-company@demo.tranche.example": { role: "demo-company", orgName: "Example portcos", companyIds: ["pc-001", "pc-002"] },
  "demo-pe@demo.tranche.example": { role: "demo-pe", orgName: "Fund III (demo)", companyIds: ["pc-001", "pc-002", "pc-003", "pc-004"] },
};

export function demoRecords(role) {
  const account = Object.values(DEMO_ACCOUNTS).find((a) => a.role === role);
  if (!account) return [];
  return account.companyIds.map((id) => DEMO_COMPANIES.find((c) => c.id === id)).filter(Boolean);
}

// Guidance shown right after a demo sign-in. The figures are checked against the engine in the tests.
export const GUIDANCE = {
  "demo-company": {
    kicker: "Demo · Portco view",
    headline: "Two fictional portcos show both ends of the scale: one rated high, one rated low",
    standfirst: "Acme Health scores 55 and Northwind Logistics scores 9. Use the portco selector to compare how one method ranks very different fix lists.",
    steps: [
      { title: "Read Acme Health's Brief", text: "The top fix, upgrading axios, lowers the score by 6.6 points. That is more than any other single change, and it is rated low effort." },
      { title: "Open Crypto readiness", text: "Two of three endpoints need remediation. The modernization program counts how many endpoints each step applies to, which sizes the work." },
      { title: "Open Dependencies", text: "Suppliers are tiered. Community maintainers is marked action needed because the request package is end-of-life and needs a successor." },
      { title: "Open Connectors", text: "Each source lists its setup steps and the secret names it needs. GitHub has working code. ServiceNow and the cloud providers are planned." },
    ],
    note: NOTE,
  },
  "demo-pe": {
    kicker: "Demo · Portfolio view",
    headline: "Three of four portcos depend on one supplier, and one upgrade closes a critical issue at two of them",
    standfirst: "OpenJS Foundation supplies express or lodash to 75% of this fund. The axios 0.21.1 issue sits at Acme Health and Lumen Retail, so one playbook covers both.",
    steps: [
      { title: "Read the ledger", text: "Acme Health rates high at 55. The other three portcos rate low, between 9 and 22. The fund average of 26 hides that spread." },
      { title: "Check supplier concentration", text: "Select OpenJS Foundation in the breach scenario to see which portcos and components a supplier incident would reach." },
      { title: "Check shared components", text: "axios 0.21.1 carries a critical vulnerability and sits at two portcos. Fixing it once retires the issue at both." },
      { title: "Open a dossier", text: "Select any portco in the ledger to see its ranked fixes, supplier options, and crypto readiness." },
    ],
    note: NOTE,
  },
};
