// Risk engine: builds a software bill of materials (SBOM) and a cryptographic bill of
// materials (CBOM) for each company, scores them, and ranks fixes by how much each one
// would lower the company's overall score.
//
// Run from the repo root:  node risk-engine/src/assess.mjs [fixturesDir] [dashboardFile] [isoNow]
// Node 18+ is enough. No npm install needed.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { CONNECTORS } from "../../customer-agents/connectors/registry.mjs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, "..", "..");

// ---- Tunable scoring constants. Proposal v0.2 in docs/data-contract.md lists them as open questions.
export const WEIGHTS = { software: 0.55, crypto: 0.45 };
export const VULN_POINTS = { critical: 25, high: 10, medium: 4, low: 1 };
export const VULN_CAP = 30; // max points from vulnerabilities in one component
export const EOL_POINTS = 15;
export const UNKNOWN_SUPPLIER_POINTS = 5;
export const BROKEN_ALGORITHMS = new Set(["MD5", "SHA-1", "DES", "3DES", "RC4"]);
export const QUANTUM_VULNERABLE = new Set(["RSA", "ECDSA", "ECDH", "DH"]);
export const EXPIRY_WINDOW_DAYS = 30;
// Larger k = the score climbs more slowly with raw points, so each fix still shows a visible drop.
export const SATURATION_K = 150;

const DAY_MS = 86_400_000;
const EFFORT = { low: 1, medium: 2, high: 3 };

const round1 = (x) => Math.round(x * 10) / 10;
const sum = (items) => items.reduce((s, i) => s + i.raw, 0);

// Saturating curve: early points move the score most, so one bad item cannot max it out alone.
export function saturate(raw, k = SATURATION_K) {
  return 100 * (1 - Math.exp(-raw / k));
}

export function band(score) {
  if (score < 25) return "low";
  if (score < 50) return "moderate";
  if (score < 75) return "high";
  return "critical";
}

// ---- SBOM -------------------------------------------------------------------

export function purlFor(name, version) {
  const encoded = name.startsWith("@") ? "%40" + name.slice(1) : name;
  return `pkg:npm/${encoded}@${version}`;
}

/** Turns an npm package-lock.json (lockfile v2/v3) into the SBOM format. */
export function sbomFromPackageLock(lock, meta = {}) {
  const exposed = new Set(meta.internetFacing ?? []);
  const suppliers = meta.suppliers ?? {};
  const marker = "node_modules/";
  const components = [];
  for (const [key, entry] of Object.entries(lock.packages ?? {})) {
    if (key === "") continue; // the root project, not a dependency
    const name = key.slice(key.lastIndexOf(marker) + marker.length);
    components.push({
      name,
      version: entry.version,
      purl: purlFor(name, entry.version),
      supplier: suppliers[name] ?? null,
      exposure: exposed.has(name) ? "internet" : "internal",
      license: entry.license ?? null,
    });
  }
  return { components };
}

// ---- CBOM -------------------------------------------------------------------

/** Turns a TLS scan (one record per endpoint) into the CBOM format. */
export function cbomFromTlsScan(scan) {
  const cryptoAssets = [];
  for (const ep of scan.endpoints ?? []) {
    const location = ep.host;
    const exposure = ep.internetFacing ? "internet" : "internal";
    cryptoAssets.push({ kind: "protocol", algorithm: "TLS", version: ep.version, location, exposure });
    if (ep.keyAlgorithm) {
      cryptoAssets.push({
        kind: "certificate",
        algorithm: ep.keyAlgorithm,
        keyBits: ep.keyBits,
        expiresAt: ep.notAfter,
        location,
        exposure,
      });
    }
    for (const cipher of ep.cipherAlgorithms ?? []) {
      cryptoAssets.push({ kind: "cipher", algorithm: cipher, location, exposure });
    }
  }
  return { cryptoAssets };
}

// ---- Scoring ----------------------------------------------------------------

/** Each item carries `raw` points, so removing it lowers the raw total by exactly that much. */
export function scoreSoftware(sbom, vulns) {
  const items = [];
  for (const c of sbom.components) {
    const weight = c.exposure === "internet" ? 2 : 1;
    const entry = vulns[c.purl] ?? {};
    const list = entry.vulns ?? [];

    if (list.length) {
      const pts = Math.min(list.reduce((s, v) => s + (VULN_POINTS[v.severity] ?? 0), 0), VULN_CAP);
      const worst = list.reduce((a, b) => ((VULN_POINTS[b.severity] ?? 0) > (VULN_POINTS[a.severity] ?? 0) ? b : a));
      items.push({
        id: `sw-vuln:${c.purl}`,
        area: "software",
        title: `${c.name} ${c.version} has ${list.length} known vulnerabilit${list.length === 1 ? "y" : "ies"}`,
        action: `Upgrade ${c.name} to ${worst.fixedIn ?? "a patched release"}`,
        effort: "low",
        raw: pts * weight,
      });
    }
    if (entry.eol) {
      items.push({
        id: `sw-eol:${c.purl}`,
        area: "software",
        title: `${c.name} ${c.version} is end-of-life`,
        action: `Replace ${c.name} with a supported package`,
        effort: "high",
        raw: EOL_POINTS * weight,
      });
    }
    if (!c.supplier) {
      items.push({
        id: `sw-supplier:${c.purl}`,
        area: "software",
        title: `No supplier recorded for ${c.name}`,
        action: `Confirm who supplies ${c.name}`,
        effort: "low",
        raw: UNKNOWN_SUPPLIER_POINTS,
      });
    }
  }
  return { raw: sum(items), items };
}

