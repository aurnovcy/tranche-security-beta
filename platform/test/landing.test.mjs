// The landing page is generated from the product on every build. These tests show that a change to the product
// reaches the page with no hand edit, and that a change the page cannot follow stops the build instead.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { sources, landingFacts } from "../landing/facts.mjs";
import { renderLanding, TEMPLATE, FALLBACK } from "../landing/render.mjs";
import { POSITIONING, COVERAGE } from "../landing/copy.mjs";
import { inventory, driftReport } from "../landing/drift.mjs";
import { pageLines, changes } from "../landing/changes.mjs";
import { assess } from "../../risk-engine/src/assess.mjs";
import { DEMO_AS_OF } from "../worker/demo.mjs";

const NOW = new Date(DEMO_AS_OF);
const page = (src = sources()) => renderLanding({ facts: landingFacts(src) });
const text = (html) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const withNames = (change) => {
  const src = sources();
  src.names = structuredClone(src.names);
  change(src.names);
  return src;
};

test("every placeholder resolves, and the figures are the engine's own numbers", () => {
  const src = sources();
  const { html, warnings } = page(src);
  assert.doesNotMatch(html, /\{\{|\}\}/);
  assert.deepEqual(warnings, []);
  const r = assess({ ...src.contoso, now: NOW }).resilience;
  const t = text(html);
  assert.match(t, new RegExp(`Contoso scores ${r.score} against a target of ${r.target}`));
  assert.match(t, new RegExp(`from ${r.score} to ${r.plan.projected}`));
  for (const k of Object.keys(r.pillars)) assert.match(html, new RegExp(`bar-value">${r.pillars[k].score}<`));
  assert.match(t, new RegExp(`One resilience score per company on ${["zero", "one", "two", "three", "four", "five", "six"][Object.keys(r.pillars).length]} pillars`));
  const fund = src.fund.map((x) => assess({ ...x, now: NOW }).resilience.score);
  const avg = Math.round(fund.reduce((a, b) => a + b, 0) / fund.length);
  assert.match(t, new RegExp(`Fund III average ${avg}, from ${Math.min(...fund)} to ${Math.max(...fund)}`));
});

test("a product change reaches the page with no edit to the page", () => {
  const before = text(page().html);
  const src = sources();
  src.contoso.controls.environments.find((e) => e.name === "Disaster recovery site").isolation = "logically-isolated";
  const after = assess({ ...src.contoso, now: NOW }).resilience.score;
  assert.notEqual(after, 49);
  const t = text(page(src).html);
  assert.match(t, new RegExp(`Contoso scores ${after} against`));
  assert.doesNotMatch(t, /Contoso scores 49 against/);
  assert.match(before, /Contoso scores 49 against/);
});

test("the positioning is hand-written landing copy, not read out of the app's code", () => {
  const { html } = page();
  assert.match(html, new RegExp(`<p class="kicker">${POSITIONING}</p>`));
  assert.match(html, new RegExp(`<title>Tranche Security · ${POSITIONING}</title>`));
  // The landing page reads names, not the app's source, so teammates can refactor app.js and dossier.js freely.
  assert.deepEqual(Object.keys(sources()).sort(), ["connectors", "contoso", "fund", "names", "onboarding", "resilienceJs"]);
  for (const f of ["../public/app.js", "../../company-dashboard/dossier.js"]) assert.match(readFileSync(new URL(f, import.meta.url), "utf8"), /window\.TrancheNames\./);
});

test("renamed, removed and new tabs follow the product, and a new tab asks for its line", () => {
  const src = withNames((n) => {
    n.companyTabs = n.companyTabs.filter(([id]) => id !== "services").map(([id, l]) => [id, id === "runway" ? "Support runway" : l]);
    n.companyTabs.splice(n.companyTabs.findIndex(([id]) => id === "plan") + 1, 0, ["tabletop", "Tabletop exercise"]);
  });
  const { html, warnings } = page(src);
  assert.match(html, /<strong>Support runway<\/strong>/);
  assert.doesNotMatch(html, /<strong>Services<\/strong>/);
  assert.match(html, /<strong>Tabletop exercise<\/strong><\/li>/);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /Tabletop exercise/);
});

test("the setup sources follow the product's onboarding list", () => {
  const src = sources();
  assert.match(text(page(src).html), /Read-only access to AWS, Microsoft Azure or Google Cloud, with ServiceNow for business context/);
  src.onboarding = [...src.onboarding, { id: "oci", name: "Oracle Cloud", kind: "cloud" }];
  assert.match(text(page(src).html), /Google Cloud or Oracle Cloud, with ServiceNow/);
});

