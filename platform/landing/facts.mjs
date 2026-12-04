// Landing page facts, read from the product itself on every build.
//
// Nothing on the public landing page that describes the product is typed by hand: the positioning line, the pillar
// names and questions, the tab names, the connector count and every number in the figures come from the files below.
// When a teammate changes the product and pushes to main, Cloudflare runs build.mjs, which re-reads these sources
// and regenerates the page. If a source changes shape so a fact can no longer be read, landingFacts() throws, the
// build fails, and Cloudflare keeps the previous version live.
//
//   Positioning      platform/public/login.html (the sign-in page's h1)
//   Pillars          risk-engine/src/resilience.mjs (names, order) and company-dashboard/resilience.js (questions)
//   Tabs             platform/public/app.js (top-level views) and company-dashboard/dossier.js (company tabs)
//   Company figures  the engine run on the Contoso demo (risk-engine/demo-company/contoso)
//   Fund figures     the engine run on the Fund III demo (risk-engine/fixtures)
//   Connectors       customer-agents/connectors/registry.mjs
//   Self-serve setup customer-agents/connectors/onboarding.mjs (the sources a new company connects)

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT, loadCompany, assess, FUND_DIR, DEMO_COMPANY_DIR } from "../../risk-engine/src/assess.mjs";
import { portfolioView } from "../../risk-engine/src/portfolio.mjs";
import { PILLARS, PILLAR_LABEL } from "../../risk-engine/src/resilience.mjs";
import { CONNECTORS } from "../../customer-agents/connectors/registry.mjs";
import { ONBOARDING } from "../../customer-agents/connectors/onboarding.mjs";
import { DEMO_AS_OF, DEMO_ACCOUNTS } from "../worker/demo.mjs";

const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");

export function sources() {
  return {
    loginHtml: read("platform", "public", "login.html"),
    appJs: read("platform", "public", "app.js"),
    dossierJs: read("company-dashboard", "dossier.js"),
    resilienceJs: read("company-dashboard", "resilience.js"),
    contoso: loadCompany(join(DEMO_COMPANY_DIR, "contoso")),
    fund: readdirSync(FUND_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))
      .map((d) => loadCompany(join(FUND_DIR, d.name))),
    connectors: CONNECTORS,
    onboarding: ONBOARDING,
  };
}

function need(value, what) {
  if (value === undefined || value === null || value === "" || Number.isNaN(value)) {
    throw new Error(`Landing page: could not read ${what} from the product. The page was not regenerated.`);
  }
  return value;
}

const strip = (html) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

/** Pairs like ["brief", "Resilience brief"] from a JS array literal assigned to `name`. */
function pairsAfter(src, marker, what) {
  const at = src.indexOf(marker);
  need(at >= 0 ? at : null, what);
  const body = src.slice(at, src.indexOf("]];", at) + 2);
  const pairs = [...body.matchAll(/\[\s*"([^"]+)"\s*,\s*"([^"]+)"\s*\]/g)].map((m) => ({ id: m[1], label: m[2] }));
  need(pairs.length || null, what);
  return pairs;
}

