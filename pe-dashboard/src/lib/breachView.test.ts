import { describe, expect, it } from "vitest";
import type { CompanyAssessment, DrillEntry, Isolation, Resilience, ResilienceMove, SupplierRow } from "../engine/assessmentTypes";
import { engineAssessments } from "../data/engineAssessments";
import { absorb, entryPointScenarios, thirdPartyScenarios } from "./breachView";

function move(id: string): ResilienceMove {
  return { id, pillar: "recoverability", text: id, short: id, buys: "", effort: "low", owner: "Owner", gain: 5, priority: 5 };
}
function pillar(score: number, extra: object = {}) {
  return { score, measured: true, basis: "", headline: "", detail: "", label: "", weakest: false, ...extra };
}
function entry(service: string, crownReached: number, crownTotal: number, over: Partial<DrillEntry> = {}): DrillEntry {
  return {
    id: `${service}:1`, host: `${service.toLowerCase()}.example`, port: 1, service, product: null, severity: "low", environment: "Corporate network", hops: [],
    crownReached, crownTotal, crownPct: crownTotal ? Math.round((100 * crownReached) / crownTotal) : 0, cut: null, recoveryHit: [], recoveryHeld: [], untested: true, ...over,
  };
}
interface Shape {
  blast?: number | null;
  vault?: Isolation;
  untested?: boolean;
  moves?: string[];
  entries?: DrillEntry[];
  vendors?: SupplierRow[];
  vulnerablePurls?: string[];
}
function company(name: string, s: Shape = {}): CompanyAssessment {
  const vault = s.vault ?? "logically-isolated";
  const resilience: Resilience = {
    asOf: "2026-12-03T00:00:00.000Z", score: 50, target: 70, band: "below", gap: 20, confidence: "medium", confidenceReasons: [], weakest: "exposure", verdict: "", outlook: "",
    pillars: {
      velocity: pillar(50),
      exposure: pillar(50, { blastRadiusPct: s.blast === undefined ? 10 : s.blast }),
      recoverability: pillar(50, { connected: vault === "connected" ? ["Backup vault"] : [], untested: s.untested ?? false }),
      durability: pillar(50),
    },
    plan: { moves: (s.moves ?? []).map(move), projected: 60 },
    targets: [], runway: [], assumptions: [],
    drill: s.entries ? { assumed: true, entries: s.entries, crownTotal: s.entries[0]?.crownTotal ?? 0 } : null,
  };
  return {
    companyId: name, name, sector: "Test", generatedAt: "2026-12-03T00:00:00.000Z",
    scores: { software: 0, crypto: 0, overall: 20, band: "low" }, actions: [], vulnerablePurls: s.vulnerablePurls ?? [],
    dependencies: { total: 0, clean: 0, fixable: 0, noFixPath: 0, eol: 0, readyPct: 0 },
    vendors: s.vendors ?? [],
    crypto: { endpointCount: 0, ready: 0, partial: 0, remediate: 0, readyPct: 0, pqcPlanned: 0, endpoints: [] },
    controls: {
      exposureScore: 0, band: "low", perimeter: { score: 0 }, segmentation: { score: 0, coveragePct: 0 }, isolation: { score: 0 }, legacy: { score: 0 }, findings: [],
      environments: [{ name: "Backup vault", criticality: "high", workloads: 4, segmented: 4, flat: false, isolation: vault, isolationRequired: true }],
    },
    resilience,
  };
}
const supplier = (vendor: string, components: string[]): SupplierRow => ({ vendor, components, criticalComponents: 0, tier: "stable", options: [] });

describe("absorb", () => {
  it("puts recovery first: a connected backup vault outranks a wide blast radius", () => {
    const a = absorb(company("A", { vault: "connected", blast: 90, moves: ["segment:Core", "isolate:Backup vault"] }));
    expect(a.outlook).toBe("recovery-at-risk");
    expect(a.reason).toBe("Backup vault is on the production network, so an intruder who spreads can reach the backups.");
    expect(a.firstMove?.id).toBe("isolate:Backup vault");
  });

  it("flags wide spread at 50% of crown-jewel workloads outside segments", () => {
    expect(absorb(company("A", { blast: 50, moves: ["segment:Clinical"] }))).toMatchObject({ outlook: "wide-spread", firstMove: { id: "segment:Clinical" } });
    expect(absorb(company("A", { blast: 49, untested: true, moves: ["restore-test"] }))).toMatchObject({ outlook: "unproven", firstMove: { id: "restore-test" } });
  });

  it("is contained only when backups are isolated and tested, and unknown without an inventory", () => {
    expect(absorb(company("A", { vault: "air-gapped" }))).toMatchObject({ outlook: "contained", firstMove: null, recoveryIsolation: "air-gapped" });
    const bare = company("A", { blast: null });
    bare.controls = null;
    expect(absorb(bare).outlook).toBe("unknown");
    expect(absorb({ ...company("A"), resilience: undefined }).outlook).toBe("unknown");
  });
});