test("when the product stops providing a fact, the page is not regenerated", () => {
  assert.throws(() => page(withNames((n) => { delete n.companyTabs; })), /could not read the company tabs/);
  const bad = readFileSync(TEMPLATE, "utf8").replace("{{contoso.score}}", "{{contoso.retiredField}}");
  assert.throws(() => renderLanding({ template: bad }), /no longer provides: contoso.retiredField/);
});

test("links go only to the sign-in page or to sections that exist", () => {
  const { html } = page();
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
    if (href.startsWith("#")) assert.ok(ids.has(href.slice(1)), href);
    else assert.ok(["/", "/login", "/editorial.css", "/landing.css", "/favicon.svg", "/favicon.ico", "/apple-touch-icon.png"].includes(href), href);
  }
});

test("the page is a product page: the fund views that are live at /fund/ each get a screen, in order", () => {
  const { html } = page();
  const at = (s) => html.indexOf(s);
  const order = ['id="top"', 'id="proof"', 'id="outcomes"', 'id="fund-plan"', 'id="deadlines"', 'id="ic-page"', 'id="company-view"', 'id="quantum"', 'id="funds"', 'id="companies"', 'id="how"', 'id="trust"', 'id="access"'];
  for (let i = 1; i < order.length; i++) assert.ok(at(order[i - 1]) < at(order[i]), `${order[i - 1]} before ${order[i]}`);
  for (const shot of ["fund-plan", "fund-deadlines", "fund-ic"]) {
    assert.match(html, new RegExp(`<img src="/shot-${shot}\\.jpg" alt="[^"]+"`));
    assert.ok(existsSync(new URL(`../public/shot-${shot}.jpg`, import.meta.url).pathname), `platform/public/shot-${shot}.jpg`);
  }
  // No essay elements: no numbered figures, captions with sources, or long paragraphs.
  assert.doesNotMatch(html, /Figure \d|class="source"/);
  for (const [, p] of html.matchAll(/<p[^>]*>([^<]*)<\/p>/g)) assert.ok(p.split(/\s+/).length <= 40, p);
});

test("each figure caption states a fact about the fund its screen shows, read from the engine", () => {
  const src = sources();
  const t = text(page(src).html);
  const fund = src.fund.map((x) => assess({ ...x, now: NOW }));
  const target = fund[0].resilience.target;
  const avg = (xs) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);
  const now = fund.map((a) => a.resilience.score);
  const after = fund.map((a) => a.resilience.plan.projected);
  assert.match(t, new RegExp(`Three fixes at each company would raise Fund III from ${avg(now)} to ${avg(after)}`));
  assert.match(t, new RegExp(`${now.filter((x) => x >= target).length} of ${fund.length} companies at target today, ${after.filter((x) => x >= target).length} after the plan`));
  // The Contoso demo is not in Fund III, so no fund screen's caption may cite it.
  for (const [, cap] of page(src).html.matchAll(/<figcaption class="caption">([^<]*)<\/figcaption>/g)) assert.doesNotMatch(cap, /Contoso/);
});

