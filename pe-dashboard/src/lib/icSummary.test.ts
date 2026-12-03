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

  it("leads with resilience when the engine supplies it, and keeps concentration as an ask", () => {
    const row = (id: string, score: number, projected: number, riskBand: "low" | "critical") => ({
      id, name: id, sector: "Test", score, target: 70, band: score >= 70 ? ("meets" as const) : ("below" as const), gap: 70 - score, confidence: "medium" as const,
      weakest: "recoverability" as const, weakestHeadline: "Backup vault is on the production network.",
      pillars: { velocity: 60, exposure: 50, recoverability: 10, durability: 40 }, estimated: [], projected,
      topMove: { id: "isolate:Backup vault", pillar: "recoverability" as const, text: "Isolate Backup vault from production", short: "isolate backup vault", buys: "", effort: "medium" as const, owner: "IT operations", gain: 31, priority: 15.5 },
      riskScore: 20, riskBand,
    });
    const rows = [row("B", 18, 62, "low"), row("A", 75, 80, "critical")];
    const fund = {
      rows, scored: 2, average: 47, projectedAverage: 71, meeting: 1, meetingAfter: 1, target: 70,
      pillarAverages: { velocity: 60, exposure: 50, recoverability: 10, durability: 40 }, weakestPillar: "recoverability" as const,
      weakestCounts: { velocity: 0, exposure: 0, recoverability: 2, durability: 0 }, estimatedPillars: 0, lookSafe: [rows[0]],
    };
    const co = (name: string, systems: number) => ({ id: name, name, systems, status: "ending" as const, detail: "", environment: null });
    const cliffs = [{ key: "platform:Windows Server 2016", category: "platform" as const, label: "Windows Server 2016", status: "ending" as const, endsAt: "2027-01-12", days: 40, bucket: "90d" as const, systems: 24, companies: [co("A", 18), co("B", 6)], shared: true }];
    const r = icSummary(p, null, { fund, cliffs, playbooks: [] });
    expect(r.mode).toBe("resilience");
    expect(r.headline).toBe("1 of 2 portcos meets the resilience target of 70");
    expect(r.standfirst).toContain("held back most by recoverability (fund average 10)");
    expect(r.standfirst).toContain("B scores low on risk but below target on resilience.");
    expect(r.kpis[3]).toMatchObject({ label: "Next shared deadline", value: "40 days" });
    expect(r.ledger[0]).toMatchObject({ name: "B", resilience: 18, projected: 62, cappedBy: "Recoverability" });
    expect(r.asks[0]).toBe("Direct B to isolate backup vault: it lifts resilience from 18 to 49 on its own, and its top three moves reach 62.");
    expect(r.asks[1]).toContain("Run Windows Server 2016 as one program across A and B: 24 systems leave support on Jan 12, 2027.");
    expect(r.asks.some((a) => a.includes("CloudCo"))).toBe(true);
    expect(icSummary(p).mode).toBe("risk");
  });

  it("adds fleet readiness when the risk engine data is available", () => {
    const fleet = { endpoints: 4, ready: 1, partial: 1, remediate: 2, endpointsReadyPct: 25, dependencies: 8, clean: 6, dependenciesReadyPct: 75, pqcPlanned: 4 };
    const withFleet = icSummary(p, fleet);
    expect(withFleet.kpis[withFleet.kpis.length - 1]).toMatchObject({ label: "Endpoints ready", value: "25%" });
    expect(withFleet.asks.some((a) => a.startsWith("Direct 2 endpoints"))).toBe(true);
  });
});
