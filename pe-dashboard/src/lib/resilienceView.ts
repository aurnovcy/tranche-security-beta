// Portfolio rollup of the engine's per-company resilience (contract proposal v0.5, built on v0.3 and v0.4).
// Three questions only the owner can ask:
//   fundResilience   which portcos are below target, and which pillar holds the fund back?
//   runwayCalendar   which dated cliffs hit several portcos at once (one program, not four)?
//   fundPlaybooks    which moves repeat across portcos, and where does the next unit of effort buy the most?
// Pure functions, so the numbers and the wording are testable.
import type { Band, CompanyAssessment, Effort, PillarKey, ResilienceBand, ResilienceMove, RunwayItem, RunwayStatus } from "../engine/assessmentTypes";

export const PILLARS: PillarKey[] = ["velocity", "exposure", "recoverability", "durability"];
export const PILLAR_LABEL: Record<PillarKey, string> = {
  velocity: "Velocity",
  exposure: "Exposure",
  recoverability: "Recoverability",
  durability: "Durability",
};
export const PILLAR_QUESTION: Record<PillarKey, string> = {
  velocity: "How fast fixes land",
  exposure: "How far an intruder can reach",
  recoverability: "How fast operations return",
  durability: "How long systems stay safe to run",
};

const DAY_MS = 86_400_000;
const mean = (xs: number[]) => (xs.length ? xs.reduce((t, x) => t + x, 0) / xs.length : null);
const round = (x: number | null) => (x === null ? null : Math.round(x));

/** Assessments that carry a resilience block. Older engine output has none. */
export function withResilience(assessments: CompanyAssessment[]) {
  return assessments.filter((a) => a.resilience);
}

// ---- Fund resilience -------------------------------------------------------------------------

export interface ResilienceRow {
  id: string;
  name: string;
  sector: string;
  score: number | null;
  target: number;
  band: ResilienceBand;
  gap: number | null; // target minus score
  confidence: "high" | "medium" | "low";
  weakest: PillarKey | null;
  weakestHeadline: string | null;
  pillars: Record<PillarKey, number | null>;
  estimated: PillarKey[]; // scored, but estimated and not measured
  projected: number | null; // score with the top three moves applied together
  topMove: ResilienceMove | null;
  riskScore: number; // the older risk score, kept as evidence (higher is riskier)
  riskBand: Band;
}

export interface FundResilience {
  rows: ResilienceRow[]; // least resilient first, unscored last
  scored: number;
  average: number | null;
  projectedAverage: number | null; // every portco completes its own top three moves
  meeting: number;
  meetingAfter: number;
  target: number | null; // the shared target, or null when portcos have different targets
  pillarAverages: Record<PillarKey, number | null>;
  weakestPillar: PillarKey | null; // lowest fund-wide average
  weakestCounts: Record<PillarKey, number>; // how many portcos are capped by each pillar
  estimatedPillars: number; // pillar scores across the fund that are estimates
  lookSafe: ResilienceRow[]; // low or moderate risk score, yet below the resilience target band
}

function toRow(a: CompanyAssessment): ResilienceRow {
  const r = a.resilience!;
  return {
    id: a.companyId,
    name: a.name,
    sector: a.sector,
    score: r.score,
    target: r.target,
    band: r.band,
    gap: r.gap,
    confidence: r.confidence,
    weakest: r.weakest,
    weakestHeadline: r.weakest ? r.pillars[r.weakest].headline : null,
    pillars: Object.fromEntries(PILLARS.map((p) => [p, r.pillars[p]?.score ?? null])) as Record<PillarKey, number | null>,
    estimated: PILLARS.filter((p) => r.pillars[p]?.score !== null && r.pillars[p]?.score !== undefined && !r.pillars[p].measured),
    projected: r.plan.projected,
    topMove: r.plan.moves[0] ?? null,
    riskScore: Math.round(a.scores.overall),
    riskBand: a.scores.band,
  };
}