test("the risk score versus resilience comparison is the engine's own result, and follows the product", () => {
  const src = sources();
  const fund = src.fund.map((x) => assess({ ...x, now: NOW }));
  const safe = fund.filter((a) => a.resilience.band === "below" && ["low", "moderate"].includes(a.scores.band)).sort((a, b) => a.resilience.score - b.resilience.score)[0];
  const { html } = page(src);
  assert.match(html, new RegExp(`<p class="compare-name">${safe.name}<`));
  assert.match(html, new RegExp(`Risk score</span><strong>${safe.scores.overall}</strong>`));
  assert.match(html, new RegExp(`Resilience</span><strong>${safe.resilience.score}</strong>`));
  assert.match(text(html), new RegExp(safe.resilience.pillars[safe.resilience.weakest].headline.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  // If no company looks safe while sitting below target, the claim no longer holds and the page is not regenerated.
  const none = { ...src, fund: src.fund.filter((_, i) => !(fund[i].resilience.band === "below" && ["low", "moderate"].includes(fund[i].scores.band))) };
  assert.ok(none.fund.length > 0 && none.fund.length < src.fund.length);
  assert.throws(() => page(none), /low risk score and low resilience/);
});

test("the company panel shows the reason behind each pillar, and marks an estimate as one", () => {
  const r = assess({ ...sources().contoso, now: NOW }).resilience;
  const { html } = page();
  for (const p of Object.values(r.pillars)) assert.ok(html.includes(p.headline.replace(/&/g, "&amp;")), p.headline);
  const estimated = Object.values(r.pillars).filter((p) => p.measured === false).length;
  assert.equal((html.match(/<span class="tag">Estimated<\/span>/g) || []).length, estimated);
});

test("drift check: everything the live site shows has a landing page decision", () => {
  const { rows, problems } = driftReport();
  assert.deepEqual(problems, []);
  for (const k of ["view:fund", "fundview:plan", "fundview:ic", "fundview:deadlines", "tab:runway"]) assert.ok(rows.some((r) => r.key === k), k);
});

test("drift check names a new view with no decision and a decision for a view that is gone", () => {
  const inv = inventory();
  const items = [...inv.items.filter((i) => i.key !== "fundview:ic"), { key: "view:benchmarks", label: "Benchmarks", where: "App view" }];
  const { problems } = driftReport({ items, fundViewsRead: true });
  assert.equal(problems.length, 2);
  assert.match(problems.join("\n"), /no landing page decision: App view "Benchmarks"/);
  assert.match(problems.join("\n"), /still covers "fundview:ic"/);
  assert.ok(COVERAGE["fundview:ic"]);
});

test("if the page cannot be regenerated, the build ships the last good page and the deploy goes on", () => {
  const fallback = readFileSync(FALLBACK, "utf8");
  assert.match(fallback, /<h1 id="hero-title"/);
  assert.doesNotMatch(fallback, /\{\{|\}\}/);
  const src = readFileSync(new URL("../build.mjs", import.meta.url), "utf8");
  assert.match(src, /readFileSync\(join\(PLATFORM, "landing", "fallback\.html"\)/);
});

test("the change summary lists the sentences a product change adds to and removes from the page", () => {
  const before = pageLines(page().html);
  const src = sources();
  src.contoso.controls.environments.find((e) => e.name === "Disaster recovery site").isolation = "logically-isolated";
  const { removed, added } = changes(before, pageLines(page(src).html));
  assert.ok(removed.some((l) => /Contoso scores 49 against/.test(l)));
  assert.ok(added.some((l) => /Contoso scores \d+ against/.test(l)));
  assert.ok(!added.some((l) => /<|\{\{/.test(l)));
});

test("the build regenerates the page, and the template is never served as is", () => {
  // Other suites run build() at import, in parallel, so this checks the wiring rather than racing them for dist/.
  const src = readFileSync(new URL("../build.mjs", import.meta.url), "utf8");
  assert.match(src, /renderLanding\(\)/);
  assert.match(src, /writeFileSync\(join\(dist, "landing.html"\), landing.html\)/);
  assert.ok(!existsSync(new URL("../public/landing.html", import.meta.url).pathname));
  assert.ok(!existsSync(new URL("../public/landing.template.html", import.meta.url).pathname));
});

test("the hero's live fund view shows each company today and after its top three fixes, as the engine scores them", () => {
  const src = sources();
  const fund = src.fund.map((x) => assess({ ...x, now: NOW }));
  const { html } = renderLanding({ facts: landingFacts(src) });
  const live = html.slice(html.indexOf('id="live"'), html.indexOf("</figure>", html.indexOf('id="live"')));
  const rows = [...live.matchAll(/<li>[\s\S]*?<\/li>/g)].map((m) => m[0]);
  assert.equal(rows.length, fund.length);
  const byScore = [...fund].sort((a, b) => a.resilience.score - b.resilience.score);
  byScore.forEach((a, i) => {
    assert.ok(rows[i].includes(a.name), a.name);
    assert.ok(rows[i].includes(`<span class="now">${a.resilience.score}</span><span class="after">${a.resilience.plan.projected}</span>`), a.name);
    assert.ok(rows[i].includes(`data-now="w-${a.resilience.score}" data-after="w-${a.resilience.plan.projected}"`), a.name);
  });
  const avg = (xs) => Math.round(xs.reduce((t, x) => t + x, 0) / xs.length);
  assert.ok(live.includes(`<span class="now">${avg(fund.map((a) => a.resilience.score))}</span><span class="after">${avg(fund.map((a) => a.resilience.plan.projected))}</span>`));
  assert.match(live, /data-show="now" aria-pressed="true">Today</);
});
