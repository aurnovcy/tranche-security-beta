// Risk engine entry point: reads company input folders, runs the pure core, writes outputs.
//
// Run from the repo root:  node risk-engine/src/assess.mjs [fixturesDir] [dashboardFile] [isoNow]
// Node 18+ is enough. No npm install needed.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { CONNECTORS } from "../../customer-agents/connectors/registry.mjs";
import { assess, sbomFromPackageLock, cbomFromTlsScan } from "./core.mjs";

export * from "./core.mjs";
export * from "./quantum.mjs";
export * from "./controls.mjs";
export * from "./qbom.mjs";
export * from "./posture.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, "..", "..");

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
  // Optional network and infrastructure inventory for the Compensating Controls view.
  const controls = existsSync(join(dir, "controls.json")) ? read("controls.json") : null;
  return { meta, sbom, cbom, vulns, controls };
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

export const FUND_DIR = join(ROOT, "risk-engine", "fixtures");
export const DEMO_COMPANY_DIR = join(ROOT, "risk-engine", "demo-company");

/**
 * The companies the local company dashboard shows. With the built-in fund inputs it shows the standalone demo
 * company (Contoso) on its own, so the company view is a single-company view. With any other inputs it shows those.
 */
export function dashboardCompanies(inputsDir, companies, now) {
  return resolve(inputsDir) === resolve(FUND_DIR) ? runAll(DEMO_COMPANY_DIR, now) : companies;
}

export function writeOutputs(companies, now, dashboardFile, dashboardList = companies) {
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
    companies: dashboardList.map((c) => ({ assessment: c.assessment, sbom: c.sbom, cbom: c.cbom })),
  };
  writeFileSync(dashboardFile, "window.TRANCHE_DATA = " + JSON.stringify(payload, null, 2) + ";\n");
}

function main() {
  const [inputsArg, dashboardArg, nowArg] = process.argv.slice(2);
  const inputsDir = resolve(inputsArg ?? join(ROOT, "risk-engine", "fixtures"));
  const dashboardFile = resolve(dashboardArg ?? join(ROOT, "company-dashboard", "data.js"));
  const now = nowArg ? new Date(nowArg) : new Date();

  const companies = runAll(inputsDir, now);
  writeOutputs(companies, now, dashboardFile, dashboardCompanies(inputsDir, companies, now));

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
