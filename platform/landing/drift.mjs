// Drift check: lists everything the live site shows (app views, company tabs, Lewis's fund views, onboarding sources
// and connectors), read from the code, and checks that each one has a decision about the landing page: a section in
// COVERAGE or a line in TAB_NOTES (copy.mjs), or "not marketed". Anything new without a decision, or a decision for
// something that no longer exists, is named. The build prints these as warnings; the tests and CI fail on them.
//
// Run:  node platform/landing/drift.mjs        (prints the inventory as Markdown; exits 1 if anything drifted)

import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT } from "../../risk-engine/src/assess.mjs";
import { CONNECTORS } from "../../customer-agents/connectors/registry.mjs";
import { ONBOARDING } from "../../customer-agents/connectors/onboarding.mjs";
import { COVERAGE, TAB_NOTES } from "./copy.mjs";
import { TEMPLATE } from "./render.mjs";
import "../../design/names.js";

/** Lewis's fund views, from the VIEW_LABEL map in pe-dashboard/src/App.tsx. Null if it can no longer be read. */
function fundViews() {
  try {
    const app = readFileSync(join(ROOT, "pe-dashboard", "src", "App.tsx"), "utf8");
    const body = (app.match(/const VIEW_LABEL[^=]*=\s*\{([^}]*)\}/) || [])[1];
    const views = body ? [...body.matchAll(/(\w+):\s*"([^"]+)"/g)].map((m) => [m[1], m[2]]) : [];
    return views.length ? views : null;
  } catch {
    return null;
  }
}

export function inventory() {
  const names = globalThis.TrancheNames;
  const items = [];
  for (const [id, label] of Object.entries(names.views)) items.push({ key: `view:${id}`, label, where: "App view" });
  for (const [id, label] of names.companyTabs) items.push({ key: `tab:${id}`, label, where: "Company dossier tab" });
  const fv = fundViews();
  for (const [id, label] of fv ?? []) items.push({ key: `fundview:${id}`, label, where: "Fund dashboard (/fund/)" });
  // Sources and connectors are listed on the page from the code itself, so they are always covered.
  for (const o of ONBOARDING) items.push({ key: `source:${o.id ?? o.name}`, label: o.name, where: "Onboarding source", auto: "companies" });
  items.push({ key: "connectors", label: `${CONNECTORS.length} connector guides`, where: "Connectors", auto: "companies" });
  return { items, fundViewsRead: Boolean(fv) };
}

export function driftReport({ items, fundViewsRead } = inventory(), template = readFileSync(TEMPLATE, "utf8")) {
  const sections = new Set([...template.matchAll(/<section[^>]*\sid="([^"]+)"/g)].map((m) => m[1]));
  const keys = new Set(items.map((i) => i.key));
  const problems = [];
  const rows = items.map((i) => {
    const tab = i.key.startsWith("tab:") ? i.key.slice(4) : null;
    const section = i.auto ?? (tab ? (TAB_NOTES[tab] ? "companies" : undefined) : COVERAGE[i.key]);
    if (section === undefined) problems.push(`New on the live site with no landing page decision: ${i.where} "${i.label}" (${i.key}). Add it to COVERAGE or TAB_NOTES in platform/landing/copy.mjs.`);
    else if (section !== "not marketed" && !sections.has(section)) problems.push(`${i.where} "${i.label}" maps to section "${section}", which is no longer on the landing page.`);
    return { ...i, section: section ?? "missing" };
  });
  if (!fundViewsRead) problems.push("Could not read the fund dashboard's views from pe-dashboard/src/App.tsx (VIEW_LABEL). Check them by hand.");
  for (const k of Object.keys(COVERAGE)) {
    if (keys.has(k)) continue;
    if (k.startsWith("fundview:") && !fundViewsRead) continue;
    problems.push(`The landing page still covers "${k}", which is no longer on the live site. Remove or rewrite what the page says about it.`);
  }
  for (const id of Object.keys(TAB_NOTES)) if (!keys.has(`tab:${id}`)) problems.push(`TAB_NOTES has a line for tab "${id}", which the product no longer has.`);
  return { rows, problems };
}

export function driftMarkdown({ rows, problems } = driftReport()) {
  const lines = ["### Landing page coverage", "", "| On the live site | Where | Landing section |", "|---|---|---|"];
  for (const r of rows) lines.push(`| ${r.label} | ${r.where} | ${r.section} |`);
  lines.push("", problems.length ? "**Drift:**" : "No drift: every item has a landing page decision.");
  for (const p of problems) lines.push(`- ${p}`);
  return lines.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = driftReport();
  console.log(driftMarkdown(report));
  process.exitCode = report.problems.length ? 1 : 0;
}
