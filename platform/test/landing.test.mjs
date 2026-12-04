// The landing page is generated from the product on every build. These tests show that a change to the product
// reaches the page with no hand edit, and that a change the page cannot follow stops the build instead.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { sources, landingFacts } from "../landing/facts.mjs";
import { renderLanding, TEMPLATE } from "../landing/render.mjs";
import { assess } from "../../risk-engine/src/assess.mjs";
import { DEMO_AS_OF } from "../worker/demo.mjs";

const NOW = new Date(DEMO_AS_OF);
const page = (src = sources()) => renderLanding({ facts: landingFacts(src) });
const text = (html) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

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
  const fund = src.fund.map((x) => assess({ ...x, now: NOW }).resilience.score);
  assert.match(html, new RegExp(`value">${Math.round(fund.reduce((a, b) => a + b, 0) / fund.length)}<`));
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

test("new positioning on the sign-in page becomes the landing page's kicker and title", () => {
  const src = sources();
  src.loginHtml = src.loginHtml.replace(/<h1>[^<]*<\/h1>/, "<h1>Operational resilience for software buyouts</h1>");
  const { html } = page(src);
  assert.match(html, /<p class="kicker">Operational resilience for software buyouts<\/p>/);
  assert.match(html, /<title>Tranche Security · Operational resilience for software buyouts<\/title>/);
});

test("renamed, removed and new tabs follow the product, and a new tab asks for its line", () => {
  const src = sources();
  src.dossierJs = src.dossierJs
    .replace('["runway", "Runway"]', '["runway", "Support runway"]')
    .replace('["services", "Services"], ', "")
    .replace('["plan", "Plan and targets"]', '["plan", "Plan and targets"], ["tabletop", "Tabletop exercise"]');
  const { html, warnings } = page(src);
  assert.match(html, /<strong>Support runway\.<\/strong>/);
  assert.doesNotMatch(html, /<strong>Services\.<\/strong>/);
  assert.match(html, /<strong>Tabletop exercise\.<\/strong><\/li>/);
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
  const src = sources();
  src.loginHtml = src.loginHtml.replace(/<h1>[^<]*<\/h1>/, "");
  assert.throws(() => page(src), /could not read the sign-in page headline/);
  const bad = readFileSync(TEMPLATE, "utf8").replace("{{asOf}}", "{{contoso.retiredField}}");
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

test("the build regenerates the page, and the template is never served as is", () => {
  // Other suites run build() at import, in parallel, so this checks the wiring rather than racing them for dist/.
  const src = readFileSync(new URL("../build.mjs", import.meta.url), "utf8");
  assert.match(src, /renderLanding\(\)/);
  assert.match(src, /writeFileSync\(join\(dist, "landing.html"\), landing.html\)/);
  assert.ok(!existsSync(new URL("../public/landing.html", import.meta.url).pathname));
  assert.ok(!existsSync(new URL("../public/landing.template.html", import.meta.url).pathname));
});