export function scoreCrypto(cbom, now = new Date()) {
  const items = [];
  const add = (item) => items.push({ area: "crypto", ...item });
  for (const a of cbom.cryptoAssets) {
    const weight = a.exposure === "internet" ? 2 : 1;
    const loc = a.location;

    if (a.kind === "cipher" && BROKEN_ALGORITHMS.has(a.algorithm)) {
      add({
        id: `cr-broken:${loc}:${a.algorithm}`,
        title: `${a.algorithm} is offered at ${loc}`,
        action: `Disable ${a.algorithm} on ${loc}`,
        effort: "low",
        raw: 30 * weight,
      });
    }
    if (a.kind === "protocol" && a.algorithm === "TLS" && ["1.0", "1.1"].includes(a.version)) {
      add({
        id: `cr-tls:${loc}`,
        title: `TLS ${a.version} is enabled at ${loc}`,
        action: `Disable TLS ${a.version} on ${loc}`,
        effort: "low",
        raw: 25 * weight,
      });
    }
    if (a.kind === "certificate") {
      if (a.algorithm === "RSA" && a.keyBits < 2048) {
        add({
          id: `cr-weak-key:${loc}`,
          title: `RSA key of ${a.keyBits} bits at ${loc}`,
          action: `Re-issue the ${loc} certificate with an RSA key of at least 2048 bits`,
          effort: "medium",
          raw: 25 * weight,
        });
      }
      if (a.expiresAt) {
        const days = Math.floor((Date.parse(a.expiresAt) - now.getTime()) / DAY_MS);
        if (days < 0) {
          add({
            id: `cr-expired:${loc}`,
            title: `Certificate at ${loc} expired ${-days} day${days === -1 ? "" : "s"} ago`,
            action: `Replace the expired certificate at ${loc}`,
            effort: "low",
            raw: 40 * weight,
          });
        } else if (days <= EXPIRY_WINDOW_DAYS) {
          add({
            id: `cr-expiring:${loc}`,
            title: `Certificate at ${loc} expires in ${days} day${days === 1 ? "" : "s"}`,
            action: `Renew the certificate at ${loc} before it expires`,
            effort: "low",
            raw: 15 * weight,
          });
        }
      }
      if (QUANTUM_VULNERABLE.has(a.algorithm)) {
        add({
          id: `cr-pqc:${loc}`,
          title: `${a.algorithm} key at ${loc} is vulnerable to future quantum attacks`,
          action: `Add ${loc} to the post-quantum migration plan`,
          effort: "high",
          raw: 3 * weight,
        });
      }
    }
  }
  return { raw: sum(items), items };
}

/** Combines both bills into one assessment with a ranked, actionable fix list. */
export function assess({ meta, sbom, cbom, vulns, now = new Date() }) {
  const sw = scoreSoftware(sbom, vulns);
  const cr = scoreCrypto(cbom, now);
  const swScore = saturate(sw.raw);
  const crScore = saturate(cr.raw);
  const overall = Math.round(WEIGHTS.software * swScore + WEIGHTS.crypto * crScore);

  const domains = [
    { raw: sw.raw, weight: WEIGHTS.software, items: sw.items },
    { raw: cr.raw, weight: WEIGHTS.crypto, items: cr.items },
  ];
  const actions = [];
  for (const d of domains) {
    for (const item of d.items) {
      // Exact change in `overall` if this one item is fixed (the curve is applied to the domain total).
      const reduction = d.weight * (saturate(d.raw) - saturate(d.raw - item.raw));
      actions.push({
        id: item.id,
        area: item.area,
        title: item.title,
        action: item.action,
        effort: item.effort,
        scoreReduction: round1(reduction),
        priority: round1(reduction / EFFORT[item.effort]),
      });
    }
  }
  actions.sort((a, b) => b.priority - a.priority || b.scoreReduction - a.scoreReduction);

  const vulnerablePurls = sbom.components
    .filter((c) => (vulns[c.purl]?.vulns ?? []).some((v) => v.severity === "critical"))
    .map((c) => c.purl);

  return {
    companyId: meta.id,
    name: meta.name,
    sector: meta.sector,
    generatedAt: now.toISOString(),
    scores: { software: round1(swScore), crypto: round1(crScore), overall, band: band(overall) },
    actions,
    vulnerablePurls,
    dependencies: dependencySummary(sbom, vulns),
    vendors: vendorResilience(sbom, vulns),
    crypto: cryptoReadiness(cbom, now),
  };
}

