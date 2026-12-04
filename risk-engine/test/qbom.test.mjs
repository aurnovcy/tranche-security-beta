import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCompany, runAll, FUND_DIR } from "../src/assess.mjs";
import { assess } from "../src/core.mjs";
import { portfolioView } from "../src/portfolio.mjs";
import { qbomFromSbom, qbomAssessment, qbomInventory, algorithmFor, QRI_COMPONENTS, QRI_TARGET } from "../src/qbom.mjs";

const NOW = new Date("2026-12-03T00:00:00Z");
const contoso = () => loadCompany(new URL("../demo-company/contoso", import.meta.url).pathname);
const run = (c) => assess({ ...c, now: NOW }).qri;

test("the QBOM is a CycloneDX 1.6 document built from the SBOM and the scan", () => {
  const c = contoso();
  const doc = qbomFromSbom(c.sbom, c.cbom, { name: "Contoso", now: NOW });
  assert.equal(doc.bomFormat, "CycloneDX");
  assert.equal(doc.specVersion, "1.6");
  const libs = doc.components.filter((x) => x.type === "library").map((x) => x.name);
  assert.deepEqual(libs.sort(), ["axios", "jsonwebtoken", "mssql", "node-forge", "nodemailer", "pg", "tedious", "ws"]);
  const rsa = doc.components.find((x) => x.name === "RSA-2048");
  assert.equal(rsa.cryptoProperties.assetType, "algorithm");
  assert.equal(rsa.cryptoProperties.algorithmProperties.nistQuantumSecurityLevel, 0);
  assert.ok(rsa.properties.some((p) => p.name === "tranche:quantum-vulnerable" && p.value === "true"));
  // The library points at the algorithms it implements, and the algorithm lists where it was seen.
  const generic = doc.components.find((x) => x.name === "RSA");
  const jwt = doc.dependencies.find((d) => d.ref.startsWith("lib:pkg:npm/jsonwebtoken"));
  assert.ok(jwt.dependsOn.includes(generic["bom-ref"]));
  assert.ok(generic.evidence.occurrences.some((o) => o.location.startsWith("jsonwebtoken@")));
  assert.ok(rsa.evidence.occurrences.some((o) => o.additionalContext === "certificate public key"));
  // Both provenance kinds are present, and the serial number is stable.
  const inv = qbomInventory(doc);
  assert.ok(inv.derivedFromSbom > 0 && inv.observedByScan > 0);
  assert.equal(inv.certificates, 24);
  assert.equal(qbomFromSbom(c.sbom, c.cbom, { name: "Contoso", now: NOW }).serialNumber, doc.serialNumber);
});

test("algorithms resolve to NIST quantum levels", () => {
  assert.equal(algorithmFor("RSA", 2048).level, 0);
  assert.equal(algorithmFor("ECDSA", 256).vulnerable, true);
  assert.equal(algorithmFor("X25519MLKEM768").pq, true);
  assert.equal(algorithmFor("ML-DSA-65").level, 3);
  assert.equal(algorithmFor("AES-256-GCM").vulnerable, false);
  assert.equal(algorithmFor("MD5").broken, true);
});

test("the readiness index is the weighted mean of its measured components", () => {
  const q = run(contoso());
  assert.equal(q.target, QRI_TARGET);
  assert.equal(q.score, 25);
  assert.equal(q.band, "exposed");
  const sum = QRI_COMPONENTS.reduce((t, c) => t + c.weight, 0);
  assert.equal(sum, 100);
  const manual = Math.round(q.components.reduce((t, c) => t + c.weight * c.score, 0) / 100);
  assert.equal(q.score, manual);
  assert.deepEqual(q.components.map((c) => c.score), [13, 25, 0, 0, 46, 100]);
  assert.equal(q.endpoints.protected, 3);
  assert.equal(q.endpoints.harvestNowDecryptLater, 18);
  assert.deepEqual(q.libraries.rows.filter((l) => l.status === "vulnerable").map((l) => l.name), ["jsonwebtoken", "node-forge"]);
});

test("a component with no data is Not measured and the weights renormalize", () => {
  const c = contoso();
  c.sbom = { components: c.sbom.components.filter((x) => !["jsonwebtoken", "node-forge"].includes(x.name)) };
  const q = run(c);
  const lib = q.components.find((x) => x.id === "libraries");
  assert.equal(lib.score, null);
  assert.equal(lib.measured, false);
  assert.equal(q.measuredWeight, 85);
  const rest = q.components.filter((x) => x.score !== null);
  assert.equal(q.score, Math.round(rest.reduce((t, x) => t + x.weight * x.score, 0) / 85));
  assert.equal(q.confidence, "medium");
});

test("each migration move's gain is the exact change when that move alone is applied", () => {
  const base = run(contoso());
  const wave1 = base.guidance.moves.find((m) => m.id === "wave1:hybrid");
  const c = contoso();
  const locs = new Set(wave1.endpoints);
  for (const a of c.cbom.cryptoAssets) if (a.kind === "key-exchange" && locs.has(a.location)) a.algorithm = "X25519MLKEM768";
  const after = run(c).score;
  assert.ok(Math.abs(wave1.gain - (after - base.score)) < 0.51, `${wave1.gain} vs ${after - base.score}`);
  for (const m of base.guidance.moves) assert.ok(m.gain > 0 && m.owner && m.step && m.buys);
});

test("the trajectory climbs wave by wave, and the top three close part of the gap", () => {
  const g = run(contoso()).guidance;
  const scores = g.trajectory.map((t) => t.score);
  assert.equal(g.trajectory[0].id, "now");
  for (let i = 1; i < scores.length; i++) assert.ok(scores[i] >= scores[i - 1]);
  assert.equal(scores.at(-1), 100);
  assert.equal(g.projectedTop3, 81);
  assert.ok(g.gapClosedByTop3 > 0 && g.gapClosedByTop3 <= 100);
});

test("the CISA-aligned checks cite their evidence", () => {
  const q = run(contoso());
  assert.deepEqual(q.cisa.map((x) => x.status), ["met", "met", "met", "met"]);
  assert.ok(q.cisa.slice(0, 3).every((x) => x.source === "CISA ACDI strategy" && x.evidence.length > 20));
  const empty = run({ ...contoso(), sbom: { components: [] }, cbom: { cryptoAssets: [] } });
  assert.equal(empty.score, null);
  assert.equal(empty.cisa[0].status, "gap");
});

test("the fund rollup weights companies by endpoints and ranks the weakest first", () => {
  const r = runAll(FUND_DIR, NOW);
  const list = (Array.isArray(r) ? r : r.companies ?? Object.values(r)).map((x) => x.assessment ?? x);
  const p = portfolioView(list).quantumReadiness;
  assert.equal(p.companyCount, 4);
  const w = p.ledger.reduce((t, x) => t + x.endpoints, 0);
  assert.equal(p.score, Math.round(p.ledger.reduce((t, x) => t + x.endpoints * x.score, 0) / w));
  assert.ok(p.ledger[0].score <= p.ledger.at(-1).score);
  assert.equal(p.trajectory[0].score, p.score);
  assert.ok(p.trajectory.at(-1).score >= p.trajectory[0].score);
  assert.ok(p.vulnerableLibraries.some((x) => x.library === "jsonwebtoken"));
  assert.ok(p.sharedLibraries.some((x) => x.library === "pg" && x.companies.length === 2));
});
