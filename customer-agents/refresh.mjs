// Refresh job: rebuilds the SBOM, CBOM, and scores from the latest inputs, reports what changed
// since the last run, and writes TPRM alerts. Safe to run on a schedule.
//
// From the repo root:  node customer-agents/refresh.mjs [inputsDir] [isoNow] [tprmNetworkFile]

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { dashboardCompanies, runAll, writeOutputs, ROOT } from "../risk-engine/src/assess.mjs";
import { buildAlerts } from "./tprm.mjs";

const OUT = join(ROOT, "customer-agents", "out");

function readPrevious(companyId) {
  const p = join(ROOT, "risk-engine", "out", companyId, "assessment.json");
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;
}

/** Plain-English change summary for one company between two runs. */
export function diffAssessments(prev, next) {
  if (!prev) {
    return { companyId: next.companyId, name: next.name, status: "new", overall: next.scores.overall };
  }
  const prevIds = new Set(prev.actions.map((a) => a.id));
  const nextIds = new Set(next.actions.map((a) => a.id));
  return {
    companyId: next.companyId,
    name: next.name,
    status: "updated",
    overallBefore: prev.scores.overall,
    overallAfter: next.scores.overall,
    overallChange: next.scores.overall - prev.scores.overall,
    bandBefore: prev.scores.band,
    bandAfter: next.scores.band,
    newFixes: next.actions.filter((a) => !prevIds.has(a.id)).map((a) => a.action),
    resolvedFixes: prev.actions.filter((a) => !nextIds.has(a.id)).map((a) => a.action),
  };
}

/**
 * Draft plan for the people who own each company. The agent writes it and does not act on it:
 * vendor changes and production changes need an owner's approval.
 */
export function resiliencePlan(assessments, now) {
  const lines = [
    "# Supplier resilience plan (draft)",
    "",
    `Generated ${now.toISOString()}. For review by the owning team. Nothing here has been applied.`,
    "",
  ];
  for (const a of assessments) {
    const needs = a.vendors.filter((v) => v.tier !== "stable");
    lines.push(`## ${a.name}`, "", `Overall ${a.scores.overall} (${a.scores.band}). Dependencies ready: ${a.dependencies.readyPct}%. Endpoints ready: ${a.crypto.readyPct}%.`, "");
    if (!needs.length) {
      lines.push("No supplier needs action this cycle.", "");
      continue;
    }
    for (const v of needs) {
      lines.push(`### ${v.vendor} (${v.tier === "act" ? "action needed" : "watch"})`, "");
      for (const o of v.options) lines.push(`- ${o.text}`);
      lines.push("");
    }
  }
  return lines.join("\n");
}

function main() {
  const [inputsArg, nowArg, tprmArg] = process.argv.slice(2);
  const inputsDir = resolve(inputsArg ?? join(ROOT, "risk-engine", "fixtures"));
  const now = nowArg ? new Date(nowArg) : new Date();
  const tprmFile = resolve(tprmArg ?? join(ROOT, "customer-agents", "fixtures", "tprm-network.json"));

  // Read the previous results before writeOutputs overwrites them.
  const companies = runAll(inputsDir, now);
  const previous = new Map(companies.map((c) => [c.meta.id, readPrevious(c.meta.id)]));
  const changes = companies.map((c) => diffAssessments(previous.get(c.meta.id), c.assessment));

  writeOutputs(companies, now, join(ROOT, "company-dashboard", "data.js"), dashboardCompanies(inputsDir, companies, now));

  const network = JSON.parse(readFileSync(tprmFile, "utf8"));
  const statusFile = join(ROOT, "customer-agents", "fixtures", "vendor-status.json");
  const status = existsSync(statusFile) ? JSON.parse(readFileSync(statusFile, "utf8")) : {};
  const assessments = companies.map((c) => c.assessment);
  const alerts = buildAlerts(network, assessments, status);

  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "changes.json"), JSON.stringify({ generatedAt: now.toISOString(), changes }, null, 2) + "\n");
  writeFileSync(join(OUT, "alerts.json"), JSON.stringify({ generatedAt: now.toISOString(), alerts }, null, 2) + "\n");
  writeFileSync(join(OUT, "resilience-plan.md"), resiliencePlan(assessments, now));

  for (const ch of changes) {
    if (ch.status === "new") console.log(`${ch.name}: new, overall ${ch.overall}`);
    else console.log(`${ch.name}: overall ${ch.overallBefore} -> ${ch.overallAfter} (${ch.bandAfter})`);
  }
  console.log(`${alerts.length} TPRM alert(s)`);
  for (const a of alerts) console.log(`  [${a.severity}] ${a.message}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