describe("thirdPartyScenarios", () => {
  const list = [
    company("A", { blast: 63, vendors: [supplier("OpenJS", ["express@4.17.1", "lodash@4.17.20"]), supplier("Unknown supplier", ["x@1.0.0"])], vulnerablePurls: ["pkg:npm/lodash@4.17.20"] }),
    company("B", { vault: "connected", vendors: [supplier("OpenJS", ["express@4.17.1"]), supplier("Solo", ["solo@1.0.0"])] }),
    company("C", { untested: true, vendors: [supplier("OpenJS", ["express@4.18.2"])] }),
    company("D"),
  ];
  const scenarios = thirdPartyScenarios(list);

  it("ranks suppliers by portcos reached and leaves out the unknown supplier", () => {
    expect(scenarios.map((s) => s.vendor)).toEqual(["OpenJS", "Solo"]);
    expect(scenarios[0]).toMatchObject({ share: 0.75, componentCount: 3, atRisk: 1, wideSpread: 1, untested: 1, notReached: ["D"] });
  });

  it("orders reached portcos worst outlook first and names the ones that could not recover", () => {
    expect(scenarios[0].reached.map((r) => `${r.name}:${r.absorb.outlook}`)).toEqual(["B:recovery-at-risk", "A:wide-spread", "C:unproven"]);
    expect(scenarios[0].headline).toBe("If OpenJS is compromised, 3 of 4 portcos are reached, and B could not count on its backups.");
    expect(thirdPartyScenarios([list[0], list[3]])[0].headline).toBe("If OpenJS is compromised, 1 of 2 portcos are reached.");
  });

  it("marks components that are already on the portco's vulnerable list", () => {
    expect(scenarios[0].reached.find((r) => r.name === "A")!.vulnerable).toEqual(["lodash@4.17.20"]);
  });
});

describe("entryPointScenarios", () => {
  const view = entryPointScenarios([
    company("A", { entries: [entry("RDP", 80, 126, { severity: "critical" }), entry("SSL VPN", 80, 126), entry("HTTPS", 80, 126)] }),
    company("B", { entries: [entry("SSH", 0, 90, { severity: "high", recoveryHit: ["Backup vault"] }), entry("HTTPS", 0, 90)] }),
    company("C", { entries: [entry("HTTPS", 0, 34), entry("SSL VPN", 0, 34, { severity: "medium" })] }),
    company("D"),
  ]);

  it("ranks portcos by crown-jewel workloads reached and sums the fund", () => {
    expect(view.rows.map((r) => r.name)).toEqual(["A", "B", "C"]);
    expect(view).toMatchObject({ crownReached: 80, crownTotal: 250, crownPct: 32, recoveryHit: 1, noDrill: ["D"] });
    expect(view.rows[0].worst.service).toBe("RDP");
  });

  it("finds the same remote-access door at several portcos and leaves public web out", () => {
    expect(view.sharedDoors.map((d) => d.service)).toEqual(["SSL VPN"]);
    expect(view.sharedDoors[0]).toMatchObject({ severity: "medium" });
    expect(view.sharedDoors[0].companies.map((c) => c.name)).toEqual(["A", "C"]);
  });
});

// The real engine output must keep the shape the breach view reads.
describe("engine output", () => {
  it("carries a breach drill and recovery environments for every portco", () => {
    for (const a of engineAssessments) {
      expect(a.resilience?.drill?.entries.length, a.name).toBeGreaterThan(0);
      expect(a.controls?.environments?.some((e) => e.isolationRequired), a.name).toBe(true);
      expect(absorb(a).outlook, a.name).not.toBe("unknown");
    }
    expect(thirdPartyScenarios(engineAssessments)[0].reached.length).toBeGreaterThan(1);
    expect(entryPointScenarios(engineAssessments).rows).toHaveLength(engineAssessments.length);
  });
});
