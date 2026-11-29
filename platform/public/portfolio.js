// Portfolio view for a PE owner: ledger, supplier concentration, shared components, breach scenario.
// Usage: TranchePortfolio.mount(root, view, { orgName, onOpen(companyId) })
// view comes from risk-engine/src/portfolio.mjs (portfolioView). Requires window.TrancheUI.
(function () {
  const { h, plural, bandTag, readinessBar, figure, table } = window.TrancheUI;

  function thesis(v) {
    const top = v.suppliers[0];
    if (!v.companyCount) return "No portfolio companies yet";
    if (v.companyCount >= 3 && top && top.share >= 0.5) return `${top.companies.length} of ${v.companyCount} portcos depend on ${top.vendor}`;
    return `${plural(v.companyCount, "portco", "portcos")}, average risk ${v.averageOverall} of 100`;
  }

  function standfirst(v) {
    const parts = [`${plural(v.materialCount, "portco is", "portcos are")} rated high or critical, and the average risk score is ${v.averageOverall} of 100.`];
    const crit = v.sharedComponents.find((s) => s.critical);
    if (crit) parts.push(`${crit.component} carries a critical vulnerability at ${crit.companies.length} portcos, so one playbook covers all of them.`);
    return parts.join(" ");
  }

  function mount(root, v, opts = {}) {
    const n = v.companyCount;

    const ledger = table(
      ["Portco", "Sector", "Risk", "Deps clean", "Endpoints ready", "Open fixes", "Top fix"],
      v.ledger.map((l) => [
        h("button", { className: "linkbtn", type: "button", onclick: () => opts.onOpen && opts.onOpen(l.id) }, l.name),
        l.sector || "",
        h("span", null, h("strong", { className: "num", text: String(l.overall) }), " ", bandTag(l.band)),
        `${l.dependenciesReadyPct}%`,
        `${l.cryptoReadyPct}%`,
        l.openFixes,
        l.topFix ?? "None",
      ]),
      [3, 4, 5],
    );

    const bars = v.suppliers.slice(0, 8).map((s) => {
      const flagged = n >= 3 && s.share >= 0.5;
      return h("div", { className: "bar-row", title: s.companies.map((c) => c.name).join(", ") },
        h("div", { className: "bar-label" }, s.vendor),
        h("div", { className: "bar-track" }, h("div", { className: `bar-fill${flagged ? " flag" : ""}`, style: `width: ${Math.round(s.share * 100)}%` })),
        h("div", { className: "bar-value" }, `${s.companies.length} of ${n}`));
    });

    // "What if this supplier is breached?"
    const scenario = h("div");
    const picker = h("select", { "aria-label": "Choose a supplier" }, v.suppliers.map((s) => h("option", { value: s.vendor, text: s.vendor })));
    function renderScenario() {
      const s = v.suppliers.find((x) => x.vendor === picker.value);
      if (!s) { scenario.replaceChildren(h("p", { className: "muted", text: "No named suppliers yet." })); return; }
      scenario.replaceChildren(
        h("p", { className: "small" }, `An incident at ${s.vendor} would reach ${s.companies.length} of ${n} portcos.`),
        h("ul", { className: "bulletins" }, s.companies.map((c) =>
          h("li", null, h("div", { className: "small" }, h("strong", { text: c.name }), ` · ${plural(c.components.length, "component", "components")}: ${c.components.join(", ")}`)))));
    }
    picker.addEventListener("change", renderScenario);
    renderScenario();

    const shared = v.sharedComponents.length
      ? table(["Component", "Supplier", "Portcos", "Status"], v.sharedComponents.map((s) => [
          h("span", { className: "mono", text: s.component }),
          s.vendor,
          s.companies.join(", "),
          s.critical ? h("span", { className: "tag tag-material", text: "Critical vulnerability" }) : h("span", { className: "tag tag-clear", text: "No critical issue" }),
        ]))
      : h("p", { className: "muted", text: "No component appears at more than one portco." });

    root.replaceChildren(
      h("header", { className: "masthead embedded" },
        h("p", { className: "kicker", text: `Portfolio edition · ${opts.orgName ?? ""}` }),
        h("h1", { text: thesis(v) }),
        h("p", { className: "standfirst", text: standfirst(v) }),
        h("div", { className: "section-head no-print" }, h("span", { className: "scope", text: `${plural(n, "portco", "portcos")} · ${v.dependencies.total} dependencies · ${v.crypto.endpoints} endpoints` }),
          h("button", { className: "btn btn-primary", type: "button", onclick: () => window.print() }, "Export board packet"))),
      h("div", { className: "figures", role: "group", "aria-label": "Portfolio figures" },
        figure("Portcos", n), figure("Average risk", v.averageOverall), figure("High or critical", v.materialCount),
        figure("Dependencies clean", `${v.dependencies.readyPct}%`), figure("Endpoints ready", `${v.crypto.readyPct}%`)),
      h("section", { className: "section" },
        h("div", { className: "editorial-grid" },
          h("div", { className: "lead" }, h("h2", { text: "Portfolio ledger" }), h("p", { className: "small muted", text: "Sorted by overall risk. Select a portco to open its dossier." }), ledger,
            h("p", { className: "source", text: "Source: risk engine assessments for each portco. Scores run 0 to 100, where higher is riskier." })),
          h("aside", { className: "briefing" }, h("h2", { text: "Supplier breach scenario" }),
            h("label", { className: "small muted" }, "Supplier ", picker), scenario))),
      h("section", { className: "section" },
        h("div", { className: "editorial-grid" },
          h("div", { className: "lead" }, h("h2", { text: "Supplier concentration" }),
            h("p", { className: "small muted", text: n >= 3 ? "Share of portcos that depend on each supplier. Red marks 50% or more." : "Fewer than three portcos, so concentration is shown as counts and not flagged." }),
            bars.length ? bars : h("p", { className: "muted", text: "No named suppliers recorded yet." })),
          h("aside", { className: "briefing" }, h("h2", { text: "Crypto readiness across the fund" }),
            h("p", { className: "small muted", text: `${v.crypto.endpoints} endpoints across ${plural(n, "portco", "portcos")}.` }),
            readinessBar(v.crypto, v.crypto.endpoints)))),
      h("section", { className: "section" }, h("h2", { text: "Components shared across portcos" }),
        h("p", { className: "small muted", text: "The same package and version at more than one portco. One fix playbook can cover all of them." }), shared));
  }

  window.TranchePortfolio = { mount };
})();
