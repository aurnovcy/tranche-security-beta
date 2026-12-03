// Resilience views for the company dossier: brief, services, runway, breach drill, plan, and the network map.
// A classic script that adds window.TrancheResilience. Requires design/ui.js. Data comes from assessment.resilience.
// Everything is built with DOM nodes and textContent, so data is never parsed as HTML.
(function () {
  const { h, plural, lower1, table, figure, timeline, longDate, isoYear } = window.TrancheUI;
  const SVG = "http://www.w3.org/2000/svg";

  function s(tag, attrs, ...kids) {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v !== undefined && v !== null && v !== false) node.setAttribute(k, v);
    for (const kid of kids.flat(Infinity)) if (kid !== undefined && kid !== null && kid !== false) node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    return node;
  }

  const PILLAR_ORDER = ["velocity", "exposure", "recoverability", "durability"];
  const PILLAR_BLURB = {
    velocity: "How fast fixes land",
    exposure: "How far an intruder can reach",
    recoverability: "How fast operations return",
    durability: "How long systems stay safe to run",
  };
  const BAND_TEXT = { meets: "Meets target", near: "Near target", below: "Below target", "not-measured": "Not measured" };

  const bandClass = (b) => (b === "meets" ? "tag-clear" : b === "near" ? "tag-monitored" : "tag-material");
  const bandTag = (b) => h("span", { className: `tag ${bandClass(b)}`, text: BAND_TEXT[b] ?? b });
  const pillarBand = (score, target) => (score === null ? "not-measured" : score >= target ? "meets" : score >= target - 10 ? "near" : "below");
  const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));
  const dash = () => h("span", { className: "muted", text: "Not measured" });
  const num = (v) => (v === null || v === undefined ? dash() : String(v));

  function statusTag(st) {
    if (st === "unsafe-now") return h("span", { className: "tag tag-material", text: "Unsafe now" });
    if (st === "ending") return h("span", { className: "tag tag-material", text: "Ending" });
    if (st === "extended") return h("span", { className: "tag tag-monitored", text: "Extended" });
    return h("span", { className: "tag tag-clear", text: "Safe" });
  }
  function targetTag(st) {
    if (st === "met") return h("span", { className: "tag tag-clear", text: "Met" });
    if (st === "not-met") return h("span", { className: "tag tag-material", text: "Not met" });
    return h("span", { className: "tag tag-monitored", text: "Not measured" });
  }
  function hopTag(st) {
    if (st === "reached") return h("span", { className: "tag tag-material", text: "Reached" });
    if (st === "partial") return h("span", { className: "tag tag-monitored", text: "Partly reached" });
    return h("span", { className: "tag tag-clear", text: "Held" });
  }
  const basisTag = (p) => (p.score === null ? null : h("span", { className: `tag ${p.measured ? "tag-clear" : "tag-monitored"}`, text: p.measured ? "Measured" : "Estimated" }));

  // ---- Pillar meters ---------------------------------------------------------------

  function meter(score, target) {
    const band = pillarBand(score, target);
    return h("div", { className: "meter", role: "img", "aria-label": score === null ? "Not measured" : `${score} of 100, target ${target}` },
      score === null ? null : h("div", { className: `meter-fill ${band}`, style: `width: ${Math.max(0, Math.min(100, score))}%` }),
      h("span", { className: "meter-rule", style: `left: ${target}%`, title: `Target ${target}` }));
  }

  function pillarRows(r) {
    return h("div", { className: "pillars" }, PILLAR_ORDER.map((k) => {
      const p = r.pillars[k];
      return h("div", { className: `pillar${p.weakest ? " weakest" : ""}` },
        h("div", { className: "pillar-head" },
          h("h3", { text: p.label }),
          h("span", { className: "pillar-score", text: p.score === null ? "Not measured" : String(p.score) }),
          basisTag(p),
          p.weakest ? h("span", { className: "tag tag-material", text: "Weakest" }) : null),
        h("p", { className: "small muted", text: PILLAR_BLURB[k] }),
        meter(p.score, r.target),
        h("p", { className: "pillar-headline", text: p.headline }),
        p.detail ? h("p", { className: "small muted", text: p.detail }) : null);
    }));
  }

  function movesTable(moves, limit) {
    return moves.length
      ? table(["#", "Move", "Pillar", "What it buys", "Effort", "Score gain", "Owner"],
          moves.slice(0, limit).map((m, i) => [i + 1, m.text, r0(m.pillar), m.buys, m.effort, `+${m.gain}`, m.owner]), [0, 5])
      : h("p", { className: "muted", text: "No move would change the score with the current inputs." });
  }
  const r0 = (k) => k.charAt(0).toUpperCase() + k.slice(1);

  // ---- Brief -----------------------------------------------------------------------

  function brief(a) {
    const r = a.resilience;
    if (!r) return [h("p", { className: "muted", text: "This assessment was produced before resilience scoring. Run the engine again to add it." })];
    const gap = r.score === null ? null : r.target - r.score;
    return [
      h("div", { className: "figures", role: "group", "aria-label": "Resilience figures" },
        figure("Resilience", r.score === null ? "None" : r.score, bandTag(r.band)),
        figure("Target", r.target),
        figure("Gap to target", gap === null ? "None" : gap > 0 ? gap : "None"),
        figure("Confidence", r.confidence.charAt(0).toUpperCase() + r.confidence.slice(1)),
        figure("Cyber risk (evidence)", a.scores.overall, h("span", { className: "tag tag-clear", text: `${a.scores.band} risk` }))),
      h("h2", { className: "subhead", text: "Four pillars, each measured in time" }),
      h("p", { className: "small muted", text: `Each pillar runs 0 to 100, higher is better. The rule marks the target of ${r.target}. A weak pillar pulls the score down harder than an average would.` }),
      pillarRows(r),
      h("div", { className: "editorial-grid subhead" },
        h("div", { className: "lead" },
          h("h2", { text: r.outlook ? "Three moves, in order" : "Moves" }),
          h("p", { className: "small muted", text: "Each gain is recomputed from the inputs with that one move completed. It is not a rule of thumb." }),
          movesTable(r.plan.moves, 3),
          h("p", { className: "source", text: r.formula })),
        h("aside", { className: "briefing" },
          h("h2", { text: "Confidence" }),
          h("p", { className: "small" }, h("strong", { text: `${r.confidence.charAt(0).toUpperCase()}${r.confidence.slice(1)}. ` }), r.confidenceReasons.length ? "Read the score with these limits in mind." : "Every pillar is measured."),
          r.confidenceReasons.length ? h("ul", { className: "bulletins" }, r.confidenceReasons.map((t) => h("li", null, h("div", { className: "small", text: t })))) : null,
          r.assumptions.length ? [h("h2", { className: "subhead", text: "Assumed" }), h("ul", { className: "bulletins" }, r.assumptions.map((t) => h("li", null, h("div", { className: "small muted", text: t }))))] : null)),
    ];
  }

  function headline(a) {
    const r = a.resilience;
    if (!r || r.score === null) return `${a.name}: resilience not yet measured`;
    const rel = r.score >= r.target ? `at or above the target of ${r.target}` : `below the target of ${r.target}`;
    return `${a.name}: resilience ${r.score} of 100, ${rel}`;
  }
  function standfirst(a) {
    const r = a.resilience;
    if (!r) return "";
    return [r.verdict, r.outlook].filter(Boolean).join(" ");
  }

  // ---- Services --------------------------------------------------------------------

  function services(a) {
    const r = a.resilience;
    if (!r) return [];
    const sv = r.services;
    const cell = (v) => (v === null || v === undefined ? dash() : String(v));
    return [
      h("div", { className: "section-head" }, h("h2", { text: "Services and what each can tolerate" }), h("span", { className: "scope", text: `${sv.list.length} services` })),
      h("p", { className: "standfirst", text: "Resilience is judged against what the business can bear. Each service has an outage tolerance. The pillars below are scored for the systems behind it." }),
      sv.list.length
        ? table(["Service", "Outage tolerance", "Exposure", "Recoverability", "Durability", "Shortest runway"], sv.list.map((x) => [
            h("strong", { text: x.name }), x.tolerance, cell(x.exposure),
            x.recoverability === null ? dash() : `${x.recoverability}${x.recoverabilityTested ? "" : " (assumed)"}`,
            cell(x.durability),
            x.shortestRunway ? x.shortestRunway.text : h("span", { className: "muted", text: "None dated" }),
          ]), [2, 3, 4])
        : h("p", { className: "muted", text: "No services recorded yet. Name them with an outage tolerance, and the pillars are scored per service." }),
      r.pillars.velocity.score !== null
        ? h("p", { className: "small muted", text: `Velocity is measured for the whole company (${r.pillars.velocity.score}). Scanners do not report per service yet.` })
        : null,
      sv.unmapped.length ? h("div", { className: "callout", role: "note" }, h("p", { className: "kicker neutral", text: "Not yet mapped to a service" }), h("p", { className: "small", text: sv.unmapped.join(", ") })) : null,
      sv.suggested.length ? h("div", { className: "callout", role: "note" }, h("p", { className: "kicker neutral", text: "Suggested from the TLS scan" }), h("p", { className: "small", text: `${sv.suggested.map((x) => x.name).join(", ")}. Confirm these and set a tolerance for each.` })) : null,
    ];
  }

  // ---- Runway ----------------------------------------------------------------------

  function runway(a) {
    const r = a.resilience;
    if (!r) return [];
    const now = Date.parse(r.asOf);
    const nowYear = isoYear(r.asOf);
    const cal = r.runway.filter((x) => x.category === "platform" || x.category === "crypto");
    const years = cal.flatMap((x) => x.bars.flatMap((b) => [b.from, b.to]).filter(Boolean)).map((d) => isoYear(d));
    const from = Math.min(Math.floor(nowYear) - 2, ...years.map(Math.floor));
    const to = Math.min(Math.max(Math.ceil(nowYear) + 3, ...years.map(Math.ceil)), from + 10);
    const COLOR = { supported: "--viz-teal", extended: "--viz-amber", unsafe: "--viz-crimson" };
    const rows = cal.map((x) => ({
      label: x.label, sub: x.category === "crypto" ? x.detail : `${plural(x.systems, "system", "systems")}${x.environment ? ` · ${x.environment}` : ""}`,
      segments: x.bars.map((b) => ({ from: b.from ? isoYear(b.from) : from, to: isoYear(b.to), color: COLOR[b.kind], text: `${b.kind === "supported" ? "Supported" : b.kind === "extended" ? "Extended updates" : "No security updates"} to ${longDate(b.to)}` })),
      value: x.status === "unsafe-now" ? "Unsafe now" : x.endsAt ? `Ends ${new Date(x.endsAt).getUTCFullYear()}` : "",
    }));
    const dated = r.runway.filter((x) => x.category !== "supplier" || x.status !== "safe");
    return [
      h("div", { className: "section-head" }, h("h2", { text: "Runway: when each thing stops being safe to run" }), h("span", { className: "scope", text: r.pillars.durability.score === null ? "Not measured" : `Durability ${r.pillars.durability.score} of 100` })),
      h("p", { className: "standfirst", text: `${r.pillars.durability.headline} ${r.pillars.durability.detail}` }),
      rows.length ? timeline({ from, to, rows, marks: [{ at: nowYear, label: "Today", color: "--color-signal-red" }], ariaLabel: "Runway calendar for platforms and key exchange" }) : null,
      h("p", { className: "small muted", text: "Teal is supported. Amber is extended updates, which cost more each year. Red is time already spent without security updates." }),
      h("h2", { className: "subhead", text: "Every dated cliff, nearest first" }),
      dated.length
        ? table(["What", "Systems", "Status", "Date", "When"], dated.map((x) => [
            h("strong", { text: x.label }), x.systems, statusTag(x.status), x.detail,
            x.status === "unsafe-now" ? "Now" : x.endsAt ? `${Math.max(0, Math.round((Date.parse(x.endsAt) - now) / 86_400_000))} days` : "",
          ]), [1])
        : h("p", { className: "muted", text: "Nothing with a date inside the planning window." }),
      h("h2", { className: "subhead", text: "Four ways to buy time" }),
      h("p", { className: "small muted", text: "Pick one per row. Migrate retires the problem. Extend pays to delay it. Contain keeps it from mattering. Retire switches it off." }),
      h("div", { className: "choices" }, dated.filter((x) => x.status !== "safe").slice(0, 8).map((x) =>
        h("details", { className: "choice" },
          h("summary", null, h("strong", { text: x.label }), " ", statusTag(x.status)),
          h("ul", { className: "small" }, x.options.map((o) => h("li", { className: o.available ? "" : "muted" }, h("strong", { text: `${r0(o.kind)}. ` }), o.text)))))),
    ];
  }

  // ---- Network map -----------------------------------------------------------------

  const NODE_W = 160, NODE_H = 64, GAP = 28, MARGIN = 20;

  function wrap(text, max) {
    const lines = [];
    let cur = "";
    for (const w of String(text).split(" ")) {
      if ((cur + " " + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim();
    }
    if (cur) lines.push(cur);
    return lines.slice(0, 3);
  }

  /**
   * An SVG map: the internet on top, production zones in a row, recovery zones in a dashed band below.
   * entry selects which perimeter service the intruder starts from. Colors come from the CSS classes.
   */
  function networkMap(a, entry) {
    const r = a.resilience;
    const envs = a.controls?.environments ?? [];
    if (!r || !r.drill || !envs.length) return null;
    const d = r.drill;
    const e = entry ?? d.entries.find((x) => x.id === d.defaultId);
    const hop = new Map(e.hops.map((x) => [x.env, x]));
    const prod = envs.filter((x) => !x.isolationRequired);
    const rec = envs.filter((x) => x.isolationRequired);
    const perRow = Math.max(prod.length, rec.length, 1);
    const W = MARGIN * 2 + perRow * NODE_W + (perRow - 1) * GAP;
    const rowX = (n, i) => (W - (n * NODE_W + (n - 1) * GAP)) / 2 + i * (NODE_W + GAP);
    const Y_NET = 14, Y_PROD = 112, Y_REC = 270, H = Y_REC + NODE_H + 28;
    const pos = new Map();
    prod.forEach((x, i) => pos.set(x.name, { x: rowX(prod.length, i), y: Y_PROD, row: 0, i }));
    rec.forEach((x, i) => pos.set(x.name, { x: rowX(rec.length, i), y: Y_REC, row: 1, i }));
    const cx = (p) => p.x + NODE_W / 2;

    const edges = d.connections.map((c) => {
      const A = pos.get(c.from), B = pos.get(c.to);
      if (!A || !B) return null;
      const cls = `nm-edge ${c.state}`;
      if (A.row === B.row) {
        const span = Math.abs(A.i - B.i);
        const y = A.y + NODE_H;
        const dip = 16 + span * 14;
        return s("path", { class: cls, d: `M ${cx(A)} ${y} Q ${(cx(A) + cx(B)) / 2} ${y + dip * 1.6} ${cx(B)} ${y}` });
      }
      const down = A.row < B.row;
      const x1 = cx(A) + (B.i - A.i) * 6, x2 = cx(B) - (B.i - A.i) * 6;
      return s("path", { class: cls, d: `M ${x1} ${down ? A.y + NODE_H : A.y} L ${x2} ${down ? B.y : B.y + NODE_H}` });
    }).filter(Boolean);

    const entryPos = pos.get(e.environment);
    const netX = W / 2 - 70;
    const entryLine = entryPos ? s("path", { class: "nm-edge entry", d: `M ${W / 2} ${Y_NET + 34} L ${cx(entryPos)} ${entryPos.y}` }) : null;

    const nodes = envs.map((env) => {
      const p = pos.get(env.name);
      const st = hop.get(env.name);
      const status = !st ? "untouched" : st.status;
      const lines = wrap(env.name, 22);
      const sub = st
        ? st.status === "held" ? (env.isolation === "air-gapped" ? "Air-gapped: held" : "Isolated: held") : `${st.reachable} of ${env.workloads} reachable`
        : env.isolation === "air-gapped" ? "Air-gapped" : `${env.workloads} workloads`;
      return s("g", { class: `nm-node ${status}`, transform: `translate(${p.x} ${p.y})` },
        s("title", null, `${env.name}: ${sub}`),
        s("rect", { width: NODE_W, height: NODE_H }),
        lines.map((t, i) => s("text", { class: "nm-name", x: 10, y: 19 + i * 13 }, t)),
        s("text", { class: "nm-sub", x: 10, y: NODE_H - 8 }, sub));
    });

    const bandY = Y_REC - 22;
    const svg = s("svg", { class: "netmap-svg", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Network map. An intruder entering at ${e.host} reaches ${e.crownReached} of ${e.crownTotal} crown-jewel workloads.` },
      s("rect", { class: "nm-band", x: 6, y: bandY, width: W - 12, height: NODE_H + 36 }),
      s("text", { class: "nm-band-label", x: 14, y: bandY + 13 }, "Recovery zone"),
      s("text", { class: "nm-band-label", x: W - 14, y: Y_PROD - 10, "text-anchor": "end" }, "Production zones"),
      edges, entryLine,
      s("g", { class: "nm-net", transform: `translate(${netX} ${Y_NET})` },
        s("rect", { width: 140, height: 34, rx: 17 }),
        s("text", { x: 70, y: 21, "text-anchor": "middle" }, `Internet · ${e.service}`)),
      nodes);
    return h("figure", { className: "netmap" },
      h("div", { className: "netmap-scroll" }, svg),
      h("div", { className: "legend netmap-legend" },
        h("span", null, h("i", { className: "key reached" }), "Reached"),
        h("span", null, h("i", { className: "key partial" }), "Partly reached"),
        h("span", null, h("i", { className: "key held" }), "Held"),
        h("span", null, h("i", { className: "key line open" }), "Open path"),
        h("span", null, h("i", { className: "key line filtered" }), "Filtered path")));
  }

  // ---- Breach drill ----------------------------------------------------------------

  function drill(a, container, state) {
    const r = a.resilience;
    const d = r && r.drill;
    if (!d) return fill(container, h("div", { className: "section-head" }, h("h2", { text: "Breach drill" })), h("p", { className: "muted", text: "The drill needs perimeter services and environments in the network inventory." }));
    const entry = d.entries.find((x) => x.id === (state.entryId ?? d.defaultId)) ?? d.entries[0];
    state.entryId = entry.id;
    const picker = h("select", { "aria-label": "Choose an entry point", onchange: (ev) => { state.entryId = ev.target.value; drill(a, container, state); } },
      d.entries.map((x) => h("option", { value: x.id, text: `${x.host}${x.port ? `:${x.port}` : ""} · ${x.service}${x.severity === "critical" ? " (critical)" : ""}` })));
    picker.value = entry.id;
    const hops = entry.hops;
    const recoveryLine = entry.recoveryHit.length
      ? `${entry.recoveryHit.join(" and ")} ${entry.recoveryHit.length === 1 ? "is" : "are"} reached, so recovery is not independent of the breach.`
      : entry.recoveryHeld.length ? `Every recovery zone the intruder meets holds (${entry.recoveryHeld.join(", ")}).` : "No recovery zone is on the path.";
    fill(container,
      h("div", { className: "section-head" }, h("h2", { text: "Breach drill" }), h("span", { className: "scope", text: `${d.entries.length} entry points` })),
      h("p", { className: "standfirst", text: `Walk an entry point through the network to the crown jewels. From ${entry.host}, an intruder reaches ${entry.crownReached} of ${entry.crownTotal} crown-jewel workloads (${entry.crownPct}%). ${recoveryLine}` }),
      h("div", { className: "controls-row no-print" }, h("label", { className: "small muted" }, "Entry point ", picker)),
      networkMap(a, entry),
      d.assumed ? h("div", { className: "callout", role: "note" }, h("p", { className: "kicker neutral", text: "Assumed" }), h("p", { className: "small", text: "Paths between environments are assumed from segmentation until a segmentation connector supplies the flows." })) : null,
      h("div", { className: "editorial-grid subhead" },
        h("div", { className: "lead" },
          h("h2", { text: "The path, zone by zone" }),
          table(["Zone", "Reached from", "Workloads reached", "Result"], hops.map((x) => [
            h("strong", { text: x.env }), x.via === "internet" ? "Internet" : x.via, `${x.reachable} of ${x.workloads}`, hopTag(x.status)]), [2])),
        h("aside", { className: "briefing" },
          h("h2", { text: "Best single cut" }),
          entry.cut
            ? h("p", { className: "small" }, `Closing the open path from ${entry.cut.from} to ${entry.cut.to} removes ${entry.cut.reduction} workloads from reach.`)
            : h("p", { className: "small muted", text: "No single connection reduces the reach. The entry zone itself is the exposure." }),
          h("h2", { className: "subhead", text: "Outcome against tolerance" }),
          entry.affected.length
            ? h("ul", { className: "bulletins" }, entry.affected.map((x) => h("li", null, h("div", { className: "small" }, h("strong", { text: x.name }), ` tolerates ${x.tolerance}. ${entry.untested ? "No restore test shows it could recover in that time." : ""}`))))
            : h("p", { className: "small muted", text: "No recorded service sits in a reached zone." }))));
  }

  // ---- Plan and targets ------------------------------------------------------------

  function plan(a) {
    const r = a.resilience;
    if (!r) return [];
    return [
      h("div", { className: "section-head" }, h("h2", { text: "Resilience plan and targets" }), h("span", { className: "scope", text: r.score === null ? "Not measured" : `${r.score} now, ${r.plan.projected} after the top three` })),
      h("p", { className: "standfirst", text: r.outlook || "No move changes the score with the current inputs." }),
      h("h2", { className: "subhead", text: "Moves ranked by gain per unit of effort" }),
      h("p", { className: "small muted", text: "Gain is the exact change in the resilience score if that move alone is completed. A move that depends on a result, such as a restore test, assumes it passes." }),
      movesTable(r.plan.moves, 10),
      h("h2", { className: "subhead", text: "Targets" }),
      table(["Target", "Status", "Detail"], r.targets.map((t) => [t.label, targetTag(t.status), t.detail])),
      h("p", { className: "source", text: "Targets are defaults a team can change in the inventory file: a score of 70, critical issues fixed within 14 days, a restore test every 90 days." }),
    ];
  }

  window.TrancheResilience = { brief, headline, standfirst, services, runway, drill, plan, networkMap, bandTag, lower1 };
})();
