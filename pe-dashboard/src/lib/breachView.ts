// Breach scenarios across the fund (contract proposal v0.6, built on the v0.3 and v0.4 fields).
// Two questions the owner asks before a bad day:
//   thirdPartyScenarios   if this supplier is compromised, which portcos are reached, and which could not recover?
//   entryPointScenarios   if an intruder comes in through an internet-facing service, how far do they get at each portco?
// The dashboard does not simulate anything itself. It joins the engine's per-company results across portcos.
import type { CompanyAssessment, DrillEntry, Isolation, ResilienceMove, Severity4, SupplierTier } from "../engine/assessmentTypes";
import { UNKNOWN_SUPPLIER } from "./fromAssessments";
import { purlOf } from "./engineView";

// ---- How well one portco absorbs a breach ----------------------------------------------------

export type Outlook = "recovery-at-risk" | "wide-spread" | "unproven" | "contained" | "unknown";
export const OUTLOOK_LABEL: Record<Outlook, string> = {
  "recovery-at-risk": "Recovery at risk",
  "wide-spread": "Wide spread",
  unproven: "Recovery unproven",
  contained: "Contained",
  unknown: "Not measured",
};
const OUTLOOK_ORDER: Record<Outlook, number> = { "recovery-at-risk": 0, "wide-spread": 1, unproven: 2, contained: 3, unknown: 4 };
/** At or above this share of crown-jewel workloads outside enforced segments, a breach spreads widely. */
export const WIDE_SPREAD_PCT = 50;

export interface Absorb {
  resilience: number | null;
  crownOutsidePct: number | null; // share of crown-jewel workloads outside enforced segments
  recoveryConnected: string[]; // recovery environments on the production network
  recoveryIsolation: Isolation | null; // the weakest isolation among recovery environments
  untested: boolean; // no restore test on record
  outlook: Outlook;
  reason: string;
  firstMove: ResilienceMove | null; // the move in this portco's plan that answers the outlook
}

const ISOLATION_ORDER: Record<Isolation, number> = { connected: 0, "logically-isolated": 1, "air-gapped": 2 };
const MOVE_FOR: Partial<Record<Outlook, string>> = { "recovery-at-risk": "isolate", "wide-spread": "segment", unproven: "restore-test" };

