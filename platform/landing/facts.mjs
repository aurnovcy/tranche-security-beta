// Landing page facts, read from the product itself on every build.
//
// The pillar names and questions, the view and tab names, the connector count and every number in the figures come
// from the files below. The positioning and the lines that sell each feature are hand-written in copy.mjs and the
// template. When a teammate changes the product and pushes to main, Cloudflare runs build.mjs, which re-reads these
// sources and regenerates the page. If a fact can no longer be read, landingFacts() throws and build.mjs ships the
// last good page instead (landing/fallback.html), so a product deploy is never blocked by the landing page.
//
//   Pillars          risk-engine/src/resilience.mjs (names, order) and company-dashboard/resilience.js (questions)
//   Views and tabs   design/names.js, which the app reads too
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
import { POSITIONING } from "./copy.mjs";
import "../../design/names.js";

const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");

export function sources() {
  return {
    names: globalThis.TrancheNames,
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
  const names = need(src.names, "design/names.js");

  // Pillars: names and order from the engine, the question each one answers from the product's own views.
  const blurb = blurbs(src.resilienceJs);
  const pillarNames = PILLARS.map((k) => ({ key: k, label: need(PILLAR_LABEL[k], `the label for ${k}`), question: need(blurb[k], `the question for ${k}`) }));

  // Views and tabs, as the product names them.
  const companyTabs = need(names.companyTabs, "the company tabs").map(([id, label]) => ({ id, label }));
  const evidenceFrom = names.evidenceFrom;
  const split = companyTabs.findIndex((t) => t.id === evidenceFrom);
  const resilienceTabs = split > 0 ? companyTabs.slice(0, split) : companyTabs;
  const evidenceTabs = split > 0 ? companyTabs.slice(split) : [];

  // Company demo: Contoso.
  const c = assess({ ...src.contoso, now });
  const r = need(c.resilience, "Contoso's resilience");
  const pillars = PILLARS.map((k, i) => ({
    ...pillarNames[i],
    score: need(r.pillars[k]?.score, `Contoso's ${k} score`),
    weakest: r.weakest === k,
    // The reason behind the score, as the product's own brief states it, and whether it was measured or estimated.
    evidence: need(r.pillars[k]?.headline, `the reason behind Contoso's ${k} score`),
    estimated: r.pillars[k]?.measured === false,
  }));
  const weakest = need(pillars.find((p) => p.weakest), "Contoso's weakest pillar");
  const cliff = need(r.pillars.durability?.nextCliff, "Contoso's next end-of-support date");
  const q = need(c.qri, "Contoso's quantum readiness");
  const qe = need(q.endpoints, "Contoso's quantum endpoints");

  // Fund demo: Fund III.
  const fund = src.fund.map((x) => assess({ ...x, now }));
  const pv = portfolioView(fund);
  const scored = fund.map((a) => ({ name: a.name, score: need(a.resilience?.score, `${a.name}'s resilience`) })).sort((a, b) => a.score - b.score);
  const fundAvg = Math.round(scored.reduce((t, x) => t + x.score, 0) / scored.length);
  const target = need(fund[0]?.resilience?.target, "the resilience target");
  const projected = fund.map((a) => need(a.resilience.plan?.projected, `${a.name}'s projected score`));
  // A company that looks safe on the findings-based risk score but sits below its resilience target: the contrast the
  // product exists to show (the fund view flags the same companies). The lowest resilience among them goes on the page.
  const lookSafe = need(fund.filter((a) => a.resilience.band === "below" && ["low", "moderate"].includes(a.scores?.band))
    .sort((a, b) => a.resilience.score - b.resilience.score)[0], "a company with a low risk score and low resilience");
  const lookSafeCap = lookSafe.resilience.pillars[lookSafe.resilience.weakest];
  const supplier = need([...pv.suppliers].sort((a, b) => b.share - a.share)[0], "the fund's largest supplier");
  const legacy = need([...pv.sharedLegacy].filter((l) => l.status === "ending-soon").sort((a, b) => b.systems - a.systems)[0], "the fund's shared end-of-support platform");
  const fq = need(pv.quantumReadiness, "the fund's quantum readiness");
  const fundAccount = Object.values(DEMO_ACCOUNTS).find((a) => a.role === "demo-pe");

  return {
    asOf: shortDate(now),
    positioning: POSITIONING,
    pillars,
    pillarCount: pillars.length,
    pillarCountWord: word(pillars.length),
    views: { quantum: need(names.views?.quantum, "the quantum view name"), fund: need(names.views?.fund, "the fund view name") },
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
      target,
      projectedAverage: Math.round(projected.reduce((t, x) => t + x, 0) / projected.length),
      atTarget: scored.filter((x) => x.score >= target).length,
      atTargetAfter: projected.filter((x) => x >= target).length,
      // The hero's live fund view: each company today and after its top three fixes, lowest first, from the engine.
      rows: fund.map((a) => ({
        name: a.name,
        score: a.resilience.score,
        projected: a.resilience.plan.projected,
        gap: need(PILLAR_LABEL[a.resilience.weakest], `${a.name}'s weakest pillar`),
      })).sort((a, b) => a.score - b.score),
      lookSafe: {
        name: need(lookSafe.name, "the look-safe company's name"),
        risk: need(lookSafe.scores.overall, `${lookSafe.name}'s risk score`),
        riskBand: lookSafe.scores.band,
        resilience: lookSafe.resilience.score,
        pillar: need(PILLAR_LABEL[lookSafe.resilience.weakest], "the look-safe company's weakest pillar"),
        reason: need(lookSafeCap?.headline, `what caps ${lookSafe.name}'s resilience`),
      },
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
