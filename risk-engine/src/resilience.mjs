// Resilience: one score for how fast a company absorbs, contains, and recovers from a bad day.
// Four pillars, each measured in time and mapped to 0 to 100 (higher is better):
//   Velocity        how fast fixes land
//   Exposure        how far an intruder can reach
//   Recoverability  how fast operations return
//   Durability      how long each system stays safe to run (its runway)
// The score is a weighted geometric mean, so one weak pillar pulls the whole score down. A pillar with no
// data is "not measured": it is left out of the score and lowers the confidence label. It is never guessed.
//
// Pure functions over the same inputs the rest of the engine reads, so this runs in Node, a browser, or a Worker.
// Every move in the plan carries the exact change in the score if that move alone is completed.

import { quantumReadiness } from "./quantum.mjs";
import { controlsAssessment, lifecycleFor, longDate } from "./controls.mjs";

export const PILLARS = ["velocity", "exposure", "recoverability", "durability"];
export const PILLAR_LABEL = { velocity: "Velocity", exposure: "Exposure", recoverability: "Recoverability", durability: "Durability" };
export const PILLAR_WEIGHTS = { velocity: 0.25, exposure: 0.25, recoverability: 0.25, durability: 0.25 };
export const DEFAULT_TARGETS = { score: 70, criticalFixDays: 14, runwayMonths: 36, certificateDays: 90, restoreTestDays: 90 };