function list(xs: string[]) {
  return xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

/** What happens after an intruder is inside: how far they spread, and whether the company can come back. */
export function absorb(a: CompanyAssessment): Absorb {
  const r = a.resilience;
  const recoveryEnvs = (a.controls?.environments ?? []).filter((e) => e.isolationRequired);
  const recoveryIsolation = recoveryEnvs.length ? [...recoveryEnvs].sort((x, y) => ISOLATION_ORDER[x.isolation] - ISOLATION_ORDER[y.isolation])[0].isolation : null;
  const recoveryConnected = r?.pillars.recoverability.connected ?? recoveryEnvs.filter((e) => e.isolation === "connected").map((e) => e.name);
  const crownOutsidePct = r?.pillars.exposure.blastRadiusPct ?? null;
  const untested = r?.pillars.recoverability.untested === true;

  let outlook: Outlook;
  let reason: string;
  if (!r || (crownOutsidePct === null && recoveryIsolation === null)) {
    outlook = "unknown";
    reason = "No network and recovery inventory yet.";
  } else if (recoveryConnected.length) {
    outlook = "recovery-at-risk";
    reason = `${list(recoveryConnected)} ${recoveryConnected.length === 1 ? "is" : "are"} on the production network, so an intruder who spreads can reach the backups.`;
  } else if (crownOutsidePct !== null && crownOutsidePct >= WIDE_SPREAD_PCT) {
    outlook = "wide-spread";
    reason = `${crownOutsidePct}% of crown-jewel workloads sit outside enforced segments.`;
  } else if (untested) {
    outlook = "unproven";
    reason = "Backups are isolated, but no restore test is on record.";
  } else {
    outlook = "contained";
    reason = "Backups are isolated and a restore test is on record.";
  }
  const prefix = MOVE_FOR[outlook];
  const firstMove = prefix ? (r?.plan.moves.find((m) => m.id.split(":")[0] === prefix) ?? null) : null;
  return { resilience: r?.score ?? null, crownOutsidePct, recoveryConnected, recoveryIsolation, untested, outlook, reason, firstMove };
}

// ---- Scenario A: a third party is compromised ------------------------------------------------

export interface Reach {
  id: string;
  name: string;
  sector: string;
  components: string[]; // "name@version" supplied by this third party
  vulnerable: string[]; // the subset already on the portco's vulnerable list
  tier: SupplierTier;
  absorb: Absorb;
}

export interface ThirdPartyScenario {
  vendor: string;
  reached: Reach[]; // worst outlook first
  notReached: string[]; // company names
  share: number; // 0–1 of the fund
  componentCount: number; // distinct components across the reached portcos
  atRisk: number; // reached portcos whose recovery is at risk
  wideSpread: number;
  untested: number;
  headline: string;
}

/** One scenario per named supplier, most portcos reached first. */
export function thirdPartyScenarios(assessments: CompanyAssessment[]): ThirdPartyScenario[] {
  const n = assessments.length;
  const map = new Map<string, Reach[]>();
  for (const a of assessments) {
    const vulnerable = new Set(a.vulnerablePurls);
    for (const v of a.vendors) {
      if (v.vendor === UNKNOWN_SUPPLIER) continue;
      const rows = map.get(v.vendor) ?? [];
      rows.push({
        id: a.companyId,
        name: a.name,
        sector: a.sector,
        components: v.components,
        vulnerable: v.components.filter((c) => vulnerable.has(purlOf(c) ?? "")),
        tier: v.tier,
        absorb: absorb(a),
      });
      map.set(v.vendor, rows);
    }
  }
  return [...map.entries()]
    .map(([vendor, rows]) => {
      const reached = [...rows].sort((x, y) => OUTLOOK_ORDER[x.absorb.outlook] - OUTLOOK_ORDER[y.absorb.outlook] || x.name.localeCompare(y.name));
      const ids = new Set(reached.map((r) => r.id));
      const risky = reached.filter((r) => r.absorb.outlook === "recovery-at-risk");
      const headline =
        `If ${vendor} is compromised, ${reached.length} of ${n} ${n === 1 ? "portco is" : "portcos are"} reached` +
        (risky.length ? `, and ${list(risky.map((r) => r.name))} could not count on ${risky.length === 1 ? "its" : "their"} backups.` : ".");
      return {
        vendor,
        reached,
        notReached: assessments.filter((a) => !ids.has(a.companyId)).map((a) => a.name),
        share: n ? reached.length / n : 0,
        componentCount: new Set(reached.flatMap((r) => r.components)).size,
        atRisk: risky.length,
        wideSpread: reached.filter((r) => r.absorb.outlook === "wide-spread").length,
        untested: reached.filter((r) => r.absorb.untested).length,
        headline,
      };
    })
    .sort((x, y) => y.reached.length - x.reached.length || y.atRisk - x.atRisk || y.componentCount - x.componentCount || x.vendor.localeCompare(y.vendor));
}

// ---- Scenario B: an intruder comes in through an internet-facing service ---------------------

export interface EntryScenario {
  id: string;
  name: string;
  sector: string;
  assumed: boolean; // reachability is derived from segmentation, not recorded flows
  entryCount: number;
  worst: DrillEntry; // the entry point that reaches the most crown-jewel workloads
  absorb: Absorb;
}

export interface SharedDoor {
  service: string; // "SSL VPN", "SSH", ...
  severity: Severity4; // the worst rating among the portcos
  companies: { id: string; name: string; host: string; product: string | null; severity: Severity4 }[];
}

export interface EntryPointView {
  rows: EntryScenario[]; // most crown-jewel workloads reached first
  noDrill: string[]; // portcos without a perimeter and environment inventory
  crownReached: number;
  crownTotal: number;
  crownPct: number;
  recoveryHit: number; // portcos where the worst entry reaches a recovery environment
  sharedDoors: SharedDoor[];
}

const SEVERITY_ORDER: Record<Severity4, number> = { critical: 0, high: 1, medium: 2, low: 3 };
/** Public web sites face the internet by design, so they are not counted as a shared door. */
const PUBLIC_WEB = new Set(["HTTPS", "HTTP"]);

export function entryPointScenarios(assessments: CompanyAssessment[]): EntryPointView {
  const rows: EntryScenario[] = [];
  const noDrill: string[] = [];
  const doors = new Map<string, SharedDoor>();
  for (const a of assessments) {
    const d = a.resilience?.drill;
    if (!d || !d.entries.length) {
      noDrill.push(a.name);
      continue;
    }
    rows.push({ id: a.companyId, name: a.name, sector: a.sector, assumed: d.assumed, entryCount: d.entries.length, worst: d.entries[0], absorb: absorb(a) });
    for (const e of d.entries) {
      if (PUBLIC_WEB.has(e.service)) continue;
      const door = doors.get(e.service) ?? { service: e.service, severity: e.severity, companies: [] };
      if (SEVERITY_ORDER[e.severity] < SEVERITY_ORDER[door.severity]) door.severity = e.severity;
      door.companies.push({ id: a.companyId, name: a.name, host: e.host, product: e.product, severity: e.severity });
      doors.set(e.service, door);
    }
  }
  rows.sort((x, y) => y.worst.crownPct - x.worst.crownPct || SEVERITY_ORDER[x.worst.severity] - SEVERITY_ORDER[y.worst.severity] || x.name.localeCompare(y.name));
  const crownReached = rows.reduce((t, r) => t + r.worst.crownReached, 0);
  const crownTotal = rows.reduce((t, r) => t + r.worst.crownTotal, 0);
  return {
    rows,
    noDrill,
    crownReached,
    crownTotal,
    crownPct: crownTotal ? Math.round((100 * crownReached) / crownTotal) : 0,
    recoveryHit: rows.filter((r) => r.worst.recoveryHit.length > 0).length,
    sharedDoors: [...doors.values()]
      .filter((d) => new Set(d.companies.map((c) => c.id)).size > 1)
      .sort((x, y) => SEVERITY_ORDER[x.severity] - SEVERITY_ORDER[y.severity] || y.companies.length - x.companies.length || x.service.localeCompare(y.service)),
  };
}
