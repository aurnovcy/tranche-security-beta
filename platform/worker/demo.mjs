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
const NOTE = "Every company, supplier, host, and vulnerability ID is invented. Scores are as of December 3, 2026. This account is read-only.";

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
    headline: "Contoso's resilience is 49 against a target of 70, and recovery is the weakest pillar",
    standfirst: "Contoso is a fictional wealth manager. This view covers one company only: how fast it absorbs, contains, and recovers from a bad day, and the three moves that lift the score from 49 to 66.",
    steps: [
      { title: "Read the Resilience brief", text: "Four pillars, each measured in time: Velocity 71, Exposure 47, Recoverability 41, Durability 42. The disaster recovery site sits on the production network, which caps the score." },
      { title: "Open Runway", text: "15 systems already run without security updates, and 31 Windows Server 2016 systems lose them in 40 days, on January 12, 2027. Each row lists four ways to buy time." },
      { title: "Run the Breach drill", text: "From the SQL Server open to the internet, an intruder reaches 74 of 260 crown-jewel workloads on the network map, including the disaster recovery site. Choose another entry point to compare." },
      { title: "Check Services", text: "Each service has an outage tolerance. Trading tolerates 2 hours, but no restore test shows it could recover in that time." },
      { title: "Open Plan and targets", text: "Every move shows the exact score gain, the effort, and an owner. Evidence tabs (Third Party Risk, Quantum Safe, Compensating Controls, and 53 Connectors) sit one level down." },
      { title: "Switch to Tranche Security: Quantum", text: "A separate view for quantum readiness alone: an index of 25 against a target of 75, with 3 of 24 endpoints on hybrid ML-KEM and 18 exposed to harvest-now-decrypt-later. The Quantum CBOM is generated from the SBOM, lists 8 crypto libraries and 18 algorithms, and downloads as CycloneDX 1.6. Three moves reach 81." },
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
      { title: "Switch to Tranche Security: Quantum", text: "The fund's quantum readiness index is 32 against a target of 75, and all 4 companies are below it. Harbor Financial Services is least ready at 24, and jsonwebtoken is the quantum-vulnerable library in its SBOM. Each company's Quantum CBOM is generated from its SBOM." },
    ],
    note: NOTE,
  },
};
