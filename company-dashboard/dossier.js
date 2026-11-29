// Company dossier: Brief, Dependencies, Crypto readiness, Connectors.
// Usage: TrancheDossier.mount(rootElement, data, { embedded, initialIndex })
//   data = { generatedAt, connectors, companies: [{ assessment, sbom, cbom, coverage? }] }
// Requires design/ui.js (window.TrancheUI).
(function () {
  const { h, round1, plural, lower1, bandTag, tierTag, readinessTag, table, figure, readinessBar, connectorCards } = window.TrancheUI;

  // replaceChildren() turns null into the text "null", so empty slots are dropped first.
  const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));

  function mount(root, data, opts = {}) {
    const generatedDay = new Date(data.generatedAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
    document.body.dataset.generated = generatedDay;

    const kicker = h("p", { className: "kicker", text: "Portco dossier" });
    const title = h("h1", { text: "Loading" });
    const standfirst = h("p", { className: "standfirst" });
    const scope = h("span", { className: "scope" });
    const source = h("p", { className: "source" });
    const picker = h("select", { "aria-label": "Choose a portco" });
    data.companies.forEach((c, i) => picker.append(h("option", { value: String(i), text: c.assessment.name })));
    picker.value = String(opts.initialIndex ?? 0);

    const tabNames = [["brief", "Brief"], ["dependencies", "Dependencies"], ["crypto", "Crypto readiness"], ["connectors", "Connectors"]];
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
      }
      if (!gaps.length) return null;
      return h("div", { className: "callout", role: "note" }, h("p", { className: "kicker neutral", text: "Coverage" }), h("ul", null, gaps.map((g) => h("li", { text: g }))));
    }

    function renderBrief(c) {
      const a = c.assessment;
      const top = a.actions.slice(0, 3);
      const topPoints = round1(top.reduce((s, x) => s + x.scoreReduction, 0));
      kicker.textContent = `Portco dossier · ${a.sector || "Sector not set"}`;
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
          figure("Endpoints ready", `${a.crypto.readyPct}%`)),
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
              a.dependencies.eol ? h("li", null, h("div", { className: "small" }, `${plural(a.dependencies.eol, "dependency is", "dependencies are")} end-of-life. Assign an owner for each successor decision.`)) : null))));
    }

    function renderDependencies(c) {
      const a = c.assessment;
      const d = a.dependencies;
      fill(panels.dependencies, 
        h("div", { className: "section-head" }, h("h2", { text: "Supplier resilience" }), h("span", { className: "scope", text: `${a.vendors.length} suppliers · ${d.total} dependencies` })),
        h("p", { className: "standfirst", text: "Each supplier, the dependencies it provides, and the options the owning team can choose from. Options are recommendations. Nothing changes without an owner's approval." }),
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

    function renderCrypto(c) {
      const a = c.assessment;
      const cr = a.crypto;
      const stepCounts = new Map();
      for (const e of cr.endpoints) for (const s of e.steps) stepCounts.set(s, (stepCounts.get(s) ?? 0) + 1);
      const program = [...stepCounts.entries()].sort((x, y) => y[1] - x[1]);
      fill(panels.crypto, 
        h("div", { className: "section-head" }, h("h2", { text: "Fleet readiness" }), h("span", { className: "scope", text: `${cr.endpointCount} endpoints · ${cr.readyPct}% ready` })),
        h("p", { className: "standfirst", text: `${plural(cr.remediate, "endpoint", "endpoints")} need remediation. ${plural(cr.partial, "endpoint", "endpoints")} work but sit below the target standard. ${plural(cr.pqcPlanned, "endpoint", "endpoints")} rely on quantum-vulnerable keys and need a migration plan.` }),
        readinessBar(cr, cr.endpointCount),
        h("div", { className: "figures", style: "margin-top: 20px" },
          figure("Endpoints", cr.endpointCount), figure("Ready", cr.ready), figure("Partial", cr.partial), figure("Remediate", cr.remediate), figure("Post-quantum planned", cr.pqcPlanned)),
        h("div", { className: "editorial-grid", style: "margin-top: 24px" },
          h("div", { className: "lead" },
            h("h2", { text: "Endpoints and next steps" }),
            cr.endpoints.length
              ? table(["Endpoint", "TLS", "Key", "Readiness", "Next steps"], cr.endpoints.map((e) => [
                  h("span", { className: "mono", text: e.location }),
                  e.tls ? `TLS ${e.tls}` : "Not recorded",
                  e.key ? `${e.key.algorithm} ${e.key.bits ?? ""}`.trim() : "Not recorded",
                  readinessTag(e.readiness),
                  h("ul", { className: "small", style: "margin: 0; padding-left: 18px" }, e.steps.length ? e.steps.map((s) => h("li", { text: s })) : [h("li", { text: "No change needed." })]),
                ]))
              : h("p", { className: "muted", text: "No endpoints recorded yet." })),
          h("aside", { className: "briefing" },
            h("h2", { text: "Modernization program" }),
            h("p", { className: "small muted", text: "The same step, applied across the fleet. Use this list to size the work." }),
            program.length
              ? h("ul", { className: "bulletins" }, program.map(([step, n]) => h("li", null, h("div", { className: "small" }, h("strong", { text: `${n} of ${cr.endpointCount}` }), ` · ${step}`))))
              : h("p", { className: "muted", text: "No modernization steps. The fleet meets the target standard." }))),
        h("p", { className: "source", text: "Source: TLS scan records in the company's inputs. Post-quantum steps follow NIST FIPS 203 (ML-KEM). Readiness is a planning view, not a certification." }),
      );
    }

    function renderConnectors() {
      const list = data.connectors ?? [];
      fill(panels.connectors, 
        h("div", { className: "section-head" }, h("h2", { text: "Connect data sources" }), h("span", { className: "scope", text: `${list.length} connectors` })),
        h("p", { className: "standfirst", text: "Each connector shows what it provides, the access to set up, and where its status stands. Secret values are never stored in the repository: only their names appear here." }),
        connectorCards(list),
      );
    }

    function render(index) {
      const c = data.companies[index];
      source.textContent = opts.sourceNote ?? `Generated ${generatedDay}.`;
      renderBrief(c);
      renderDependencies(c);
      renderCrypto(c);
      renderConnectors();
      showTab("brief");
    }
    render(Number(picker.value));
  }

  window.TrancheDossier = { mount };
})();