const DAY_MS = 86_400_000;
const MONTH_DAYS = 30.44;
const clamp = (x, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
const round = (x) => Math.round(x);
const round1 = (x) => Math.round(x * 10) / 10;
const mean = (xs) => (xs.length ? xs.reduce((t, x) => t + x, 0) / xs.length : null);
const months = (iso, now) => (Date.parse(iso) - now.getTime()) / DAY_MS / MONTH_DAYS;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const clone = (x) => (x === undefined ? undefined : structuredClone(x));

const EFFORT = { low: 1, medium: 2, high: 3 };
const OWNER = { velocity: "Engineering lead", exposure: "Network security", recoverability: "IT operations", durability: "Infrastructure owner" };

/** "Within 2 hours", "3 days": a tolerance in hours as a short phrase. */
export function toleranceText(hours) {
  if (!Number.isFinite(hours)) return "Not set";
  if (hours < 24) return plural(hours, "hour", "hours");
  const d = hours / 24;
  return Number.isInteger(d) ? plural(d, "day", "days") : plural(hours, "hour", "hours");
}

export function resilienceBand(score, target) {
  if (score === null) return "not-measured";
  if (score >= target) return "meets";
  return score >= target - 10 ? "near" : "below";
}

// ---- Velocity ----------------------------------------------------------------------

function velocity(st) {
  const T = st.targets;
  const rows = [];
  for (const [purl, entry] of Object.entries(st.vulns ?? {})) {
    for (const v of entry.vulns ?? []) if (v.detectedAt) rows.push({ purl, ...v });
  }
  const critical = rows.filter((v) => v.severity === "critical");
  const basis = critical.length ? critical : rows.filter((v) => v.severity === "high");
  if (basis.length) {
    const nowIso = st.now.toISOString();
    const age = (v) => Math.max(0, (Date.parse(v.resolvedAt ?? nowIso) - Date.parse(v.detectedAt)) / DAY_MS);
    const sorted = basis.map(age).sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    const open = basis.filter((v) => !v.resolvedAt);
    const overdue = open.filter((v) => age(v) > T.criticalFixDays);
    const ratio = median / T.criticalFixDays;
    const base = ratio <= 1 ? 100 : clamp(100 * (1 - (ratio - 1) / 4));
    const score = clamp(base * (1 - (0.5 * overdue.length) / basis.length));
    const kind = critical.length ? "critical" : "high";
    return {
      score: round(score), measured: true, basis: "Scanner dates",
      headline: `Median ${round1(median)} days to fix ${kind} issues, target ${T.criticalFixDays}.`,
      detail: `${plural(open.length, "issue is", "issues are")} open and ${overdue.length} ${overdue.length === 1 ? "is" : "are"} past the target.`,
      medianDays: round1(median), openCount: open.length, overdueCount: overdue.length,
    };
  }
  const d = st.dependencySummary(st.sbom, st.vulns ?? {});
  if (!d.total) return { score: null, measured: false, basis: "None", headline: "Not measured", detail: "Add a lockfile or connect a scanner to measure how fast fixes land." };
  const criticalOpen = st.sbom.components.filter((c) => (st.vulns?.[c.purl]?.vulns ?? []).some((v) => v.severity === "critical")).length;
  const raw = (100 * (d.clean + 0.4 * d.fixable)) / d.total;
  const score = clamp(raw * (1 - 0.1 * Math.min(3, criticalOpen)));
  const behind = d.total - d.clean;
  return {
    score: round(score), measured: false, basis: "Dependency age",
    headline: `${behind} of ${d.total} dependencies are behind, end-of-life, or have no fix.`,
    detail: "Estimated from dependency age. Connect a scanner to measure days to fix.",
    criticalOpen,
  };
}

// ---- Exposure ----------------------------------------------------------------------

function exposure(st) {
  const k = st.controlsA;
  if (!k) return { score: null, measured: false, basis: "None", headline: "Not measured", detail: "Add a network and infrastructure inventory to measure how far an intruder could reach." };
  const parts = [];
  const hasPerimeter = Boolean(st.controls?.perimeter);
  if (hasPerimeter) parts.push(100 - k.perimeter.score);
  const high = k.environments.filter((e) => e.criticality === "high");
  const hw = high.reduce((t, e) => t + e.workloads, 0);
  const unseg = high.reduce((t, e) => t + (e.workloads - e.segmented), 0);
  const blast = hw ? unseg / hw : null;
  if (blast !== null) parts.push(100 * (1 - blast));
  if (!parts.length) return { score: null, measured: false, basis: "None", headline: "Not measured", detail: "The inventory has no perimeter services or environments." };
  const first = k.perimeter.services.find((s) => s.severity === "critical") ?? k.perimeter.services.find((s) => s.severity === "high");
  const reach = blast === null ? "" : ` ${round(100 * blast)}% of crown-jewel workloads sit outside enforced segments.`;
  return {
    score: round(mean(parts)), measured: true, basis: "Perimeter and segmentation",
    headline: first ? `${first.service} faces the internet.${reach}` : `${plural(k.perimeter.exposedCount, "service faces", "services face")} the internet.${reach}`,
    detail: `${k.segmentation.coveragePct}% of ${k.segmentation.workloads} workloads are segmented.`,
    blastRadiusPct: blast === null ? null : round(100 * blast),
  };
}

// ---- Recoverability ---------------------------------------------------------------

const ISOLATION_POINTS = { "air-gapped": 100, "logically-isolated": 75, connected: 0 };

function serviceTolerance(st, test) {
  if (Number.isFinite(test.toleranceHours)) return test.toleranceHours;
  const s = (st.controls?.services ?? []).find((x) => x.name === test.service);
  return s && Number.isFinite(s.toleranceHours) ? s.toleranceHours : 24;
}

function recoverability(st) {
  const k = st.controlsA;
  const tests = st.controls?.recoveryTests ?? [];
  const need = k ? k.environments.filter((e) => e.isolationRequired) : [];
  if (!need.length && !tests.length) {
    return { score: null, measured: false, basis: "None", headline: "Not measured", detail: "Mark the recovery environments and record restore tests to measure how fast operations return." };
  }
  const I = need.length ? mean(need.map((e) => ISOLATION_POINTS[e.isolation] ?? 0)) : null;
  const scored = tests.map((t) => {
    const ratio = t.restoreHours / serviceTolerance(st, t);
    const base = ratio <= 1 ? 100 : ratio <= 2 ? 60 : 25;
    const stale = (st.now.getTime() - Date.parse(t.testedAt)) / DAY_MS > st.targets.restoreTestDays;
    return stale ? base * 0.5 : base;
  });
  const T = mean(scored);
  const score = T !== null ? (I !== null ? 0.5 * I + 0.5 * T : T) : 0.7 * I;
  const connected = need.filter((e) => e.isolation === "connected");
  const air = need.filter((e) => e.isolation === "air-gapped").length;
  const parts = [];
  if (connected.length) parts.push(`${connected.map((e) => e.name).join(" and ")} ${connected.length === 1 ? "is" : "are"} on the production network.`);
  else if (need.length) parts.push(`${air} of ${need.length} recovery environments are air-gapped, the rest logically isolated.`);
  parts.push(tests.length ? `${plural(tests.length, "restore test", "restore tests")} on record.` : "No restore test on record.");
  return {
    score: round(clamp(score)), measured: true, basis: tests.length ? "Isolation and restore tests" : "Isolation only, no restore tests",
    headline: parts[0], detail: parts.slice(1).join(" "),
    untested: !tests.length, connected: connected.map((e) => e.name), restoreTests: tests.length,
  };
}

// ---- Durability and runway ---------------------------------------------------------

/** Every dated thing that stops being safe to run: platforms, cryptography, certificates, end-of-life packages. */
function runwayItems(st) {
  const items = [];
  const T = st.targets;
  const k = st.controlsA;
  if (k) {
    for (const a of k.legacy.assets) {
      if (a.status === "unknown") continue;
      let m;
      let endsAt = a.endOfSupport;
      if (a.status === "unsupported") m = 0;
      else if (a.status === "esu" || (a.esuEnrolled && a.esuThrough)) { m = months(a.esuThrough, st.now); endsAt = a.esuThrough; }
      else m = a.daysToEos / MONTH_DAYS;
      m = Math.max(0, m);
      const status = a.status === "unsupported" ? "unsafe-now" : a.status === "esu" || (a.esuEnrolled && a.esuThrough) ? "extended" : a.status === "ending-soon" ? "ending" : "safe";
      items.push({
        id: `platform:${a.label}`, category: "platform", label: a.label, systems: a.count, environment: a.environment,
        months: m, status, endsAt,
        detail: a.status === "unsupported"
          ? (a.esuEnrolled && a.esuThrough ? `Extended updates ended ${longDate(a.esuThrough)}` : `Out of support since ${longDate(a.endOfSupport)}`)
          : a.status === "esu" ? `Extended updates until ${a.esuEstimated ? "about " : ""}${longDate(a.esuThrough)}`
          : a.status === "ending-soon" ? `Support ends ${longDate(a.endOfSupport)}` : `Supported until ${longDate(a.endOfSupport)}`,
        score: clamp((m / T.runwayMonths) * 100), weight: Math.log2(a.count + 1),
        asset: a,
      });
    }
  }
  const q = st.quantum;
  for (const e of q.endpoints) {
    const safe = e.status === "protected";
    const m = safe ? Infinity : Math.max(0, e.moscaMargin * 12);
    items.push({
      id: `crypto:${e.location}`, category: "crypto", label: e.system ?? e.location, host: e.location, systems: 1,
      months: m, status: safe ? "safe" : m <= 0 ? "unsafe-now" : "ending",
      detail: safe ? "Hybrid ML-KEM key exchange" : m <= 0 ? "Data outlives the planning year over classical key exchange" : `${round1(e.moscaMargin)} years of margin before classical key exchange is a risk`,
      score: safe ? 100 : clamp((m / T.runwayMonths) * 100), weight: 1, endpoint: e,
    });
  }
  for (const a of st.cbom.cryptoAssets ?? []) {
    if (a.kind !== "certificate" || !a.expiresAt) continue;
    const days = (Date.parse(a.expiresAt) - st.now.getTime()) / DAY_MS;
    items.push({
      id: `certificate:${a.location}`, category: "certificate", label: `${a.location} certificate`, host: a.location, systems: 1,
      months: Math.max(0, days / MONTH_DAYS), status: days <= 0 ? "unsafe-now" : days <= T.certificateDays ? "ending" : "safe", endsAt: a.expiresAt,
      detail: days <= 0 ? `Expired ${longDate(a.expiresAt)}` : `Expires ${longDate(a.expiresAt)}`,
      score: clamp((days / T.certificateDays) * 100), weight: 0.5,
    });
  }
  const total = st.sbom.components.length;
  if (total) {
    const eol = st.sbom.components.filter((c) => st.vulns?.[c.purl]?.eol);
    for (const c of eol) {
      items.push({ id: `package:${c.purl}`, category: "supplier", label: `${c.name} ${c.version}`, systems: 1, months: 0, status: "unsafe-now", detail: "End-of-life package, no successor chosen", score: 0, weight: 1 });
    }
    items.push({ id: "package:supported", category: "supplier", label: "Supported packages", systems: total - eol.length, months: Infinity, status: "safe", detail: "", score: 100, weight: 1, aggregate: true, share: (total - eol.length) / total });
  }
  return items;
}

const CATEGORY_LABEL = { platform: "Platforms", crypto: "Cryptography", certificate: "Certificates", supplier: "Suppliers" };

function durabilityOf(items) {
  const cats = {};
  for (const it of items) {
    const c = (cats[it.category] ??= { w: 0, s: 0 });
    // The supplier category is the share of packages that are still supported.
    if (it.category === "supplier") continue;
    c.w += it.weight; c.s += it.weight * it.score;
  }
  const sup = items.find((i) => i.id === "package:supported");
  const scores = [];
  for (const [name, c] of Object.entries(cats)) {
    if (name === "supplier") { if (sup) scores.push(100 * sup.share); continue; }
    if (c.w) scores.push(c.s / c.w);
  }
  if (!scores.length) return null;
  return clamp(0.6 * mean(scores) + 0.4 * Math.min(...scores));
}

function durability(st, items) {
  const score = durabilityOf(items);
  if (score === null) return { score: null, measured: false, basis: "None", headline: "Not measured", detail: "Add software, TLS scan, or infrastructure inputs to measure runway." };
  const platforms = items.filter((i) => i.category === "platform");
  const unsafeSystems = platforms.filter((i) => i.status === "unsafe-now").reduce((t, i) => t + i.systems, 0);
  const next = platforms.filter((i) => i.status === "ending").sort((a, b) => a.months - b.months)[0];
  const nextDays = next ? Math.round(next.months * MONTH_DAYS) : null;
  const parts = [];
  if (unsafeSystems) parts.push(`${plural(unsafeSystems, "system", "systems")} already run without security updates`);
  if (next) parts.push(`${plural(next.systems, "more loses", "more lose")} them in ${plural(nextDays, "day", "days")}`);
  const cliffs = items.filter((i) => i.status === "ending" || i.status === "extended").filter((i) => i.category !== "crypto").sort((a, b) => a.months - b.months);
  return {
    score: round(score), measured: true, basis: "Dated runway",
    headline: parts.length ? `${parts.join(", and ")}.` : "No platform is out of support or about to be.",
    detail: next ? `Next cliff: ${next.label}, ${plural(nextDays, "day", "days")}.` : (cliffs[0] ? `Next cliff: ${cliffs[0].label}.` : "No dated cliff in the next three years."),
    unsafeSystems, nextCliff: next ? { label: next.label, days: nextDays, endsAt: next.endsAt, systems: next.systems } : null,
  };
}

// ---- Composite ---------------------------------------------------------------------

/** Weighted geometric mean of the measured pillars, 0 to 100. Weights are renormalized over what was measured. */
export function composite(pillars) {
  let wSum = 0, logSum = 0;
  for (const p of PILLARS) {
    const v = pillars[p]?.score;
    if (v === null || v === undefined) continue;
    wSum += PILLAR_WEIGHTS[p];
    logSum += PILLAR_WEIGHTS[p] * Math.log(Math.max(1, v) / 100);
  }
  return wSum ? round(100 * Math.exp(logSum / wSum)) : null;
}

function evaluate(st) {
  st.controlsA = controlsAssessment(st.controls, st.now);
  st.quantum = quantumReadiness(st.cbom, st.now);
  const items = runwayItems(st);
  const pillars = {
    velocity: velocity(st),
    exposure: exposure(st),
    recoverability: recoverability(st),
    durability: durability(st, items),
  };
  return { pillars, items, score: composite(pillars) };
}

// ---- Services ----------------------------------------------------------------------

function pillarForService(st, svc, base) {
  const k = st.controlsA;
  const out = { velocity: null, exposure: null, recoverability: null, durability: null };
  // Velocity is measured for the whole company. Scanners do not report per service yet.
  if (k) {
    const envs = k.environments.filter((e) => (svc.environments ?? []).includes(e.name));
    const hosts = new Set(svc.hosts ?? []);
    const entry = k.perimeter.services.filter((s) => hosts.has(s.host));
    const parts = [];
    if (st.controls?.perimeter) parts.push(100 - (entry.length ? Math.min(100, entry.reduce((t, s) => t + s.points, 0) * 1.5) : 0));
    const hw = envs.reduce((t, e) => t + e.workloads, 0);
    if (hw) parts.push(100 * (envs.reduce((t, e) => t + e.segmented, 0) / hw));
    if (parts.length) out.exposure = round(clamp(mean(parts)));
  }
  const tests = (st.controls?.recoveryTests ?? []).filter((t) => t.service === svc.name);
  if (tests.length) {
    out.recoverability = round(mean(tests.map((t) => {
      const r = t.restoreHours / (Number.isFinite(svc.toleranceHours) ? svc.toleranceHours : 24);
      return r <= 1 ? 100 : r <= 2 ? 60 : 25;
    })));
    out.recoverabilityTested = true;
  } else if (base.recoverability.score !== null) {
    out.recoverability = base.recoverability.score;
    out.recoverabilityTested = false;
  }
  const hosts = new Set(svc.hosts ?? []);
  const plat = new Set(svc.platforms ?? []);
  const mine = st.items.filter((i) => (i.host && hosts.has(i.host)) || (i.category === "platform" && plat.has(i.label)));
  const d = durabilityOf(mine);
  out.durability = d === null ? null : round(d);
  const dated = mine.filter((i) => Number.isFinite(i.months)).sort((a, b) => a.months - b.months || b.systems - a.systems)[0];
  const runwayText = (i) => {
    if (i.category === "crypto") return i.status === "unsafe-now" ? `${i.label}: recorded traffic exposed to future decryption` : `${i.label}: classical key exchange`;
    if (i.status === "unsafe-now") return `${i.label}: ${i.category === "platform" ? "no security updates" : i.category === "certificate" ? "expired" : "end-of-life"}`;
    return `${i.label}: ${Math.round(i.months * MONTH_DAYS)} days`;
  };
  out.shortestRunway = dated ? { label: dated.label, status: dated.status, text: runwayText(dated) } : null;
  return out;
}

function services(st, base) {
  const list = st.controls?.services ?? [];
  const assigned = new Set();
  const rows = list.map((svc) => {
    for (const h of svc.hosts ?? []) assigned.add(h);
    for (const p of svc.platforms ?? []) assigned.add(`platform:${p}`);
    return { name: svc.name, toleranceHours: svc.toleranceHours ?? null, tolerance: toleranceText(svc.toleranceHours), hosts: svc.hosts ?? [], environments: svc.environments ?? [], platforms: svc.platforms ?? [], ...pillarForService(st, svc, base) };
  });
  const unmapped = st.items.filter((i) => !i.aggregate && ((i.host && i.category === "crypto" && !assigned.has(i.host)) || (i.category === "platform" && !assigned.has(`platform:${i.label}`)))).map((i) => i.label);
  // With no services recorded, suggest groupings from the system names in the TLS scan. The customer confirms them.
  const suggested = [];
  if (!list.length) {
    for (const e of st.quantum.endpoints) if (e.system) suggested.push({ name: e.system, hosts: [e.location] });
  }
  return { list: rows, unmapped: [...new Set(unmapped)], suggested: suggested.slice(0, 10) };
}

// ---- Breach drill ------------------------------------------------------------------

/** Used when no connections were supplied: a flat environment can reach every environment that is not air-gapped. */
function deriveConnections(envs) {
  const edges = [];
  for (const a of envs) {
    if (!a.flat) continue;
    for (const b of envs) if (b.name !== a.name && b.isolation !== "air-gapped") edges.push({ from: a.name, to: b.name, state: "open" });
  }
  return edges;
}

function simulate(envs, edges, startName) {
  const byName = new Map(envs.map((e) => [e.name, e]));
  const reach = (e) => (e.flat ? e.workloads : Math.max(0, e.workloads - e.segmented));
  const hops = [];
  const seen = new Set([startName]);
  const queue = [{ name: startName, via: "internet" }];
  while (queue.length) {
    const { name, via } = queue.shift();
    const e = byName.get(name);
    if (!e) continue;
    const held = e.isolation === "air-gapped" || (e.isolation === "logically-isolated" && via !== "internet");
    const reachable = held ? 0 : reach(e);
    const status = held ? "held" : reachable >= e.workloads ? "reached" : reachable > 0 ? "partial" : "held";
    hops.push({ env: e.name, via, criticality: e.criticality, workloads: e.workloads, reachable, status, flat: e.flat, isolation: e.isolation, coveragePct: e.coveragePct });
    if (status === "held") continue;
    for (const edge of edges) {
      if (edge.from !== name || seen.has(edge.to)) continue;
      seen.add(edge.to);
      queue.push({ name: edge.to, via: name, edgeState: edge.state });
    }
  }
  // Filtered edges are policy-controlled: the target is listed as held by policy, not traversed.
  return hops;
}

function traverse(envs, edges, startName) {
  return simulate(envs, edges.filter((e) => e.state === "open"), startName);
}

function crownReached(hops) {
  return hops.filter((h) => h.criticality === "high" && h.status !== "held").reduce((t, h) => t + h.reachable, 0);
}

function drill(st, svcs) {
  const k = st.controlsA;
  if (!k || !k.perimeter.services.length || !k.environments.length) return null;
  const envs = k.environments;
  const supplied = (st.controls?.connections ?? []).length > 0;
  const edges = supplied ? st.controls.connections.filter((c) => envs.some((e) => e.name === c.from) && envs.some((e) => e.name === c.to)) : deriveConnections(envs);
  const crownTotal = envs.filter((e) => e.criticality === "high").reduce((t, e) => t + e.workloads, 0);
  const entryEnv = envs.filter((e) => !e.isolationRequired).sort((a, b) => b.workloads - a.workloads)[0] ?? envs[0];
  const sev = { critical: 0, high: 1, medium: 2, low: 3 };

  const entries = k.perimeter.services.map((s, i) => {
    const env = envs.some((e) => e.name === s.environment) ? s.environment : entryEnv.name;
    const hops = traverse(envs, edges, env);
    const reached = crownReached(hops);
    // The single connection whose removal lowers the reach the most.
    let cut = null;
    for (const edge of edges.filter((e) => e.state === "open")) {
      const after = crownReached(traverse(envs, edges.filter((e) => e !== edge), env));
      if (reached - after > (cut?.reduction ?? 0)) cut = { from: edge.from, to: edge.to, reduction: reached - after };
    }
    const hopEnvs = new Set(hops.filter((h) => h.status !== "held").map((h) => h.env));
    const affected = (svcs.list ?? []).filter((x) => x.environments.some((n) => hopEnvs.has(n)));
    const recovery = hops.filter((h) => envs.find((e) => e.name === h.env)?.isolationRequired);
    const vaultHeld = recovery.filter((h) => h.status === "held");
    const recoveryHit = recovery.filter((h) => h.status !== "held");
    return {
      id: `${s.host}:${s.port ?? ""}`, host: s.host, port: s.port ?? null, service: s.service, product: s.product, severity: s.severity,
      environment: env, hops, crownReached: reached, crownTotal, crownPct: crownTotal ? round((100 * reached) / crownTotal) : 0,
      cut, affected: affected.map((x) => ({ name: x.name, tolerance: x.tolerance })),
      recoveryHit: recoveryHit.map((h) => h.env), recoveryHeld: vaultHeld.map((h) => h.env), untested: !(st.controls?.recoveryTests ?? []).length,
      order: i,
    };
  }).sort((a, b) => b.crownReached - a.crownReached || sev[a.severity] - sev[b.severity] || a.order - b.order);
  return { assumed: !supplied, connections: edges, entries, defaultId: entries[0].id, crownTotal };
}

// ---- Plan: moves -------------------------------------------------------------------

function findEnv(st, name) { return (st.controls?.environments ?? []).find((e) => e.name === name); }

/** Candidate moves. Each `apply` edits a copy of the inputs, so the gain is the exact change in the composite. */
function candidateMoves(st, base) {
  const moves = [];
  const k = st.controlsA;
  const push = (m) => moves.push({ effort: "medium", ...m, owner: OWNER[m.pillar] });

  if (k) {
    for (const e of k.environments.filter((x) => x.isolationRequired && x.isolation === "connected")) {
      push({ id: `isolate:${e.name}`, pillar: "recoverability", text: `Isolate ${e.name} from production`, short: `isolate ${lc(e.name)}`, buys: "Recovery no longer depends on production surviving", effort: "medium",
        apply: (s) => { const x = findEnv(s, e.name); if (x) x.isolation = "logically-isolated"; } });
    }
    for (const sv of k.perimeter.services) {
      if (sv.severity === "critical") {
        push({ id: `perimeter:${sv.host}:${sv.port}`, pillar: "exposure", text: `Remove ${sv.service} (port ${sv.port}) from the internet`, short: `take ${sv.service} off the internet`, buys: "Closes a critical entry point", effort: "low",
          apply: (s) => { s.controls.perimeter.services = s.controls.perimeter.services.filter((x) => !(x.host === sv.host && x.port === sv.port)); } });
      } else if (sv.severity === "high" && sv.action) {
        push({ id: `perimeter:${sv.host}:${sv.port}`, pillar: "exposure", text: sv.action, short: lc(sv.action), buys: "Puts a second check in front of remote access", effort: "low",
          apply: (s) => { const x = s.controls.perimeter.services.find((y) => y.host === sv.host && y.port === sv.port); if (x) x.mfa = true; } });
      }
    }
    for (const e of k.environments.filter((x) => x.criticality === "high" && !x.isolationRequired && (x.flat || x.coveragePct < 80))) {
      push({ id: `segment:${e.name}`, pillar: "exposure", text: e.flat ? `Segment ${e.name}` : `Raise micro-segmentation in ${e.name} to full coverage`, short: `segment ${lc(e.name)}`, buys: "Shrinks the blast radius around crown-jewel workloads", effort: e.flat ? "medium" : "high",
        apply: (s) => { const x = findEnv(s, e.name); if (x) { x.flat = false; x.segmented = x.workloads; } } });
    }
    for (const a of k.legacy.assets.filter((x) => x.status === "unsupported" || x.status === "ending-soon")) {
      const canExtend = Boolean(a.esuThrough) && !a.esuEnrolled && (a.status === "ending-soon" || new Date(a.esuThrough) > st.now);
      const when = a.status === "ending-soon" ? ` before ${longDate(a.endOfSupport)}` : "";
      if (canExtend) {
        const life = lifecycleFor(a.product, a.version);
        const years = life?.esuYears ?? Math.max(1, Math.round(months(a.esuThrough, st.now) / 12));
        push({ id: `platform:${a.label}`, pillar: "durability", text: `Extend or migrate ${plural(a.count, "system", "systems")} of ${a.label}${when}`, short: `decide the ${a.label} path${when}`, buys: `Up to ${years * 12} months of runway (extend) or a closed row (migrate)`, effort: a.count >= 100 ? "high" : "medium",
          apply: (s) => { for (const x of s.controls.infrastructure) if (x.product === a.product && String(x.version) === String(a.version)) x.esuEnrolled = true; } });
      } else if (a.status === "unsupported") {
        push({ id: `platform:${a.label}`, pillar: "durability", text: `Migrate or isolate the ${plural(a.count, "system", "systems")} of ${a.label}`, short: `migrate ${a.label}`, buys: "Retires a system with no security updates", effort: a.count >= 100 ? "high" : "medium",
          apply: (s) => { s.controls.infrastructure = s.controls.infrastructure.filter((x) => !(x.product === a.product && String(x.version) === String(a.version))); } });
      }
    }
    const untested = k.environments.filter((e) => e.isolationRequired && e.isolation !== "connected" && !(st.controls.recoveryTests ?? []).some((t) => t.environment === e.name));
    if (untested.length) {
      push({ id: "restore-test", pillar: "recoverability", text: `Run and record a restore test of ${untested.map((e) => lc(e.name)).join(" and ")}`, short: `record a restore test`, buys: "Turns an assumed recovery time into a measured one (gain assumes it passes within tolerance)", effort: "low",
        apply: (s) => { s.controls.recoveryTests = [...(s.controls.recoveryTests ?? []), ...untested.map((e) => ({ environment: e.name, testedAt: s.now.toISOString(), restoreHours: 1, toleranceHours: 24 }))]; } });
    }
  }
  const exposed = st.quantum.endpoints.filter((e) => e.status === "exposed");
  if (exposed.length) {
    const locs = new Set(exposed.map((e) => e.location));
    push({ id: "hybrid-kem", pillar: "durability", text: `Enable hybrid ML-KEM on the ${exposed.length} exposed TLS 1.3 ${exposed.length === 1 ? "endpoint" : "endpoints"}`, short: "turn on hybrid ML-KEM", buys: `Protects recorded traffic whose data outlives ${st.quantum.planningYear}`, effort: "low",
      apply: (s) => {
        for (const a of s.cbom.cryptoAssets) if (a.kind === "key-exchange" && locs.has(a.location)) a.algorithm = "X25519MLKEM768";
        for (const l of locs) if (!s.cbom.cryptoAssets.some((a) => a.kind === "key-exchange" && a.location === l)) s.cbom.cryptoAssets.push({ kind: "key-exchange", algorithm: "X25519MLKEM768", location: l, exposure: "internet" });
      } });
  }
  const soon = (st.cbom.cryptoAssets ?? []).filter((a) => a.kind === "certificate" && a.expiresAt && (Date.parse(a.expiresAt) - st.now.getTime()) / DAY_MS <= 30);
  if (soon.length) {
    const locs = new Set(soon.map((a) => a.location));
    push({ id: "renew-certs", pillar: "durability", text: `Renew the ${plural(soon.length, "certificate", "certificates")} that expire within 30 days`, short: "renew expiring certificates", buys: "Removes the nearest hard deadline", effort: "low",
      apply: (s) => { for (const a of s.cbom.cryptoAssets) if (a.kind === "certificate" && locs.has(a.location)) a.expiresAt = new Date(Date.parse(a.expiresAt) + 365 * DAY_MS).toISOString(); } });
  }
  for (const c of st.sbom.components) {
    const entry = st.vulns?.[c.purl];
    const crit = (entry?.vulns ?? []).find((v) => v.severity === "critical" && v.fixedIn);
    if (crit) {
      push({ id: `upgrade:${c.purl}`, pillar: "velocity", text: `Upgrade ${c.name} to ${crit.fixedIn}`, short: `upgrade ${c.name}`, buys: "Clears a critical library vulnerability", effort: "low",
        apply: (s) => { delete s.vulns[c.purl]; } });
    }
    if (entry?.eol) {
      push({ id: `successor:${c.purl}`, pillar: "durability", text: `Choose a successor for ${c.name}`, short: `replace ${c.name}`, buys: "Retires an end-of-life package", effort: "medium",
        apply: (s) => { s.vulns[c.purl] = { ...s.vulns[c.purl], eol: false }; } });
    }
  }
  return moves;
}

const lc = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

function freshState(st) {
  return { ...st, cbom: clone(st.cbom), vulns: clone(st.vulns ?? {}), controls: clone(st.controls), sbom: st.sbom };
}

function plan(st, base) {
  const candidates = candidateMoves(st, base);
  const moves = [];
  for (const m of candidates) {
    const s = freshState(st);
    m.apply(s);
    const after = evaluate(s);
    const gain = (after.score ?? 0) - (base.score ?? 0);
    if (base.score === null || gain <= 0) continue;
    const { apply, ...rest } = m;
    moves.push({ ...rest, gain: round1(gain), gainExact: gain, priority: gain / EFFORT[m.effort] });
  }
  moves.sort((a, b) => b.priority - a.priority || b.gain - a.gain);
  // The top three together. Applied one after another, so the projection is the true combined score.
  let projected = base.score;
  if (base.score !== null && moves.length) {
    const s = freshState(st);
    for (const m of moves.slice(0, 3)) candidates.find((c) => c.id === m.id).apply(s);
    projected = evaluate(s).score;
  }
  return { moves: moves.slice(0, 10).map(({ gainExact, priority, ...m }) => ({ ...m, priority: round1(priority) })), projectedTop3: projected };
}

// ---- Targets and verdict -----------------------------------------------------------

function targetsView(st, ev, base) {
  const T = st.targets;
  const k = st.controlsA;
  const out = [];
  out.push({ id: "score", label: `Resilience at or above ${T.score}`, status: base.score === null ? "not-measured" : base.score >= T.score ? "met" : "not-met", detail: base.score === null ? "Not measured." : `${base.score} now.` });
  const v = ev.pillars.velocity;
  out.push({ id: "fix-days", label: `Critical issues fixed within ${T.criticalFixDays} days`, status: v.measured ? (v.medianDays <= T.criticalFixDays && v.overdueCount === 0 ? "met" : "not-met") : "not-measured", detail: v.measured ? `Median ${v.medianDays} days, ${v.overdueCount} overdue.` : "Needs open and close dates from a scanner." });
  if (k) {
    const need = k.environments.filter((e) => e.isolationRequired);
    const connected = need.filter((e) => e.isolation === "connected");
    out.push({ id: "isolation", label: "Every recovery environment isolated", status: !need.length ? "not-measured" : connected.length ? "not-met" : "met", detail: !need.length ? "No recovery environments marked." : connected.length ? `${connected.map((e) => e.name).join(", ")} still connected.` : `${need.length} of ${need.length} isolated.` });
    const tests = st.controls.recoveryTests ?? [];
    const fresh = tests.filter((t) => (st.now.getTime() - Date.parse(t.testedAt)) / DAY_MS <= T.restoreTestDays);
    out.push({ id: "restore-test", label: `A restore test every ${T.restoreTestDays} days`, status: !need.length ? "not-measured" : fresh.length >= need.length ? "met" : "not-met", detail: tests.length ? `${fresh.length} of ${need.length} recovery environments tested in the last ${T.restoreTestDays} days.` : "No restore test on record." });
    const bare = k.legacy.assets.filter((a) => a.status === "unsupported" && !(a.esuEnrolled && a.esuThrough && new Date(a.esuThrough) > st.now)).reduce((t, a) => t + a.count, 0);
    out.push({ id: "end-of-support", label: "No system past end of support without extended updates or containment", status: bare ? "not-met" : "met", detail: bare ? `${plural(bare, "system", "systems")} out of support with no extended updates.` : "None found." });
  }
  return out;
}

function verdictFor(name, base, weakest, ev, moves, projected, T) {
  if (base.score === null) return { verdict: `${name} cannot be scored yet: no pillar has data.`, outlook: "Add software, TLS scan, and network inputs, or connect a source." };
  const p = ev.pillars[weakest];
  const label = PILLAR_LABEL[weakest].toLowerCase();
  const verdict = base.score >= T.score
    ? `${name} meets its resilience target of ${T.score}. The weakest pillar is ${label}: ${lc(p.headline)}`
    : `${name}'s resilience is capped by ${label}: ${lc(p.headline)}`;
  const top = moves.slice(0, 3);
  let outlook = "";
  if (top.length && projected !== null && projected > base.score) {
    const names = top.map((m) => m.short);
    const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
    outlook = `${top.length === 1 ? "One move" : top.length === 2 ? "Two moves" : "Three moves"} would lift the score from ${base.score} to ${projected}: ${list}.`;
  }
  return { verdict, outlook };
}

// ---- Entry point -------------------------------------------------------------------

function weakestOf(pillars) {
  let w = null;
  for (const p of PILLARS) {
    const s = pillars[p].score;
    if (s === null) continue;
    if (w === null || s < pillars[w].score) w = p;
  }
  return w;
}

function runwayView(st, items) {
  const rows = items.filter((i) => !i.aggregate).filter((i) => {
    if (i.category === "platform") return i.status !== "safe" || (i.endsAt && Date.parse(i.endsAt) - st.now.getTime() < 5 * 365 * DAY_MS);
    if (i.category === "certificate") return i.status !== "safe";
    if (i.category === "crypto") return false;
    return true;
  });
  const out = rows.map((i) => {
    const a = i.asset;
    const options = [];
    if (i.category === "platform") {
      const life = lifecycleFor(a.product, a.version);
      options.push({ kind: "migrate", text: `Retire the problem. Plan ${a.count > 50 ? "9 to 12" : a.count > 10 ? "6 to 9" : "3 to 6"} months for ${plural(a.count, "system", "systems")}.`, available: true });
      options.push(a.esuThrough || life?.esuYears
        ? { kind: "extend", text: a.esuEnrolled ? `Enrolled${a.esuThrough ? ` until ${a.esuEstimated ? "about " : ""}${longDate(a.esuThrough)}` : ""}.` : `Buy ${life?.esuName ?? "extended updates"}${life?.esuYears ? ` for up to ${life.esuYears} years` : ` through ${longDate(a.esuThrough)}`}. Runway decays and costs more each year.`, available: true }
        : { kind: "extend", text: "Not offered by the vendor.", available: false });
      options.push({ kind: "contain", text: `Isolate or segment ${a.environment ?? "the environment"} so its exposure stops mattering. Weeks, not months.`, available: true });
      options.push({ kind: "retire", text: "Switch it off if no owner claims it.", available: true });
    } else if (i.category === "certificate") {
      options.push({ kind: "migrate", text: "Renew now and automate renewal.", available: true });
      options.push({ kind: "extend", text: "Issue a short-term certificate to cover the gap.", available: true });
      options.push({ kind: "contain", text: "Not applicable.", available: false });
      options.push({ kind: "retire", text: "Retire the host name if it is unused.", available: true });
    } else {
      options.push({ kind: "migrate", text: "Replace it with a supported successor. The owning team decides which.", available: true });
      options.push({ kind: "extend", text: "Pin the version and keep a mirrored copy while the successor is chosen.", available: true });
      options.push({ kind: "contain", text: "Limit it to internal use and wrap it behind a thin interface.", available: true });
      options.push({ kind: "retire", text: "Remove it if nothing calls it.", available: true });
    }
    const bars = [];
    if (i.category === "platform") {
      if (a.endOfSupport) bars.push({ kind: "supported", from: null, to: a.endOfSupport });
      if (a.endOfSupport && a.esuThrough) bars.push({ kind: "extended", from: a.endOfSupport, to: a.esuThrough, enrolled: a.esuEnrolled });
      if (i.status === "unsafe-now") bars.push({ kind: "unsafe", from: a.esuEnrolled && a.esuThrough && new Date(a.esuThrough) < st.now ? a.esuThrough : a.endOfSupport, to: st.now.toISOString() });
    } else if (i.category === "certificate") {
      bars.push({ kind: i.status === "unsafe-now" ? "unsafe" : "supported", from: null, to: i.endsAt });
    } else bars.push({ kind: "unsafe", from: null, to: st.now.toISOString() });
    return { id: i.id, category: i.category, label: i.label, systems: i.systems, environment: i.environment ?? null, status: i.status, detail: i.detail, endsAt: i.endsAt ?? null, months: Number.isFinite(i.months) ? round1(i.months) : null, bars, options };
  });
  // The cryptographic row: every endpoint that is not yet on hybrid key exchange, against the planning year.
  const q = st.quantum;
  const classical = q.endpoints.filter((e) => e.status !== "protected");
  if (classical.length) {
    out.push({ id: "crypto:classical", category: "crypto", label: "Classical key exchange", systems: classical.length, environment: null, status: classical.some((e) => e.harvestNowDecryptLater) ? "ending" : "safe",
      detail: `${classical.length} of ${q.endpointCount} endpoints. NIST deprecates after ${q.planningYear}`, endsAt: `${q.planningYear + 1}-01-01`, months: null,
      bars: [{ kind: "supported", from: null, to: `${q.planningYear + 1}-01-01` }],
      options: [
        { kind: "migrate", text: "Enable hybrid ML-KEM (X25519MLKEM768), starting where TLS 1.3 already runs.", available: true },
        { kind: "extend", text: "Not available. Classical key exchange has no extended support.", available: false },
        { kind: "contain", text: "Shorten the time data must stay confidential, or end TLS at an edge that supports hybrid key exchange.", available: true },
        { kind: "retire", text: "Retire endpoints nobody uses.", available: true },
      ] });
  }
  const order = { "unsafe-now": 0, ending: 1, extended: 2, safe: 3 };
  out.sort((a, b) => order[a.status] - order[b.status] || (a.endsAt ?? "9").localeCompare(b.endsAt ?? "9"));
  return out;
}

/**
 * Builds the resilience view of one company from the same raw inputs assess() reads.
 * `dependencySummary` is passed in by core.mjs, which owns it.
 */
export function resilienceAssessment({ meta, sbom, cbom, vulns = {}, controls = null, now = new Date(), dependencySummary, targets = {} }) {
  const T = { ...DEFAULT_TARGETS, ...(controls?.targets ?? {}), ...targets };
  const st = { sbom, cbom, vulns, controls: clone(controls), now, targets: T, dependencySummary };
  const ev = evaluate(st);
  const weakest = weakestOf(ev.pillars);
  const base = { score: ev.score, pillars: ev.pillars };
  const svcs = services({ ...st, items: ev.items }, base.pillars);
  const p = plan(st, base);
  const text = verdictFor(meta.name, base, weakest, ev, p.moves, p.projectedTop3, T);
  const measured = PILLARS.filter((x) => ev.pillars[x].score !== null);
  const estimated = PILLARS.filter((x) => ev.pillars[x].score !== null && !ev.pillars[x].measured);
  const reasons = [];
  for (const x of PILLARS) if (ev.pillars[x].score === null) reasons.push(`${PILLAR_LABEL[x]} is not measured and is left out of the score.`);
  for (const x of estimated) reasons.push(`${PILLAR_LABEL[x]} is estimated.`);
  if (ev.pillars.recoverability.untested) reasons.push("Recoverability has no restore test behind it.");
  const confidence = measured.length < PILLARS.length ? "low" : estimated.length || ev.pillars.recoverability.untested ? "medium" : "high";
  const drillView = drill({ ...st, controlsA: st.controlsA }, svcs);
  const assumptions = [];
  if (drillView?.assumed) assumptions.push("Reachability between environments is assumed from segmentation until a segmentation connector supplies flows.");
  if (estimated.includes("velocity")) assumptions.push("Velocity is estimated from dependency age until scanner dates arrive.");
  if (ev.pillars.recoverability.untested) assumptions.push("Recovery times are assumed: no restore test is on record.");
  if (st.quantum.assumedShelfLife) assumptions.push(`${plural(st.quantum.assumedShelfLife, "endpoint assumes", "endpoints assume")} a data shelf life of 5 years.`);

  return {
    asOf: now.toISOString(),
    score: ev.score,
    target: T.score,
    band: resilienceBand(ev.score, T.score),
    gap: ev.score === null ? null : T.score - ev.score,
    confidence, confidenceReasons: reasons,
    weakest,
    verdict: text.verdict,
    outlook: text.outlook,
    pillars: Object.fromEntries(PILLARS.map((x) => [x, { ...ev.pillars[x], key: x, label: PILLAR_LABEL[x], weakest: x === weakest }])),
    plan: { moves: p.moves, projected: p.projectedTop3 },
    targets: targetsView(st, ev, base),
    runway: runwayView(st, ev.items),
    services: svcs,
    drill: drillView,
    assumptions,
    formula: "Resilience = 100 × Π (pillar ÷ 100)^weight, equal weights over the measured pillars.",
  };
}
