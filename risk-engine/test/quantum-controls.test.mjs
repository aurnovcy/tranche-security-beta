// Run from the repo root:  node --test risk-engine/test/quantum-controls.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import {
  ROOT, assess, cbomFromTlsScan, controlsAssessment, keyExchangeInfo, lifecycleFor, loadCompany, quantumReadiness, runAll,
} from "../src/assess.mjs";
import { portfolioView } from "../src/portfolio.mjs";

const NOW = new Date("2026-11-29T00:00:00Z");
const contoso = () => loadCompany(join(ROOT, "risk-engine", "demo-company", "contoso"));

const scan = (endpoints) => cbomFromTlsScan({ endpoints });
const ep = (host, extra = {}) => ({ host, internetFacing: true, version: "1.3", keyAlgorithm: "ECDSA", keyBits: 256, notAfter: "2030-01-01T00:00:00Z", cipherAlgorithms: ["AES-256-GCM"], ...extra });

// ---- Quantum Safe -------------------------------------------------------------------

test("key exchange names are classified as post-quantum, draft, classical, or RSA transport", () => {
  assert.equal(keyExchangeInfo("X25519MLKEM768", "1.3").family, "pq");
  assert.equal(keyExchangeInfo("x25519_mlkem768", "1.3").label, "X25519MLKEM768");
  assert.equal(keyExchangeInfo("SecP256r1MLKEM768", "1.3").family, "pq");
  assert.equal(keyExchangeInfo("X25519Kyber768Draft00", "1.3").family, "draft");
  assert.equal(keyExchangeInfo("X25519", "1.3").family, "classical");
  assert.equal(keyExchangeInfo("ECDHE-P256", "1.2").label, "ECDHE P-256");
  assert.equal(keyExchangeInfo("RSA", "1.2").family, "rsa");
  const missing = keyExchangeInfo(undefined, "1.3");
  assert.equal(missing.recorded, false);
  assert.equal(missing.family, "classical");
});

test("the CBOM keeps the key exchange and the Quantum Safe context from the scan", () => {
  const cbom = scan([ep("a.example", { keyExchange: "X25519", system: "Portal", dataShelfLifeYears: 10, terminator: "cdn" })]);
  const kx = cbom.cryptoAssets.find((x) => x.kind === "key-exchange");
  assert.deepEqual(kx, { kind: "key-exchange", algorithm: "X25519", location: "a.example", exposure: "internet" });
  const proto = cbom.cryptoAssets.find((x) => x.kind === "protocol");
  assert.equal(proto.system, "Portal");
  assert.equal(proto.dataShelfLifeYears, 10);
  assert.equal(proto.terminator, "cdn");
});

test("each endpoint gets a status, a wave, and a Mosca margin", () => {
  const q = quantumReadiness(scan([
    ep("hybrid.example", { keyExchange: "X25519MLKEM768", dataShelfLifeYears: 25, terminator: "cdn" }),
    ep("long.example", { keyExchange: "X25519", dataShelfLifeYears: 25, terminator: "load-balancer" }),
    ep("short.example", { keyExchange: "X25519", dataShelfLifeYears: 0, terminator: "cdn", internetFacing: false }),
    ep("old.example", { version: "1.2", keyExchange: "RSA", keyAlgorithm: "RSA", keyBits: 2048, dataShelfLifeYears: 10, terminator: "partner" }),
  ]), NOW);
  const by = Object.fromEntries(q.endpoints.map((e) => [e.location, e]));

  assert.equal(by["hybrid.example"].status, "protected");
  assert.equal(by["hybrid.example"].wave, 0);
  assert.equal(by["hybrid.example"].harvestNowDecryptLater, false, "hybrid key exchange protects recorded traffic");

  assert.equal(by["long.example"].status, "exposed");
  assert.equal(by["long.example"].wave, 1);
  assert.ok(by["long.example"].moscaMargin < 0);
  assert.ok(by["long.example"].steps.some((s) => s.includes("X25519MLKEM768") && s.includes("load balancer")));

  // 2030 minus about 2026.9, minus 0 years of data, minus half a year at the CDN, leaves a positive margin.
  assert.equal(by["short.example"].status, "classical");
  assert.equal(by["short.example"].wave, 3);
  assert.ok(by["short.example"].moscaMargin > 0);

  assert.equal(by["old.example"].status, "blocked", "ML-KEM needs TLS 1.3");
  assert.equal(by["old.example"].wave, 2);
  assert.ok(by["old.example"].steps[0].includes("no forward secrecy"));
  assert.ok(by["old.example"].steps.some((s) => s.startsWith("Upgrade to TLS 1.3 with the counterparty")));

  assert.equal(q.protected + q.exposed + q.blocked + q.classical, q.endpointCount);
  assert.equal(q.safePct, 25);
  assert.deepEqual(q.waves.map((w) => w.count), [1, 1, 1]);
  assert.equal(q.phases.find((p) => p.id === "signatures").endpointCount, 4);
  // Exposed endpoints sort first, so the table leads with the most urgent work.
  assert.equal(q.endpoints[0].status, "exposed");
});

