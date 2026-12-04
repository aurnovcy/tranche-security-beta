import { test } from "node:test";
import assert from "node:assert/strict";
import { demoRecords } from "../../platform/worker/demo.mjs";
import { assess } from "../src/core.mjs";
import { quantumPosture, portfolioPosture, stageOf, STAGES, CLASSES } from "../src/posture.mjs";

const now = new Date("2026-12-03T00:00:00Z");
const run = (r) => {
  const assessment = assess({ meta: r.meta, sbom: r.sbom, cbom: r.cbom, vulns: r.vulns, controls: r.controls, now });
  return { id: r.id, name: assessment.name, posture: quantumPosture({ assessment, cbom: r.cbom, sbom: r.sbom, now }) };
};
const contoso = run(demoRecords("demo-company")[0]).posture;

test("stages place every endpoint exactly once", () => {
  assert.equal(contoso.stages.map((s) => s.count).join(","), "3,10,8,3,0");
  assert.equal(contoso.stages.reduce((t, s) => t + s.count, 0), contoso.assets.length);
  assert.equal(stageOf({ tls: "1.1", keyExchangeFamily: "classical" }), "below");
  assert.equal(stageOf({ tls: "1.3", keyExchangeFamily: "pq", signature: "ECDSA 256" }), "protected");
  assert.equal(stageOf({ tls: "1.3", keyExchangeFamily: "pq", signature: "ML-DSA 65" }), "complete");
  assert.equal(STAGES.length, 5);
});

test("findings collapse into root causes: every finding has exactly one", () => {
  assert.equal(contoso.findings.length, 60);
  assert.equal(contoso.rootCauses.length, 7);
  assert.equal(contoso.rootCauses.reduce((t, r) => t + r.closes, 0), 60);
  assert.ok(contoso.findings.every((f) => contoso.rootCauses.some((r) => r.id === f.rootCause)));
  assert.equal(contoso.fixOnce.biggest.closes, 24);
  assert.deepEqual(contoso.rootCauses.map((r) => r.rank), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(contoso.rootCauses.reduce((t, r) => t + r.riskReduction, 0) >= 98, true);
  assert.ok(contoso.rootCauses.every((r) => CLASSES.some((c) => c.id === r.class)));
});

test("verification checks the scan and keeps a human in the loop", () => {
  const v = contoso.verification;
  assert.equal(v.verified + v.unverified, contoso.findings.length);
  assert.deepEqual(v.loop.map((l) => l.id), ["observe", "evaluate", "trace", "blast", "guide"]);
  assert.ok(v.anomalies.length >= 4);
  assert.ok(v.anomalies.every((a) => a.approval === "awaiting" && ["high", "medium", "low"].includes(a.confidence) && a.evidence.length > 0));
  const expiry = v.anomalies.find((a) => a.id === "an-expiry");
  assert.match(expiry.title, /3 classical certificates expire within 45 days, the first in 12/);
});

test("policy rules roll up and agree with the findings", () => {
  const rules = contoso.policy.flatMap((t) => t.controls.flatMap((c) => c.rules));
  const byId = Object.fromEntries(rules.map((r) => [r.id, r.violations]));
  assert.equal(byId["tls-1.3"], contoso.findings.filter((f) => f.control === "protocol").length);
  assert.equal(byId["pq-signature-plan"], contoso.findings.filter((f) => f.control === "signatures").length);
  assert.equal(byId["lib-path"], contoso.findings.filter((f) => f.control === "libraries").length);
  assert.ok(rules.every((r) => r.frameworks.length > 0));
});

test("fund posture shares root causes across companies", () => {
  const list = demoRecords("demo-pe").map(run);
  const p = portfolioPosture(list);
  assert.equal(p.companies.length, 4);
  assert.equal(p.stages.reduce((t, s) => t + s.count, 0), 22);
  assert.equal(p.findings, list.reduce((t, c) => t + c.posture.findings.length, 0));
  const lb = p.rootCauses.find((r) => r.key === "terminator:load-balancer");
  assert.equal(lb.companyCount, 4);
  assert.ok(p.sharedCount >= 3);
});

test("inputs without quantum data give an empty posture", () => {
  const p = quantumPosture({ assessment: { quantum: { endpoints: [] }, qri: { libraries: { rows: [] } } }, cbom: { cryptoAssets: [] }, sbom: { components: [] }, now });
  assert.equal(p.findings.length, 0);
  assert.equal(p.rootCauses.length, 0);
});
