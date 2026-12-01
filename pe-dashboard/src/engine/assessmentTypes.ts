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
}
