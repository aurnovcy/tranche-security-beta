// Renders the public landing page from landing.template.html and the facts the product provides (facts.mjs).
//
// Placeholders:  {{contoso.score}}     a fact, HTML-escaped
//                {{{pillarChart}}}     a block of markup built below from the facts
// Any placeholder that does not resolve stops the build, so a stale or broken page never ships.
//
// Run on its own:  node platform/landing/render.mjs             (prints the facts and writes platform/dist/landing.html)
//                  node platform/landing/render.mjs --snapshot  (refreshes landing/fallback.html, the last good page)

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { landingFacts } from "./facts.mjs";
import { TAB_NOTES } from "./copy.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const TEMPLATE = join(HERE, "landing.template.html");

const esc = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const w = (n) => `w-${Math.max(0, Math.min(100, Math.round(n)))}`;
const t = (n) => `t-${Math.max(0, Math.min(100, Math.round(n)))}`;

function bars(rows, target) {
  return rows.map((r) => `<li><span class="r-label">${esc(r.label)}${r.tag ? ` <span class="tag">${esc(r.tag)}</span>` : ""}${r.note ? ` <span class="muted">${esc(r.note)}</span>` : ""}</span>` +
    `<span class="bar-track"><span class="bar-fill${r.tone ? ` ${r.tone}` : ""} ${w(r.score)}"></span><span class="target ${t(target)}"></span></span>` +
    `<span class="bar-value">${esc(r.score)}</span></li>`).join("\n        ");
}

function tabList(tabs, warnings) {
  return tabs.map((tab) => {
    const note = TAB_NOTES[tab.id];
    if (!note) warnings.push(`New tab "${tab.label}" (${tab.id}) has no line in platform/landing/copy.mjs, so the landing page lists it by name only.`);
    return `<li><strong>${esc(tab.label)}</strong>${note ? `<span>${esc(note)}</span>` : ""}</li>`;
  }).join("\n        ");
}

const listing = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export function fragments(f, warnings = []) {
  const c = f.contoso;
  return {
    // Each pillar with the product's own reason for its score, so a reader sees the evidence, not only the number.
    pillarChart: bars(f.pillars.map((p) => ({ label: p.label, tag: p.estimated ? "Estimated" : "", note: p.evidence, score: p.score, tone: p.weakest ? "flag" : "" })), c.target),
    pillarSteps: f.pillars.map((p, i) => `<li><span class="step-n">${i + 1}</span><div><p class="headline">${esc(p.label)}</p><p>${esc(p.question)}.</p></div></li>`).join("\n      "),
    quantumChart: bars(c.quantum.trajectory.map((s, i) => {
      const [head, ...rest] = s.label.split(" · ");
      return { label: head, note: rest.join(" · "), score: s.score, tone: i === 0 ? "flag" : s.score >= c.quantum.target ? "teal" : "" };
    }), c.quantum.target),
    // The hero's live fund view. Each bar carries today's score and the score after the top three fixes; landing.js
    // swaps between them, and the page reads correctly as today's view without it.
    fundBars: f.fund.rows.map((r) => `<li><span class="r-label">${esc(r.name)} <span class="muted">Biggest gap: ${esc(r.gap)}</span></span>` +
      `<span class="bar-track"><span class="bar-fill after-fill ${w(r.score)}" data-now="${w(r.score)}" data-after="${w(r.projected)}"></span>` +
      `<span class="bar-fill ${r.score < f.fund.target ? "flag " : ""}${w(r.score)}"></span><span class="target ${t(f.fund.target)}"></span></span>` +
      `<span class="bar-value"><span class="now">${esc(r.score)}</span><span class="after">${esc(r.projected)}</span></span></li>`).join("\n          "),
    resilienceTabs: tabList(f.resilienceTabs, warnings),
    evidenceTabs: listing(f.evidenceTabs.map((x) => esc(x.label))),
  };
}

export function fill(template, f, frags) {
  const missing = [];
  const lookup = (path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), f);
  let out = template.replace(/\{\{\{\s*([\w.]+)\s*\}\}\}/g, (_, k) => (k in frags ? frags[k] : (missing.push(k), "")));
  out = out.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => {
    const v = lookup(k);
    if (v === undefined || v === null || typeof v === "object") { missing.push(k); return ""; }
    return esc(v);
  });
  if (missing.length) throw new Error(`Landing page: the template asks for facts the product no longer provides: ${[...new Set(missing)].join(", ")}. The page was not regenerated.`);
  return out;
}

/** Returns { html, facts, warnings }. Throws, and so fails the build, if any fact cannot be read. */
export function renderLanding({ facts = landingFacts(), template = readFileSync(TEMPLATE, "utf8") } = {}) {
  const warnings = [];
  const html = fill(template, facts, fragments(facts, warnings));
  return { html, facts, warnings };
}

export const FALLBACK = join(HERE, "fallback.html");

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { html, facts, warnings } = renderLanding();
  if (process.argv.includes("--snapshot")) {
    // Refresh the page the build ships if the landing page ever cannot be regenerated.
    writeFileSync(FALLBACK, html);
    console.log(`Wrote ${FALLBACK}`);
  } else {
    const dist = join(HERE, "..", "dist");
    mkdirSync(dist, { recursive: true });
    writeFileSync(join(dist, "landing.html"), html);
    console.log(JSON.stringify(facts, null, 2));
  }
  for (const m of warnings) console.warn(`Warning: ${m}`);
}
