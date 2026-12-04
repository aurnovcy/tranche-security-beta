// Quantum posture views: asset stages, the asset graph, root causes, verification, and policy.
// A classic script adding window.TranchePosture. Needs design/ui.js. Built from `posture` (risk-engine/src/posture.mjs).
// The verification layer shown here is rule-based and deterministic; no model is called.
(function () {
  const { h, plural, figure, table } = window.TrancheUI;
  const SVG = "http://www.w3.org/2000/svg";
  const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));

  function s(tag, attrs, ...kids) {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v);
    }
    for (const kid of kids.flat(Infinity)) if (kid !== undefined && kid !== null && kid !== false) node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    return node;
  }
  const short = (loc, n = 26) => (loc.length > n ? `${loc.slice(0, n - 1)}…` : loc);
  const host = (loc) => loc.replace(/\.(corp\.)?[a-z]+\.example$/i, (m) => (m.includes("corp") ? ".corp" : ""));
  const STAGE_COLOR = { below: "crimson", hygienic: "sand", capable: "cyan", protected: "teal", complete: "blue" };
  const CONTROL = {
    "key-establishment": "Key establishment", protocol: "TLS version", signatures: "Certificate signatures", libraries: "Libraries", evidence: "Evidence gaps", lifecycle: "Lifecycle",
  };
  const confTag = (c) => h("span", { className: `tag ${c === "high" ? "tag-clear" : c === "medium" ? "tag-monitored" : "tag-material"}`, text: `${c[0].toUpperCase()}${c.slice(1)} confidence` });
  const isVerified = (a) => a.keyExchangeRecorded !== false && !a.shelfLifeAssumed && Boolean(a.terminator);

  // ---- Stages ---------------------------------------------------------------------

  function stageBar(stages, total, label) {
    const t = total || 1;
    return h("div", null,
      h("div", { className: "stage-bar", role: "img", "aria-label": label ?? stages.map((x) => `${x.count} ${x.label}`).join(", ") },
        stages.map((x) => (x.count ? h("span", { className: `stage-seg st-${STAGE_COLOR[x.id]}`, style: `width: ${(100 * x.count) / t}%`, title: `${x.label}: ${x.count}` }) : null))),
      h("div", { className: "legend" }, stages.map((x) => h("span", null, h("i", { className: `st-${STAGE_COLOR[x.id]}` }), `${x.label} ${x.count}`))));
  }

  function stageBoard(posture, onSelect, selected) {
    const board = h("div", { className: "stage-board", role: "group", "aria-label": "Endpoints by post-quantum stage" });
    const draw = () => fill(board, posture.stages.map((st, i) =>
      h("div", { className: "stage-col" },
        h("div", { className: `stage-head st-${STAGE_COLOR[st.id]}` }, h("span", { className: "stage-n", text: String(st.count) }), h("strong", { text: st.label })),
        h("p", { className: "small muted", text: st.text }),
        h("div", { className: "stage-chips" }, posture.assets.filter((a) => a.stage === st.id).map((a) =>
          h("button", { className: "asset-chip", type: "button", "aria-pressed": String(a.location === selected.location), title: `${a.system ?? a.location}`, text: host(a.location), onclick: () => onSelect(a) }))),
        i < posture.stages.length - 1 ? h("span", { className: "stage-arrow", "aria-hidden": "true", text: "›" }) : null)));
    draw();
    return { node: board, redraw: draw };
  }

  // ---- Asset graph ----------------------------------------------------------------

  function node(g, x, y, w, hgt, kicker, value, bad, extra) {
    g.append(s("g", { class: `gnode${bad ? " bad" : ""}${extra ? ` ${extra}` : ""}`, transform: `translate(${x} ${y})` },
      s("rect", { width: w, height: hgt }),
      s("text", { class: "gk", x: 10, y: 16 }, kicker),
      s("text", { class: "gv", x: 10, y: hgt - 12 }, value)));
  }
  const edge = (g, x1, y1, x2, y2, bad) => {
    const mx = (x1 + x2) / 2;
    g.append(s("path", { class: `gedge${bad ? " bad" : ""}`, d: `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}` }));
  };

  /** One asset and what it connects to: the business system, where TLS ends, its key exchange, certificate, and the root causes behind its findings. */
  function assetGraph(a, posture) {
    const W = 800, H = 380, cw = 190, nh = 46;
    const g = s("g", null);
    const cx = (W - 220) / 2, cy = 150;
    const lx = 14, rx = W - cw - 14;
    const terminators = { cdn: "CDN", "load-balancer": "Load balancer", server: "Server", appliance: "Appliance", partner: "Counterparty", mainframe: "Mainframe" };
    const hybrid = a.family === "pq" || a.family === "draft";
    const classicalSig = a.signature && !/ML-DSA|SLH-DSA/.test(a.signature);
    const rcs = posture.rootCauses.filter((r) => a.rootCauses.includes(r.id));
    const left = [
      ["Business system", a.system ?? "Not recorded", false],
      ["Exposure", a.exposure === "internet" ? "Internet-facing" : "Internal", false],
      ["Where TLS ends", terminators[a.terminator] ?? "Not recorded", !a.terminator],
    ];
    const right = [
      ["Key exchange", a.keyExchange, !hybrid],
      ["TLS version", `TLS ${a.tls}`, Number(a.tls) < 1.3],
      ["Certificate", `${a.signature ?? "None"}${a.daysToExpiry !== null ? ` · ${a.daysToExpiry} days left` : ""}`, classicalSig],
      ["Data shelf life", `${a.shelfLifeYears} years${a.shelfLifeAssumed ? " (assumed)" : ""}`, a.hndl],
    ];
    left.forEach(([k, v, bad], i) => { const y = 24 + i * 76; edge(g, lx + cw, y + nh / 2, cx, cy + 28, bad); node(g, lx, y, cw, nh, k, short(v, 22), bad); });
    right.forEach(([k, v, bad], i) => { const y = 14 + i * 66; edge(g, cx + 220, cy + 28, rx, y + nh / 2, bad); node(g, rx, y, cw, nh, k, short(v, 24), bad); });
    node(g, cx, cy, 220, 56, `${a.stage === "below" ? "Below hygiene" : a.stage === "capable" ? "PQC-capable" : a.stage === "hygienic" ? "Hygienic" : a.stage === "protected" ? "HNDL-protected" : "PQC-complete"} · ${a.findings.length} ${a.findings.length === 1 ? "finding" : "findings"}`, short(a.location, 28), a.findings.length > 0, "center");
    rcs.slice(0, 3).forEach((r, i) => {
      const x = 14 + i * 262, y = 306;
      edge(g, cx + 110, cy + 56, x + 120, y, true);
      g.append(s("g", { class: "gnode bad rc", transform: `translate(${x} ${y})` },
        s("rect", { width: 240, height: 54 }),
        s("text", { class: "gk", x: 10, y: 16 }, `Root cause #${r.rank} · closes ${r.closes}`),
        s("text", { class: "gv", x: 10, y: 38 }, short(r.label, 30))));
    });
    return h("figure", { className: "graph" },
      h("div", { className: "netmap-scroll" },
        s("svg", { class: "graph-svg", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${a.location}: ${a.stage} stage, ${a.findings.length} findings, connected to ${a.system ?? "its system"}, ${terminators[a.terminator] ?? "unknown termination"}, ${a.keyExchange}, and ${a.signature ?? "no certificate"}` }, g)),
      h("div", { className: "legend graph-legend" },
        h("span", null, h("i", { className: "swatch-ink" }), "Fine"), h("span", null, h("i", { className: "swatch-red" }), "Breaks a rule"),
        h("span", { className: "muted", text: "Built from the scan and the SBOM. Nothing is linked that the data does not link." })));
  }

  function assetFacts(a) {
    const STAGE_NAME = { below: "Below hygiene", hygienic: "Hygienic", capable: "PQC-capable", protected: "HNDL-protected", complete: "PQC-complete" };
    return h("dl", { className: "facts" }, [
      ["Stage", STAGE_NAME[a.stage]], ["Findings", a.findings.length], ["Root causes", a.rootCauses.length], ["Evidence", isVerified(a) ? "Complete" : a.shelfLifeAssumed ? "Shelf life assumed" : "Incomplete"],
    ].map(([k, v]) => h("div", null, h("dt", { text: k }), h("dd", { text: String(v) }))));
  }

  function discoveryPanel(posture) {
    const first = posture.assets.slice().sort((x, y) => y.findings.length - x.findings.length)[0] ?? posture.assets[0];
    const detail = h("div", { className: "asset-detail" });
    let board;
    const sel = { location: first?.location };
    const select = (a) => {
      sel.location = a.location;
      fill(detail,
        h("div", { className: "section-head" }, h("h3", { className: "subhead", text: a.location }), h("span", { className: "scope", text: a.system ?? "System not recorded" })),
        assetGraph(a, posture), assetFacts(a),
        a.findings.length ? h("ul", { className: "finding-list" }, posture.findings.filter((f) => a.findings.includes(f.id)).map((f) =>
          h("li", null, h("span", { className: `tag ${f.severity >= 3 ? "tag-material" : "tag-monitored"}`, text: f.severityLabel }), h("span", null, h("strong", { text: f.title }), h("span", { className: "small muted", text: ` ${f.why}` }))))) : h("p", { className: "muted", text: "No findings. This endpoint meets every rule." }));
      board?.redraw();
    };
    board = stageBoard(posture, select, sel);
    if (first) select(first);
    const inv = posture.inventory;
    return [
      h("div", { className: "section-head" }, h("h2", { text: "Asset discovery" }), h("span", { className: "scope", text: `${inv.assets} assets · ${inv.stale} stale` })),
      h("p", { className: "standfirst", text: "Every endpoint sits on a path from hygienic TLS to a fully post-quantum chain. The board shows where each one is today; select one to see what it connects to and which rules it breaks." }),
      h("div", { className: "figures", role: "group", "aria-label": "Inventory figures" },
        figure("Discovered assets", String(inv.assets)), figure("Active", String(inv.active)), figure("Endpoints", String(inv.endpoints)), figure("Certificates", String(inv.certificates)), figure("SBOM components", String(inv.components))),
      h("h3", { className: "subhead", text: "Path to post-quantum" }),
      stageBar(posture.stages, posture.assets.length),
      board.node,
      h("h3", { className: "subhead", text: "Asset graph" }),
      detail,
    ];
  }

  // ---- Root causes ----------------------------------------------------------------

  /** Findings on the left, root causes on the right, ribbons between them. */
  function sankey(posture, onSelect, selectedId) {
    const W = 860, pad = 8, top = 12;
    const total = posture.findings.length || 1;
    const ctrl = posture.controls;
    const rcs = posture.rootCauses;
    const scale = Math.min(8, 300 / total);
    const lw = 12, rw = 12, lx = 190, rx = W - 330;
    const hL = (n) => Math.max(8, n * scale), hR = (n) => Math.max(34, n * scale);
    let y = top;
    const L = new Map(), R = new Map();
    for (const c of ctrl) { L.set(c.control, { y, h: hL(c.count), used: 0 }); y += hL(c.count) + pad; }
    const leftEnd = y;
    y = top;
    for (const r of rcs) { R.set(r.id, { y, h: hR(r.closes), used: 0 }); y += hR(r.closes) + pad; }
    const H = Math.max(leftEnd, y) + top;
    const g = s("g", null);
    const ribbons = s("g", null);
    const flows = posture.flow.slice().sort((a, b) => rcs.findIndex((r) => r.id === a.rootCause) - rcs.findIndex((r) => r.id === b.rootCause) || a.control.localeCompare(b.control));
    for (const f of flows) {
      const l = L.get(f.control), r = R.get(f.rootCause);
      const hl = Math.max(1.5, f.count * scale);
      const y1 = l.y + l.used, y2 = r.y + r.used;
      l.used += f.count * scale; r.used += f.count * scale;
      const mx = (lx + lw + rx) / 2;
      ribbons.append(s("path", { class: `ribbon${f.rootCause === selectedId ? " on" : ""}`, d: `M ${lx + lw} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${rx} ${y2} L ${rx} ${y2 + hl} C ${mx} ${y2 + hl}, ${mx} ${y1 + hl}, ${lx + lw} ${y1 + hl} Z` }, s("title", null, `${f.count} ${CONTROL[f.control] ?? f.control} findings`)));
    }
    g.append(ribbons);
    for (const c of ctrl) {
      const l = L.get(c.control);
      g.append(s("rect", { class: "sk-node", x: lx, y: l.y, width: lw, height: l.h }));
      g.append(s("text", { class: "sk-label", x: lx - 8, y: l.y + l.h / 2 + 4, "text-anchor": "end" }, `${CONTROL[c.control] ?? c.control} · ${c.count}`));
    }
    for (const r of rcs) {
      const n = R.get(r.id);
      const sel = r.id === selectedId;
      g.append(s("g", { class: `sk-rc${sel ? " on" : ""}`, tabindex: "0", role: "button", "aria-label": `Root cause ${r.rank}: ${r.title}, closes ${r.closes} findings`, onclick: () => onSelect(r.id), onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(r.id); } } },
        s("rect", { class: "sk-node rc", x: rx, y: n.y, width: rw, height: n.h }),
        s("text", { class: "sk-label strong", x: rx + 20, y: n.y + n.h / 2 - 2 }, `#${r.rank} ${short(r.label, 44)}`),
        s("text", { class: "sk-sub", x: rx + 20, y: n.y + n.h / 2 + 13 }, `closes ${r.closes} · ${r.className}`)));
    }
    return h("figure", { className: "graph sankey" },
      h("div", { className: "netmap-scroll" }, s("svg", { class: "graph-svg sk-svg", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${posture.findings.length} findings collapse into ${rcs.length} root causes` }, g)));
  }

  /** Red paths from one root cause to every asset it affects, each marked verified or not. */
  function blastGraph(rc, posture) {
    const byLoc = new Map(posture.assets.map((a) => [a.location, a]));
    const items = rc.assets.length ? rc.assets.map((l) => byLoc.get(l)).filter(Boolean) : rc.components.map((c) => ({ location: c.replace(/^pkg:npm\//, ""), component: true, stage: "below" }));
    const rows = 8, cols = Math.max(1, Math.min(3, Math.ceil(items.length / rows)));
    const nw = 168, nh = 26, gap = 6, W = 860, H = Math.max(120, Math.min(items.length, rows) * (nh + gap) + 24);
    const g = s("g", null);
    const rootY = H / 2 - 30;
    items.forEach((a, i) => {
      const col = Math.floor(i / rows), row = i % rows;
      const x = 320 + col * (nw + 14), y = 12 + row * (nh + gap);
      edge(g, 262, rootY + 30, x, y + nh / 2, true);
      const ok = a.component ? true : isVerified(a);
      g.append(s("g", { class: "gnode asset", transform: `translate(${x} ${y})` },
        s("rect", { width: nw, height: nh }),
        s("circle", { class: `vdot ${ok ? "ok" : "no"}`, cx: 14, cy: nh / 2, r: 6 }),
        ok ? s("path", { class: "vtick", d: `M 11 ${nh / 2} l 2.4 2.6 l 4.4 -5` }) : null,
        s("text", { class: "gv sm", x: 28, y: nh / 2 + 4 }, short(host(a.location), 22))));
    });
    g.append(s("g", { class: "gnode bad rc", transform: `translate(8 ${rootY})` },
      s("rect", { width: 254, height: 60 }),
      s("text", { class: "gk", x: 10, y: 17 }, `Root cause #${rc.rank} · ${rc.className}`),
      s("text", { class: "gv", x: 10, y: 38 }, short(rc.label, 32)),
      s("text", { class: "gk", x: 10, y: 53 }, `${rc.closes} findings · ${items.length} ${rc.assets.length ? "assets" : "components"}`)));
    return h("figure", { className: "graph" },
      h("div", { className: "netmap-scroll" }, s("svg", { class: "graph-svg", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Root cause ${rc.rank} affects ${items.length} ${rc.assets.length ? "assets" : "components"}; ${rc.verified} of ${rc.closes} findings verified` }, g)),
      h("div", { className: "legend graph-legend" },
        h("span", null, h("i", { className: "swatch-ok" }), "Verified against the scan"), h("span", null, h("i", { className: "swatch-no" }), "Needs evidence"), h("span", { className: "swatch-red-label" }, "Red paths: the fix that closes them")));
  }

  function rootCausePanel(posture) {
    const rcs = posture.rootCauses;
    const detail = h("div", { className: "rc-detail" });
    const sankeyHost = h("div");
    let selected = rcs[0]?.id;
    const draw = () => {
      const rc = rcs.find((r) => r.id === selected);
      fill(sankeyHost, sankey(posture, (id) => { selected = id; draw(); }, selected));
      if (!rc) return;
      fill(detail,
        h("div", { className: "section-head" }, h("h3", { className: "subhead", text: `#${rc.rank} ${rc.title}` }), h("span", { className: "scope", text: `${rc.className} · ${rc.duration}` })),
        h("p", { className: "standfirst", text: rc.cause }),
        h("div", { className: "figures", role: "group", "aria-label": "Root cause figures" },
          figure("Closes", `${rc.closes}`, h("span", { className: "tag tag-clear", text: "findings" })), figure("Risk retired", `${rc.riskReduction}%`),
          figure("Assets reached", String(rc.assets.length || rc.components.length)), figure("Verified", `${rc.verified} of ${rc.closes}`)),
        blastGraph(rc, posture),
        h("p", null, h("strong", { text: "The fix. " }), rc.fix),
        h("p", { className: "small muted", text: `Owner: ${rc.owner}. ${rc.unverified ? `${plural(rc.unverified, "finding is", "findings are")} missing evidence and will not reach the queue until the scan records it.` : "Every finding behind this cause is backed by what the scan recorded."}` }));
    };
    draw();
    const fx = posture.fixOnce;
    return [
      h("div", { className: "section-head" }, h("h2", { text: "Root causes" }), h("span", { className: "scope", text: `${fx.findings} findings → ${fx.rootCauses} causes` })),
      h("p", { className: "standfirst", text: `${fx.findings} open findings collapse into ${fx.rootCauses} root causes${fx.biggest ? `. The largest, ${fx.biggest.label}, closes ${fx.biggest.closes} on its own` : ""}. Fix once, close many. Causes are ranked by the risk each fix retires per step of cost.` }),
      sankeyHost,
      h("h3", { className: "subhead", text: "Ranked fixes" }),
      table(["#", "Root cause", "Class", "Closes", "Risk retired", "Owner"], rcs.map((r) => [r.rank,
        h("button", { className: "linkbtn", type: "button", onclick: () => { selected = r.id; draw(); detail.scrollIntoView?.({ block: "nearest" }); }, text: r.title }),
        r.className, r.closes, `${r.riskReduction}%`, r.owner]), [0, 3, 4]),
      detail,
    ];
  }

  // ---- Verification ---------------------------------------------------------------

  function loopDiagram(loop) {
    const W = 860, H = 130, bw = 150, gap = 22;
    const g = s("g", null);
    loop.forEach((st, i) => {
      const x = 4 + i * (bw + gap);
      g.append(s("g", { class: "loop-step", transform: `translate(${x} 10)` },
        s("rect", { width: bw, height: 106 }),
        s("text", { class: "gk", x: 12, y: 22 }, `${i + 1}. ${st.label}`),
        s("text", { class: "loop-n", x: 12, y: 66 }, st.count),
        s("text", { class: "gv sm", x: 12, y: 90 }, st.unit)));
      if (i < loop.length - 1) g.append(s("path", { class: "loop-arrow", d: `M ${x + bw + 3} 63 h ${gap - 8} m -5 -5 l 5 5 l -5 5` }));
    });
    return h("figure", { className: "graph" }, h("div", { className: "netmap-scroll" }, s("svg", { class: "graph-svg", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Five-step loop: ${loop.map((l) => `${l.label} ${l.count} ${l.unit}`).join(", ")}` }, g)),
      h("ol", { className: "loop-notes small muted" }, loop.map((l) => h("li", { text: `${l.label}: ${l.text}` }))));
  }

  function anomalyCard(an, onChange) {
    const state = { v: an.approval };
    const status = h("span");
    const actions = h("div", { className: "deploy-actions no-print" });
    const card = h("article", { className: "anomaly" });
    const draw = () => {
      fill(status, h("span", { className: `tag ${state.v === "approved" ? "tag-clear" : state.v === "evidence" ? "tag-monitored" : "tag-monitored"}`, text: state.v === "approved" ? "Approved · change drafted (simulated)" : state.v === "evidence" ? "More evidence requested" : "Awaiting approval" }));
      fill(actions,
        state.v === "approved" ? null : h("button", { className: "btn", type: "button", text: "Approve", onclick: () => { state.v = "approved"; draw(); onChange(); } }),
        state.v === "awaiting" ? h("button", { className: "btn btn-quiet", type: "button", text: "Ask for evidence", onclick: () => { state.v = "evidence"; draw(); onChange(); } }) : null,
        state.v !== "awaiting" ? h("button", { className: "btn btn-quiet", type: "button", text: "Reset", onclick: () => { state.v = "awaiting"; draw(); onChange(); } }) : null);
    };
    draw();
    card.state = state;
    card.append(...[
      h("div", { className: "deploy-head" }, h("h3", { text: an.title })),
      h("p", { className: "small" }, h("span", { className: "tag tag-clear", text: an.pattern }), " ", confTag(an.confidence), " ", status),
      h("details", null, h("summary", { text: `Evidence · ${an.evidence.length} items` }), h("ul", null, an.evidence.map((e) => h("li", { text: e })))),
      h("p", { className: "small" }, h("strong", { text: "For the business. " }), an.business),
      h("p", { className: "small" }, h("strong", { text: "For engineering. " }), an.technical),
      an.affected.length ? h("p", { className: "small muted", text: `Affects ${plural(an.affected.length, "endpoint", "endpoints")}: ${an.affected.slice(0, 4).map(host).join(", ")}${an.affected.length > 4 ? `, +${an.affected.length - 4} more` : ""}` }) : null,
      actions].filter(Boolean));
    return card;
  }

  function verificationPanel(posture) {
    const v = posture.verification;
    const summary = h("p", { className: "small", "aria-live": "polite" });
    const cards = [];
    const count = () => {
      const approved = cards.filter((c) => c.state.v === "approved").length;
      summary.textContent = `${approved} of ${cards.length} recommendations approved. Nothing changes until a person approves it.`;
    };
    for (const an of v.anomalies) cards.push(anomalyCard(an, count));
    count();
    return [
      h("div", { className: "section-head" }, h("h2", { text: "Agent verification" }), h("span", { className: "scope", text: `${v.verified} of ${v.verified + v.unverified} findings verified` })),
      h("p", { className: "standfirst", text: "Each finding is checked against what the scan recorded before it reaches the queue, then pattern checks run across assets for what no single rule describes. The checks are rule-based and repeatable. They recommend; people approve." }),
      loopDiagram(v.loop),
      h("div", { className: "figures", role: "group", "aria-label": "Verification figures" },
        figure("Verified findings", String(v.verified)), figure("Missing evidence", String(v.unverified)), figure("Pattern findings", String(v.anomalies.length)),
        figure("High confidence", String(v.anomalies.filter((a) => a.confidence === "high").length))),
      h("h3", { className: "subhead", text: "Recommendations for review" }),
      summary,
      v.anomalies.length ? h("div", { className: "anomalies" }, cards) : h("p", { className: "muted", text: "No cross-asset patterns found." }),
      h("p", { className: "small muted", text: "Confidence counts the evidence behind a pattern: three or more items is high, two is medium. Approving drafts a change request in this demo; a live workspace would route it to the owning team." }),
    ];
  }

  // ---- Policy ---------------------------------------------------------------------

  function ruleItem(r) {
    const tag = h("span", { className: `tag ${r.violations ? "tag-material" : "tag-clear"}`, text: r.violations ? `${r.violations} ${r.violations === 1 ? "violation" : "violations"}` : "Passing" });
    const text = h("span", { className: "rule-text" }, r.text, h("span", { className: "small muted", text: ` ${r.frameworks.join(" · ")}` }));
    return h("li", null, tag, text);
  }
  function controlBlock(c) {
    return h("div", { className: "policy-control" }, h("h3", { text: c.title }), h("ul", null, c.rules.map(ruleItem)));
  }
  function topicBlock(t) {
    return h("section", { className: "policy-topic" }, h("p", { className: "kicker neutral", text: t.topic }), t.controls.map(controlBlock));
  }

  function policyPanel(posture, frameworks) {
    const controls = posture.policy.flatMap((t) => t.controls.map((c) => ({ ...c, topic: t.topic })));
    const fw = frameworks ?? [...new Set(controls.flatMap((c) => c.rules.flatMap((r) => r.frameworks)))];
    const cell = (framework, c) => {
      const rules = c.rules.filter((r) => r.frameworks.includes(framework));
      if (!rules.length) return h("span", { className: "muted", text: "·" });
      const v = rules.reduce((t, r) => t + r.violations, 0);
      return v ? h("span", { className: "tag tag-material", text: String(v) }) : h("span", { className: "tag tag-clear", text: "Pass" });
    };
    const total = controls.flatMap((c) => c.rules);
    const failing = total.filter((r) => r.violations > 0).length;
    return [
      h("div", { className: "section-head" }, h("h2", { text: "Policy" }), h("span", { className: "scope", text: `${failing} of ${total.length} rules broken` })),
      h("p", { className: "standfirst", text: "Rules are grouped by topic, then control, then rule. Violations roll up to the control they break, and each rule names the frameworks that ask for it. Mappings are indicative, not an audit opinion." }),
      h("div", { className: "policy-tree" }, posture.policy.map(topicBlock)),
      h("h3", { className: "subhead", text: "Framework coverage" }),
      h("p", { className: "small muted", text: "Violations per framework and control. A dot means the framework does not ask for anything in that control." }),
      table(["Framework", ...controls.map((c) => c.title)], fw.map((f) => [f, ...controls.map((c) => cell(f, c))]), controls.map((_, i) => i + 1)),
    ];
  }

  // ---- Fund -----------------------------------------------------------------------

  function fundPanel(p, onOpen) {
    const total = p.companies.reduce((t, c) => t + c.endpoints, 0);
    return [
      h("div", { className: "section-head" }, h("h2", { text: "Posture across the fund" }), h("span", { className: "scope", text: `${p.findings} findings · ${p.rootCauses.length} shared causes` })),
      h("p", { className: "standfirst", text: `${p.sharedCount} root causes appear in more than one company. A single decision, such as a vendor firmware ask or a certificate template, can retire findings in several companies at once.` }),
      h("h3", { className: "subhead", text: "Path to post-quantum, by company" }),
      stageBar(p.stages, total),
      h("div", { className: "fund-stages" }, p.companies.map((c) =>
        h("div", { className: "fund-row" },
          h("button", { className: "linkbtn", type: "button", onclick: () => onOpen(c.id), text: c.name }),
          stageBar(Object.keys(c.stages).map((id) => ({ id, label: p.stages.find((x) => x.id === id).label, count: c.stages[id] })), c.endpoints).firstChild,
          h("span", { className: "small muted", text: `${c.findings} findings · ${c.rootCauses} causes` })))),
      h("h3", { className: "subhead", text: "Root causes shared across companies" }),
      table(["Root cause", "Companies", "Closes", "Class", "Where"], p.rootCauses.map((r) => [r.title, r.companyCount, r.closes, r.className,
        r.companies.map((c) => `${c.name} (${c.closes})`).join(", ")]), [1, 2]),
      h("p", { className: "small muted", text: "Closes counts the findings behind each cause. Risk is weighted by severity, how long the data must stay secret, and exposure." }),
    ];
  }

  window.TranchePosture = { discoveryPanel, rootCausePanel, verificationPanel, policyPanel, fundPanel, stageBar };
})();
