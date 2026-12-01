// Adapter: risk engine CompanyAssessment[] (proposal v0.2) -> the agreed Portfolio contract (v0.1).
// Keeping this in one place means the panels never learn about v0.2 shapes.
// The mapping is written up in docs/data-contract.md under "PE dashboard adapter".
import type { CompanyAssessment, AssessmentAction } from "../engine/assessmentTypes";
import type { Finding, Portfolio, PortfolioCompany, Severity, Vendor } from "../types";

export const UNKNOWN_SUPPLIER = "Unknown supplier";

/** Action id prefix ("sw-vuln", "cr-tls", ...) -> severity, so the same kind of fix reads the same at every portco. */
const SEVERITY_BY_KIND: Record<string, Severity> = {
  "sw-vuln": "high", // raised to critical below when the package is on the vulnerable list
  "sw-eol": "high",
  "sw-supplier": "low",
  "cr-expired": "critical",
  "cr-broken": "high",
  "cr-tls": "high",
  "cr-weak-key": "high",
  "cr-expiring": "medium",
  "cr-pqc": "low",
};

export function actionKind(id: string): string {
  return id.split(":")[0];
}

/**
 * For software vulnerabilities only, the purl after the first colon is the join key across portcos.
 * Supplier bookkeeping (sw-supplier) and end-of-life (sw-eol) actions also carry a purl but are not
 * shared vulnerabilities, so they return undefined here.
 */
export function actionPurl(a: AssessmentAction): string | undefined {
  if (a.area !== "software" || actionKind(a.id) !== "sw-vuln") return undefined;
  const i = a.id.indexOf(":");
  const rest = i >= 0 ? a.id.slice(i + 1) : "";
  return rest.startsWith("pkg:") ? rest : undefined;
}

export function severityFor(a: AssessmentAction, vulnerablePurls: string[]): Severity {
  const purl = actionPurl(a);
  if (purl && vulnerablePurls.includes(purl)) return "critical";
  return SEVERITY_BY_KIND[actionKind(a.id)] ?? (a.area === "software" ? "medium" : "low");
}

function toFinding(c: CompanyAssessment, a: AssessmentAction): Finding {
  return {
    id: `${c.companyId}:${a.id}`,
    title: a.title,
    severity: severityFor(a, c.vulnerablePurls),
    category: a.area === "software" ? "Software supply chain" : "Cryptography",
    cve: actionPurl(a), // reuses the contract's `cve` slot as the cross-portco join key
  };
}

function toVendors(c: CompanyAssessment): Vendor[] {
  return c.vendors
    .filter((v) => v.vendor !== UNKNOWN_SUPPLIER)
    .map((v) => ({
      name: v.vendor,
      category: "Software supplier",
      critical: v.tier === "act" || v.criticalComponents > 0,
    }));
}

export function toPortfolioCompany(c: CompanyAssessment): PortfolioCompany {
  return {
    id: c.companyId,
    name: c.name,
    sector: c.sector,
    riskScore: Math.max(0, Math.min(100, Math.round(c.scores.overall))),
    vendors: toVendors(c),
    findings: c.actions.map((a) => toFinding(c, a)),
  };
}

export function toPortfolio(assessments: CompanyAssessment[], fund = "Risk engine output"): Portfolio {
  const dates = assessments.map((a) => a.generatedAt).sort();
  const generatedAt = dates.length ? dates[dates.length - 1] : new Date(0).toISOString();
  return { fund, generatedAt, companies: assessments.map(toPortfolioCompany) };
}
