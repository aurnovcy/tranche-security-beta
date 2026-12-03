import { describe, expect, it } from "vitest";
import type { CompanyAssessment, PillarKey, Resilience, ResilienceMove, RunwayItem } from "../engine/assessmentTypes";
import { engineAssessments } from "../data/engineAssessments";
import { companyResilienceContext, fleetQuantum, fundPlaybooks, fundResilience, playbookKey, rankedMoves, runwayCalendar, whenText } from "./resilienceView";

const AS_OF = "2026-12-03T00:00:00.000Z";

function move(id: string, gain: number, over: Partial<ResilienceMove> = {}): ResilienceMove {
  return { id, pillar: "durability", text: id, short: id, buys: "", effort: "low", owner: "Owner", gain, priority: gain, ...over };
}
function runway(label: string, over: Partial<RunwayItem> = {}): RunwayItem {
  return { id: `platform:${label}`, category: "platform", label, systems: 1, environment: null, status: "ending", detail: "", endsAt: "2027-01-12", months: 1.3, ...over };
}
function resilience(score: number | null, pillars: [number | null, number | null, number | null, number | null], over: Partial<Resilience> = {}): Resilience {
  const keys: PillarKey[] = ["velocity", "exposure", "recoverability", "durability"];
  const scored = keys.filter((_, i) => pillars[i] !== null);
  const weakest = scored.length ? scored.reduce((w, k) => (pillars[keys.indexOf(k)]! < pillars[keys.indexOf(w)]! ? k : w)) : null;
  return {
    asOf: AS_OF,
    score,
    target: 70,
    band: score === null ? "not-measured" : score >= 70 ? "meets" : score >= 60 ? "near" : "below",
    gap: score === null ? null : 70 - score,
    confidence: "medium",
    confidenceReasons: [],
    weakest,
    verdict: "",
    outlook: "",
    pillars: Object.fromEntries(
      keys.map((k, i) => [k, { score: pillars[i], measured: k !== "velocity", basis: "", headline: `${k} headline`, detail: "", label: k, weakest: k === weakest }]),
    ) as Resilience["pillars"],
    plan: { moves: [], projected: score },
    targets: [],
    runway: [],
    assumptions: [],
    ...over,
  };
}
function assessment(name: string, r?: Resilience, over: Partial<CompanyAssessment> = {}): CompanyAssessment {
  return {
    companyId: name,
    name,
    sector: "Test",
    generatedAt: AS_OF,
    scores: { software: 0, crypto: 0, overall: 20, band: "low" },
    actions: [],
    vulnerablePurls: [],
    dependencies: { total: 0, clean: 0, fixable: 0, noFixPath: 0, eol: 0, readyPct: 0 },
    vendors: [],
    crypto: { endpointCount: 0, ready: 0, partial: 0, remediate: 0, readyPct: 0, pqcPlanned: 0, endpoints: [] },
    resilience: r,
    ...over,
  };
}

