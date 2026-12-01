import { describe, expect, it } from "vitest";
import type { CompanyAssessment, SupplierRow } from "../engine/assessmentTypes";
import { fleetReadiness, purlOf, sharedComponents } from "./engineView";

function supplier(vendor: string, components: string[]): SupplierRow {
  return { vendor, components, criticalComponents: 0, tier: "stable", options: [] };
}
function assessment(name: string, vendors: SupplierRow[], extra: Partial<CompanyAssessment> = {}): CompanyAssessment {
  return {
    companyId: name,
    name,
    sector: "Test",
    generatedAt: "2026-01-01T00:00:00Z",
    scores: { software: 0, crypto: 0, overall: 0, band: "low" },
    actions: [],
    vulnerablePurls: [],
    dependencies: { total: 0, clean: 0, fixable: 0, noFixPath: 0, eol: 0, readyPct: 0 },
    vendors,
    crypto: { endpointCount: 0, ready: 0, partial: 0, remediate: 0, readyPct: 0, pqcPlanned: 0, endpoints: [] },
    ...extra,
  };
}

describe("purlOf", () => {
  it("builds npm purls and encodes scoped names like the engine", () => {
    expect(purlOf("axios@0.21.1")).toBe("pkg:npm/axios@0.21.1");
    expect(purlOf("@scope/pkg@1.0.0")).toBe("pkg:npm/%40scope/pkg@1.0.0");
    expect(purlOf("noversion")).toBeNull();
  });
});

describe("sharedComponents", () => {
  it("lists only package versions at 2+ portcos, critical first", () => {
    const rows = sharedComponents([
      assessment("A", [supplier("OpenJS Foundation", ["express@4.17.1", "lodash@4.17.20"]), supplier("X", ["axios@0.21.1"])], { vulnerablePurls: ["pkg:npm/axios@0.21.1"] }),
      assessment("B", [supplier("OpenJS Foundation", ["express@4.17.1"]), supplier("X", ["axios@0.21.1"])]),
      assessment("C", [supplier("OpenJS Foundation", ["express@4.18.2"])]),
    ]);
    expect(rows.map((r) => [r.component, r.critical, r.companies])).toEqual([
      ["axios@0.21.1", true, ["A", "B"]],
      ["express@4.17.1", false, ["A", "B"]],
    ]);
  });

  it("prefers a named supplier over Unknown supplier for the same component", () => {
    const rows = sharedComponents([
      assessment("A", [supplier("Unknown supplier", ["pg@8.11.3"])]),
      assessment("B", [supplier("node-postgres contributors", ["pg@8.11.3"])]),
    ]);
    expect(rows[0].vendor).toBe("node-postgres contributors");
  });

  it("is empty when nothing overlaps", () => {
    expect(sharedComponents([assessment("A", [supplier("X", ["a@1"])]), assessment("B", [supplier("X", ["b@1"])])])).toEqual([]);
  });
});

describe("fleetReadiness", () => {
  it("sums counts across portcos and computes fleet percentages", () => {
    const f = fleetReadiness([
      assessment("A", [], {
        crypto: { endpointCount: 3, ready: 0, partial: 1, remediate: 2, readyPct: 0, pqcPlanned: 3, endpoints: [] },
        dependencies: { total: 4, clean: 1, fixable: 3, noFixPath: 0, eol: 0, readyPct: 25 },
      }),
      assessment("B", [], {
        crypto: { endpointCount: 1, ready: 1, partial: 0, remediate: 0, readyPct: 100, pqcPlanned: 1, endpoints: [] },
        dependencies: { total: 4, clean: 4, fixable: 0, noFixPath: 0, eol: 0, readyPct: 100 },
      }),
    ]);
    expect(f).toMatchObject({ endpoints: 4, ready: 1, partial: 1, remediate: 2, endpointsReadyPct: 25, dependencies: 8, clean: 5, dependenciesReadyPct: 63, pqcPlanned: 4 });
  });

  it("returns zeros for no assessments instead of dividing by zero", () => {
    expect(fleetReadiness([])).toMatchObject({ endpointsReadyPct: 0, dependenciesReadyPct: 0 });
  });
});
