import { describe, expect, it } from "vitest";
import type { Portfolio, PortfolioCompany, Severity } from "../types";
import mock from "../data/mockPortfolio.json";
import {
  averageRisk,
  companyContext,
  countBySeverity,
  countCritical,
  filterBySector,
  riskBand,
  sectorByCompany,
  sectors,
  sharedVulnerabilities,
  sharedVulnerabilitiesTouching,
  vendorConcentration,
  vendorConcentrationScoped,
} from "./crossPortfolio";

// Small helper so each test can build just the companies it needs.
function company(overrides: Partial<PortfolioCompany> & { name: string }): PortfolioCompany {
  return { id: overrides.name, sector: "Test", riskScore: 50, vendors: [], findings: [], ...overrides };
}
function portfolio(companies: PortfolioCompany[]): Portfolio {
  return { fund: "Test Fund", generatedAt: "2026-01-01T00:00:00Z", companies };
}

describe("vendorConcentration", () => {
  it("reports the share of portcos using each vendor, highest first", () => {
    const p = portfolio([
      company({ name: "A", vendors: [{ name: "CloudCo", category: "Cloud", critical: true }] }),
      company({ name: "B", vendors: [{ name: "CloudCo", category: "Cloud", critical: false }] }),
      company({ name: "C", vendors: [{ name: "PayCo", category: "Payroll", critical: true }] }),
      company({ name: "D", vendors: [] }),
    ]);
    const rows = vendorConcentration(p);
    expect(rows[0]).toMatchObject({ vendor: "CloudCo", share: 0.5, criticalFor: 1, companies: ["A", "B"] });
    expect(rows[1]).toMatchObject({ vendor: "PayCo", share: 0.25, criticalFor: 1 });
  });

  it("treats the same vendor name with different case or spacing as one vendor", () => {
    const p = portfolio([
      company({ name: "A", vendors: [{ name: "CloudCo", category: "Cloud", critical: true }] }),
      company({ name: "B", vendors: [{ name: " cloudco ", category: "Cloud", critical: true }] }),
    ]);
    const rows = vendorConcentration(p);
    expect(rows).toHaveLength(1);
    expect(rows[0].share).toBe(1);
  });

  it("returns an empty list for an empty portfolio", () => {
    expect(vendorConcentration(portfolio([]))).toEqual([]);
  });
});

describe("sharedVulnerabilities", () => {
  const vpn = { title: "Unpatched VPN", severity: "critical" as Severity, category: "Patching", cve: "CVE-1" };

  it("only returns CVEs seen at two or more portcos", () => {
    const p = portfolio([
      company({ name: "A", findings: [{ id: "1", ...vpn }] }),
      company({ name: "B", findings: [{ id: "2", ...vpn }] }),
      company({ name: "C", findings: [{ id: "3", ...vpn, cve: "CVE-2", title: "Lonely bug" }] }),
    ]);
    const rows = sharedVulnerabilities(p);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ cve: "CVE-1", companies: ["A", "B"] });
  });

  it("ignores findings without a CVE even if the title matches", () => {
    const noCve = { id: "x", title: "No MFA", severity: "high" as Severity, category: "Access control" };
    const p = portfolio([company({ name: "A", findings: [noCve] }), company({ name: "B", findings: [noCve] })]);
    expect(sharedVulnerabilities(p)).toEqual([]);
  });

  it("sorts by number of affected portcos, most first", () => {
    const p = portfolio([
      company({ name: "A", findings: [{ id: "1", ...vpn }, { id: "2", ...vpn, cve: "CVE-2" }] }),
      company({ name: "B", findings: [{ id: "3", ...vpn }, { id: "4", ...vpn, cve: "CVE-2" }] }),
      company({ name: "C", findings: [{ id: "5", ...vpn, cve: "CVE-2" }] }),
    ]);
    expect(sharedVulnerabilities(p).map((r) => r.cve)).toEqual(["CVE-2", "CVE-1"]);
  });
});

describe("countBySeverity", () => {
  it("counts findings in each severity bucket, with zeros for empty ones", () => {
    const c = company({
      name: "A",
      findings: [
        { id: "1", title: "a", severity: "critical", category: "x" },
        { id: "2", title: "b", severity: "high", category: "x" },
        { id: "3", title: "c", severity: "high", category: "x" },
      ],
    });
    expect(countBySeverity(c)).toEqual({ critical: 1, high: 2, medium: 0, low: 0 });
  });
});

describe("averageRisk", () => {
  it("rounds the mean risk score", () => {
    const p = portfolio([company({ name: "A", riskScore: 70 }), company({ name: "B", riskScore: 61 })]);
    expect(averageRisk(p)).toBe(66); // 65.5 rounds up
  });

  it("is 0 for an empty portfolio instead of dividing by zero", () => {
    expect(averageRisk(portfolio([]))).toBe(0);
  });
});

describe("riskBand", () => {
  it("uses 70 and 45 as the band boundaries", () => {
    expect(riskBand(70)).toBe("High");
    expect(riskBand(69)).toBe("Elevated");
    expect(riskBand(45)).toBe("Elevated");
    expect(riskBand(44)).toBe("Moderate");
  });
});