describe("fundResilience", () => {
  const fund = fundResilience([
    assessment("A", resilience(80, [90, 80, 70, 80], { plan: { moves: [], projected: 85 } })),
    assessment("B", resilience(40, [60, 20, 50, 40], { plan: { moves: [move("hybrid-kem", 5)], projected: 72 } })),
    assessment("C", resilience(20, [60, 40, 0, 30], { plan: { moves: [], projected: 30 } }), { scores: { software: 0, crypto: 0, overall: 80, band: "critical" } }),
    assessment("D"), // older engine output, no resilience
  ])!;

  it("ranks least resilient first and averages only scored portcos", () => {
    expect(fund.rows.map((r) => r.name)).toEqual(["C", "B", "A"]);
    expect(fund.average).toBe(47); // (80 + 40 + 20) / 3
    expect(fund.projectedAverage).toBe(62); // (85 + 72 + 30) / 3
    expect(fund.target).toBe(70);
  });

  it("counts portcos meeting target now and after their top three moves", () => {
    expect(fund.meeting).toBe(1);
    expect(fund.meetingAfter).toBe(2);
  });

  it("finds the pillar that holds the fund back", () => {
    expect(fund.pillarAverages).toEqual({ velocity: 70, exposure: 47, recoverability: 40, durability: 50 });
    expect(fund.weakestPillar).toBe("recoverability");
    expect(fund.weakestCounts).toMatchObject({ exposure: 1, recoverability: 2 });
    expect(fund.estimatedPillars).toBe(3); // velocity is estimated at each
  });

  it("flags portcos whose risk score looks safe but whose resilience is below target", () => {
    expect(fund.lookSafe.map((r) => r.name)).toEqual(["B"]); // C is below too, but its risk score already says so
  });

  it("leaves unmeasured pillars out and returns null with no resilience data", () => {
    const partial = fundResilience([assessment("A", resilience(50, [50, null, null, 50])), assessment("B", resilience(null, [null, null, null, null]))])!;
    expect(partial.pillarAverages.exposure).toBeNull();
    expect(partial.scored).toBe(1);
    expect(partial.rows.map((r) => r.name)).toEqual(["A", "B"]);
    expect(fundResilience([assessment("D")])).toBeNull();
  });
});

describe("runwayCalendar", () => {
  const cliffs = runwayCalendar([
    assessment("A", resilience(50, [50, 50, 50, 50], { runway: [runway("Windows Server 2016", { systems: 18 }), runway("CentOS Linux 7", { status: "unsafe-now", endsAt: "2024-06-30", systems: 5 })] })),
    assessment("B", resilience(50, [50, 50, 50, 50], { runway: [runway("Windows Server 2016", { systems: 6 }), runway("Windows 10", { status: "extended", endsAt: "2028-10-10", systems: 250 })] })),
    assessment("C", resilience(50, [50, 50, 50, 50], { runway: [runway("left-pad 1.0.0", { id: "package:x", category: "supplier", status: "unsafe-now", endsAt: null })] })),
  ]);

  it("groups the same platform across portcos into one shared cliff", () => {
    const ws = cliffs.find((c) => c.label === "Windows Server 2016")!;
    expect(ws).toMatchObject({ shared: true, systems: 24, days: 40, bucket: "90d" });
    expect(ws.companies.map((c) => c.name)).toEqual(["A", "B"]);
  });

  it("orders past cliffs first, then by date", () => {
    expect(cliffs.map((c) => c.label)).toEqual(["CentOS Linux 7", "left-pad 1.0.0", "Windows Server 2016", "Windows 10"]);
    expect(cliffs.map((c) => c.bucket)).toEqual(["past", "past", "90d", "later"]);
  });

  it("writes the distance as a phrase", () => {
    expect(whenText(cliffs[2])).toBe("Jan 12, 2027 · in 40 days");
    expect(whenText(cliffs[0])).toBe("Since Jun 30, 2024");
    expect(whenText(cliffs[1])).toBe("No supported version");
  });
});

