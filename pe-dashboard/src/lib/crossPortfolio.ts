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