function blurbs(resilienceJs) {
  const at = resilienceJs.indexOf("PILLAR_BLURB");
  const body = resilienceJs.slice(at, resilienceJs.indexOf("};", at));
  return Object.fromEntries([...body.matchAll(/(\w+):\s*"([^"]+)"/g)].map((m) => [m[1], m[2]]));
}

const listing = (xs) => (xs.length < 2 ? xs.join("") : xs.length === 2 ? xs.join(" or ") : `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}`);

const longDate = (iso) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const shortDate = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const pct = (x) => Math.round(x * 100);
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const word = (n) => WORDS[n] ?? String(n);

export function landingFacts(src = sources(), now = new Date(DEMO_AS_OF)) {
  // Positioning, from the sign-in page.
  const h1 = need(strip((src.loginHtml.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || ""), "the sign-in page headline");

  // Pillars: names and order from the engine, the question each one answers from the product's own views.
  const blurb = blurbs(src.resilienceJs);
  const pillarNames = PILLARS.map((k) => ({ key: k, label: need(PILLAR_LABEL[k], `the label for ${k}`), question: need(blurb[k], `the question for ${k}`) }));

  // Tabs, as the product names them.
  const quantumView = (src.appJs.match(/const Q = \[\s*"quantum"\s*,\s*"([^"]+)"\s*\]/) || [])[1];
  const companyTabs = pairsAfter(src.dossierJs, "const tabNames = [", "the company tabs");
  const evidenceFrom = (src.dossierJs.match(/EVIDENCE_FROM = "([^"]+)"/) || [])[1];
  const split = companyTabs.findIndex((t) => t.id === evidenceFrom);
  const resilienceTabs = split > 0 ? companyTabs.slice(0, split) : companyTabs;
  const evidenceTabs = split > 0 ? companyTabs.slice(split) : [];

  // Company demo: Contoso.
  const c = assess({ ...src.contoso, now });
  const r = need(c.resilience, "Contoso's resilience");
  const pillars = PILLARS.map((k, i) => ({ ...pillarNames[i], score: need(r.pillars[k]?.score, `Contoso's ${k} score`), weakest: r.weakest === k }));
  const weakest = need(pillars.find((p) => p.weakest), "Contoso's weakest pillar");
  const cliff = need(r.pillars.durability?.nextCliff, "Contoso's next end-of-support date");
  const q = need(c.qri, "Contoso's quantum readiness");
  const qe = need(q.endpoints, "Contoso's quantum endpoints");

  // Fund demo: Fund III.
  const fund = src.fund.map((x) => assess({ ...x, now }));
  const pv = portfolioView(fund);
  const scored = fund.map((a) => ({ name: a.name, score: need(a.resilience?.score, `${a.name}'s resilience`) })).sort((a, b) => a.score - b.score);
  const fundAvg = Math.round(scored.reduce((t, x) => t + x.score, 0) / scored.length);
  const supplier = need([...pv.suppliers].sort((a, b) => b.share - a.share)[0], "the fund's largest supplier");
  const legacy = need([...pv.sharedLegacy].filter((l) => l.status === "ending-soon").sort((a, b) => b.systems - a.systems)[0], "the fund's shared end-of-support platform");
  const fq = need(pv.quantumReadiness, "the fund's quantum readiness");
  const fundAccount = Object.values(DEMO_ACCOUNTS).find((a) => a.role === "demo-pe");

  return {
    asOf: shortDate(now),
    positioning: h1,
    pillars,
    pillarCount: pillars.length,
    pillarCountWord: word(pillars.length),
    views: { quantum: need(quantumView, "the quantum view name") },
    resilienceTabs,
    evidenceTabs,
    contoso: {
      name: need(c.name, "Contoso's name"),
      score: need(r.score, "Contoso's score"),
      target: need(r.target, "Contoso's target"),
      projected: need(r.plan?.projected, "Contoso's projected score"),
      moves: Math.min(3, r.plan.moves.length),
      movesWord: word(Math.min(3, r.plan.moves.length)),
      weakest: weakest.label,
      weakestLower: weakest.label.toLowerCase(),
      cliff: { label: cliff.label, date: longDate(cliff.endsAt), systems: cliff.systems },
      quantum: {
        score: need(q.score, "Contoso's quantum index"),
        target: need(q.target, "the quantum target"),
        endpoints: need(qe.total, "Contoso's endpoint count"),
        hndl: need(qe.harvestNowDecryptLater, "Contoso's harvest-now exposure"),
        planningYear: need(q.planningYear, "the quantum planning year"),
        projected: need(q.guidance?.projectedTop3, "Contoso's quantum projection"),
        trajectory: need(q.guidance?.trajectory, "Contoso's quantum trajectory").map((t) => ({ label: t.label, score: t.score })),
      },
    },
    fund: {
      name: fundAccount?.orgName?.replace(/\s*\(demo\)$/, "") || "Fund III",
      companies: scored.length,
      companiesWord: word(scored.length),
      average: fundAvg,
      lowest: scored[0],
      highest: scored[scored.length - 1],
      supplier: { vendor: supplier.vendor, share: pct(supplier.share), companies: supplier.companies.length },
      legacy: { label: legacy.label, systems: legacy.systems, companies: legacy.companies.length, date: longDate(legacy.endOfSupport) },
      quantum: { score: need(fq.score, "the fund quantum index"), below: fq.ledger.filter((x) => x.score < fq.target).length },
    },
    connectors: { total: src.connectors.length },
    setup: {
      cloud: need(listing(src.onboarding.filter((x) => x.kind === "cloud").map((x) => x.name)), "the cloud sources a company connects"),
      context: listing(src.onboarding.filter((x) => x.kind !== "cloud").map((x) => x.name)) || "a service catalog",
    },
  };
}