describe("sector filter helpers", () => {
  const cloud = { name: "CloudCo", category: "Cloud", critical: true };
  const vpn = { title: "Unpatched VPN", severity: "critical" as Severity, category: "Patching", cve: "CVE-1" };
  const full = portfolio([
    company({ name: "H1", sector: "Healthcare", riskScore: 80, vendors: [cloud], findings: [{ id: "1", ...vpn }] }),
    company({ name: "H2", sector: "Healthcare", riskScore: 82, vendors: [cloud], findings: [] }),
    company({ name: "I1", sector: "Industrials", riskScore: 40, vendors: [cloud], findings: [{ id: "2", ...vpn }] }),
    company({ name: "C1", sector: "Consumer", riskScore: 30, vendors: [], findings: [] }),
  ]);

  it("lists distinct sectors alphabetically", () => {
    expect(sectors(full)).toEqual(["Consumer", "Healthcare", "Industrials"]);
  });

  it("filterBySector keeps only that sector, and null means everything", () => {
    expect(filterBySector(full, "Healthcare").companies.map((c) => c.name)).toEqual(["H1", "H2"]);
    expect(filterBySector(full, null)).toBe(full);
  });

  it("countCritical counts critical findings across the portfolio", () => {
    expect(countCritical(full)).toBe(2);
    expect(countCritical(filterBySector(full, "Healthcare"))).toBe(1);
  });

  it("vendorConcentrationScoped shows the sector share and the whole-portfolio count", () => {
    const rows = vendorConcentrationScoped(full, filterBySector(full, "Healthcare"));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ vendor: "CloudCo", share: 1, companies: ["H1", "H2"], portfolioCount: 3 });
  });

  it("sharedVulnerabilitiesTouching keeps cross-sector matches for the filtered companies", () => {
    const rows = sharedVulnerabilitiesTouching(full, filterBySector(full, "Healthcare"));
    expect(rows).toHaveLength(1);
    expect(rows[0].companies).toEqual(["H1", "I1"]); // I1 is outside Healthcare but still shown
    expect(sharedVulnerabilitiesTouching(full, filterBySector(full, "Consumer"))).toEqual([]);
  });

  it("sectorByCompany maps names to sectors", () => {
    expect(sectorByCompany(full)).toEqual({ H1: "Healthcare", H2: "Healthcare", I1: "Industrials", C1: "Consumer" });
  });
});

// Guards the mock data against the contract in docs/data-contract.md.
describe("mockPortfolio.json matches the data contract", () => {
  const p = mock as Portfolio;
  const severities: Severity[] = ["critical", "high", "medium", "low"];

  it("has unique company ids and risk scores in 0–100", () => {
    const ids = p.companies.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of p.companies) {
      expect(c.riskScore).toBeGreaterThanOrEqual(0);
      expect(c.riskScore).toBeLessThanOrEqual(100);
    }
  });

  it("uses real booleans for vendor.critical and allowed severity values", () => {
    for (const c of p.companies) {
      for (const v of c.vendors) expect(typeof v.critical, `${c.name} / ${v.name}`).toBe("boolean");
      for (const f of c.findings) expect(severities, `${c.name} / ${f.id}`).toContain(f.severity);
    }
  });

  it("has unique finding ids across the portfolio", () => {
    const ids = p.companies.flatMap((c) => c.findings.map((f) => f.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("companyContext", () => {
  const cloud = { name: "CloudCo", category: "Cloud", critical: true };
  const vpn = { title: "Unpatched VPN", severity: "critical" as Severity, category: "Patching", cve: "CVE-1" };
  const p = portfolio([
    company({ name: "A", sector: "Healthcare", riskScore: 80, vendors: [cloud, { name: "Solo", category: "x", critical: false }], findings: [{ id: "1", ...vpn }, { id: "1b", ...vpn, title: "Dup" }] }),
    company({ name: "B", sector: "Healthcare", riskScore: 60, vendors: [{ ...cloud, name: " cloudco " }], findings: [{ id: "2", ...vpn }] }),
    company({ name: "C", sector: "Consumer", riskScore: 40, vendors: [], findings: [{ id: "3", ...vpn }] }),
  ]);

  it("ranks the company and compares it with portfolio and sector averages", () => {
    const ctx = companyContext(p, "B")!;
    expect(ctx).toMatchObject({ rank: 2, of: 3, portfolioAverage: 60, delta: 0, sectorAverage: 70, sectorSize: 2 });
  });

  it("lists vendors and CVEs shared with other portcos, ignoring case and duplicates", () => {
    const ctx = companyContext(p, "A")!;
    expect(ctx.sharedVendors).toEqual([{ key: "cloudco", label: "CloudCo", others: ["B"] }]);
    expect(ctx.sharedFindings).toEqual([{ key: "CVE-1", label: "Unpatched VPN", others: ["B", "C"] }]);
  });

  it("returns null for an unknown id", () => {
    expect(companyContext(p, "nope")).toBeNull();
  });
});