/** The fund's resilience picture, or null when no assessment carries resilience. */
export function fundResilience(assessments: CompanyAssessment[]): FundResilience | null {
  const rows = withResilience(assessments).map(toRow);
  if (!rows.length) return null;
  rows.sort((x, y) => (x.score ?? 101) - (y.score ?? 101) || x.name.localeCompare(y.name));
  const scored = rows.filter((r) => r.score !== null);
  const targets = new Set(rows.map((r) => r.target));
  const pillarAverages = Object.fromEntries(
    PILLARS.map((p) => [p, round(mean(rows.map((r) => r.pillars[p]).filter((s): s is number => s !== null)))]),
  ) as Record<PillarKey, number | null>;
  let weakestPillar: PillarKey | null = null;
  for (const p of PILLARS) {
    const s = pillarAverages[p];
    if (s !== null && (weakestPillar === null || s < pillarAverages[weakestPillar]!)) weakestPillar = p;
  }
  const weakestCounts = Object.fromEntries(PILLARS.map((p) => [p, rows.filter((r) => r.weakest === p).length])) as Record<PillarKey, number>;
  const after = (r: ResilienceRow) => r.projected ?? r.score!;
  return {
    rows,
    scored: scored.length,
    average: round(mean(scored.map((r) => r.score!))),
    projectedAverage: round(mean(scored.map(after))),
    meeting: scored.filter((r) => r.score! >= r.target).length,
    meetingAfter: scored.filter((r) => after(r) >= r.target).length,
    target: targets.size === 1 ? [...targets][0] : null,
    pillarAverages,
    weakestPillar,
    weakestCounts,
    estimatedPillars: rows.reduce((t, r) => t + r.estimated.length, 0),
    lookSafe: rows.filter((r) => r.band === "below" && (r.riskBand === "low" || r.riskBand === "moderate")),
  };
}

// ---- Runway calendar: dated cliffs across the fund ------------------------------------------

export type CliffBucket = "past" | "90d" | "12m" | "later";
export const BUCKET_LABEL: Record<CliffBucket, string> = {
  past: "Already unsafe to run",
  "90d": "Next 90 days",
  "12m": "91 days to 12 months",
  later: "Beyond 12 months",
};

export interface CliffCompany {
  id: string;
  name: string;
  systems: number;
  status: RunwayStatus;
  detail: string;
  environment: string | null;
}

export interface Cliff {
  key: string; // category:label, the join key across portcos
  category: RunwayItem["category"];
  label: string;
  status: RunwayStatus; // the worst status among the portcos
  endsAt: string | null; // the earliest date
  days: number | null; // days from the as-of date to endsAt. Negative when it has passed.
  bucket: CliffBucket;
  systems: number;
  companies: CliffCompany[];
  shared: boolean; // two or more portcos: one program and one vendor negotiation
}

const STATUS_ORDER: Record<RunwayStatus, number> = { "unsafe-now": 0, ending: 1, extended: 2, safe: 3 };
const BUCKET_ORDER: Record<CliffBucket, number> = { past: 0, "90d": 1, "12m": 2, later: 3 };

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / DAY_MS);
}

function bucketOf(status: RunwayStatus, days: number | null): CliffBucket {
  if (status === "unsafe-now") return "past";
  if (days === null) return "later";
  return days <= 90 ? "90d" : days <= 365 ? "12m" : "later";
}

