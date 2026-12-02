import { describe, expect, it } from "vitest";
import type { CompanyAssessment } from "../engine/assessmentTypes";
import { engineAssessments } from "../data/engineAssessments";
import { actionPurl, severityFor, toPortfolio, toPortfolioCompany } from "./fromAssessments";
import { sharedVulnerabilities, vendorConcentration } from "./crossPortfolio";

function assessment(over: Partial<CompanyAssessment> & { companyId: string; name: string }): CompanyAssessment {
  return {
    sector: "Test",
    generatedAt: "2026-11-29T00:00:00.000Z",
    scores: { software: 10, crypto: 10, overall: 10, band: "low" },
    actions: [],
    vulnerablePurls: [],
    dependencies: { total: 0, clean: 0, fixable: 0, noFixPath: 0, eol: 0, readyPct: 0 },
    vendors: [],
    crypto: { endpointCount: 0, ready: 0, partial: 0, remediate: 0, readyPct: 0, pqcPlanned: 0, endpoints: [] },
    ...over,
  };
}
const axios = { id: "sw-vuln:pkg:npm/axios@0.21.1", area: "software" as const, title: "axios 0.21.1 has 1 known vulnerability", action: "Upgrade", effort: "low" as const, scoreReduction: 6, priority: 6 };
const tls = { id: "cr-tls:api.example", area: "crypto" as const, title: "TLS 1.0 is enabled", action: "Disable", effort: "low" as const, scoreReduction: 3, priority: 3 };

describe("toPortfolioCompany", () => {
  it("maps overall score, suppliers, and actions into the v0.1 shape", () => {
    const c = toPortfolioCompany(
      assessment({
        companyId: "pc-9",
        name: "Nine",
        scores: { software: 1, crypto: 1, overall: 55.4, band: "high" },
        actions: [axios, tls],
        vulnerablePurls: ["pkg:npm/axios@0.21.1"],
        vendors: [
          { vendor: "OpenJS Foundation", components: ["express@4.17.1"], criticalComponents: 0, tier: "stable", options: [] },
          { vendor: "Unknown supplier", components: ["@x/y@1.0.0"], criticalComponents: 0, tier: "stable", options: [] },
          { vendor: "Community maintainers", components: ["request@2.88.2"], criticalComponents: 0, tier: "act", options: [] },
        ],
      }),
    );
    expect(c).toMatchObject({ id: "pc-9", name: "Nine", riskScore: 55 });
    expect(c.vendors.map((v) => [v.name, v.critical])).toEqual([
      ["OpenJS Foundation", false],
      ["Community maintainers", true],
    ]);
    expect(c.findings.map((f) => [f.severity, f.cve])).toEqual([
      ["critical", "pkg:npm/axios@0.21.1"],
      ["high", undefined],
    ]);
    expect(c.findings[0].id).toBe("pc-9:sw-vuln:pkg:npm/axios@0.21.1");
  });

  it("clamps the score into 0–100", () => {
    expect(toPortfolioCompany(assessment({ companyId: "a", name: "A", scores: { software: 0, crypto: 0, overall: 140, band: "critical" } })).riskScore).toBe(100);
  });
});

describe("severityFor / actionPurl", () => {
  it("keeps a software vulnerability at high unless the package is on the vulnerable list", () => {
    expect(severityFor(axios, [])).toBe("high");
    expect(severityFor(axios, ["pkg:npm/axios@0.21.1"])).toBe("critical");
  });
  it("uses the action kind for crypto fixes and only extracts purls from software actions", () => {
    expect(severityFor({ ...tls, id: "cr-expired:x" }, [])).toBe("critical");
    expect(severityFor({ ...tls, id: "cr-expiring:x" }, [])).toBe("medium");
    expect(actionPurl(tls)).toBeUndefined();
    expect(actionPurl(axios)).toBe("pkg:npm/axios@0.21.1");
  });
  it("does not treat supplier or end-of-life actions as shared vulnerabilities, even for a vulnerable package", () => {
    const supplier = { ...axios, id: "sw-supplier:pkg:npm/axios@0.21.1", title: "No supplier recorded for axios" };
    const eol = { ...axios, id: "sw-eol:pkg:npm/axios@0.21.1", title: "axios 0.21.1 is end-of-life" };
    expect(actionPurl(supplier)).toBeUndefined();
    expect(severityFor(supplier, ["pkg:npm/axios@0.21.1"])).toBe("low");
    expect(severityFor(eol, ["pkg:npm/axios@0.21.1"])).toBe("high");
  });
});

describe("toPortfolio feeds the existing cross-portfolio analysis", () => {
  const p = toPortfolio([
    assessment({ companyId: "a", name: "A", actions: [axios], vulnerablePurls: ["pkg:npm/axios@0.21.1"], vendors: [{ vendor: "OpenJS Foundation", components: ["express@4.17.1"], criticalComponents: 0, tier: "stable", options: [] }] }),
    assessment({ companyId: "b", name: "B", actions: [axios], vulnerablePurls: ["pkg:npm/axios@0.21.1"], vendors: [{ vendor: "OpenJS Foundation", components: ["express@4.17.1"], criticalComponents: 0, tier: "stable", options: [] }] }),
  ]);
  it("surfaces the same vulnerable package at two portcos as a shared vulnerability", () => {
    expect(sharedVulnerabilities(p)).toMatchObject([{ cve: "pkg:npm/axios@0.21.1", companies: ["A", "B"] }]);
  });
  it("surfaces supplier concentration", () => {
    expect(vendorConcentration(p)[0]).toMatchObject({ vendor: "OpenJS Foundation", share: 1 });
  });
  it("takes the latest generatedAt", () => {
    expect(p.generatedAt).toBe("2026-11-29T00:00:00.000Z");
  });
});

describe("risk-engine/out assessments load and adapt cleanly", () => {
  it("finds at least one assessment with the fields the adapter needs", () => {
    expect(engineAssessments.length).toBeGreaterThan(0);
    for (const a of engineAssessments) {
      expect(typeof a.companyId).toBe("string");
      expect(a.scores.overall).toBeGreaterThanOrEqual(0);
      expect(Array.isArray(a.vendors)).toBe(true);
      expect(Array.isArray(a.actions)).toBe(true);
    }
  });
  it("produces a contract-valid portfolio with unique ids", () => {
    const p = toPortfolio(engineAssessments);
    const ids = p.companies.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    const findingIds = p.companies.flatMap((c) => c.findings.map((f) => f.id));
    expect(new Set(findingIds).size).toBe(findingIds.length);
    for (const c of p.companies) {
      expect(c.riskScore).toBeGreaterThanOrEqual(0);
      expect(c.riskScore).toBeLessThanOrEqual(100);
      for (const v of c.vendors) expect(typeof v.critical).toBe("boolean");
    }
  });
});