// ---- CBOM readiness: where each endpoint stands and what to change -----------

const READINESS_LEVEL = ["ready", "partial", "remediate"];
const DAYS = (iso, now) => Math.floor((Date.parse(iso) - now.getTime()) / DAY_MS);

function assessEndpoint(e, now) {
  const steps = [];
  let level = 0; // 0 ready, 1 partial, 2 remediate
  const up = (l) => { level = Math.max(level, l); };

  if (e.tls === "1.0" || e.tls === "1.1") {
    up(2);
    steps.push(`Disable TLS ${e.tls} and require TLS 1.2 or higher`);
  } else if (e.tls === "1.2") {
    up(1);
    steps.push("Enable TLS 1.3 next to TLS 1.2, then retire 1.2 once clients support 1.3");
  }

  if (e.key) {
    if (e.key.algorithm === "RSA" && e.key.bits < 2048) {
      up(2);
      steps.push(`Re-issue the certificate with an RSA key of at least 2048 bits (3072 preferred)`);
    } else if (e.key.algorithm === "RSA" && e.key.bits < 3072) {
      up(1);
      steps.push("Move to an RSA 3072-bit or ECDSA P-256 key at the next renewal");
    }
    if (e.key.expiresAt) {
      const days = DAYS(e.key.expiresAt, now);
      if (days < 0) { up(2); steps.push("Replace the expired certificate"); }
      else if (days <= EXPIRY_WINDOW_DAYS) { up(1); steps.push(`Renew the certificate; it expires in ${days} days`); }
    }
  }

  if (e.ciphers.some((c) => BROKEN_ALGORITHMS.has(c))) {
    up(2);
    steps.push("Remove broken ciphers such as 3DES from the cipher list");
  } else if (e.ciphers.some((c) => /CBC/.test(c))) {
    up(1);
    steps.push("Replace CBC-mode ciphers with AES-GCM or ChaCha20-Poly1305");
  }

  if (e.exposure === "internet" && e.key && QUANTUM_VULNERABLE.has(e.key.algorithm)) {
    steps.push("Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it");
  }

  return { location: e.location, exposure: e.exposure, tls: e.tls, key: e.key, ciphers: e.ciphers, readiness: READINESS_LEVEL[level], steps };
}

/** Fleet view of the CBOM: how many endpoints are ready, and what each one needs. */
export function cryptoReadiness(cbom, now = new Date()) {
  const byLoc = new Map();
  for (const a of cbom.cryptoAssets) {
    if (!byLoc.has(a.location)) {
      byLoc.set(a.location, { location: a.location, exposure: a.exposure, tls: null, key: null, ciphers: [] });
    }
    const e = byLoc.get(a.location);
    if (a.kind === "protocol") e.tls = a.version;
    if (a.kind === "certificate") e.key = { algorithm: a.algorithm, bits: a.keyBits, expiresAt: a.expiresAt };
    if (a.kind === "cipher") e.ciphers.push(a.algorithm);
  }
  const endpoints = [...byLoc.values()].map((e) => assessEndpoint(e, now));
  const count = (s) => endpoints.filter((e) => e.readiness === s).length;
  const total = endpoints.length;
  return {
    endpointCount: total,
    ready: count("ready"),
    partial: count("partial"),
    remediate: count("remediate"),
    readyPct: total ? Math.round((100 * count("ready")) / total) : 0,
    pqcPlanned: endpoints.filter((e) => e.key && QUANTUM_VULNERABLE.has(e.key.algorithm)).length,
    endpoints,
  };
}

// ---- SBOM resilience: how exposed each supplier leaves the company --------

const TIER_ORDER = { act: 0, watch: 1, stable: 2 };