/** Every runway row across the fund, grouped so the same platform at several portcos is one line. Soonest first. */
export function runwayCalendar(assessments: CompanyAssessment[]): Cliff[] {
  const map = new Map<string, Cliff>();
  for (const a of withResilience(assessments)) {
    const r = a.resilience!;
    for (const item of r.runway) {
      const key = `${item.category}:${item.label}`;
      const days = item.endsAt ? daysBetween(r.asOf, item.endsAt) : null;
      const row = map.get(key) ?? { key, category: item.category, label: item.label, status: item.status, endsAt: item.endsAt, days, bucket: "later" as CliffBucket, systems: 0, companies: [], shared: false };
      if (STATUS_ORDER[item.status] < STATUS_ORDER[row.status]) row.status = item.status;
      if (days !== null && (row.days === null || days < row.days)) {
        row.days = days;
        row.endsAt = item.endsAt;
      }
      row.systems += item.systems;
      row.companies.push({ id: a.companyId, name: a.name, systems: item.systems, status: item.status, detail: item.detail, environment: item.environment });
      map.set(key, row);
    }
  }
  return [...map.values()]
    .map((c) => ({ ...c, bucket: bucketOf(c.status, c.days), shared: c.companies.length > 1 }))
    .sort(
      (x, y) =>
        BUCKET_ORDER[x.bucket] - BUCKET_ORDER[y.bucket] ||
        (x.days ?? 1e9) - (y.days ?? 1e9) ||
        y.companies.length - x.companies.length ||
        y.systems - x.systems ||
        x.label.localeCompare(y.label),
    );
}

// ---- Fund plan: moves that repeat across portcos --------------------------------------------

/** Moves that are the same kind of work at different portcos share a key, even when the environment name differs. */
const GENERIC: Record<string, string> = {
  isolate: "Isolate recovery environments from production",
  segment: "Segment crown-jewel environments",
  perimeter: "Close or protect internet-facing entry points",
  "hybrid-kem": "Enable hybrid ML-KEM key exchange",
  "restore-test": "Run and record restore tests",
  "renew-certs": "Renew expiring certificates",
};

export function playbookKey(moveId: string): string {
  const kind = moveId.split(":")[0];
  return kind in GENERIC ? kind : moveId; // platform:<label>, upgrade:<purl>, successor:<purl> join on the full id
}

function playbookLabel(m: ResilienceMove): string {
  const kind = m.id.split(":")[0];
  if (kind in GENERIC) return GENERIC[kind];
  if (kind === "platform") return `Extend or migrate ${m.id.slice("platform:".length)}`;
  return m.text;
}

export interface PlaybookMove {
  id: string; // company id
  name: string;
  text: string;
  gain: number;
  effort: Effort;
  owner: string;
}

export interface Playbook {
  key: string;
  label: string;
  pillar: PillarKey;
  moves: PlaybookMove[]; // highest gain first
  companies: string[]; // distinct company names
  totalGain: number; // sum of single-move gains. Exact per move; not additive within one company.
  shared: boolean;
}

/** Groups every portco's plan moves into programs. Programs that span portcos come first, then by total gain. */
export function fundPlaybooks(assessments: CompanyAssessment[]): Playbook[] {
  const map = new Map<string, Playbook>();
  for (const a of withResilience(assessments)) {
    for (const m of a.resilience!.plan.moves) {
      const key = playbookKey(m.id);
      const row = map.get(key) ?? { key, label: playbookLabel(m), pillar: m.pillar, moves: [], companies: [], totalGain: 0, shared: false };
      row.moves.push({ id: a.companyId, name: a.name, text: m.text, gain: m.gain, effort: m.effort, owner: m.owner });
      if (!row.companies.includes(a.name)) row.companies.push(a.name);
      row.totalGain = Math.round((row.totalGain + m.gain) * 10) / 10;
      map.set(key, row);
    }
  }
  return [...map.values()]
    .map((p) => ({ ...p, moves: [...p.moves].sort((x, y) => y.gain - x.gain || x.name.localeCompare(y.name)), shared: p.companies.length > 1 }))
    .sort((x, y) => y.companies.length - x.companies.length || y.totalGain - x.totalGain || x.label.localeCompare(y.label));
}

export interface RankedMove extends ResilienceMove {
  companyId: string;
  companyName: string;
}