test("a missing shelf life is assumed and flagged, and a draft Kyber group gets a replacement step", () => {
  const q = quantumReadiness(scan([ep("x.example", { keyExchange: "X25519Kyber768Draft00" })]), NOW);
  const e = q.endpoints[0];
  assert.equal(e.status, "protected");
  assert.equal(e.shelfLifeAssumed, true);
  assert.equal(q.assumedShelfLife, 1);
  assert.ok(e.steps.some((s) => s.includes("standardized hybrid")));
  assert.ok(e.steps.some((s) => s.includes("is assumed")));
});

test("Contoso's Quantum Safe figures match the demo guide", () => {
  const a = assess({ ...contoso(), now: NOW });
  const q = a.quantum;
  assert.equal(q.endpointCount, 24);
  assert.equal(q.protected, 3);
  assert.equal(q.blocked, 13);
  assert.equal(q.harvestNowDecryptLater, 18);
  assert.equal(q.planningYear, 2030);
  assert.ok(q.milestones.some((m) => m.source === "NIST IR 8547"));
});

// ---- Compensating Controls -------------------------------------------------------------

test("lifecycle dates come from the catalog, and estimated ESU ends are flagged", () => {
  assert.equal(lifecycleFor("Windows Server", "2016").endOfSupport, "2027-01-12");
  assert.equal(lifecycleFor("windows server", "2016").esuEstimated, true);
  assert.equal(lifecycleFor("SQL Server", "2014").esuThrough, "2027-07-12");
  assert.equal(lifecycleFor("SQL Server", "2014").esuEstimated, false);
  assert.equal(lifecycleFor("VMware vSphere", "7.0").esuThrough, null);
  assert.equal(lifecycleFor("Unknown OS", "1"), null);
});

test("controls: no inventory means no assessment", () => {
  assert.equal(controlsAssessment(null, NOW), null);
  assert.equal(controlsAssessment({}, NOW), null);
});

