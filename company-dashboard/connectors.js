// Connector inventory: deployed connectors with health steps, and the rest of the catalog as deployable.
// A classic script: window.TrancheConnectors. Needs ui.js first.
//   inventoryPanel({ connectors, inventory, filter, title, intro })   one company
//   fleetPanel({ connectors, fleet, names, filter })                  a whole fund
// The demo data is simulated. The action buttons are shown but disabled, because nothing here can reach a real source.
(function () {
  const { h, plural, figure, table, connectorCards } = window.TrancheUI;

  const STATE_LABEL = { healthy: "Healthy", degraded: "Degraded", failing: "Failing", deploying: "Deploying", available: "Available" };
  const STATE_TAG = { healthy: "tag-clear", degraded: "tag-monitored", failing: "tag-material", deploying: "tag-monitored", available: "tag-clear" };
  const STEP_LABEL = { ok: "OK", warn: "Warning", fail: "Failed", pending: "Pending" };
  const STEP_TAG = { ok: "tag-clear", warn: "tag-monitored", fail: "tag-material", pending: "tag-clear" };
  const DEMO_TITLE = "Simulated in the demo. A live deployment runs these from the refresh job.";

  const stateTag = (s) => h("span", { className: `tag ${STATE_TAG[s]}`, text: STATE_LABEL[s] });

  function hours(n) {
    if (n < 1) return "under an hour";
    if (n < 48) return plural(Math.round(n), "hour", "hours");
    return plural(Math.round(n / 24), "day", "days");
  }
  function syncLine(d, asOf) {
    const now = new Date(asOf).getTime();
    const last = d.lastSync ? `Last sync ${hours((now - new Date(d.lastSync).getTime()) / 3600000)} ago` : "No sync yet";
    const next = d.nextSync ? `next in ${hours((new Date(d.nextSync).getTime() - now) / 3600000)}` : "next sync paused until fixed";
    const recs = d.lastSync ? `${d.records.toLocaleString("en-US")} ${d.unit}` : `${d.unit} pending`;
    return `${last} · ${next} · ${recs}`;
  }

  function healthSteps(d) {
    return h("ol", { className: "health-steps", "aria-label": `Health steps for ${d.name}` }, d.steps.map((s) =>
      h("li", { className: `health-step step-${s.status}` },
        h("span", { className: `tag ${STEP_TAG[s.status]}`, text: STEP_LABEL[s.status] }),
        h("span", null, h("strong", { text: s.label }), h("span", { className: "small muted", text: s.detail })))));
  }

  function actions(d) {
    const btn = (label) => h("button", { className: "btn", type: "button", disabled: true, title: DEMO_TITLE, text: label });
    const fixCreds = d.steps.some((s) => s.key === "credentials" && s.status !== "ok");
    return h("div", { className: "deploy-actions no-print" },
      btn("Run health check"), fixCreds ? btn("Reauthenticate") : null, btn("Pause"), btn("Remove"));
  }

  function deployedRow(d, asOf) {
    const bad = d.state === "degraded" || d.state === "failing";
    const ok = d.steps.filter((s) => s.status === "ok").length;
    return h("article", { className: `deploy deploy-${d.state}` },
      h("div", { className: "deploy-head" },
        h("h3", { text: d.name }), stateTag(d.state),
        h("span", { className: "small muted", text: `v${d.version}` })),
      h("p", { className: "small", text: syncLine(d, asOf) }),
      h("p", { className: "small muted", text: `${d.scope} · Owner: ${d.owner}` }),
      h("details", { open: bad || undefined },
        h("summary", { text: `Health steps · ${ok} of ${d.steps.length} passing` }), healthSteps(d)),
      actions(d));
  }

  function availableRow(k) {
    return h("article", { className: "deploy deploy-available" },
      h("div", { className: "deploy-head" },
        h("h3", { text: k.name }),
        k.status === "code-ready" ? h("span", { className: "tag tag-monitored", text: "Code path ready" }) : h("span", { className: "tag tag-clear", text: "Planned" })),
      h("p", { className: "small muted", text: `Provides: ${k.provides.join("; ")}` }),
      k.feeds?.length ? h("p", { className: "small muted", text: `Feeds: ${k.feeds.join(", ")}${k.tiedTo?.length ? ` · Tied to: ${k.tiedTo.join(", ")}` : ""}` }) : null,
      h("details", null,
        h("summary", { text: `Deployment checklist · ${k.setup.length} steps` }),
        h("ol", null, k.setup.map((s) => h("li", { text: s }))),
        h("p", { className: "small", style: "margin-top: 10px" }, "Secrets: ", k.secrets.flatMap((s, i) => (i ? [" ", h("span", { className: "secret", text: s })] : [h("span", { className: "secret", text: s })]))),
        h("p", { className: "small muted", text: k.notes })),
      h("div", { className: "deploy-actions no-print" },
        h("button", { className: "btn", type: "button", disabled: true, title: DEMO_TITLE, text: k.status === "code-ready" ? "Deploy" : "Join the waitlist" })));
  }

  function group(list, make, cls) {
    const groups = new Map();
    for (const x of list) groups.set(x.category, [...(groups.get(x.category) || []), x]);
    return [...groups].map(([category, items]) =>
      h("section", { className: "connector-group" },
        h("p", { className: "kicker neutral", text: `${category} · ${items.length}` }),
        h("div", { className: cls }, items.map(make))));
  }

  function inventoryPanel({ connectors, inventory, filter, title = "Connectors", intro }) {
    const all = filter ? (connectors ?? []).filter(filter) : connectors ?? [];
    if (!inventory) return [h("div", { className: "section-head" }, h("h2", { text: title }), h("span", { className: "scope", text: plural(all.length, "connector", "connectors") })), connectorCards(all)];
    const ids = new Set(all.map((c) => c.id));
    const deployed = inventory.deployments.filter((d) => ids.has(d.connectorId));
    const deployedIds = new Set(deployed.map((d) => d.connectorId));
    const available = all.filter((c) => !deployedIds.has(c.id));
    const n = (s) => deployed.filter((d) => d.state === s).length;

    let filterState = "all";
    const body = h("div");
    const choices = [["all", "All"], ["attention", "Needs attention"], ["healthy", "Healthy"], ["available", "Available to deploy"]];
    const buttons = choices.map(([key, label]) =>
      h("button", { className: "chip", type: "button", "aria-pressed": String(key === filterState), text: label, onclick: () => { filterState = key; draw(); } }));
    function draw() {
      buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(choices[i][0] === filterState)));
      const show = deployed.filter((d) =>
        filterState === "all" || (filterState === "attention" && d.state !== "healthy") || (filterState === "healthy" && d.state === "healthy"));
      const showAvail = filterState === "all" || filterState === "available";
      body.replaceChildren(...[
        show.length ? h("div", null, h("h3", { className: "subhead", text: `Deployed · ${show.length}` }), group(show, (d) => deployedRow(d, inventory.asOf), "deployments")) : null,
        showAvail && available.length ? h("div", null, h("h3", { className: "subhead", text: `Available to deploy · ${available.length}` }), group(available, availableRow, "deployments")) : null,
        !show.length && !(showAvail && available.length) ? h("p", { className: "muted", text: "Nothing matches this filter." }) : null].filter(Boolean));
    }
    draw();
    return [
      h("div", { className: "section-head" }, h("h2", { text: title }), h("span", { className: "scope", text: `${deployed.length} deployed of ${all.length}` })),
      h("p", { className: "standfirst", text: intro ?? "Deployed connectors show their last sync and five health steps. Anything not yet deployed lists its checklist and the secrets it needs. Secret values are never stored here: only their names." }),
      h("div", { className: "figures" },
        figure("Deployed", String(deployed.length)), figure("Healthy", String(n("healthy"))),
        figure("Degraded", String(n("degraded"))), figure("Failing", String(n("failing"))),
        figure("Available", String(available.length))),
      h("div", { className: "chips no-print", role: "group", "aria-label": "Filter connectors" }, buttons),
      h("p", { className: "small muted", text: "Simulated demo state. The buttons are disabled here; a live workspace would run health checks and rotate credentials from the refresh job." }),
      body,
    ];
  }

  /** For a fund: every connector deployed anywhere, and each company's health on one line. */
  function fleetPanel({ connectors, fleet, names = {}, filter, title = "Connector fleet" }) {
    const all = filter ? (connectors ?? []).filter(filter) : connectors ?? [];
    const ids = new Set(all.map((c) => c.id));
    const byId = new Map();
    const perCompany = [];
    for (const [companyId, inv] of Object.entries(fleet ?? {})) {
      const mine = inv.deployments.filter((d) => ids.has(d.connectorId));
      const n = (s) => mine.filter((d) => d.state === s).length;
      perCompany.push([names[companyId] ?? companyId, mine.length, n("healthy"), n("degraded") + n("deploying"), n("failing")]);
      for (const d of mine) byId.set(d.connectorId, [...(byId.get(d.connectorId) ?? []), { companyId, d }]);
    }
    const rank = { failing: 3, degraded: 2, deploying: 1, healthy: 0 };
    const rows = [...byId].map(([id, list]) => {
      const k = all.find((c) => c.id === id);
      const worst = list.reduce((a, x) => (rank[x.d.state] > rank[a] ? x.d.state : a), "healthy");
      return { k, list, worst };
    }).sort((a, b) => rank[b.worst] - rank[a.worst] || b.list.length - a.list.length);
    const total = perCompany.reduce((s, r) => s + r[1], 0);
    const bad = rows.filter((r) => r.worst === "failing" || r.worst === "degraded");
    return [
      h("div", { className: "section-head" }, h("h2", { text: title }), h("span", { className: "scope", text: `${total} deployments across ${perCompany.length} companies` })),
      h("p", { className: "standfirst", text: bad.length ? `${plural(bad.length, "connector needs", "connectors need")} attention somewhere in the fund: ${bad.map((r) => r.k.name).join(", ")}. Open a company to see the failing health step.` : "Every deployed connector in the fund is healthy." }),
      h("h3", { className: "subhead", text: "By connector" }),
      table(["Connector", "Category", "Companies", "Worst state", "Where"],
        rows.map((r) => [r.k.name, r.k.category, String(r.list.length), stateTag(r.worst),
          r.list.filter((x) => x.d.state !== "healthy").map((x) => `${names[x.companyId] ?? x.companyId}: ${STATE_LABEL[x.d.state].toLowerCase()}`).join("; ") || "None"]), [2]),
      h("h3", { className: "subhead", text: "By company" }),
      table(["Company", "Deployed", "Healthy", "Degraded or deploying", "Failing"], perCompany, [1, 2, 3, 4]),
      h("p", { className: "small muted", text: `Simulated demo state. The catalog has ${all.length} connectors in this view; the rest can be deployed company by company.` }),
    ];
  }

  window.TrancheConnectors = { inventoryPanel, fleetPanel };
})();
