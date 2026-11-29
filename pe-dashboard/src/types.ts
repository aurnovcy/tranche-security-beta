// Mirrors docs/data-contract.md. Change the doc first, then this file.

export type Severity = "critical" | "high" | "medium" | "low";

export interface Vendor {
  name: string;
  category: string;
  critical: boolean;
}

export interface Finding {
  id: string;
  title: string;
  severity: Severity;
  category: string;
  cve?: string;
}

export interface PortfolioCompany {
  id: string;
  name: string;
  sector: string;
  riskScore: number; // 0–100, higher = riskier
  vendors: Vendor[];
  findings: Finding[];
}

export interface Portfolio {
  fund: string;
  generatedAt: string;
  companies: PortfolioCompany[];
}