test("controls: perimeter, segmentation, isolation, and legacy findings", () => {
  const k = controlsAssessment({
    perimeter: { services: [
      { host: "1.2.3.4", port: 3389, service: "RDP" },
      { host: "vpn", port: 443, service: "SSL VPN", mfa: true },
      { host: "sftp", port: 22, service: "SSH" },
      { host: "web", port: 443, service: "HTTPS", behindWaf: true },
    ], wafCoverage: { covered: 1, total: 2 } },
    environments: [
      { name: "Core", criticality: "high", workloads: 10, flat: true },
      { name: "Corp", criticality: "medium", workloads: 10, segmented: 9 },
      { name: "Backups", criticality: "high", workloads: 2, segmented: 2, isolation: "connected", isolationRequired: true },
      { name: "Keys", criticality: "high", workloads: 1, segmented: 1, isolation: "air-gapped", isolationRequired: true },
    ],
    infrastructure: [
      { product: "Windows Server", version: "2016", count: 3 },
      { product: "Windows Server", version: "2012 R2", count: 1, esuEnrolled: true },
      { product: "SQL Server", version: "2014", count: 1, esuEnrolled: true },
      { product: "SQL Server", version: "2014", count: 1 },
      { product: "Windows Server", version: "2022", count: 5 },
      { product: "Homegrown OS", version: "1", count: 1 },
    ],
  }, NOW);

  const svc = Object.fromEntries(k.perimeter.services.map((s) => [s.service, s]));
  assert.equal(svc.RDP.severity, "critical");
  assert.equal(svc["SSL VPN"].severity, "low");
  assert.equal(svc.SSH.severity, "high");
  assert.equal(k.perimeter.services[0].service, "RDP", "most severe first");
  assert.equal(k.perimeter.wafCoveragePct, 50);

  assert.equal(k.environments.find((e) => e.name === "Core").coveragePct, 0);
  assert.equal(k.segmentation.flatCount, 1);
  assert.equal(k.isolation.score, 50, "one connected and one air-gapped vault average to 50");
  assert.ok(k.findings.some((f) => f.area === "isolation" && f.severity === "critical" && f.action.includes("Backups")));
  assert.ok(k.findings.some((f) => f.area === "segmentation" && f.action.includes("flat network")));

  const by = (label, enrolled) => k.legacy.assets.find((a) => a.label === label && a.esuEnrolled === enrolled);
  assert.equal(by("Windows Server 2016", false).status, "ending-soon");
  assert.equal(by("Windows Server 2016", false).daysToEos, 44);
  assert.match(by("Windows Server 2016", false).action, /up to 3 years/);
  assert.equal(by("Windows Server 2012 R2", true).status, "unsupported", "its ESU ended in October 2026");
  assert.match(by("Windows Server 2012 R2", true).action, /ended on October 13, 2026/);
  assert.equal(by("SQL Server 2014", true).status, "esu");
  assert.equal(by("SQL Server 2014", false).status, "unsupported");
  assert.match(by("SQL Server 2014", false).action, /^Enroll the 1 SQL Server 2014 system .* migrate it\./);
  assert.equal(by("Windows Server 2022", false).status, "supported");
  assert.equal(by("Homegrown OS 1", false).status, "unknown");
  assert.equal(k.legacy.unsupported, 2);

  for (const s of [k.exposureScore, k.perimeter.score, k.segmentation.score, k.isolation.score, k.legacy.score]) assert.ok(s >= 0 && s <= 100);
  const order = { critical: 0, high: 1, medium: 2, low: 3 };
  assert.ok(k.findings.every((f, i, all) => i === 0 || order[all[i - 1].severity] <= order[f.severity]), "findings sorted by severity");
});

test("controls do not change the overall risk score", () => {
  const c = contoso();
  const withControls = assess({ ...c, now: NOW });
  const without = assess({ ...c, controls: null, now: NOW });
  assert.equal(withControls.scores.overall, without.scores.overall);
  assert.equal(without.controls, null);
  assert.ok(withControls.controls.exposureScore > 0);
});

test("Contoso's compensating controls match the demo guide", () => {
  const k = assess({ ...contoso(), now: NOW }).controls;
  assert.ok(k.findings.some((f) => f.severity === "critical" && f.action.includes("SQL Server on 203.0.113.18:1433")));
  assert.ok(k.findings.some((f) => f.severity === "critical" && f.action.includes("Disaster recovery site")));
  const ws2016 = k.legacy.assets.find((a) => a.label === "Windows Server 2016");
  assert.equal(ws2016.count, 31);
  assert.equal(ws2016.endOfSupport, "2027-01-12");
});

// ---- Portfolio -----------------------------------------------------------------------

test("the portfolio view adds fund-level Quantum Safe, controls, and shared end-of-support platforms", () => {
  const p = portfolioView(runAll(join(ROOT, "risk-engine", "fixtures"), NOW).map((c) => c.assessment));
  assert.equal(p.quantum.endpoints, 22);
  assert.equal(p.quantum.protected, 5);
  assert.equal(p.quantum.harvestNowDecryptLater, 17);
  const ws = p.sharedLegacy[0];
  assert.equal(ws.label, "Windows Server 2016");
  assert.equal(ws.companies.length, 3);
  assert.equal(ws.systems, 46);
  assert.equal(ws.status, "ending-soon");
  assert.deepEqual(p.controls.map((c) => c.exposure), [...p.controls.map((c) => c.exposure)].sort((a, b) => b - a));
  const harbor = p.ledger.find((l) => l.name === "Harbor Financial Services");
  assert.equal(harbor.exposure, 51);
  assert.ok(p.ledger.every((l) => l.quantumSafePct !== null));
  // The standalone demo company is not part of the fund.
  assert.ok(!p.ledger.some((l) => l.name === "Contoso"));
});
