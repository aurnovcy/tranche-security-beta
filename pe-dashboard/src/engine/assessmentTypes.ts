// Mirrors "Proposal v0.2: CompanyAssessment" in docs/data-contract.md.
// This is the risk engine's per-company output (risk-engine/out/<id>/assessment.json).
// It is NOT the agreed portfolio contract. The dashboard adapts it into `Portfolio`
// (src/types.ts) in src/lib/fromAssessments.ts, so every panel keeps reading one shape.

export type Band = "low" | "moderate" | "high" | "critical";
export type Area = "software" | "crypto";
export type Effort = "low" | "medium" | "high";
export type SupplierTier = "act" | "watch" | "stable";
export type Readiness = "ready" | "partial" | "remediate";

export interface AssessmentAction {
  id: string; // e.g. "sw-vuln:pkg:npm/axios@0.21.1" or "cr-tls:api.example.com"
  area: Area;
  title: string;
  action: string;
  effort: Effort;
  scoreReduction: number;
  priority: number;
}

export interface SupplierRow {
  vendor: string; // "Unknown supplier" when the lockfile had no supplier
  components: string[]; // "name@version"
  componentCount?: number;
  criticalComponents: number;
  tier: SupplierTier;
  options: { kind: string; text: string }[];
}

export interface CryptoEndpoint {
  location: string;
  exposure: "internet" | "internal";
  tls?: string;
  key?: { algorithm: string; bits?: number; expiresAt?: string };
  ciphers: string[];
  readiness: Readiness;
  steps: string[];
}

export interface CryptoReadiness {
  endpointCount: number;
  ready: number;
  partial: number;
  remediate: number;
  readyPct: number;
  pqcPlanned: number;
  endpoints: CryptoEndpoint[];
}

export interface DependencyReadiness {
  total: number;
  clean: number;
  fixable: number;
  noFixPath: number;
  eol: number;
  readyPct: number;
}

// ---- v0.3 and v0.4 addenda. Only the fields the PE dashboard reads are typed here. -------------

/** v0.3 Quantum Safe: endpoint counts by post-quantum status. */
export interface QuantumReadiness {
  planningYear: number;
  endpointCount: number;
  protected: number; // hybrid ML-KEM
  exposed: number;
  blocked: number; // needs TLS 1.3 first
  classical: number; // classical, inside the margin
  harvestNowDecryptLater: number;
  safePct: number;
}

/** v0.3 Compensating Controls. Scores run 0 to 100, higher is more exposed. */
export interface ControlsAssessment {
  exposureScore: number;
  band: string;
  perimeter: { score: number };
  segmentation: { score: number; coveragePct: number };
  isolation: { score: number };
  legacy: { score: number };
  environments?: ControlsEnvironment[];
  findings: { area: string; severity: string; action: string }[];
}

export type PillarKey = "velocity" | "exposure" | "recoverability" | "durability";
export type ResilienceBand = "meets" | "near" | "below" | "not-measured";
export type RunwayStatus = "unsafe-now" | "ending" | "extended" | "safe";

export interface ResiliencePillar {
  score: number | null; // null when not measured
  measured: boolean; // false when estimated
  basis: string;
  headline: string;
  detail: string;
  label: string;
  weakest: boolean;
  // Pillar-specific extras the breach view reads.
  blastRadiusPct?: number | null; // exposure: share of crown-jewel workloads outside enforced segments
  connected?: string[]; // recoverability: recovery environments on the production network
  untested?: boolean; // recoverability: no restore test on record
}

export type Isolation = "air-gapped" | "logically-isolated" | "connected";

export interface ControlsEnvironment {
  name: string;
  criticality: string;
  workloads: number;
  segmented: number;
  flat: boolean;
  isolation: Isolation;
  isolationRequired: boolean; // true for recovery environments such as a backup vault
}

/** One environment an intruder passes through in the breach drill. */
export interface DrillHop {
  env: string;
  via: string; // "internet" or the previous environment
  criticality: string;
  workloads: number;
  reachable: number;
  status: "reached" | "partial" | "held";
}

/** One internet-facing service used as the way in. */
export interface DrillEntry {
  id: string;
  host: string;
  port: number | null;
  service: string; // "RDP", "SSH", "SSL VPN", "HTTPS", ...
  product: string | null;
  severity: Severity4;
  environment: string;
  hops: DrillHop[];
  crownReached: number;
  crownTotal: number;
  crownPct: number;
  cut: { from: string; to: string; reduction: number } | null; // the one connection whose removal helps most
  recoveryHit: string[];
  recoveryHeld: string[];
  untested: boolean;
}

export type Severity4 = "critical" | "high" | "medium" | "low";

export interface Drill {
  assumed: boolean; // true when reachability is derived from segmentation, not from recorded flows
  entries: DrillEntry[]; // worst first
  crownTotal: number;
}

export interface ResilienceMove {
  id: string; // "platform:Windows Server 2016", "hybrid-kem", "isolate:Backup vault", ...
  pillar: PillarKey;
  text: string;
  short: string;
  buys: string;
  effort: Effort;
  owner: string;
  gain: number; // exact change in the company's resilience score when this move alone is completed
  priority: number;
}

export interface RunwayItem {
  id: string; // "platform:<label>", "certificate:<host>", "package:<purl>", "crypto:classical"
  category: "platform" | "crypto" | "certificate" | "supplier";
  label: string;
  systems: number;
  environment: string | null;
  status: RunwayStatus;
  detail: string;
  endsAt: string | null;
  months: number | null;
}

export interface ResilienceTarget {
  id: string;
  label: string;
  status: "met" | "not-met" | "not-measured";
  detail: string;
}

/** v0.4 resilience: 0 to 100, higher is better. */
export interface Resilience {
  asOf: string;
  score: number | null;
  target: number;
  band: ResilienceBand;
  gap: number | null;
  confidence: "high" | "medium" | "low";
  confidenceReasons: string[];
  weakest: PillarKey | null;
  verdict: string;
  outlook: string;
  pillars: Record<PillarKey, ResiliencePillar>;
  plan: { moves: ResilienceMove[]; projected: number | null };
  targets: ResilienceTarget[];
  runway: RunwayItem[];
  assumptions: string[];
  drill?: Drill | null; // null without perimeter services and environments
}

export interface CompanyAssessment {
  companyId: string;
  name: string;
  sector: string;
  generatedAt: string;
  scores: { software: number; crypto: number; overall: number; band: Band };
  actions: AssessmentAction[];
  vulnerablePurls: string[];
  dependencies: DependencyReadiness;
  vendors: SupplierRow[];
  crypto: CryptoReadiness;
  // Optional so older engine output still loads. The dashboard falls back to the risk framing without them.
  quantum?: QuantumReadiness;
  controls?: ControlsAssessment | null;
  resilience?: Resilience;
}