/** Groups dependencies by supplier and lists the options for each. */
export function vendorResilience(sbom, vulns) {
  const groups = new Map();
  for (const c of sbom.components) {
    const name = c.supplier ?? "Unknown supplier";
    if (!groups.has(name)) {
      groups.set(name, { vendor: name, components: [], noFixPath: [], eol: [], critical: 0, internetFacing: 0 });
    }
    const g = groups.get(name);
    const entry = vulns[c.purl] ?? {};
    const list = entry.vulns ?? [];
    g.components.push(`${c.name}@${c.version}`);
    if (c.exposure === "internet") g.internetFacing++;
    if (entry.eol) g.eol.push(c.name);
    if (list.some((v) => v.severity === "critical")) g.critical++;
    if (list.some((v) => !v.fixedIn)) g.noFixPath.push(c.name);
  }

  return [...groups.values()]
    .map((g) => {
      const options = [];
      if (g.noFixPath.length) {
        options.push({ kind: "no-fix-path", text: `No published fix for ${g.noFixPath.join(", ")}. Isolate the component or replace it, and qualify an alternative now.` });
      }
      if (g.eol.length) {
        options.push({ kind: "end-of-life", text: `End of life: ${g.eol.join(", ")}. Choose a supported successor. The owning team decides which.` });
      }
      if (g.internetFacing) {
        options.push({ kind: "internet-facing", text: `${g.internetFacing} internet-facing component${g.internetFacing === 1 ? "" : "s"} depend${g.internetFacing === 1 ? "s" : ""} on this supplier. Keep a tested fallback or a second release line.` });
      }
      options.push({ kind: "pin", text: "Pin exact versions and keep mirrored copies of the artifacts, so a supplier outage does not block rebuilds." });
      const tier = g.noFixPath.length || g.eol.length ? "act" : g.critical ? "watch" : "stable";
      return { vendor: g.vendor, components: g.components, criticalComponents: g.critical, tier, options };
    })
    .sort((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || a.vendor.localeCompare(b.vendor));
}

/**
 * Dependency readiness. "clean" means no open vulnerability and not end-of-life.
 * "fixable" means open vulnerabilities that all have a published fix. Only "clean" counts as ready.
 */
export function dependencySummary(sbom, vulns) {
  let clean = 0, fixable = 0, noFixPath = 0, eol = 0;
  for (const c of sbom.components) {
    const entry = vulns[c.purl] ?? {};
    const list = entry.vulns ?? [];
    if (entry.eol) { eol++; continue; }
    if (!list.length) { clean++; continue; }
    if (list.every((v) => v.fixedIn)) fixable++;
    else noFixPath++;
  }
  const total = sbom.components.length;
  return {
    total, clean, fixable, noFixPath, eol,
    readyPct: total ? Math.round((100 * clean) / total) : 0,
  };
}

// ---- Reading fixtures and writing outputs -----------------------------------

export function loadCompany(dir) {
  const read = (f) => JSON.parse(readFileSync(join(dir, f), "utf8"));
  const meta = read("meta.json");
  // A connector can write sbom.json directly (for example from GitHub's dependency graph).
  // Otherwise the SBOM comes from the lockfile.
  const sbom = existsSync(join(dir, "sbom.json"))
    ? read("sbom.json")
    : sbomFromPackageLock(read("package-lock.json"), meta);
  const cbom = cbomFromTlsScan(read("tls-scan.json"));
  const vulns = read("vulns.json");
  return { meta, sbom, cbom, vulns };
}

export function runAll(inputsDir, now = new Date()) {
  return readdirSync(inputsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((d) => {
      const company = loadCompany(join(inputsDir, d.name));
      return { ...company, assessment: assess({ ...company, now }) };
    });
}

export function writeOutputs(companies, now, dashboardFile) {
  const outDir = join(ROOT, "risk-engine", "out");
  for (const c of companies) {
    const dir = join(outDir, c.meta.id);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "sbom.json"), JSON.stringify(c.sbom, null, 2) + "\n");
    writeFileSync(join(dir, "cbom.json"), JSON.stringify(c.cbom, null, 2) + "\n");
    writeFileSync(join(dir, "assessment.json"), JSON.stringify(c.assessment, null, 2) + "\n");
  }
  const payload = {
    generatedAt: now.toISOString(),
    connectors: CONNECTORS,
    companies: companies.map((c) => ({ assessment: c.assessment, sbom: c.sbom, cbom: c.cbom })),
  };
  writeFileSync(dashboardFile, "window.TRANCHE_DATA = " + JSON.stringify(payload, null, 2) + ";\n");
}

function main() {
  const [inputsArg, dashboardArg, nowArg] = process.argv.slice(2);
  const inputsDir = resolve(inputsArg ?? join(ROOT, "risk-engine", "fixtures"));
  const dashboardFile = resolve(dashboardArg ?? join(ROOT, "company-dashboard", "data.js"));
  const now = nowArg ? new Date(nowArg) : new Date();

  const companies = runAll(inputsDir, now);
  writeOutputs(companies, now, dashboardFile);

  for (const c of companies) {
    const a = c.assessment;
    console.log(`${a.name}: overall ${a.scores.overall} (${a.scores.band}), ${a.actions.length} actions`);
    for (const act of a.actions.slice(0, 3)) {
      console.log(`  - ${act.action}  [-${act.scoreReduction} pts, ${act.effort} effort]`);
    }
  }
  console.log(`Wrote ${dashboardFile}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