describe("fundPlaybooks and rankedMoves", () => {
  const list = [
    assessment("A", resilience(50, [50, 50, 50, 50], { plan: { projected: 60, moves: [move("isolate:Backup vault", 31, { pillar: "recoverability", effort: "medium", priority: 15.5 }), move("platform:Windows Server 2016", 1)] } })),
    assessment("B", resilience(50, [50, 50, 50, 50], { plan: { projected: 60, moves: [move("isolate:DR site", 4, { pillar: "recoverability" }), move("perimeter:a:1", 2), move("perimeter:b:2", 3)] } })),
    assessment("C", resilience(50, [50, 50, 50, 50], { plan: { projected: 60, moves: [move("platform:Windows Server 2016", 2), move("platform:CentOS Linux 7", 1)] } })),
  ];
  const books = fundPlaybooks(list);

  it("joins the same kind of work across portcos even when names differ", () => {
    expect(playbookKey("isolate:Backup vault")).toBe("isolate");
    expect(playbookKey("platform:Windows Server 2016")).toBe("platform:Windows Server 2016");
    const isolate = books.find((b) => b.key === "isolate")!;
    expect(isolate).toMatchObject({ shared: true, totalGain: 35, companies: ["A", "B"], label: "Isolate recovery environments from production" });
    expect(books.find((b) => b.key === "platform:Windows Server 2016")).toMatchObject({ shared: true, totalGain: 3, label: "Extend or migrate Windows Server 2016" });
  });

  it("counts a portco once when it has two moves in one program", () => {
    const perimeter = books.find((b) => b.key === "perimeter")!;
    expect(perimeter.companies).toEqual(["B"]);
    expect(perimeter.moves).toHaveLength(2);
    expect(perimeter.shared).toBe(false);
  });

  it("puts shared programs first, then the largest gain", () => {
    expect(books.slice(0, 2).map((b) => b.key)).toEqual(["isolate", "platform:Windows Server 2016"]);
  });

  it("ranks every move by gain per effort and names the portco", () => {
    const ranked = rankedMoves(list);
    expect(ranked[0]).toMatchObject({ id: "isolate:Backup vault", companyName: "A" });
    expect(ranked).toHaveLength(7);
  });

  it("tells one portco which siblings share its moves and cliffs", () => {
    const withRunway = [
      assessment("A", resilience(30, [50, 50, 50, 50], { runway: [runway("Windows Server 2016")], plan: { projected: 40, moves: [move("hybrid-kem", 3)] } })),
      assessment("B", resilience(60, [50, 50, 50, 50], { runway: [runway("Windows Server 2016")], plan: { projected: 70, moves: [move("hybrid-kem", 2)] } })),
    ];
    const ctx = companyResilienceContext(withRunway, "B")!;
    expect(ctx).toMatchObject({ rank: 2, of: 2, fundAverage: 45 });
    expect(ctx.moveSiblings["hybrid-kem"]).toEqual(["A"]);
    expect(ctx.cliffSiblings["platform:Windows Server 2016"]).toEqual(["A"]);
    expect(companyResilienceContext(withRunway, "Z")).toBeNull();
  });
});

describe("fleetQuantum", () => {
  it("sums endpoint counts and returns null without Quantum Safe data", () => {
    const q = (p: number, e: number) => ({ planningYear: 2030, endpointCount: p + e, protected: p, exposed: e, blocked: 0, classical: 0, harvestNowDecryptLater: e, safePct: 0 });
    expect(fleetQuantum([assessment("A", undefined, { quantum: q(1, 3) }), assessment("B", undefined, { quantum: q(2, 2) })])).toMatchObject({ endpoints: 8, protected: 3, exposed: 5, safePct: 38 });
    expect(fleetQuantum([assessment("A")])).toBeNull();
  });
});

// The real engine output must keep the shape these views read (contract v0.3 and v0.4 addenda).
describe("engine output", () => {
  it("carries resilience, runway, and plan fields for every portco", () => {
    expect(engineAssessments.length).toBeGreaterThan(0);
    for (const a of engineAssessments) {
      const r = a.resilience!;
      expect(r, a.name).toBeTruthy();
      expect(typeof r.target).toBe("number");
      for (const p of ["velocity", "exposure", "recoverability", "durability"] as PillarKey[]) expect(r.pillars[p], `${a.name} ${p}`).toHaveProperty("score");
      for (const m of r.plan.moves) expect(typeof m.gain).toBe("number");
      for (const x of r.runway) expect(["unsafe-now", "ending", "extended", "safe"]).toContain(x.status);
      expect(a.quantum?.endpointCount).toBeGreaterThan(0);
    }
    expect(fundResilience(engineAssessments)!.scored).toBe(engineAssessments.length);
    expect(runwayCalendar(engineAssessments).some((c) => c.shared)).toBe(true);
  });
});
