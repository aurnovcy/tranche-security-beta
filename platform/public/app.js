// App shell for signed-in users: demo guidance, onboarding for new companies and new PE firms,
// the company dossier, and the portfolio view. Requires ui.js, dossier.js, portfolio.js.
(function () {
  const { h, plural, connectorCards } = window.TrancheUI;
  const root = document.getElementById("app");
  const state = { me: null, ws: null, view: null, guideOpen: true, details: {} };

  async function api(method, path, body) {
    const res = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401) {
      location.assign("/login");
      throw new Error("Signed out.");
    }
    let data = {};
    try { data = await res.json(); } catch { /* keep empty */ }
    if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
    return data;
  }

  async function loadWorkspace() {
    state.ws = await api("GET", "/api/workspace");
    state.details = {};
  }

  // ---- Navigation ------------------------------------------------------------

  function navItems() {
    const { kind, demo } = state.me;
    const Q = ["quantum", "Quantum Readiness"];
    // "fund" opens Lewis's fund dashboard at /fund/ (rollup, Deadlines, Fund plan, IC one-pager). PE demo only.
    if (demo) return kind === "pe" ? [["portfolio", "Portfolio"], ["fund", "Fund resilience"], Q] : [["dossier", "Cyber Resiliency"], Q];
    return kind === "pe"
      ? [["start", "Get started"], ["portfolio", "Portfolio"], Q, ["add", "Add a company"]]
      : [["start", "Get started"], ["dossier", "Cyber Resiliency"], Q];
  }

  function defaultView() {
    const { kind, demo } = state.me;
    const companies = state.ws.companies;
    if (demo) return kind === "pe" ? { name: "portfolio" } : { name: "dossier" };
    if (kind === "pe") return companies.length ? { name: "portfolio" } : { name: "start" };
    const cov = companies[0]?.coverage;
    return cov && (cov.sbom || cov.cbom) ? { name: "dossier" } : { name: "start" };
  }

  function go(view) {
    state.view = view;
    render();
  }

  // ---- Shell -----------------------------------------------------------------

  function guidancePanel() {
    const g = state.view?.name === "quantum" && state.me.quantumGuidance ? state.me.quantumGuidance : state.me.guidance;
    if (!g || !state.guideOpen) return null;
    return h("section", { className: "callout guidance", "aria-label": "Demo guide" },
      h("p", { className: "kicker", text: g.kicker }),
      h("p", { className: "headline", text: g.headline }),
      h("p", { className: "standfirst", text: g.standfirst }),
      h("ol", null, g.steps.map((s) => h("li", null, h("strong", { text: `${s.title}. ` }), s.text))),
      h("p", { className: "source", text: g.note }),
      h("button", { className: "btn", type: "button", onclick: () => { state.guideOpen = false; render(); } }, "Close guide"));
  }

  function shell(content) {
    const me = state.me;
    const roleTag = me.demo ? h("span", { className: "tag tag-monitored", text: "Demo" }) : h("span", { className: "tag tag-clear", text: me.kind === "pe" ? "Private equity" : "Company" });
    const items = navItems();
    return [
      h("div", { className: "shell-bar no-print" },
        h("span", { className: "brand" }, h("img", { className: "logo-mark", src: "/favicon.svg", alt: "" }), h("span", { className: "wordmark", text: "Tranche Security" })),
        h("div", { className: "who" },
          h("span", { text: me.orgName }), roleTag, h("span", { text: me.email }),
          me.guidance && !state.guideOpen ? h("button", { className: "linkbtn", type: "button", onclick: () => { state.guideOpen = true; render(); } }, "Demo guide") : null,
          h("button", { className: "linkbtn", type: "button", onclick: signOut }, "Sign out"))),
      guidancePanel(),
      items.length > 1
        ? h("nav", { className: "tabs no-print", role: "tablist", "aria-label": "Sections" }, items.map(([name, label]) =>
            h("button", { className: "tab", type: "button", role: "tab", "aria-selected": String(state.view.name === name || (name === "portfolio" && state.view.name === "dossier" && me.kind === "pe")), onclick: () => (name === "fund" ? location.assign("/fund/") : go({ name })), text: label })))
        : null,
      content,
    ];
  }

  async function signOut() {
    try { await api("POST", "/api/logout"); } catch { /* the cookie is cleared by the server either way */ }
    location.assign("/login");
  }

  // ---- Uploader --------------------------------------------------------------

  const splitList = (s) => s.split(/[\n,]/).map((x) => x.trim()).filter(Boolean);
  function parseSuppliers(text) {
    const out = {};
    for (const line of text.split("\n")) {
      const i = line.indexOf("=");
      if (i > 0) {
        const pkg = line.slice(0, i).trim();
        const supplier = line.slice(i + 1).trim();
        if (pkg && supplier) out[pkg] = supplier;
      }
    }
    return out;
  }
  async function readJsonFile(file, label) {
    let text;
    try { text = await file.text(); } catch { throw new Error(`Could not read ${label}.`); }
    try { return JSON.parse(text); } catch { throw new Error(`${label} is not valid JSON.`); }
  }
  /** Sends only the parts of an npm lockfile the engine uses, which keeps uploads small. */
  function compactLock(lock) {
    const packages = {};
    for (const [key, e] of Object.entries(lock.packages)) {
      if (e && typeof e === "object") packages[key] = { version: e.version, license: typeof e.license === "string" ? e.license : undefined, link: e.link };
    }
    return { packages };
  }

  function field(label, control, help) {
    return h("label", { className: "field" }, h("span", { text: label }), control, help ? h("span", { className: "small muted", text: help }) : null);
  }

  function uploader({ create, companyId, current, onDone }) {
    const name = h("input", { type: "text", maxlength: "80", required: true, value: current?.name ?? "" });
    const sector = h("input", { type: "text", maxlength: "60", value: current?.sector ?? "", placeholder: "For example, Healthcare" });
    const facing = h("input", { type: "text", placeholder: "express, fastify" });
    const suppliers = h("textarea", { placeholder: "express = OpenJS Foundation\nlodash = OpenJS Foundation" });
    const software = h("input", { type: "file", accept: ".json,application/json" });
    const tls = h("input", { type: "file", accept: ".json,application/json" });
    const vulns = h("input", { type: "file", accept: ".json,application/json" });
    const controlsFile = h("input", { type: "file", accept: ".json,application/json" });
    const error = h("p", { className: "form-error", role: "alert" });
    const ok = h("p", { className: "form-ok", role: "status" });
    const button = h("button", { className: "btn btn-primary", type: "submit" }, create ? "Add company" : "Save and score");

    const form = h("form", { novalidate: true },
      h("div", { className: "upload-grid" },
        h("div", null,
          field("Company name", name),
          field("Sector", sector),
          field("Internet-facing packages", facing, "Comma separated. These count double in the score. Leave blank to keep the earlier list."),
          field("Package suppliers", suppliers, "One per line, as package = supplier. Leave blank to keep the earlier list.")),
        h("div", null,
          field("Software: package-lock.json or SBOM", software, "An npm lockfile (version 2 or 3) or an SBOM with a components list."),
          field("Crypto: TLS scan", tls, "A tls-scan.json from the scan helper."),
          field("Vulnerabilities (optional)", vulns, "Keyed by package URL. Without it the software score understates risk."),
          field("Network and infrastructure (optional)", controlsFile, "A controls.json with perimeter services, environments, and platforms. It fills Compensating Controls."))),
      button, error, ok);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      error.textContent = "";
      ok.textContent = "";
      button.disabled = true;
      try {
        const meta = { name: name.value, sector: sector.value };
        if (create || facing.value.trim()) meta.internetFacing = splitList(facing.value);
        if (create || suppliers.value.trim()) meta.suppliers = parseSuppliers(suppliers.value);
        const body = { meta };
        if (software.files[0]) {
          const obj = await readJsonFile(software.files[0], "The software file");
          if (obj && obj.packages && typeof obj.packages === "object" && !Array.isArray(obj.packages)) body.packageLock = compactLock(obj);
          else if (obj && Array.isArray(obj.components)) body.sbom = obj;
          else throw new Error("The software file is not recognized. Use an npm package-lock.json (npm 7 or later) or an SBOM with a components list.");
        }
        if (tls.files[0]) body.tlsScan = await readJsonFile(tls.files[0], "The TLS scan");
        if (vulns.files[0]) body.vulns = await readJsonFile(vulns.files[0], "The vulnerability file");
        if (controlsFile.files[0]) body.controls = await readJsonFile(controlsFile.files[0], "The network and infrastructure file");
        if (JSON.stringify(body).length > 3_900_000) throw new Error("That upload is too large. The limit is 4 MB. Remove the vulnerability file or split the company.");
        const res = create ? await api("POST", "/api/companies", body) : await api("PUT", `/api/companies/${companyId}`, body);
        ok.textContent = "Saved. Scores are updated.";
        await loadWorkspace();
        await onDone(res);
      } catch (err) {
        error.textContent = err.message;
        button.disabled = false;
      }
    });
    return form;
  }

  // ---- Views -----------------------------------------------------------------

  function stepList(steps) {
    return h("ol", { className: "steps" }, steps.map((s, i) =>
      h("li", null,
        h("span", { className: "n", text: String(i + 1) }),
        h("div", null, h("strong", { text: s.title }), h("p", { className: "small muted", text: s.text }), s.command ? h("pre", { className: "cmd", text: s.command }) : null),
        h("span", { className: `tag ${s.done ? "tag-clear" : "tag-monitored"}`, text: s.done ? "Done" : "To do" }))));
  }

  const SCAN_CMD = "node platform/tools/scan-tls.mjs api.example.com portal.example.com > tls-scan.json";

  function viewStartCompany() {
    if (!state.me.demo && window.TrancheOnboarding) return viewOnboarding();
    return viewStartManual();
  }

  // Guided setup: choose sources, connect with a read-only agent, review. The manual upload stays under Advanced.
  function viewOnboarding() {
    const host = h("div");
    const co = state.ws.companies[0];
    window.TrancheOnboarding.mount(host, {
      api,
      orgName: co?.assessment.name ?? state.me.orgName,
      summary: async () => {
        const d = await api("GET", "/api/companies/main");
        return { qri: d.assessment.qri, posture: d.posture };
      },
      openQuantum: async () => { await loadWorkspace(); go({ name: "quantum" }); },
      openResilience: async () => { await loadWorkspace(); go({ name: "dossier" }); },
    });
    const advanced = h("details", { className: "ob-advanced mt-24" }, h("summary", { text: "Advanced: upload files instead" }), viewStartManual());
    return h("section", { className: "section" }, host, advanced);
  }

  function viewStartManual() {
    const co = state.ws.companies[0];
    const cov = co.coverage;
    return h("section", { className: "section" },
      h("p", { className: "kicker", text: "Get started" }),
      h("h1", { text: `Set up ${co.assessment.name}` }),
      h("p", { className: "standfirst", text: "Four steps give you a resilience score, and a fifth adds the network and recovery detail that sharpens it. Your data stays in your workspace and is shown only to your signed-in users." }),
      stepList([
        { title: "Describe the company", text: "Name and sector were saved when you created the workspace. You can change them below.", done: true },
        { title: "Produce your software inputs", text: "Use your npm package-lock.json (npm 7 or later) or an SBOM with a components list. Optionally add a vulnerability file keyed by package URL.", done: cov.sbom },
        { title: "Produce your crypto inputs", text: "Run the scan helper on a machine that can reach your hosts. It records the TLS version, key, cipher, and certificate expiry each host presents.", command: SCAN_CMD, done: cov.cbom },
        { title: "Describe your network (optional)", text: "Upload a controls.json listing internet-facing services, environments with their segmentation and isolation, platforms with versions, and the services you must keep running with an outage tolerance for each. Connectors such as Palo Alto Networks and VMware vCenter can supply it.", done: cov.controls },
        { title: "Review the dossier", text: "Open the Cyber Resiliency tab for your resilience score against its target, the runway calendar, a breach drill on a network map, and the moves that lift the score.", done: cov.sbom && cov.cbom },
      ]),
      h("h2", { className: "mt-24", text: "Add or update data" }),
      uploader({ create: false, companyId: "main", current: { name: co.assessment.name, sector: co.assessment.sector }, onDone: () => go({ name: "dossier" }) }),
      h("h2", { className: "mt-24", text: "Connect a data source" }),
      h("p", { className: "small muted", text: "Connectors fetch the same inputs automatically. GitHub has working code. The others have setup guides while their adapters are built." }),
      connectorCards(state.ws.connectors));
  }

  function companyList() {
    const list = state.ws.companies;
    if (!list.length) return h("p", { className: "muted", text: "No companies yet." });
    return h("div", { className: "table-wrap" }, h("table", null,
      h("thead", null, h("tr", null, ["Company", "Sector", "Risk", "Inputs", ""].map((t) => h("th", { text: t })))),
      h("tbody", null, list.map((c) => {
        const cov = c.coverage;
        const remove = h("button", { className: "linkbtn", type: "button" }, "Remove");
        let armed = false;
        remove.addEventListener("click", async () => {
          if (!armed) {
            armed = true;
            remove.textContent = "Click again to remove";
            setTimeout(() => { armed = false; remove.textContent = "Remove"; }, 4000);
            return;
          }
          try { await api("DELETE", `/api/companies/${c.id}`); await loadWorkspace(); render(); } catch (err) { remove.textContent = err.message; }
        });
        return h("tr", null,
          h("td", null, h("button", { className: "linkbtn", type: "button", onclick: () => go({ name: "dossier", id: c.id }) }, c.assessment.name)),
          h("td", { text: c.assessment.sector || "" }),
          h("td", { text: `${c.assessment.scores.overall} · ${c.assessment.scores.band}` }),
          h("td", { text: [cov.sbom ? "software" : null, cov.cbom ? "crypto" : null, cov.vulns ? "vulnerabilities" : null, cov.controls ? "network" : null].filter(Boolean).join(", ") || "none yet" }),
          h("td", null, remove));
      }))));
  }

  function viewStartPe() {
    const n = state.ws.companies.length;
    return h("section", { className: "section" },
      h("p", { className: "kicker", text: "Get started" }),
      h("h1", { text: `Set up ${state.me.orgName}` }),
      h("p", { className: "standfirst", text: "Add portfolio companies one at a time. The portfolio view starts to show supplier concentration once three or more companies are in." }),
      stepList([
        { title: "Create your firm", text: "Done when you created this workspace.", done: true },
        { title: "Add your first portfolio company", text: "Enter its name and sector, then upload its lockfile or SBOM and a TLS scan. Run the scan helper for the crypto inputs.", command: SCAN_CMD, done: n > 0 },
        { title: "Add the rest of the portfolio", text: "Concentration needs at least three companies. Shared components appear when two companies use the same package version.", done: n >= 3 },
        { title: "Read the portfolio view", text: "The ledger, supplier concentration, breach scenario, Quantum Safe, and compensating controls update as you add companies.", done: n > 0 },
      ]),
      h("h2", { className: "mt-24", text: "Add a company" }),
      uploader({ create: true, onDone: () => go({ name: "portfolio" }) }),
      h("h2", { className: "mt-24", text: "Companies in this portfolio" }),
      companyList(),
      h("h2", { className: "mt-24", text: "Connect a data source" }),
      connectorCards(state.ws.connectors));
  }

  function viewAdd() {
    return h("section", { className: "section" },
      h("p", { className: "kicker", text: "Add a company" }),
      h("h1", { text: "Add a portfolio company" }),
      uploader({ create: true, onDone: () => go({ name: "portfolio" }) }),
      h("h2", { className: "mt-24", text: "Companies in this portfolio" }),
      companyList());
  }

  function viewPortfolio() {
    const host = h("div");
    if (!state.ws.portfolio) {
      return h("section", { className: "section" }, h("p", { className: "standfirst", text: "No companies yet. Add the first one under Get started." }));
    }
    window.TranchePortfolio.mount(host, state.ws.portfolio, { orgName: state.me.orgName, onOpen: (id) => go({ name: "dossier", id }) });
    return host;
  }

  async function viewDossier(view) {
    const isPe = state.me.kind === "pe";
    const ids = isPe ? [view.id] : state.ws.companies.map((c) => c.id);
    const details = await Promise.all(ids.map((id) => state.details[id] ?? api("GET", `/api/companies/${id}`).then((d) => (state.details[id] = d))));
    const host = h("div");
    const first = details[0];
    window.TrancheDossier.mount(host, {
      generatedAt: first.generatedAt,
      connectors: first.connectors,
      companies: details.map((d) => ({ assessment: d.assessment, sbom: d.sbom, cbom: d.cbom, coverage: d.coverage, connectorInventory: d.connectorInventory })),
    }, {
      embedded: true,
      audience: isPe ? "portco" : "company",
      sourceNote: state.me.demo
        ? `${isPe ? "Fictional companies" : "A fictional company"}, suppliers, and hosts. Vulnerability IDs are placeholders, not CVEs. Scores are as of December 3, 2026.`
        : `Scores use the data you uploaded and today's date. Generated ${new Date(first.generatedAt).toLocaleDateString()}.`,
    });
    return h("div", null,
      isPe ? h("button", { className: "linkbtn no-print mt-20", type: "button", onclick: () => go({ name: "portfolio" }) }, "← Back to portfolio") : null,
      host);
  }

  async function viewQuantum(view) {
    const isPe = state.me.kind === "pe";
    const fetchCompany = (id) => state.details[id] ?? api("GET", `/api/companies/${id}`).then((d) => (state.details[id] = d));
    const host = h("div");
    const demoNote = state.me.demo
      ? `${isPe ? "Fictional companies" : "A fictional company"}, suppliers, and hosts. Scores are as of December 3, 2026. Library and algorithm levels are indicative.`
      : "Scores use the data you uploaded and today's date. The QBOM is generated from your SBOM and TLS scan each time you open this view.";
    if (isPe && !view.id) {
      if (!state.ws.portfolio) return h("section", { className: "section" }, h("p", { className: "standfirst", text: "No companies yet. Add the first one under Get started." }));
      window.TrancheQuantum.mountFund(host, { generatedAt: state.ws.generatedAt, connectors: state.ws.connectors, portfolio: state.ws.portfolio, posture: state.ws.posture, fleet: state.ws.connectorFleet, names: Object.fromEntries(state.ws.companies.map((c) => [c.id, c.assessment.name])) }, {
        orgName: state.me.orgName, sourceNote: demoNote, onOpen: (id, tab) => go({ name: "quantum", id: id ?? undefined, tab }),
      });
      return host;
    }
    const id = isPe ? view.id : state.ws.companies[0]?.id;
    if (!id) return h("section", { className: "section" }, h("p", { className: "standfirst", text: "Add a company's software and TLS inputs under Get started to see its quantum readiness." }));
    const d = await fetchCompany(id);
    window.TrancheQuantum.mountCompany(host, { generatedAt: d.generatedAt, connectors: d.connectors, company: { assessment: d.assessment, qbom: d.qbom, connectorInventory: d.connectorInventory, posture: d.posture } }, {
      sourceNote: demoNote, onBack: isPe ? () => go({ name: "quantum" }) : null,
    });
    if (view.tab) host.querySelector(`#qtab-${view.tab}`)?.click();
    return host;
  }

  // ---- Render ----------------------------------------------------------------

  async function render() {
    const slot = h("div", null, h("p", { className: "muted pt-24", text: "Loading…" }));
    root.replaceChildren(...shell(slot).filter(Boolean));
    try {
      const v = state.view;
      let content;
      if (v.name === "start") content = state.me.kind === "pe" ? viewStartPe() : viewStartCompany();
      else if (v.name === "add") content = viewAdd();
      else if (v.name === "portfolio") content = viewPortfolio();
      else if (v.name === "quantum") content = await viewQuantum(v);
      else content = await viewDossier(v);
      slot.replaceChildren(content);
    } catch (err) {
      slot.replaceChildren(h("p", { className: "form-error", role: "alert", text: err.message }));
    }
  }

  (async function boot() {
    try {
      state.me = await api("GET", "/api/me");
      await loadWorkspace();
      state.view = defaultView();
      render();
    } catch (err) {
      root.replaceChildren(h("p", { className: "form-error pt-24", role: "alert", text: err.message }));
    }
  })();
})();
