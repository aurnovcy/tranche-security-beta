// Investment committee one-pager: the few facts an IC needs about cyber resilience across the fund,
// written as sentences and short ranked lists. Pure function so the wording is testable.
// With resilience data (engine v0.4) the page leads with resilience and keeps the risk score as evidence.
// Without it (mock data, older engine output) the page keeps the risk framing.
import type { Portfolio } from "../types";
import type { FleetReadiness } from "./engineView";
import { averageRisk, countBySeverity, countCritical, riskBand, sharedVulnerabilities, vendorConcentration } from "./crossPortfolio";
import type { SharedVulnerability, VendorConcentration } from "./crossPortfolio";
import type { Cliff, FundResilience, Playbook } from "./resilienceView";
import { PILLAR_LABEL, longDate } from "./resilienceView";

export const CONCENTRATION_THRESHOLD = 0.5;
const TOP = 5;
const MAX_ASKS = 6;

export interface LedgerLine {
  id: string;
  name: string;
  sector: string;
  riskScore: number;
  band: string;
  critical: number;
  high: number;
  topFinding: string | null;
  // Present when the engine supplies resilience.
  resilience?: number | null;
  resilienceBand?: string;
  projected?: number | null;
  cappedBy?: string | null;
  topMove?: string | null;
}

/** The resilience rollup from src/lib/resilienceView.ts, passed in so this file stays a pure formatter. */
export interface ResilienceInput {
  fund: FundResilience;
  cliffs: Cliff[];
  playbooks: Playbook[];
}

