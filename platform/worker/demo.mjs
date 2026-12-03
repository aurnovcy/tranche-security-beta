// Demo accounts. The emails and passwords are fixed here on purpose: this is a school project that shows
// only invented companies, so the passwords are public and documented in the README.
// Setting a DEMO_PASSWORD secret overrides both. Demo accounts are read-only.
//
// The two demos show different data on purpose:
//   Company view  Contoso, one standalone wealth manager (risk-engine/demo-company/contoso). No portfolio.
//   PE view       Fund III, four portcos (risk-engine/fixtures). Contoso is not one of them.

import { DEMO_COMPANIES } from "./demo-data.generated.mjs";

export const DEFAULT_DEMO_PASSWORD = "tranche-demo-2026"; // the private equity demo
export const CONTOSO_DEMO_PASSWORD = "demo2026"; // the Contoso company demo
// Signs demo session cookies when no SESSION_SECRET is set (demo-only mode, no KV). It is public like the
// passwords, so the Worker accepts a cookie signed with it only for the read-only demo roles.
export const DEMO_ONLY_SESSION_SECRET = "demo-only-session-key-not-a-secret-0123456789";

export const DEMO_AS_OF = "2026-12-03T00:00:00Z"; // fixed so certificate and support dates in the demo do not drift
const NOTE = "Every company, supplier, host, and vulnerability ID is invented. Scores are as of November 29, 2026. This account is read-only.";

export const DEMO_ACCOUNTS = {
  "info@contoso.com": { role: "demo-company", orgName: "Contoso", password: CONTOSO_DEMO_PASSWORD, companyIds: ["co-contoso"] },
  "demo-pe@demo.tranche.example": { role: "demo-pe", orgName: "Fund III (demo)", password: DEFAULT_DEMO_PASSWORD, companyIds: ["pc-001", "pc-002", "pc-003", "pc-004"] },
};

/** The password a demo account accepts. A DEMO_PASSWORD secret replaces the public defaults. */
export function demoPassword(email, env = {}) {
  const account = DEMO_ACCOUNTS[email];
  if (!account) return null;
  return env.DEMO_PASSWORD || account.password;
}

export function demoRecords(role) {
  const account = Object.values(DEMO_ACCOUNTS).find((a) => a.role === role);
  if (!account) return [];
  return account.companyIds.map((id) => DEMO_COMPANIES.find((c) => c.id === id)).filter(Boolean);
}

// Guidance shown right after a demo sign-in. The figures are checked against the engine in the tests.
export const GUIDANCE = {
  "demo-company": {
    kicker: "Demo · Company view",
    headline: "Contoso scores 67, and 18 of its 24 endpoints carry client data that outlives classical encryption",
    standfirst: "Contoso is a fictional wealth manager. This view covers one company only: its fixes, its suppliers, its post-quantum plan, and the controls that limit a breach.",
    steps: [
      { title: "Read the Brief", text: "Upgrading node-forge lowers the score by 10.7 points, more than any other single fix, and it is rated low effort." },
      { title: "Open Quantum Safe", text: "3 of 24 endpoints already use hybrid ML-KEM key exchange. 13 run TLS 1.2 or older and must upgrade before they can. The timeline places each one in a migration wave." },
      { title: "Open Third Party Risk", text: "SheetJS and Community maintainers are marked action needed: xlsx has no published fix and node-uuid is end-of-life." },
      { title: "Open Compensating Controls", text: "SQL Server faces the internet, the disaster recovery site is not isolated, and 31 Windows Server 2016 systems leave support on January 12, 2027." },
      { title: "Open Connectors", text: "41 sources, grouped by what they feed. CrowdStrike, Palo Alto Networks, Illumio, and VMware vCenter supply the controls inventory." },
    ],
    note: NOTE,
  },
  "demo-pe": {
    kicker: "Demo · Portfolio view",
    headline: "Three of four portcos depend on one supplier, and three run Windows Server 2016 as it leaves support",
    standfirst: "OpenJS Foundation supplies express or lodash to 75% of this fund. Windows Server 2016 reaches end of support on January 12, 2027 at Acme Health, Harbor Financial Services, and Northwind Logistics, so one migration program covers 46 servers.",
    steps: [
      { title: "Read the ledger", text: "Acme Health rates high at 56. The other three portcos score between 12 and 26. The fund average of 29 hides that spread." },
      { title: "Compare risk with network exposure", text: "Harbor Financial Services scores 21 on risk but 51 on network exposure: core banking is a flat network and its backup vault is reachable from production." },
      { title: "Check supplier concentration", text: "Select OpenJS Foundation in the breach scenario to see which portcos and components a supplier incident would reach." },
      { title: "Check Quantum Safe across the fund", text: "5 of 22 endpoints use hybrid ML-KEM key exchange. 17 carry data that must stay confidential past 2030." },
      { title: "Open a dossier", text: "Select any portco in the ledger to see its ranked fixes, third-party risk, Quantum Safe plan, and compensating controls." },
    ],
    note: NOTE,
  },
};
