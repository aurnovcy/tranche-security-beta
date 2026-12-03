import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCompany } from "../src/assess.mjs";
import { assess } from "../src/core.mjs";
import { composite, PILLARS } from "../src/resilience.mjs";

const NOW = new Date("2026-12-03T00:00:00Z");
const contoso = () => loadCompany(new URL("../demo-company/contoso", import.meta.url).pathname);
const run = (c) => assess({ ...c, now: NOW }).resilience;

test("composite is a weighted geometric mean over measured pillars", () => {
  const p = (a, b, c, d) => ({ velocity: { score: a }, exposure: { score: b }, recoverability: { score: c }, durability: { score: d } });
  assert.equal(composite(p(100, 100, 100, 100)), 100);
  assert.equal(composite(p(80, 80, 80, 80)), 80);
  // geometric: one weak pillar pulls harder than an average would
  assert.equal(composite(p(100, 100, 100, 16)), 63);
  assert.ok(composite(p(100, 100, 100, 16)) < (100 + 100 + 100 + 16) / 4);
});

test("a pillar with no data is Not measured and is left out, never defaulted to 50", () => {
  const p = { velocity: { score: null }, exposure: { score: 64 }, recoverability: { score: 64 }, durability: { score: 64 } };
  assert.equal(composite(p), 64);
  const c = contoso();
  c.controls = null;
  const r = run(c);
  assert.equal(r.pillars.exposure.score, null);
  assert.equal(r.pillars.recoverability.score, null);
  assert.equal(r.confidence, "low");
  assert.match(r.confidenceReasons.join(" "), /not measured/);
});

test("Contoso resilience is below target and the numbers tie to the inputs", () => {
  const r = run(contoso());
  assert.equal(r.target, 70);
  assert.equal(r.band, "below");
  assert.equal(r.weakest, "recoverability");
  assert.deepEqual(Object.keys(r.pillars), PILLARS);
  assert.equal(r.pillars.durability.nextCliff.days, 40);
  assert.equal(r.pillars.durability.unsafeSystems, 15);
  assert.match(r.verdict, /recoverability/);
});

test("each move's gain is the exact change in the score when that move alone is applied", () => {
  const c = contoso();
  const r = run(c);
  const move = r.plan.moves.find((m) => m.id === "isolate:Disaster recovery site");
  const c2 = contoso();
  c2.controls.environments.find((e) => e.name === "Disaster recovery site").isolation = "logically-isolated";
  const after = run(c2).score;
  assert.ok(Math.abs(move.gain - (after - r.score)) < 0.11);
  assert.ok(r.plan.projected > r.score);
  for (const m of r.plan.moves) assert.ok(m.gain > 0 && m.owner && m.pillar && m.buys);
});

test("breach drill walks open paths and the best cut is exact", () => {
  const r = run(contoso());
  const e = r.drill.entries.find((x) => x.host === "203.0.113.18");
  assert.equal(e.crownTotal, 260);
  assert.ok(e.crownReached > 0 && e.crownReached < e.crownTotal);
  assert.equal(e.hops.find((h) => h.env === "Key management"), undefined);
  assert.ok(e.cut.reduction > 0);
  assert.equal(r.drill.assumed, false);
});

test("scanner dates make velocity measured", () => {
  const c = contoso();
  const [purl] = Object.keys(c.vulns).filter((k) => c.vulns[k].vulns?.some((v) => v.severity === "critical"));
  c.vulns[purl].vulns.find((v) => v.severity === "critical").detectedAt = "2026-11-03T00:00:00Z";
  const r = run(c);
  assert.equal(r.pillars.velocity.measured, true);
  assert.equal(r.pillars.velocity.medianDays, 30);
});
