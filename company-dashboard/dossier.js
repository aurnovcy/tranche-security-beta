// Company dossier: Brief, Third Party Risk, Quantum Safe, Compensating Controls, Connectors.
// Usage: TrancheDossier.mount(rootElement, data, { embedded, initialIndex, audience, sourceNote })
//   data = { generatedAt, connectors, companies: [{ assessment, sbom, cbom, coverage? }] }
//   audience "company" labels it a company dossier (a standalone company); the default is a portco dossier.
// Requires design/ui.js (window.TrancheUI).
(function () {
  const {
    h, round1, plural, lower1, bandTag, tierTag, readinessTag, quantumTag, severityTag, lifecycleTag, isolationTag,
    longDate, isoYear, table, figure, readinessBar, stackBar, timeline, barRow, connectorCards,
  } = window.TrancheUI;

  const AREA = { perimeter: "Perimeter", segmentation: "Micro-segmentation", isolation: "Isolation", legacy: "End of support" };
  const MAX_MOSCA_ROWS = 12;

  // replaceChildren() turns null into the text "null", so empty slots are dropped first.
  const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));

  function mount(root, data, opts = {}) {
    const generatedDay = new Date(data.generatedAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
    document.body.dataset.generated = generatedDay;

    const dossierName = opts.audience === "company" ? "Company dossier" : "Portco dossier";
    const kicker = h("p", { className: "kicker", text: dossierName });
    const title = h("h1", { text: "Loading" });
    const standfirst = h("p", { className: "standfirst" });
    const scope = h("span", { className: "scope" });
    const source = h("p", { className: "source" });
    const picker = h("select", { "aria-label": "Choose a portco" });
    data.companies.forEach((c, i) => picker.append(h("option", { value: String(i), text: c.assessment.name })));
    picker.value = String(opts.initialIndex ?? 0);

    const tabNames = [["brief", "Brief"], ["thirdparty", "Third Party Risk"], ["quantum", "Quantum Safe"], ["controls", "Compensating Controls"], ["connectors", "Connectors"]];
    const panels = {};
    const tabButtons = {};
    const tabs = h("nav", { className: "tabs", role: "tablist", "aria-label": "Dossier sections" });
    for (const [id, label] of tabNames) {
      panels[id] = h("section", { className: "section", role: "tabpanel", id: `panel-${id}`, "aria-labelledby": `tab-${id}`, hidden: true });
      tabButtons[id] = h("button", { className: "tab", type: "button", role: "tab", id: `tab-${id}`, "aria-controls": `panel-${id}`, "aria-selected": "false", text: label, onclick: () => showTab(id) });
      tabs.append(tabButtons[id]);
    }
    function showTab(id) {
      for (const [t] of tabNames) {
        tabButtons[t].setAttribute("aria-selected", String(t === id));
        panels[t].hidden = t !== id;
      }
    }

    const controls = h("div", { className: "section-head no-print" },
      data.companies.length > 1 ? h("label", { className: "small muted" }, "Portco ", picker) : null,
      scope,
      h("button", { className: "btn btn-primary", type: "button", onclick: () => window.print() }, "Export board packet"),
    );
    root.replaceChildren(
      h("header", { className: `masthead${opts.embedded ? " embedded" : ""}` }, kicker, title, standfirst, controls),
      tabs, ...tabNames.map(([id]) => panels[id]), source,
    );
    picker.addEventListener("change", () => render(Number(picker.value)));

    function coverageNotice(c) {
      const gaps = [];
      if (c.coverage) {
        if (!c.coverage.sbom) gaps.push("No software bill of materials yet. The software score is empty until a lockfile or SBOM is added.");
        if (!c.coverage.cbom) gaps.push("No TLS scan yet. The crypto score is empty until a scan is added.");
        if (c.coverage.sbom && !c.coverage.vulns) gaps.push("No vulnerability data attached. The software score reflects end-of-life packages and supplier gaps only, so it understates risk.");
        if (c.coverage.controls === false) gaps.push("No network and infrastructure inventory yet. Compensating Controls stays empty until one is added.");
      }
      if (!gaps.length) return null;
      return h("div", { className: "callout", role: "note" }, h("p", { className: "kicker neutral", text: "Coverage" }), h("ul", null, gaps.map((g) => h("li", { text: g }))));
    }

    function renderBrief(c) {
      const a = c.assessment;
      const top = a.actions.slice(0, 3);
      const topPoints = round1(top.reduce((s, x) => s + x.scoreReduction, 0));
      kicker.textContent = `${dossierName} · ${a.sector || "Sector not set"}`;
      title.textContent = `${a.name}: ${a.scores.overall} of 100, ${a.scores.band} risk`;
      standfirst.textContent = top.length
        ? `${plural(top.length, "fix", "fixes")} would retire about ${topPoints} points. Start with: ${lower1(top[0].action)}.`
        : "No open fixes in the current inputs.";
      scope.textContent = `${a.dependencies.total} dependencies · ${a.crypto.endpointCount} endpoints`;

      fill(panels.brief, 
        coverageNotice(c),
        h("div", { className: "figures", role: "group", "aria-label": "Headline figures" },
          figure("Overall risk", a.scores.overall, bandTag(a.scores.band)),
          figure("Software", a.scores.software),
          figure("Crypto", a.scores.crypto),
          figure("Dependencies clean", `${a.dependencies.readyPct}%`),
          figure("Endpoints ready", `${a.crypto.readyPct}%`),
          a.quantum ? figure("Quantum safe", `${a.quantum.safePct}%`) : null,
          a.controls ? figure("Network exposure", a.controls.exposureScore, bandTag(a.controls.band)) : null),
        h("div", { className: "editorial-grid", style: "margin-top: 24px" },
          h("div", { className: "lead" },
            h("h2", { text: "Fixes ranked by score reduction" }),
            h("p", { className: "small muted", text: "Score drop is the exact fall in the overall score if the fix is completed. Priority is score drop divided by effort." }),
            a.actions.length
              ? table(["#", "Fix", "Area", "Effort", "Score drop", "Priority"],
                  a.actions.slice(0, 8).map((x, i) => [i + 1, x.action, x.area === "crypto" ? "Crypto" : "Software", x.effort, x.scoreReduction, x.priority]), [0, 4, 5])
              : h("p", { className: "muted", text: "No fixes needed. Nothing in the inputs requires action." }),
            h("p", { className: "source", text: "Source: risk engine assessment for this company. Scores run 0 to 100, where higher is riskier." })),
          h("aside", { className: "briefing" },
            h("h2", { text: "Briefing" }),
            h("ul", { className: "bulletins" },
              a.vendors.filter((v) => v.tier !== "stable").slice(0, 3).map((v) =>
                h("li", null, h("div", { className: "small" }, tierTag(v.tier), " ", h("strong", { text: v.vendor })), h("div", { className: "small muted", text: v.options[0].text }))),
              a.crypto.remediate ? h("li", null, h("div", { className: "small" }, `${plural(a.crypto.remediate, "endpoint needs", "endpoints need")} remediation before the next renewal.`)) : null,
              a.quantum && a.quantum.harvestNowDecryptLater ? h("li", null, h("div", { className: "small" }, `${plural(a.quantum.harvestNowDecryptLater, "endpoint carries", "endpoints carry")} data that must stay confidential past ${a.quantum.planningYear} over classical key exchange. See Quantum Safe.`)) : null,
              a.controls && a.controls.findings[0] ? h("li", null, h("div", { className: "small" }, severityTag(a.controls.findings[0].severity), " ", `${a.controls.findings[0].action}.`)) : null,
              a.dependencies.eol ? h("li", null, h("div", { className: "small" }, `${plural(a.dependencies.eol, "dependency is", "dependencies are")} end-of-life. Assign an owner for each successor decision.`)) : null))));
    }

    function renderThirdParty(c) {
      const a = c.assessment;
      const d = a.dependencies;
      const act = a.vendors.filter((v) => v.tier === "act").length;
      fill(panels.thirdparty, 
        h("div", { className: "section-head" }, h("h2", { text: "Supplier resilience" }), h("span", { className: "scope", text: `${a.vendors.length} suppliers · ${d.total} dependencies` })),
        h("p", { className: "standfirst", text: `Third-party risk from the software supply chain. ${plural(act, "supplier needs", "suppliers need")} action. Each supplier lists the dependencies it provides and the options the owning team can choose from. Options are recommendations. Nothing changes without an owner's approval.` }),
        h("div", { className: "figures" }, figure("Dependencies", d.total), figure("Clean", d.clean), figure("Fixable", d.fixable), figure("End-of-life", d.eol), figure("No fix path", d.noFixPath)),
        h("div", { style: "margin-top: 24px" },
          a.vendors.length
            ? table(["Supplier", "Dependencies", "Status", "Options"], a.vendors.map((v) => [
                h("strong", { text: v.vendor }),
                v.components.join(", ") + (v.componentCount > v.components.length ? ` and ${v.componentCount - v.components.length} more` : ""),
                tierTag(v.tier),
                h("ul", { className: "small", style: "margin: 0; padding-left: 18px" }, v.options.map((o) => h("li", { text: o.text }))),
              ]))
            : h("p", { className: "muted", text: "No dependencies recorded yet." })),
        h("h2", { style: "margin-top: 32px", text: "Software bill of materials" }),
        h("p", { className: "small muted", text: "Components from the lockfile or the connector. Exposure marks internet-facing components, which count double in the score." }),
        c.sbom.components.length
          ? table(["Component", "Version", "Supplier", "Exposure", "License"], c.sbom.components.slice(0, 500).map((x) => [
              h("span", { className: "mono", text: x.name }),
              h("span", { className: "mono", text: x.version }),
              x.supplier ?? h("span", { className: "muted", text: "Unknown" }),
              x.exposure === "internet" ? h("span", { className: "tag tag-monitored", text: "Internet" }) : h("span", { className: "muted", text: "Internal" }),
              x.license ?? "",
            ]))
          : h("p", { className: "muted", text: "No components recorded yet." }),
        c.sbom.components.length > 500 ? h("p", { className: "source", text: `Showing the first 500 of ${c.sbom.components.length} components.` }) : null,
      );
    }

    // Colors for the four post-quantum states, shared by the bar, the legend, and the timeline.
    const Q_PARTS = (q) => [
      { label: "Hybrid ML-KEM", n: q.protected, color: "--viz-teal" },
      { label: "Classical, inside the margin", n: q.classical, color: "--viz-sand" },
      { label: "Needs TLS 1.3 first", n: q.blocked, color: "--viz-amber" },
      { label: "Exposed", n: q.exposed, color: "--viz-crimson" },
    ];

    function moscaChart(q) {
      const now = q.asOfYear;
      const axisEnd = Math.max(q.planningYear + 6, 2040);
      const rows = q.endpoints.filter((e) => e.status !== "protected").slice(0, MAX_MOSCA_ROWS).map((e) => {
        const migrated = now + e.migrationYears;
        const until = migrated + e.shelfLifeYears;
        return {
          label: e.system ?? e.location,
          sub: e.system ? e.location : null,
          segments: [
            { from: now, to: migrated, color: "--color-navy-action", text: `About ${e.migrationYears} years to migrate` },
            { from: migrated, to: until, color: e.harvestNowDecryptLater ? "--viz-crimson" : "--viz-teal", text: `Data kept ${e.shelfLifeYears} years after migration` },
          ],
          value: e.moscaMargin < 0 ? `${Math.abs(e.moscaMargin)} yrs late` : `${e.moscaMargin} yrs margin`,
        };
      });
      return [
        timeline({
          from: Math.floor(now), to: axisEnd, rows,
          marks: [
            { at: now, label: "Today", color: "--color-ink-muted" },
            { at: q.planningYear + 1, label: `After ${q.planningYear}: NIST deprecates RSA and ECC`, color: "--color-signal-red" },
            { at: 2036, label: "After 2035: disallowed", color: "--color-ink" },
          ],
          ariaLabel: "Time to migrate and data shelf life for each endpoint, against the planning year",
        }),
        h("div", { className: "legend" },
          h("span", null, h("i", { style: "background: var(--color-navy-action)" }), "Time to migrate"),
          h("span", null, h("i", { style: "background: var(--viz-crimson)" }), "Data still confidential after the planning year"),
          h("span", null, h("i", { style: "background: var(--viz-teal)" }), "Data expires inside the margin")),
        q.endpoints.filter((e) => e.status !== "protected").length > MAX_MOSCA_ROWS
          ? h("p", { className: "source", text: `Showing the ${MAX_MOSCA_ROWS} endpoints with the least margin of ${q.endpoints.filter((e) => e.status !== "protected").length}. A dotted end means the bar runs past ${axisEnd}.` })
          : null,
      ];
    }

    function programTimeline(q) {
      const color = { inventory: "--viz-econ-blue", wave1: "--viz-crimson", wave2: "--viz-amber", wave3: "--viz-sand", signatures: "--viz-plum" };
      return timeline({
        from: 2024, to: 2037,
        rows: q.phases.map((p) => ({
          label: p.label,
          segments: [{ from: p.from, to: p.to, color: color[p.id], text: p.text }],
          value: plural(p.endpointCount, "endpoint", "endpoints"),
        })),
        marks: [
          { at: q.asOfYear, label: "Today", color: "--color-ink-muted" },
          { at: q.planningYear + 1, label: `End of ${q.planningYear}: EU high-risk deadline and NIST deprecation`, color: "--color-signal-red" },
          { at: 2036, label: "End of 2035: NIST disallows classical public-key algorithms", color: "--color-ink" },
        ],
        ariaLabel: "Post-quantum migration program by phase",
      });
    }

    function mixBars(rows, total) {
      return rows.map((r) => barRow(r.label, (100 * r.count) / (total || 1), `${r.count} of ${total}`, r.safe ? "teal" : "flag"));
    }

    function renderQuantum(c) {
      const a = c.assessment;
      const cr = a.crypto;
      const q = a.quantum;
      const stepCounts = new Map();
      for (const e of cr.endpoints) for (const s of e.steps) stepCounts.set(s, (stepCounts.get(s) ?? 0) + 1);
      const program = [...stepCounts.entries()].sort((x, y) => y[1] - x[1]);

      if (!q || !q.endpointCount) {
        fill(panels.quantum,
          h("div", { className: "section-head" }, h("h2", { text: "Post-quantum readiness" }), h("span", { className: "scope", text: "0 endpoints" })),
          h("p", { className: "standfirst", text: "No TLS scan yet. Run the scan helper and upload its output to see which endpoints are quantum safe and when each one should move." }));
        return;
      }

      const waveRows = q.waves.map((w) => [
        h("strong", { text: w.label }), w.window, w.count,
        w.endpoints.length ? h("span", { className: "small mono", text: w.endpoints.join(", ") }) : h("span", { className: "muted", text: "None" }),
      ]);

      fill(panels.quantum,
        h("div", { className: "section-head" }, h("h2", { text: "Post-quantum readiness" }), h("span", { className: "scope", text: `${q.endpointCount} endpoints · ${q.safePct}% quantum safe` })),
        h("p", { className: "standfirst", text: `${q.protected} of ${q.endpointCount} endpoints already use hybrid ML-KEM key exchange. ${plural(q.harvestNowDecryptLater, "endpoint carries", "endpoints carry")} data that must stay confidential past ${q.planningYear}, so traffic recorded today could be decrypted once a large quantum computer exists. ${plural(q.blocked, "endpoint runs", "endpoints run")} TLS 1.2 or older and must upgrade before it can use ML-KEM.` }),
        stackBar(Q_PARTS(q), `${q.protected} hybrid ML-KEM, ${q.classical} classical inside the margin, ${q.blocked} need TLS 1.3, ${q.exposed} exposed`),
        h("div", { className: "figures", style: "margin-top: 20px" },
          figure("Endpoints", q.endpointCount), figure("Quantum safe", `${q.safePct}%`), figure("Exposed now", q.exposed),
          figure("Needs TLS 1.3", q.blocked), figure(`Data past ${q.planningYear}`, q.harvestNowDecryptLater), figure("Planning year", q.planningYear)),

        h("div", { className: "editorial-grid", style: "margin-top: 24px" },
          h("div", { className: "lead" },
            h("h2", { text: "Harvest now, decrypt later" }),
            h("p", { className: "small muted", text: `Mosca's test: if the time to migrate plus the years the data must stay confidential runs past the planning year, traffic recorded today is at risk. Planning year ${q.planningYear}, the last year before NIST deprecates RSA and elliptic-curve cryptography.` }),
            moscaChart(q)),
          h("aside", { className: "briefing" },
            h("h2", { text: "Key exchange in use" }),
            h("p", { className: "small muted", text: "How each endpoint agrees on session keys. Only ML-KEM groups resist a quantum computer." }),
            mixBars(q.keyExchangeMix, q.endpointCount),
            h("h2", { className: "subhead", text: "Certificate signatures" }),
            h("p", { className: "small muted", text: "Signatures matter once a quantum computer exists, not before, so they move after key exchange." }),
            mixBars(q.signatureMix, q.endpointCount))),

        h("h2", { className: "subhead", text: "Migration timeline" }),
        h("p", { className: "small muted", text: "The program by phase, with the number of endpoints in each. Waves are set by data shelf life and by whether the endpoint already runs TLS 1.3." }),
        programTimeline(q),
        h("div", { className: "editorial-grid", style: "margin-top: 24px" },
          h("div", { className: "lead" },
            h("h2", { text: "Migration waves" }),
            table(["Wave", "Window", "Endpoints", "Hosts"], waveRows, [2])),
          h("aside", { className: "briefing" },
            h("h2", { text: "Deadlines that set the pace" }),
            h("ul", { className: "milestones" }, q.milestones.map((m) =>
              h("li", null, h("span", { className: "when", text: m.date }), h("span", null, m.label, h("span", { className: "muted", text: ` (${m.source})` }))))))),

        h("h2", { className: "subhead", text: "Endpoints and next steps" }),
        table(["Endpoint", "Key exchange", "TLS", "Data kept", "Status", "Wave", "Next steps"], q.endpoints.map((e) => [
          h("div", null, e.system ? h("div", { text: e.system }) : null, h("span", { className: "mono", text: e.location })),
          e.keyExchange,
          e.tls ? `TLS ${e.tls}` : "Not recorded",
          `${e.shelfLifeYears} years${e.shelfLifeAssumed ? " (assumed)" : ""}`,
          quantumTag(e.status),
          e.wave ? `Wave ${e.wave}` : "Done",
          h("ul", { className: "small", style: "margin: 0; padding-left: 18px" }, e.steps.map((s) => h("li", { text: s }))),
        ]), [3]),

        h("div", { className: "section-head subhead" }, h("h2", { text: "TLS and certificate hygiene" }), h("span", { className: "scope", text: `${cr.endpointCount} endpoints · ${cr.readyPct}% ready` })),
        h("p", { className: "standfirst", text: `${plural(cr.remediate, "endpoint", "endpoints")} need remediation. ${plural(cr.partial, "endpoint", "endpoints")} work but sit below the target standard. ${plural(cr.pqcPlanned, "endpoint", "endpoints")} rely on quantum-vulnerable keys and need a migration plan.` }),
        readinessBar(cr, cr.endpointCount),
        h("div", { className: "editorial-grid", style: "margin-top: 24px" },
          h("div", { className: "lead" },
            h("h2", { text: "Endpoints and fixes" }),
            table(["Endpoint", "TLS", "Key", "Readiness", "Next steps"], cr.endpoints.map((e) => [
              h("span", { className: "mono", text: e.location }),
              e.tls ? `TLS ${e.tls}` : "Not recorded",
              e.key ? `${e.key.algorithm} ${e.key.bits ?? ""}`.trim() : "Not recorded",
              readinessTag(e.readiness),
              h("ul", { className: "small", style: "margin: 0; padding-left: 18px" }, e.steps.length ? e.steps.map((s) => h("li", { text: s })) : [h("li", { text: "No change needed." })]),
            ]))),
          h("aside", { className: "briefing" },
            h("h2", { text: "Modernization program" }),
            h("p", { className: "small muted", text: "The same step, applied across the fleet. Use this list to size the work." }),
            program.length
              ? h("ul", { className: "bulletins" }, program.map(([step, n]) => h("li", null, h("div", { className: "small" }, h("strong", { text: `${n} of ${cr.endpointCount}` }), ` · ${step}`))))
              : h("p", { className: "muted", text: "No modernization steps. The fleet meets the target standard." }))),
        h("p", { className: "source", text: `Source: TLS scan records in the company's inputs, with the data shelf life and termination point the company recorded. The planning year follows NIST IR 8547, which deprecates RSA and elliptic-curve cryptography after 2030 and disallows them after 2035. Hybrid key exchange follows FIPS 203 (ML-KEM); signatures, FIPS 204 (ML-DSA). Migration times are estimates by termination point. A planning view, not a certification.` }),
      );
    }

    function lifecycleTimeline(l, now) {
      const today = isoYear(now);
      const rows = l.assets.map((x) => {
        const segments = [];
        const eos = x.endOfSupport ? isoYear(x.endOfSupport) : null;
        const esu = x.esuThrough ? isoYear(x.esuThrough) : null;
        if (eos !== null) segments.push({ from: 2020, to: eos, color: "--viz-teal", text: `Supported until ${longDate(x.endOfSupport)}` });
        if (eos !== null && esu !== null) segments.push({ from: eos, to: esu, color: "--viz-amber", text: `${x.esuName ?? "Extended updates"} until ${x.esuEstimated ? "about " : ""}${longDate(x.esuThrough)}` });
        const unsupportedFrom = x.status === "unsupported" ? (esu !== null && esu < today ? esu : eos) : null;
        if (unsupportedFrom !== null && unsupportedFrom < today) segments.push({ from: unsupportedFrom, to: today, color: "--viz-crimson", text: "No security updates" });
        return { label: x.label, sub: `${plural(x.count, "system", "systems")}${x.environment ? `, ${x.environment}` : ""}`, segments, value: lifecycleTag(x.status) };
      });
      return timeline({
        from: 2020, to: 2032, rows,
        marks: [{ at: today, label: "Today", color: "--color-ink-muted" }],
        ariaLabel: "Support, extended updates, and unsupported time for each platform",
      });
    }

    function renderControls(c) {
      const a = c.assessment;
      const k = a.controls;
      if (!k) {
        fill(panels.controls,
          h("div", { className: "section-head" }, h("h2", { text: "Network exposure" }), h("span", { className: "scope", text: "No inventory" })),
          h("p", { className: "standfirst", text: "No network and infrastructure inventory yet. Upload one, or connect a source such as Palo Alto Networks, Illumio, CrowdStrike, or VMware vCenter. This section then measures perimeter exposure, micro-segmentation, isolation of recovery systems, and end-of-support infrastructure." }));
        return;
      }
      const p = k.perimeter;
      const seg = k.segmentation;
      const iso = k.isolation;
      const l = k.legacy;
      const now = new Date(data.generatedAt);
      const critical = k.findings.filter((f) => f.severity === "critical").length;

      fill(panels.controls,
        h("div", { className: "section-head" }, h("h2", { text: "Network exposure" }), h("span", { className: "scope", text: `Exposure ${k.exposureScore} of 100 · ${k.band}` })),
        h("p", { className: "standfirst", text: `Compensating controls decide how far an attacker gets once something breaks. ${plural(critical, "finding is", "findings are")} critical. Scores run 0 to 100, where higher means more exposed. They sit beside the risk score and do not change it.` }),
        h("div", { className: "figures", role: "group", "aria-label": "Exposure figures" },
          figure("Network exposure", k.exposureScore, bandTag(k.band)), figure("Perimeter", p.score), figure("Micro-segmentation", seg.score),
          figure("Isolation", iso.score), figure("End of support", l.score)),

        h("div", { className: "editorial-grid", style: "margin-top: 24px" },
          h("div", { className: "lead" },
            h("h2", { text: "Findings ranked by severity" }),
            k.findings.length
              ? table(["Severity", "Area", "Action"], k.findings.slice(0, 10).map((f) => [severityTag(f.severity), AREA[f.area], f.action]))
              : h("p", { className: "muted", text: "No findings. The controls inventory shows nothing to change." }),
            k.findings.length > 10 ? h("p", { className: "source", text: `Showing 10 of ${k.findings.length} findings.` }) : null),
          h("aside", { className: "briefing" },
            h("h2", { text: "Briefing" }),
            h("ul", { className: "bulletins" },
              h("li", null, h("div", { className: "small" }, h("strong", { text: plural(p.exposedCount, "service", "services") }), ` face the internet, ${p.criticalCount} of them critical.`)),
              p.wafCoveragePct !== null ? h("li", null, h("div", { className: "small" }, h("strong", { text: `${p.wafCoveragePct}%` }), " of internet-facing web applications sit behind a WAF.")) : null,
              h("li", null, h("div", { className: "small" }, h("strong", { text: `${seg.coveragePct}%` }), ` of ${seg.workloads} workloads are micro-segmented${seg.flatCount ? `. ${plural(seg.flatCount, "environment is", "environments are")} flat` : ""}.`)),
              h("li", null, h("div", { className: "small" }, h("strong", { text: `${iso.airGapped} of ${iso.required}` }), " recovery environments are air-gapped.")),
              h("li", null, h("div", { className: "small" }, h("strong", { text: plural(l.unsupported, "system", "systems") }), ` out of support, ${l.endingSoon} more ending within six months.`))))),

        h("h2", { className: "subhead", text: "Network perimeter" }),
        h("p", { className: "small muted", text: "Services reachable from the internet. Management and database protocols should never be. Remote access needs MFA." }),
        p.services.length
          ? table(["Host", "Port", "Service", "Purpose", "Protection", "Severity"], p.services.map((x) => [
              h("span", { className: "mono", text: x.host }), x.port ?? "", x.service, x.product ?? "",
              [x.mfa ? "MFA" : null, x.behindWaf ? "WAF" : null].filter(Boolean).join(", ") || h("span", { className: "muted", text: "None recorded" }),
              severityTag(x.severity),
            ]), [1])
          : h("p", { className: "muted", text: "No internet-facing services recorded." }),

        h("div", { className: "editorial-grid subhead" },
          h("div", { className: "lead" },
            h("h2", { text: "Micro-segmentation by environment" }),
            h("p", { className: "small muted", text: "Share of workloads inside a segment with enforced policy. Red marks a high-criticality environment under 80%, or a flat network." }),
            k.environments.map((e) => barRow(
              h("span", null, e.name, h("span", { className: "tl-sub", text: `${e.criticality} criticality` })),
              e.coveragePct,
              e.flat ? "Flat network" : `${e.segmented} of ${e.workloads}`,
              e.flat || (e.criticality === "high" && e.coveragePct < 80) ? "flag" : e.coveragePct >= 80 ? "teal" : "amber"))),
          h("aside", { className: "briefing" },
            h("h2", { text: "Isolation of recovery systems" }),
            h("p", { className: "small muted", text: "Backups, disaster recovery, and key material must survive ransomware. Air-gapped is offline; logically isolated is immutable and separately administered." }),
            k.environments.filter((e) => e.isolationRequired).length
              ? h("ul", { className: "bulletins" }, k.environments.filter((e) => e.isolationRequired).map((e) =>
                  h("li", null, h("div", { className: "small" }, isolationTag(e.isolation), " ", h("strong", { text: e.name })))))
              : h("p", { className: "muted", text: "No environments are marked as needing isolation." }))),

        h("h2", { className: "subhead", text: "Legacy and end-of-support infrastructure" }),
        h("p", { className: "small muted", text: "Support, then extended security updates, then nothing. A red span is time already spent without security updates." }),
        l.assets.length ? lifecycleTimeline(l, now) : null,
        l.assets.length
          ? table(["Platform", "Systems", "Environment", "End of support", "Extended updates", "Status"], l.assets.map((x) => [
              h("strong", { text: x.label }), x.count, x.environment ?? "",
              longDate(x.endOfSupport),
              x.esuThrough ? `${x.esuEnrolled ? "Enrolled, " : ""}${x.esuEstimated ? `up to ${new Date(x.esuThrough).getUTCFullYear()}` : `until ${longDate(x.esuThrough)}`}${x.esuNote ? `. ${x.esuNote}` : ""}` : h("span", { className: "muted", text: "Not offered" }),
              lifecycleTag(x.status),
            ]), [1])
          : h("p", { className: "muted", text: "No infrastructure recorded." }),
        h("p", { className: "source", text: "Source: the company's network and infrastructure inventory. End-of-support dates as published by Microsoft, Broadcom (VMware), and Red Hat. Where extended updates are offered for up to a number of years without a fixed end date, the end is shown as approximate." }),
      );
    }

    function renderConnectors() {
      const list = data.connectors ?? [];
      fill(panels.connectors, 
        h("div", { className: "section-head" }, h("h2", { text: "Connect data sources" }), h("span", { className: "scope", text: `${list.length} connectors` })),
        h("p", { className: "standfirst", text: "Each connector shows what it provides, which section it feeds, the access to set up, and where its status stands. Secret values are never stored in the repository: only their names appear here." }),
        connectorCards(list),
      );
    }

    function render(index) {
      const c = data.companies[index];
      source.textContent = opts.sourceNote ?? `Generated ${generatedDay}.`;
      renderBrief(c);
      renderThirdParty(c);
      renderQuantum(c);
      renderControls(c);
      renderConnectors();
      showTab("brief");
    }
    render(Number(picker.value));
  }

  window.TrancheDossier = { mount };
})();