/** Every move at every portco, ranked by score gain per unit of effort. */
export function rankedMoves(assessments: CompanyAssessment[]): RankedMove[] {
  return withResilience(assessments)
    .flatMap((a) => a.resilience!.plan.moves.map((m) => ({ ...m, companyId: a.companyId, companyName: a.name })))
    .sort((x, y) => y.priority - x.priority || y.gain - x.gain || x.companyName.localeCompare(y.companyName));
}

// ---- Fleet Quantum Safe ----------------------------------------------------------------------

export interface FleetQuantum {
  endpoints: number;
  protected: number;
  classical: number;
  blocked: number;
  exposed: number;
  harvestNowDecryptLater: number;
  safePct: number;
  planningYear: number | null;
}

/** Sums endpoint counts across portcos. Null when no assessment carries the Quantum Safe block. */
export function fleetQuantum(assessments: CompanyAssessment[]): FleetQuantum | null {
  const qs = assessments.map((a) => a.quantum).filter((q): q is NonNullable<typeof q> => Boolean(q));
  if (!qs.length) return null;
  const sum = (k: "endpointCount" | "protected" | "classical" | "blocked" | "exposed" | "harvestNowDecryptLater") => qs.reduce((t, q) => t + q[k], 0);
  const endpoints = sum("endpointCount");
  return {
    endpoints,
    protected: sum("protected"),
    classical: sum("classical"),
    blocked: sum("blocked"),
    exposed: sum("exposed"),
    harvestNowDecryptLater: sum("harvestNowDecryptLater"),
    safePct: endpoints ? Math.round((100 * sum("protected")) / endpoints) : 0,
    planningYear: qs[0].planningYear ?? null,
  };
}

// ---- One portco inside the fund --------------------------------------------------------------

export interface CompanyResilienceContext {
  rank: number; // 1 = least resilient
  of: number;
  fundAverage: number | null;
  moveSiblings: Record<string, string[]>; // move id -> other portcos with the same program in their plan
  cliffSiblings: Record<string, string[]>; // runway id -> other portcos facing the same cliff
}

export function companyResilienceContext(assessments: CompanyAssessment[], id: string): CompanyResilienceContext | null {
  const fund = fundResilience(assessments);
  const me = withResilience(assessments).find((a) => a.companyId === id);
  if (!fund || !me) return null;
  const books = new Map(fundPlaybooks(assessments).map((p) => [p.key, p]));
  const cliffs = new Map(runwayCalendar(assessments).map((c) => [c.key, c]));
  const moveSiblings: Record<string, string[]> = {};
  for (const m of me.resilience!.plan.moves) {
    moveSiblings[m.id] = (books.get(playbookKey(m.id))?.companies ?? []).filter((n) => n !== me.name);
  }
  const cliffSiblings: Record<string, string[]> = {};
  for (const item of me.resilience!.runway) {
    cliffSiblings[item.id] = (cliffs.get(`${item.category}:${item.label}`)?.companies ?? []).filter((c) => c.id !== id).map((c) => c.name);
  }
  return { rank: fund.rows.findIndex((r) => r.id === id) + 1, of: fund.rows.length, fundAverage: fund.average, moveSiblings, cliffSiblings };
}

// ---- Formatting helpers shared by the views --------------------------------------------------

export function longDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** "in 40 days", "today", "16 months ago": a plain phrase for a cliff's distance. */
export function whenText(c: Pick<Cliff, "days" | "status" | "endsAt">): string {
  if (c.days === null || !c.endsAt) return c.status === "unsafe-now" ? "No supported version" : "No date";
  if (c.days < 0) return `Since ${longDate(c.endsAt)}`;
  if (c.days === 0) return "Today";
  return c.days <= 120 ? `${longDate(c.endsAt)} · in ${c.days} ${c.days === 1 ? "day" : "days"}` : `${longDate(c.endsAt)} · in ${Math.round(c.days / 30.44)} months`;
}