export interface IcSummary {
  fund: string;
  asOf: string; // YYYY-MM-DD
  mode: "resilience" | "risk";
  headline: string;
  standfirst: string;
  kpis: { label: string; value: string; note: string }[];
  concentrations: VendorConcentration[];
  sharedVulns: SharedVulnerability[];
  cliffs: Cliff[]; // dated deadlines that are past or inside 12 months, shared ones first
  ledger: LedgerLine[];
  asks: string[]; // recommended decisions for the committee
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}
function names(xs: string[]) {
  return xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

export function icSummary(p: Portfolio, fleet?: FleetReadiness | null, res?: ResilienceInput | null): IcSummary {
  const n = p.companies.length;
  const avg = averageRisk(p);
  const vendors = vendorConcentration(p);
  const shared = sharedVulnerabilities(p);
  const critical = countCritical(p);
  const highBand = p.companies.filter((c) => riskBand(c.riskScore) === "High");
  const top = vendors[0];
  const concentrated = n >= 3 && top && top.share >= CONCENTRATION_THRESHOLD;
  const topShared = shared[0];
  const f = res?.fund.average != null ? res.fund : null;

  // The nearest dated cliff that several portcos face, and the largest program that spans portcos.
  const urgent = (res?.cliffs ?? []).filter((c) => c.bucket !== "later");
  const nextShared = urgent.find((c) => c.shared && c.bucket !== "past" && c.category !== "crypto") ?? null;
  const pastShared = urgent.find((c) => c.shared && c.bucket === "past") ?? null;
  const topProgram = (res?.playbooks ?? []).filter((b) => b.shared).sort((a, b) => b.totalGain - a.totalGain)[0] ?? null;
  const targetText = f?.target != null ? `the resilience target of ${f.target}` : "their resilience target";

  // Headline: the single most portfolio-specific fact.
  let headline: string;
  if (!n) headline = "No portfolio companies yet";
  else if (f) headline = `${f.meeting} of ${f.scored} portcos ${f.meeting === 1 ? "meets" : "meet"} ${targetText}`;
  else if (concentrated) headline = `${top.companies.length} of ${n} portcos depend on ${top.vendor}`;
  else if (topShared) headline = `${topShared.title} is open at ${topShared.companies.length} portcos`;
  else headline = `Average cyber risk is ${avg} of 100 across ${plural(n, "portco", "portcos")}`;

  const parts: string[] = [];
  if (f) {
    const weak = f.weakestPillar;
    parts.push(`Fund resilience averages ${f.average} of 100${weak ? `, held back most by ${PILLAR_LABEL[weak].toLowerCase()} (fund average ${f.pillarAverages[weak]})` : ""}.`);
    if (f.projectedAverage !== null && f.projectedAverage > f.average!) {
      parts.push(`Three moves at each portco would lift the average to ${f.projectedAverage} and bring ${f.meetingAfter} of ${f.scored} to target.`);
    }
    if (nextShared) parts.push(`${nextShared.label} leaves support on ${longDate(nextShared.endsAt!)} at ${plural(nextShared.companies.length, "portco", "portcos")} (${plural(nextShared.systems, "system", "systems")}).`);
    if (f.lookSafe.length) parts.push(`${names(f.lookSafe.map((r) => r.name))} ${f.lookSafe.length === 1 ? "scores" : "score"} low on risk but below target on resilience.`);
  } else {
    parts.push(`${plural(highBand.length, "portco is", "portcos are")} in the high band (70+), and the average risk score is ${avg} of 100.`);
    if (concentrated && topShared) parts.push(`${topShared.title} is open at ${topShared.companies.length} portcos, so one playbook covers all of them.`);
    if (fleet && fleet.endpoints) parts.push(`${fleet.endpointsReadyPct}% of TLS endpoints and ${fleet.dependenciesReadyPct}% of software dependencies meet the readiness bar.`);
  }
  const standfirst = parts.join(" ");

  const concentrationKpi = { label: "Top concentration", value: top ? (n >= 3 ? `${Math.round(top.share * 100)}%` : `${top.companies.length} of ${n}`) : "–", note: top ? top.vendor : "no vendors recorded" };
  const sharedKpi = { label: "Shared vulnerabilities", value: String(shared.length), note: "same issue at 2+ portcos" };
  let kpis: IcSummary["kpis"];
  if (f) {
    kpis = [
      { label: "Fund resilience", value: String(f.average), note: f.target != null ? `target ${f.target}, higher is better` : "0–100, higher is better" },
      { label: "At target", value: `${f.meeting} of ${f.scored}`, note: `${f.meetingAfter} of ${f.scored} after three moves each` },
      { label: "Weakest pillar", value: f.weakestPillar ? PILLAR_LABEL[f.weakestPillar] : "–", note: f.weakestPillar ? `fund average ${f.pillarAverages[f.weakestPillar]}` : "no pillar measured" },
      {
        label: "Next shared deadline",
        value: nextShared ? (nextShared.days! <= 120 ? plural(nextShared.days!, "day", "days") : longDate(nextShared.endsAt!)) : "–",
        note: nextShared ? `${nextShared.label} · ${plural(nextShared.companies.length, "portco", "portcos")}` : "none inside 12 months",
      },
      concentrationKpi,
      sharedKpi,
    ];
  } else {
    kpis = [
      { label: "Average risk", value: String(avg), note: "0–100, higher is riskier" },
      { label: "High-band portcos", value: `${highBand.length} of ${n}`, note: "score 70 or above" },
      { label: "Critical findings", value: String(critical), note: "open across the fund" },
      concentrationKpi,
      sharedKpi,
    ];
    if (fleet && fleet.endpoints) kpis.push({ label: "Endpoints ready", value: `${fleet.endpointsReadyPct}%`, note: `${fleet.ready} of ${fleet.endpoints} TLS endpoints` });
  }

  const resRows = new Map((f?.rows ?? []).map((r) => [r.id, r]));
  const ledger: LedgerLine[] = [...p.companies]
    .sort((a, b) =>
      f
        ? (resRows.get(a.id)?.score ?? 101) - (resRows.get(b.id)?.score ?? 101) || a.name.localeCompare(b.name)
        : b.riskScore - a.riskScore || a.name.localeCompare(b.name),
    )
    .slice(0, TOP)
    .map((c) => {
      const s = countBySeverity(c);
      const order = ["critical", "high", "medium", "low"];
      const worst = [...c.findings].sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity))[0];
      const line: LedgerLine = { id: c.id, name: c.name, sector: c.sector, riskScore: c.riskScore, band: riskBand(c.riskScore), critical: s.critical, high: s.high, topFinding: worst?.title ?? null };
      const r = resRows.get(c.id);
      if (!r) return line;
      return { ...line, resilience: r.score, resilienceBand: r.band, projected: r.projected, cappedBy: r.weakest ? PILLAR_LABEL[r.weakest] : null, topMove: r.topMove?.text ?? null };
    });

  const asks: string[] = [];
  if (f) {
    const worst = f.rows.find((r) => r.score !== null && r.score < r.target && r.topMove);
    if (worst) {
      asks.push(`Direct ${worst.name} to ${worst.topMove!.short}: it lifts resilience from ${worst.score} to ${Math.round(worst.score! + worst.topMove!.gain)} on its own${worst.projected !== null && worst.projected > worst.score! ? `, and its top three moves reach ${worst.projected}` : ""}.`);
    }
    if (nextShared) {
      asks.push(`Run ${nextShared.label} as one program across ${names(nextShared.companies.map((c) => c.name))}: ${plural(nextShared.systems, "system leaves", "systems leave")} support on ${longDate(nextShared.endsAt!)}. Decide migrate or extend, and negotiate extended updates once.`);
    }
    if (pastShared) {
      asks.push(`Fund the retirement of ${pastShared.label}, already out of support at ${names(pastShared.companies.map((c) => c.name))} (${plural(pastShared.systems, "system", "systems")}).`);
    }
    if (topProgram && topProgram.key !== nextShared?.key) {
      asks.push(`Sponsor one fund-wide program to ${topProgram.label.charAt(0).toLowerCase()}${topProgram.label.slice(1)}: it is in the plan at ${names(topProgram.companies)}.`);
    }
  }
  if (concentrated) asks.push(`Ask ${top.vendor} for its incident and continuity terms, and confirm a fallback for the ${top.companies.length} portcos that depend on it.`);
  if (topShared) asks.push(`Fund one remediation of "${topShared.title}" and roll it out to ${topShared.companies.join(", ")}.`);
  if (!f) {
    for (const c of highBand.slice(0, 2)) asks.push(`Put ${c.name} (score ${c.riskScore}) on the next operating review with a 90-day plan from its CEO.`);
    if (fleet && fleet.remediate) asks.push(`Direct ${plural(fleet.remediate, "endpoint", "endpoints")} rated "remediate" to be fixed this quarter; these are legacy TLS, weak keys, or expired certificates.`);
  }
  if (!asks.length) asks.push("No portfolio-level action needed this quarter. Continue monitoring.");

  return {
    fund: p.fund,
    asOf: p.generatedAt.slice(0, 10),
    mode: f ? "resilience" : "risk",
    headline,
    standfirst,
    kpis,
    concentrations: vendors.slice(0, TOP),
    sharedVulns: shared.slice(0, TOP),
    cliffs: [...urgent].sort((a, b) => Number(b.shared) - Number(a.shared)).slice(0, TOP),
    ledger,
    asks: asks.slice(0, MAX_ASKS),
  };
}
