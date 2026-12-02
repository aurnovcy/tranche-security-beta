import { describe, expect, it } from "vitest";
import type { Portfolio, PortfolioCompany, Severity } from "../types";
import { icSummary } from "./icSummary";

function company(over: Partial<PortfolioCompany> & { name: string }): PortfolioCompany {
  return { id: over.name, sector: "Test", riskScore: 50, vendors: [], findings: [], ...over };
}
function portfolio(companies: PortfolioCompany[]): Portfolio {
  return { fund: "Test Fund", generatedAt: "2026-11-29T00:00:00Z", companies };
}
const cloud = { name: "CloudCo", category: "Cloud", critical: true };
const vpn = { title: "Unpatched VPN", severity: "critical" as Severity, category: "Patching", cve: "CVE-1" };

describe("icSummary", () => {
  const p = portfolio([
    company({ name: "A", riskScore: 80, vendors: [cloud], findings: [{ id: "1", ...vpn }] }),
    company({ name: "B", riskScore: 72, vendors: [cloud], findings: [{ id: "2", ...vpn }] }),
    company({ name: "C", riskScore: 30, vendors: [cloud] }),
    company({ name: "D", riskScore: 20 }),
  ]);
  const s = icSummary(p);

  it("leads with vendor concentration when a vendor reaches 50% of 3+ portcos", () => {
    expect(s.headline).toBe("3 of 4 portcos depend on CloudCo");
    expect(s.standfirst).toContain("2 portcos are in the high band");
    expect(s.standfirst).toContain("Unpatched VPN is open at 2 portcos");
  });

  it("ranks the ledger by risk and names the worst finding", () => {
    expect(s.ledger.map((l) => l.name)).toEqual(["A", "B", "C", "D"]);
    expect(s.ledger[0]).toMatchObject({ band: "High", critical: 1, topFinding: "Unpatched VPN" });
    expect(s.ledger[3].topFinding).toBeNull();
  });

  it("turns the findings into committee asks", () => {
    expect(s.asks[0]).toContain("CloudCo");
    expect(s.asks[1]).toContain('"Unpatched VPN"');
    expect(s.asks.some((a) => a.startsWith("Put A (score 80)"))).toBe(true);
  });

  it("falls back to shared vulnerability, then average, when nothing is concentrated", () => {
    const noVendors = portfolio([company({ name: "A", findings: [{ id: "1", ...vpn }] }), company({ name: "B", findings: [{ id: "2", ...vpn }] })]);
    expect(icSummary(noVendors).headline).toBe("Unpatched VPN is open at 2 portcos");
    expect(icSummary(portfolio([company({ name: "A", riskScore: 40 })])).headline).toBe("Average cyber risk is 40 of 100 across 1 portco");
    expect(icSummary(portfolio([])).asks).toEqual(["No portfolio-level action needed this quarter. Continue monitoring."]);
  });

  it("adds fleet readiness when the risk engine data is available", () => {
    const fleet = { endpoints: 4, ready: 1, partial: 1, remediate: 2, endpointsReadyPct: 25, dependencies: 8, clean: 6, dependenciesReadyPct: 75, pqcPlanned: 4 };
    const withFleet = icSummary(p, fleet);
    expect(withFleet.kpis[withFleet.kpis.length - 1]).toMatchObject({ label: "Endpoints ready", value: "25%" });
    expect(withFleet.asks.some((a) => a.startsWith("Direct 2 endpoints"))).toBe(true);
  });
});
