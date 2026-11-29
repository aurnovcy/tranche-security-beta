// Risk engine: builds a software bill of materials (SBOM) and a cryptographic bill of
// materials (CBOM) for each company, scores them, and ranks fixes by how much each one
// would lower the company's overall score.
//
// Run from the repo root:  node risk-engine/src/assess.mjs [fixturesDir] [dashboardFile] [isoNow]
// Node 18+ is enough. No npm install needed.

import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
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
  };
}

// ---- Reading fixtures and writing outputs -----------------------------------

export function loadCompany(dir) {
  const read = (f) => JSON.parse(readFileSync(join(dir, f), "utf8"));
  const meta = read("meta.json");
  const sbom = sbomFromPackageLock(read("package-lock.json"), meta);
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
