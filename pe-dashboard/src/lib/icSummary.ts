// Investment committee one-pager: the few facts an IC needs about cyber risk across the fund,
// written as sentences and short ranked lists. Pure function so the wording is testable.
import type { Portfolio } from "../types";
import type { FleetReadiness } from "./engineView";
import { averageRisk, countBySeverity, countCritical, riskBand, sharedVulnerabilities, vendorConcentration } from "./crossPortfolio";
import type { SharedVulnerability, VendorConcentration } from "./crossPortfolio";

export const CONCENTRATION_THRESHOLD = 0.5;
const TOP = 5;

export interface LedgerLine {
  id: string;
  name: string;
  sector: string;
  riskScore: number;
  band: string;
  critical: number;
  high: number;
  topFinding: string | null;
}

export interface IcSummary {
  fund: string;
  asOf: string; // YYYY-MM-DD
  headline: string;
  standfirst: string;
  kpis: { label: string; value: string; note: string }[];
  concentrations: VendorConcentration[];
  sharedVulns: SharedVulnerability[];
  ledger: LedgerLine[];
  asks: string[]; // recommended decisions for the committee
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

export function icSummary(p: Portfolio, fleet?: FleetReadiness | null): IcSummary {
  const n = p.companies.length;
  const avg = averageRisk(p);
  const vendors = vendorConcentration(p);
  const shared = sharedVulnerabilities(p);
  const critical = countCritical(p);
  const highBand = p.companies.filter((c) => riskBand(c.riskScore) === "High");
  const top = vendors[0];
  const concentrated = n >= 3 && top && top.share >= CONCENTRATION_THRESHOLD;
  const topShared = shared[0];

  // Headline: the single most portfolio-specific fact, falling back to the average.
  let headline: string;
  if (!n) headline = "No portfolio companies yet";
  else if (concentrated) headline = `${top.companies.length} of ${n} portcos depend on ${top.vendor}`;
  else if (topShared) headline = `${topShared.title} is open at ${topShared.companies.length} portcos`;
  else headline = `Average cyber risk is ${avg} of 100 across ${plural(n, "portco", "portcos")}`;

  const parts = [`${plural(highBand.length, "portco is", "portcos are")} in the high band (70+), and the average risk score is ${avg} of 100.`];
  if (concentrated && topShared) parts.push(`${topShared.title} is open at ${topShared.companies.length} portcos, so one playbook covers all of them.`);
  if (fleet && fleet.endpoints) parts.push(`${fleet.endpointsReadyPct}% of TLS endpoints and ${fleet.dependenciesReadyPct}% of software dependencies meet the readiness bar.`);
  const standfirst = parts.join(" ");

  const kpis = [
    { label: "Average risk", value: String(avg), note: "0–100, higher is riskier" },
    { label: "High-band portcos", value: `${highBand.length} of ${n}`, note: "score 70 or above" },
    { label: "Critical findings", value: String(critical), note: "open across the fund" },
    { label: "Top concentration", value: top ? (n >= 3 ? `${Math.round(top.share * 100)}%` : `${top.companies.length} of ${n}`) : "–", note: top ? top.vendor : "no vendors recorded" },
    { label: "Shared vulnerabilities", value: String(shared.length), note: "same issue at 2+ portcos" },
  ];
  if (fleet && fleet.endpoints) kpis.push({ label: "Endpoints ready", value: `${fleet.endpointsReadyPct}%`, note: `${fleet.ready} of ${fleet.endpoints} TLS endpoints` });

  const ledger: LedgerLine[] = [...p.companies]
    .sort((a, b) => b.riskScore - a.riskScore || a.name.localeCompare(b.name))
    .slice(0, TOP)
    .map((c) => {
      const s = countBySeverity(c);
      const order = ["critical", "high", "medium", "low"];
      const worst = [...c.findings].sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity))[0];
      return { id: c.id, name: c.name, sector: c.sector, riskScore: c.riskScore, band: riskBand(c.riskScore), critical: s.critical, high: s.high, topFinding: worst?.title ?? null };
    });

  const asks: string[] = [];
  if (concentrated) asks.push(`Ask ${top.vendor} for its incident and continuity terms, and confirm a fallback for the ${top.companies.length} portcos that depend on it.`);
  if (topShared) asks.push(`Fund one remediation of "${topShared.title}" and roll it out to ${topShared.companies.join(", ")}.`);
  for (const c of highBand.slice(0, 2)) asks.push(`Put ${c.name} (score ${c.riskScore}) on the next operating review with a 90-day plan from its CEO.`);
  if (fleet && fleet.remediate) asks.push(`Direct ${plural(fleet.remediate, "endpoint", "endpoints")} rated "remediate" to be fixed this quarter; these are legacy TLS, weak keys, or expired certificates.`);
  if (!asks.length) asks.push("No portfolio-level action needed this quarter. Continue monitoring.");

  return {
    fund: p.fund,
    asOf: p.generatedAt.slice(0, 10),
    headline,
    standfirst,
    kpis,
    concentrations: vendors.slice(0, TOP),
    sharedVulns: shared.slice(0, TOP),
    ledger,
    asks,
  };
}
