// Quantum Readiness. A view devoted to quantum readiness alone, for one company or for a whole fund.
//   mountCompany(root, { generatedAt, connectors, company: { assessment, qbom, posture } }, { sourceNote, onBack })
//   mountFund(root, { generatedAt, connectors, portfolio }, { orgName, sourceNote, onOpen })
// A classic script that adds window.TrancheQuantum. Requires design/ui.js. Uses DOM nodes and textContent only.
(function () {
  const { h, plural, table, figure, connectorCards } = window.TrancheUI;
  const SVG = "http://www.w3.org/2000/svg";
  const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  function s(tag, attrs, ...kids) {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v !== undefined && v !== null && v !== false) node.setAttribute(k, v);
    for (const kid of kids.flat(Infinity)) if (kid !== undefined && kid !== null && kid !== false) node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    return node;
  }

  const SECTION = "Quantum Readiness";
  const bandClass = (b) => (b === "ready" ? "tag-clear" : b === "progressing" ? "tag-monitored" : "tag-material");
  const bandTag = (id, label) => h("span", { className: `tag ${bandClass(id)}`, text: label });
  const scoreBand = (v, target) => (v === null ? "not-measured" : v >= target ? "meets" : v >= 50 ? "near" : "below");
  const dash = () => h("span", { className: "muted", text: "Not measured" });

  const STATUS = {
    protected: ["Hybrid ML-KEM", "tag-clear"], exposed: ["Exposed", "tag-material"], blocked: ["Needs TLS 1.3", "tag-material"], classical: ["Classical", "tag-monitored"],
  };
  const statusTag = (st) => h("span", { className: `tag ${STATUS[st]?.[1] ?? "tag-monitored"}`, text: STATUS[st]?.[0] ?? st });
  const LIB = {
    vulnerable: ["Quantum-vulnerable", "tag-material"], runtime: ["Follows the runtime", "tag-monitored"], unaffected: ["Not affected", "tag-clear"], pqc: ["Post-quantum capable", "tag-clear"],
  };
  const libTag = (st) => h("span", { className: `tag ${LIB[st]?.[1] ?? "tag-monitored"}`, text: LIB[st]?.[0] ?? st });
  const stepWord = { inventory: "Inventory", wave1: "Wave 1", wave2: "Wave 2", wave3: "Wave 3", libraries: "Libraries", signatures: "Certificates" };

  function meter(score, target) {
    const band = scoreBand(score, target);
    return h("div", { className: "meter", role: "img", "aria-label": score === null ? "Not measured" : `${score} of 100` },
      score === null ? null : h("div", { className: `meter-fill ${band}`, style: `width: ${Math.max(0, Math.min(100, score))}%` }),
      target ? h("span", { className: "meter-rule", style: `left: ${target}%`, title: `Target ${target}` }) : null);
  }

  function componentGrid(components, target) {
    return h("div", { className: "pillars" }, components.map((c) =>
      h("div", { className: "pillar" },
        h("div", { className: "pillar-head" },
          h("h3", { text: c.label }),
          h("span", { className: "pillar-score", text: c.score === null ? "Not measured" : String(c.score) }),
          h("span", { className: "tag tag-clear", text: `Weight ${c.weight}` })),
        h("p", { className: "small muted", text: c.text }),
        meter(c.score, target),
        h("p", { className: "pillar-headline", text: c.detail }),
        h("p", { className: "small muted formula", text: c.formula }))));
  }

  // ---- Trajectory chart --------------------------------------------------------------

  /** A step chart of the score after each migration step, with the target as a dashed line. */
  function trajectoryChart(traj, target, ariaLabel) {
    const pts = traj.filter((t) => t.score !== null);
    if (pts.length < 2) return null;
    const W = 820, H = 262, L = 44, R = 64, T = 30, B = 62;
    const x = (i) => L + (i * (W - L - R)) / (pts.length - 1);
    const y = (v) => T + ((100 - v) * (H - T - B)) / 100;
    const short = (t) => (t.id === "now" ? "Today" : stepWord[t.id] ?? t.label);
    const line = pts.map((p, i) => `${i ? "L" : "M"} ${x(i)} ${y(p.score)}`).join(" ");
    const area = `${line} L ${x(pts.length - 1)} ${y(0)} L ${x(0)} ${y(0)} Z`;
    return h("figure", { className: "trajectory" },
      h("div", { className: "netmap-scroll" },
        s("svg", { class: "tj-svg", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": ariaLabel },
          [0, 25, 50, 75, 100].map((v) => s("g", null,
            s("line", { class: "tj-grid", x1: L, x2: W - R, y1: y(v), y2: y(v) }),
            s("text", { class: "tj-axis", x: L - 8, y: y(v) + 4, "text-anchor": "end" }, v))),
          s("line", { class: "tj-target", x1: L, x2: W - R, y1: y(target), y2: y(target) }),
          s("text", { class: "tj-target-label", x: W - R, y: y(target) - 6, "text-anchor": "end" }, `Target ${target}`),
          s("path", { class: "tj-area", d: area }),
          s("path", { class: "tj-line", d: line }),
          pts.map((p, i) => s("g", null,
            s("circle", { class: `tj-dot${p.score >= target ? " met" : ""}`, cx: x(i), cy: y(p.score), r: 5 }),
            s("text", { class: "tj-value", x: x(i), y: y(p.score) - 12, "text-anchor": "middle" }, p.score),
            s("text", { class: "tj-label", x: x(i), y: H - B + 22, "text-anchor": i === pts.length - 1 ? "end" : "middle" }, short(p)),
            s("text", { class: "tj-window", x: x(i), y: H - B + 38, "text-anchor": i === pts.length - 1 ? "end" : "middle" }, p.window ?? ""))))));
  }

  // ---- Tabs --------------------------------------------------------------------------

  function tabsFor(root, defs) {
    const nav = h("nav", { className: "tabs no-print", role: "tablist", "aria-label": "Quantum sections" });
    const panels = {};
    const buttons = {};
    for (const [id, label] of defs) {
      panels[id] = h("section", { className: "section", id: `qpanel-${id}`, role: "tabpanel", "aria-labelledby": `qtab-${id}`, hidden: true });
      buttons[id] = h("button", { className: "tab", type: "button", role: "tab", id: `qtab-${id}`, "aria-controls": `qpanel-${id}`, "aria-selected": "false", text: label, onclick: () => show(id) });
      nav.append(buttons[id]);
    }
    function show(id) {
      for (const [k, b] of Object.entries(buttons)) b.setAttribute("aria-selected", String(k === id));
      for (const [k, p] of Object.entries(panels)) p.hidden = k !== id;
    }
    return { nav, panels, show };
  }

  function quantumConnectors(list) {
    const mine = (list ?? []).filter((c) => c.feeds?.includes(SECTION));
    const also = (list ?? []).filter((c) => !c.feeds?.includes(SECTION) && c.feeds?.includes("Quantum Safe"));
    return [...mine, ...also];
  }

  function connectorsPanel(connectors, inventory, fleet, names) {
    const list = quantumConnectors(connectors);
    const tied = list.filter((c) => c.tiedTo?.includes("SBOM")).length;
    const T = window.TrancheConnectors;
    const ids = new Set(list.map((c) => c.id));
    const intro = `${tied} of these read or write the SBOM, so a new dependency reaches the Quantum CBOM without a manual upload. The rest supply keys, certificates, and negotiated groups that no scan can see.`;
    if (T && fleet) return T.fleetPanel({ connectors: list, fleet, names, title: "Quantum connectors" });
    if (T && inventory) return T.inventoryPanel({ connectors: list, inventory, filter: (c) => ids.has(c.id), title: "Quantum connectors", intro });
    return [
      h("div", { className: "section-head" }, h("h2", { text: "Quantum connectors" }), h("span", { className: "scope", text: `${list.length} connectors` })),
      h("p", { className: "standfirst", text: intro }),
      connectorCards(list),
    ];
  }

  function download(name, obj) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = h("a", { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function masthead(root, kicker, title, standfirst, scope) {
    const k = h("p", { className: "kicker", text: kicker });
    const t = h("h1", { text: title });
    const sf = h("p", { className: "standfirst", text: standfirst });
    root.append(h("header", { className: "masthead" }, k, t, sf, scope ? h("p", { className: "scope-line" }, h("span", { className: "scope", text: scope })) : null));
  }

  // ---- Company -----------------------------------------------------------------------

  function endpointTable(q) {
    return table(["Endpoint", "System", "TLS", "Key exchange", "Signature", "Data lifetime", "Status", "Wave"], q.endpointRows.map((e) => [
      h("strong", { text: e.location }), e.system ?? "Not recorded", e.tls ?? "?", e.keyExchange, e.signature ?? "None",
      `${e.shelfLifeYears} years${e.shelfLifeAssumed ? " (assumed)" : ""}`, statusTag(e.status), e.wave ? `Wave ${e.wave}` : "Done",
    ]), []);
  }

  function readinessPanel(a) {
    const q = a.qri;
    const gap = q.gap;
    return [
      h("div", { className: "figures", role: "group", "aria-label": "Quantum readiness figures" },
        figure("Readiness index", q.score === null ? "None" : q.score, bandTag(q.band, q.bandLabel)),
        figure("Target", q.target),
        figure("Gap to target", gap === null ? "None" : gap > 0 ? gap : "None"),
        figure("Endpoints on hybrid ML-KEM", `${q.endpoints.protected} of ${q.endpoints.total}`),
        figure("Harvest-now exposed", q.endpoints.harvestNowDecryptLater, h("span", { className: "tag tag-material", text: `data outlives ${q.planningYear}` }))),
      h("h2", { className: "subhead", text: "Six components, each a counted ratio" }),
      h("p", { className: "small muted", text: `Each runs 0 to 100, higher is better. The index is their weighted mean, and a component with no data is left out rather than guessed. ${q.formula}` }),
      componentGrid(q.components, q.target),
      h("div", { className: "editorial-grid subhead" },
        h("div", { className: "lead" },
          h("h2", { text: "Alignment with CISA's discovery and inventory strategy" }),
          h("p", { className: "small muted", text: "CISA's strategy asks agencies to collect cryptographic characteristics with automated tools and to inventory systems and assets with cryptography a quantum computer could break. The first three rows follow it. The fourth is Tranche's own practice." }),
          table(["Check", "Source", "Status", "Evidence"], q.cisa.map((c) => [h("strong", { text: c.label }), c.source,
            h("span", { className: `tag ${c.status === "met" ? "tag-clear" : c.status === "partial" ? "tag-monitored" : "tag-material"}`, text: c.status === "met" ? "Met" : c.status === "partial" ? "Partly met" : "Gap" }), c.evidence]))),
        h("aside", { className: "briefing" },
          h("h2", { text: "Confidence" }),
          h("p", { className: "small" }, h("strong", { text: `${cap(q.confidence)}. ` }), q.confidence === "high" ? "Every component is measured and no data lifetime is assumed." : `${q.measuredWeight}% of the weight is measured${q.endpoints.assumedShelfLife ? `, and ${plural(q.endpoints.assumedShelfLife, "endpoint assumes", "endpoints assume")} a 5-year data lifetime` : ""}.`),
          h("h2", { className: "subhead", text: "Waves" }),
          h("ul", { className: "bulletins" }, q.waves.map((w) => h("li", null, h("div", { className: "small" }, h("strong", { text: `${w.label}, ${w.window}. ` }), `${plural(w.count, "endpoint", "endpoints")}.`)))))),
      h("h2", { className: "subhead", text: "Every endpoint, weakest first" }),
      endpointTable(q),
    ];
  }

  function cbomPanel(a, doc, name) {
    const q = a.qri;
    const inv = q.inventory;
    const algos = doc.components.filter((c) => c.cryptoProperties?.assetType === "algorithm");
    const prop = (c, n) => c.properties?.find((p) => p.name === n)?.value;
    const preview = JSON.stringify({ ...doc, components: doc.components.slice(0, 3), dependencies: doc.dependencies.slice(0, 2) }, null, 2);
    return [
      h("div", { className: "section-head" }, h("h2", { text: "Quantum Cryptographic Bill of Materials" }), h("span", { className: "scope", text: "CycloneDX 1.6" })),
      h("p", { className: "standfirst", text: "The QBOM is generated from the SBOM. Each library the company ships is matched to the cryptography it implements or uses, then the TLS scan adds the protocols and certificates actually observed. Every asset is labelled with where it came from." }),
      h("div", { className: "figures", role: "group", "aria-label": "QBOM inventory" },
        figure("Components", inv.components),
        figure("Crypto libraries", inv.libraries, h("span", { className: "tag tag-monitored", text: "from the SBOM" })),
        figure("Algorithms", inv.algorithms, h("span", { className: "tag tag-material", text: `${inv.quantumVulnerableAlgorithms} quantum-vulnerable` })),
        figure("Certificates", inv.certificates, h("span", { className: "tag tag-clear", text: "from the scan" })),
        figure("Protocols", inv.protocols, h("span", { className: "tag tag-clear", text: "from the scan" }))),
      h("div", { className: "controls-row no-print" },
        h("button", { className: "btn btn-primary", type: "button", onclick: () => download(`${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-qbom.cdx.json`, doc) }, "Download QBOM (CycloneDX 1.6 JSON)")),
      h("h2", { className: "subhead", text: "Libraries from the SBOM" }),
      h("p", { className: "small muted", text: "Implementing libraries ship their own cryptography, so their public-key algorithms are theirs to migrate. Libraries that follow the runtime use the platform's TLS stack and are not scored." }),
      q.libraries.rows.length
        ? table(["Library", "Version", "Role", "Cryptography", "Quantum status", "Guidance"], q.libraries.rows.map((l) => [
            h("strong", { text: l.name }), l.version, l.role === "implements" ? "Implements" : "Uses platform TLS", `${l.use}. ${l.algorithms.join(", ")}`, libTag(l.status), l.guidance]), [])
        : h("p", { className: "muted", text: "No library in the SBOM matches the cryptography catalog." }),
      h("h2", { className: "subhead", text: "Algorithms in the QBOM" }),
      h("p", { className: "small muted", text: "Quantum level follows CycloneDX's nistQuantumSecurityLevel: 0 means a quantum computer breaks it, 1 to 5 map to NIST's post-quantum security categories. Levels for symmetric and hash functions are indicative." }),
      table(["Algorithm", "Primitive", "Classical bits", "Quantum level", "Quantum-vulnerable", "Seen in"], algos.map((c) => {
        const ap = c.cryptoProperties.algorithmProperties;
        const places = c.evidence?.occurrences ?? [];
        return [h("strong", { text: c.name }), ap.primitive, ap.classicalSecurityLevel, ap.nistQuantumSecurityLevel,
          prop(c, "tranche:quantum-vulnerable") === "true" ? h("span", { className: "tag tag-material", text: "Yes" }) : h("span", { className: "tag tag-clear", text: prop(c, "tranche:classically-broken") === "true" ? "Broken classically" : "No" }),
          `${plural(places.length, "place", "places")}${places.some((o) => /@\d/.test(o.location)) ? ", including libraries" : ""}`];
      }), [2, 3]),
      h("details", { className: "choice" }, h("summary", { text: "Preview the document" }), h("pre", { className: "code-block", text: preview })),
    ];
  }

  function guidancePanel(a) {
    const q = a.qri;
    const g = q.guidance;
    const last = g.trajectory.at(-1);
    return [
      h("div", { className: "section-head" }, h("h2", { text: "Migration and modernization guidance, and how well it works" }), h("span", { className: "scope", text: q.score === null ? "Not measured" : `${q.score} now, ${last.score} after the full program` })),
      h("p", { className: "standfirst", text: `Following the guidance in order takes the index from ${q.score} to ${last.score}. The top three moves alone reach ${g.projectedTop3}, closing ${g.gapClosedByTop3 ?? 0}% of the gap to the target of ${q.target}.` }),
      h("div", { className: "figures", role: "group", "aria-label": "Guidance effectiveness" },
        figure("Index today", q.score ?? "None"),
        figure("After the top three moves", g.projectedTop3 ?? "None"),
        figure("Gap closed by top three", g.gapClosedByTop3 === null ? "None" : `${g.gapClosedByTop3}%`),
        figure("After the full program", last.score ?? "None")),
      h("h2", { className: "subhead", text: "Readiness after each step" }),
      h("p", { className: "small muted", text: "Each point applies that step's moves to a copy of the inventory and recomputes the index. Steps run in the order the guidance recommends." }),
      trajectoryChart(g.trajectory, q.target, `Readiness index after each migration step, from ${g.trajectory[0].score} to ${last.score}`),
      h("div", { className: "editorial-grid subhead" },
        h("div", { className: "lead" },
          h("h2", { text: "Moves ranked by gain per unit of effort" }),
          h("p", { className: "small muted", text: "Gain is the exact change in the index if that move alone is completed. Moves that rest on a vendor, such as a library replacement, assume it ships a post-quantum path." }),
          g.moves.length
            ? table(["#", "Move", "Step", "What it buys", "Effort", "Gain", "Owner"], g.moves.map((m, i) => [i + 1, m.text, stepWord[m.step], m.buys, m.effort, `+${m.gain}`, m.owner]), [0, 5])
            : h("p", { className: "muted", text: "No move would change the index with the current inputs." })),
        h("aside", { className: "briefing" },
          h("h2", { text: "The program, in order" }),
          h("ol", { className: "milestones" }, g.steps.map((st) => h("li", null, h("strong", { text: st.label }), h("div", { className: "small muted", text: `${st.window} · ${st.owner}` }), h("div", { className: "small", text: st.text })))))),
    ];
  }

  function mountCompany(root, data, opts = {}) {
    const a = data.company.assessment;
    const q = a.qri;
    root.replaceChildren();
    if (!q) { root.append(h("p", { className: "muted pt-24", text: "This assessment was produced before quantum readiness scoring. Run the engine again to add it." })); return; }
    const title = q.score === null ? `${a.name}: quantum readiness not yet measured` : `${a.name}: quantum readiness ${q.score} of 100, ${q.bandLabel.toLowerCase()} against a target of ${q.target}`;
    masthead(root, `${SECTION} · ${a.sector || "Sector not set"}`, title, q.verdict, `${q.endpoints.total} endpoints · ${q.inventory.libraries} crypto libraries · ${q.inventory.components} QBOM components`);
    const P = window.TranchePosture;
    const post = P && data.company.posture;
    const t = tabsFor(root, [["readiness", "Readiness"], ...(post ? [["discovery", "Asset discovery"], ["causes", "Root causes"], ["verify", "Agent verification"], ["policy", "Policy"]] : []), ["cbom", "Quantum CBOM"], ["guidance", "Migration guidance"], ["connectors", "Quantum connectors"]]);
    root.append(...[opts.onBack ? h("button", { className: "linkbtn no-print", type: "button", onclick: opts.onBack }, "← Back to fund quantum readiness") : null, t.nav, ...Object.values(t.panels)].filter(Boolean));
    fill(t.panels.readiness, readinessPanel(a));
    if (post) {
      fill(t.panels.discovery, P.discoveryPanel(post));
      fill(t.panels.causes, P.rootCausePanel(post));
      fill(t.panels.verify, P.verificationPanel(post));
      fill(t.panels.policy, P.policyPanel(post));
    }
    fill(t.panels.cbom, cbomPanel(a, data.company.qbom, a.name));
    fill(t.panels.guidance, guidancePanel(a));
    fill(t.panels.connectors, connectorsPanel(data.connectors, data.company.connectorInventory));
    root.append(h("p", { className: "source", text: opts.sourceNote ?? "" }));
    t.show("readiness");
  }

  // ---- Fund --------------------------------------------------------------------------

  function fundReadinessPanel(p, onOpen) {
    return [
      h("div", { className: "figures", role: "group", "aria-label": "Fund quantum readiness figures" },
        figure("Fund readiness index", p.score === null ? "None" : p.score, bandTag(p.band, p.bandLabel)),
        figure("Target", p.target),
        figure("Companies below target", `${p.belowTarget} of ${p.companyCount}`),
        figure("Endpoints on hybrid ML-KEM", `${p.protected} of ${p.endpoints}`),
        figure("Harvest-now exposed", p.hndl, h("span", { className: "tag tag-material", text: "endpoints" }))),
      h("h2", { className: "subhead", text: "Companies, least ready first" }),
      h("p", { className: "small muted", text: "The fund index weights each company by its endpoints. Select a company for its Quantum CBOM and migration plan." }),
      table(["Company", "Index", "Band", "Endpoints", "On hybrid", "Harvest-now exposed", "Weakest component", "After top three"],
        p.ledger.map((r) => [
          h("button", { className: "linkbtn", type: "button", onclick: () => onOpen(r.id), text: r.name }),
          r.score === null ? dash() : String(r.score), bandTag(r.band, r.bandLabel), r.endpoints, `${r.protected} of ${r.endpoints}`, r.hndl,
          r.weakest ? (r.components.find((c) => c.id === r.weakest)?.label ?? "") : "", r.projected ?? "",
        ]), [1, 3, 5, 7]),
      h("h2", { className: "subhead", text: "Fund components" }),
      h("p", { className: "small muted", text: "Each component is the endpoint-weighted mean across the companies that measure it." }),
      h("div", { className: "pillars" }, p.components.map((c) => h("div", { className: "pillar" },
        h("div", { className: "pillar-head" }, h("h3", { text: c.label }), h("span", { className: "pillar-score", text: c.score === null ? "Not measured" : String(c.score) }), h("span", { className: "tag tag-clear", text: `${c.companies} of ${p.companyCount} measure it` })),
        meter(c.score, null)))),
    ];
  }

  function fundCbomPanel(p, onOpen) {
    const list = (rows) => table(["Library", "Version", "Runs in", "Quantum status", "Used by"], rows.map((l) => [h("strong", { text: l.library }), l.version, l.role === "implements" ? "Its own code" : "Platform TLS", libTag(l.status), l.companies.join(", ")]), []);
    return [
      h("div", { className: "section-head" }, h("h2", { text: "Quantum CBOMs across the fund" }), h("span", { className: "scope", text: `${p.companyCount} companies` })),
      h("p", { className: "standfirst", text: "Each company's QBOM is generated from its own SBOM and scan. Across the fund, the question is which libraries show up more than once, because one upgrade program then covers several companies." }),
      h("h2", { className: "subhead", text: "Libraries that implement quantum-vulnerable cryptography" }),
      p.vulnerableLibraries.length ? list(p.vulnerableLibraries) : h("p", { className: "muted", text: "None found in the SBOMs on record." }),
      h("h2", { className: "subhead", text: "Cryptography-bearing libraries shared by two or more companies" }),
      h("p", { className: "small muted", text: "Libraries that follow the runtime share one decision: the Node.js version, and the OpenSSL it ships with." }),
      p.sharedLibraries.length ? list(p.sharedLibraries) : h("p", { className: "muted", text: "No library is shared." }),
      h("h2", { className: "subhead", text: "Open a company's QBOM" }),
      h("ul", { className: "bulletins" }, p.ledger.map((r) => h("li", null, h("button", { className: "linkbtn", type: "button", onclick: () => onOpen(r.id, "cbom"), text: `${r.name} · download or review its QBOM` })))),
    ];
  }

  function fundGuidancePanel(p, onOpen) {
    const last = p.trajectory.at(-1);
    return [
      h("div", { className: "section-head" }, h("h2", { text: "Fund migration guidance" }), h("span", { className: "scope", text: `${p.score} now, ${last.score} after the full program` })),
      h("p", { className: "standfirst", text: `Following each company's guidance in order lifts the fund index from ${p.score} to ${last.score}. Wave 1 alone reaches ${p.trajectory.find((t) => t.id === "wave1")?.score ?? p.score}.` }),
      h("h2", { className: "subhead", text: "Fund readiness after each step" }),
      trajectoryChart(p.trajectory, p.target, `Fund readiness index after each migration step, from ${p.score} to ${last.score}`),
      h("h2", { className: "subhead", text: "Highest-yield moves across the fund" }),
      h("p", { className: "small muted", text: "The top moves from each company, ranked by gain per unit of effort. Gain is the exact change in that company's index." }),
      table(["#", "Company", "Move", "Step", "Effort", "Gain", "Owner"], p.moves.map((m, i) => [i + 1, h("button", { className: "linkbtn", type: "button", onclick: () => onOpen(m.companyId ?? null), text: m.company }), m.text, stepWord[m.step], m.effort, `+${m.gain}`, m.owner]), [0, 5]),
    ];
  }

  function mountFund(root, data, opts = {}) {
    const p = data.portfolio.quantumReadiness;
    root.replaceChildren();
    const open = (id, tab) => (opts.onOpen ? opts.onOpen(id, tab) : null);
    const title = p.score === null ? `${opts.orgName ?? "Fund"}: quantum readiness not yet measured` : `${opts.orgName ?? "Fund"}: quantum readiness ${p.score} of 100, ${p.bandLabel.toLowerCase()} against a target of ${p.target}`;
    masthead(root, `${SECTION} · Portfolio`, title,
      `${p.belowTarget} of ${p.companyCount} companies are below the target. ${p.hndl} of ${p.endpoints} endpoints carry data that outlives 2030 over classical key exchange.`,
      `${p.companyCount} companies · ${p.endpoints} endpoints`);
    const FP = window.TranchePosture && data.posture;
    const t = tabsFor(root, [["readiness", "Fund readiness"], ...(FP ? [["posture", "Shared root causes"]] : []), ["cbom", "Quantum CBOMs"], ["guidance", "Migration guidance"], ["connectors", "Quantum connectors"]]);
    root.append(t.nav, ...Object.values(t.panels));
    fill(t.panels.readiness, fundReadinessPanel(p, open));
    if (FP) fill(t.panels.posture, window.TranchePosture.fundPanel(data.posture, (id) => open(id, "causes")));
    fill(t.panels.cbom, fundCbomPanel(p, open));
    fill(t.panels.guidance, fundGuidancePanel(p, open));
    fill(t.panels.connectors, connectorsPanel(data.connectors, null, data.fleet, data.names));
    root.append(h("p", { className: "source", text: opts.sourceNote ?? "" }));
    t.show("readiness");
    return { show: t.show };
  }

  window.TrancheQuantum = { mountCompany, mountFund, trajectoryChart };
})();
