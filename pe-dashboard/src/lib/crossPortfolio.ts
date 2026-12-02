// Cross-portfolio analysis: the risks only a PE owner can see.
import type { Portfolio, PortfolioCompany, Severity } from "../types";

export interface VendorConcentration {
  vendor: string;
  category: string;
  companies: string[]; // company names
  share: number; // 0–1, share of portcos depending on this vendor
  criticalFor: number; // how many portcos call it critical
}

/** Which vendors do many portcos depend on? Sorted by share, highest first. */
export function vendorConcentration(p: Portfolio): VendorConcentration[] {
  const map = new Map<string, VendorConcentration>();
  for (const c of p.companies) {
    for (const v of c.vendors) {
      const key = v.name.trim().toLowerCase();
      const row = map.get(key) ?? { vendor: v.name, category: v.category, companies: [], share: 0, criticalFor: 0 };
      if (!row.companies.includes(c.name)) row.companies.push(c.name);
      if (v.critical) row.criticalFor++;
      map.set(key, row);
    }
  }
  const n = p.companies.length || 1;
  return [...map.values()]
    .map((r) => ({ ...r, share: r.companies.length / n }))
    .sort((a, b) => b.share - a.share || b.criticalFor - a.criticalFor);
}

export interface SharedVulnerability {
  cve: string;
  title: string;
  severity: Severity;
  companies: string[];
}

/** The same CVE found at two or more portcos. */
export function sharedVulnerabilities(p: Portfolio): SharedVulnerability[] {
  const map = new Map<string, SharedVulnerability>();
  for (const c of p.companies) {
    for (const f of c.findings) {
      if (!f.cve) continue;
      const row = map.get(f.cve) ?? { cve: f.cve, title: f.title, severity: f.severity, companies: [] };
      if (!row.companies.includes(c.name)) row.companies.push(c.name);
      map.set(f.cve, row);
    }
  }
  return [...map.values()].filter((r) => r.companies.length > 1).sort((a, b) => b.companies.length - a.companies.length);
}

export function countBySeverity(c: PortfolioCompany): Record<Severity, number> {
  const out: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const f of c.findings) out[f.severity]++;
  return out;
}

export function averageRisk(p: Portfolio): number {
  if (!p.companies.length) return 0;
  return Math.round(p.companies.reduce((s, c) => s + c.riskScore, 0) / p.companies.length);
}

export function riskBand(score: number): "High" | "Elevated" | "Moderate" {
  return score >= 70 ? "High" : score >= 45 ? "Elevated" : "Moderate";
}

// ---- Sector filter --------------------------------------------------------
// The owner never looks at a sector alone; they ask "is this sector worse than the
// portfolio?" So the helpers below keep the whole portfolio alongside the slice.

/** Distinct sectors, alphabetical. */
export function sectors(p: Portfolio): string[] {
  return [...new Set(p.companies.map((c) => c.sector))].sort();
}

/** The same portfolio with only one sector's companies. `null` means all. */
export function filterBySector(p: Portfolio, sector: string | null): Portfolio {
  if (!sector) return p;
  return { ...p, companies: p.companies.filter((c) => c.sector === sector) };
}

export function countCritical(p: Portfolio): number {
  return p.companies.reduce((n, c) => n + c.findings.filter((f) => f.severity === "critical").length, 0);
}

export interface ScopedVendorConcentration extends VendorConcentration {
  portfolioCount: number; // how many portcos in the WHOLE portfolio use this vendor
}

/**
 * Vendor concentration for a slice of the portfolio, with the whole-portfolio count on each row.
 * "2 of 2 Healthcare, 7 of 8 portfolio" tells the owner more than "100%".
 */
export function vendorConcentrationScoped(full: Portfolio, slice: Portfolio): ScopedVendorConcentration[] {
  const whole = new Map(vendorConcentration(full).map((r) => [r.vendor.trim().toLowerCase(), r.companies.length]));
  return vendorConcentration(slice).map((r) => ({
    ...r,
    portfolioCount: whole.get(r.vendor.trim().toLowerCase()) ?? r.companies.length,
  }));
}

/**
 * Shared vulnerabilities that touch at least one company in the slice, matched across the WHOLE
 * portfolio. Filtering to Healthcare should still show that its CVE is also at two Industrials portcos,
 * because one fix may cover all of them.
 */
export function sharedVulnerabilitiesTouching(full: Portfolio, slice: Portfolio): SharedVulnerability[] {
  const inSlice = new Set(slice.companies.map((c) => c.name));
  return sharedVulnerabilities(full).filter((r) => r.companies.some((name) => inSlice.has(name)));
}

/** Company name -> sector, for labeling companies outside the current filter. */
export function sectorByCompany(p: Portfolio): Record<string, string> {
  return Object.fromEntries(p.companies.map((c) => [c.name, c.sector]));
}

// ---- Company drill-down ---------------------------------------------------
// The owner opens one portco to ask "how does this company sit in my portfolio?",
// not to re-read its findings list. So the context is relative: rank, gap to the
// average, and which of its vendors and vulnerabilities it shares with sibling portcos.

export interface SharedWithOthers {
  key: string; // vendor name or CVE / purl
  label: string; // vendor name or finding title
  others: string[]; // other company names
}

export interface CompanyContext {
  company: PortfolioCompany;
  rank: number; // 1 = riskiest in the portfolio
  of: number;
  portfolioAverage: number;
  delta: number; // company score minus portfolio average
  sectorAverage: number;
  sectorSize: number;
  sharedVendors: SharedWithOthers[]; // vendors this portco shares with others, most shared first
  sharedFindings: SharedWithOthers[]; // CVEs / purls this portco shares with others
}

export function companyContext(p: Portfolio, id: string): CompanyContext | null {
  const company = p.companies.find((c) => c.id === id);
  if (!company) return null;
  const sorted = [...p.companies].sort((a, b) => b.riskScore - a.riskScore);
  const sector = filterBySector(p, company.sector);
  const norm = (s: string) => s.trim().toLowerCase();

  const sharedVendors = company.vendors
    .map((v) => ({
      key: norm(v.name),
      label: v.name,
      others: p.companies.filter((c) => c.id !== id && c.vendors.some((o) => norm(o.name) === norm(v.name))).map((c) => c.name),
    }))
    .filter((r) => r.others.length > 0)
    .sort((a, b) => b.others.length - a.others.length || a.label.localeCompare(b.label));

  const seen = new Set<string>();
  const sharedFindings: SharedWithOthers[] = [];
  for (const f of company.findings) {
    if (!f.cve || seen.has(f.cve)) continue;
    seen.add(f.cve);
    const others = p.companies.filter((c) => c.id !== id && c.findings.some((o) => o.cve === f.cve)).map((c) => c.name);
    if (others.length) sharedFindings.push({ key: f.cve, label: f.title, others });
  }
  sharedFindings.sort((a, b) => b.others.length - a.others.length);

  return {
    company,
    rank: sorted.findIndex((c) => c.id === id) + 1,
    of: p.companies.length,
    portfolioAverage: averageRisk(p),
    delta: company.riskScore - averageRisk(p),
    sectorAverage: averageRisk(sector),
    sectorSize: sector.companies.length,
    sharedVendors,
    sharedFindings,
  };
}
