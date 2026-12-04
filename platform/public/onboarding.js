// Guided onboarding for a new company workspace: choose sources, connect each with a read-only agent, review the result.
// A classic script adding window.TrancheOnboarding. Needs ui.js. DOM nodes and textContent only.
//   mount(host, { api, openQuantum, openResilience, orgName, poll })
// Provider credentials never come here: the agent runs next to them and sends only the mapped inventory, with a sync token.
(function () {
  const { h, plural, figure } = window.TrancheUI;
  const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));

  function ago(iso) {
    const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (mins < 2) return "just now";
    if (mins < 120) return `${mins} minutes ago`;
    const hrs = Math.round(mins / 60);
    return hrs < 48 ? `${hrs} hours ago` : `${Math.round(hrs / 24)} days ago`;
  }

  function mount(host, opts) {
    const state = { view: null, tokens: {}, error: "", busy: false, draft: null, summary: null, copied: null };
    const root = h("div", { className: "onboarding" });
    host.append(root);

    async function load() {
      state.view = await opts.api("GET", "/api/onboarding");
      if (!state.draft) state.draft = new Set(state.view.selected);
      state.summary = state.view.ready && opts.summary ? await opts.summary().catch(() => null) : null;
    }
    async function act(fn) {
      state.error = "";
      state.busy = true;
      draw();
      try { await fn(); await load(); } catch (err) { state.error = err.message; }
      state.busy = false;
      draw();
    }

    // ---- Progress ---------------------------------------------------------------
    function progress(v) {
      const chosen = v.selected.length > 0;
      const syncing = v.connectors.some((c) => c.selected && c.synced);
      const steps = [["Choose sources", chosen], ["Connect each source", v.ready], ["Review your plan", v.ready && Boolean(state.summary)]];
      const current = steps.findIndex(([, done]) => !done);
      return h("ol", { className: "ob-progress", "aria-label": "Progress" }, steps.map(([label, done], i) =>
        h("li", { className: done ? "done" : i === current ? "current" : "", "aria-current": i === current ? "step" : undefined },
          h("span", { className: "n", text: done ? "✓" : String(i + 1) }), h("span", { text: label }))), syncing ? null : null);
    }

    // ---- 1. Choose --------------------------------------------------------------
    function choose(v) {
      const boxes = v.connectors.map((c) => {
        const input = h("input", { type: "checkbox", id: `ob-pick-${c.id}`, checked: state.draft.has(c.id) || undefined });
        input.addEventListener("change", () => { if (input.checked) state.draft.add(c.id); else state.draft.delete(c.id); });
        return h("label", { className: "ob-pick", for: `ob-pick-${c.id}` },
          input,
          h("span", null,
            h("strong", { text: c.name }), " ", h("span", { className: "tag tag-clear", text: c.kind === "itsm" ? "ITSM" : "Cloud" }),
            h("span", { className: "small muted", text: c.summary }),
            h("details", null, h("summary", { text: "What it reads" }),
              h("ul", null, c.reads.map((r) => h("li", { text: r }))),
              h("p", { className: "small", text: `Never reads: ${c.doesNotRead.join("; ")}.` }))));
      });
      return h("section", { className: "ob-section", "aria-labelledby": "ob-h-choose" },
        h("h2", { id: "ob-h-choose", text: "1. Choose what to connect" }),
        h("p", { className: "standfirst", text: "Self-serve setup connects cloud infrastructure and ServiceNow only. Cloud sources list your load balancers, gateways, and certificates, which is what a cryptographic bill of materials needs. ServiceNow adds each system's name, owner, and data classification, so the plan can rank by how long the data must stay secret." }),
        h("div", { className: "ob-picks" }, boxes),
        h("div", { className: "ob-actions" },
          h("button", { className: "btn btn-primary", type: "button", disabled: state.busy || undefined, text: v.selected.length ? "Save sources" : "Continue", onclick: () => act(async () => { await opts.api("PUT", "/api/onboarding", { selected: [...state.draft] }); }) }),
          h("span", { className: "small muted", text: "Choose at least one cloud provider. You can change this later." })));
    }

    // ---- 2. Connect -------------------------------------------------------------
    function statusTag(c) {
      if (c.synced && c.simulated) return h("span", { className: "tag tag-monitored", text: `Sample data · ${plural(c.count, c.kind === "itsm" ? "service" : "endpoint", c.kind === "itsm" ? "services" : "endpoints")}` });
      if (c.synced) return h("span", { className: "tag tag-clear", text: `Synced ${ago(c.lastSync)} · ${plural(c.count, c.kind === "itsm" ? "service" : "endpoint", c.kind === "itsm" ? "services" : "endpoints")}` });
      return h("span", { className: "tag tag-monitored", text: c.tokenIssuedAt ? "Waiting for the first sync" : "Not connected yet" });
    }

    function copyButton(text, id) {
      return h("button", { className: "btn btn-quiet", type: "button", text: state.copied === id ? "Copied" : "Copy", onclick: async () => {
        try { await navigator.clipboard.writeText(text); state.copied = id; } catch { state.copied = null; }
        draw();
      } });
    }

    function connectorCard(c) {
      const token = state.tokens[c.id];
      const url = location.origin;
      const agentCmd = `${token ? `export TRANCHE_TOKEN=${token}\n` : "export TRANCHE_TOKEN=<your sync token>\n"}${c.agent.replace("<WORKSPACE_URL>", url)}`;
      return h("article", { className: "ob-card" },
        h("div", { className: "deploy-head" }, h("h3", { text: c.name }), statusTag(c)),
        h("details", { open: !c.synced || undefined },
          h("summary", { text: "A. Give the agent read-only access" }),
          h("ol", null, c.access.map((a) => h("li", null, h("span", { text: a.text }), a.command ? h("pre", { className: "cmd", text: a.command }) : null)))),
        h("div", { className: "ob-step" },
          h("p", { className: "small" }, h("strong", { text: "B. Create a sync token. " }), "It lets the agent send inventory to this workspace and nothing else. Creating a new one revokes the last."),
          h("div", { className: "ob-actions" },
            h("button", { className: "btn", type: "button", disabled: state.busy || undefined, text: c.tokenIssuedAt ? "Create a new token" : "Create sync token", onclick: () => act(async () => { const r = await opts.api("POST", `/api/onboarding/${c.id}/token`); state.tokens[c.id] = r.token; }) })),
          token ? h("div", { className: "ob-token" },
            h("code", { className: "secret", text: token }), copyButton(token, `t-${c.id}`),
            h("p", { className: "small", text: "Shown once. Copy it now: the workspace keeps only a fingerprint." })) : null),
        h("div", { className: "ob-step" },
          h("p", { className: "small" }, h("strong", { text: "C. Run the agent " }), "on a machine that can reach your ", c.kind === "itsm" ? "ServiceNow instance" : "provider", ". ", c.secrets),
          h("pre", { className: "cmd", text: agentCmd }), copyButton(agentCmd, `a-${c.id}`),
          c.notes && c.synced ? h("p", { className: "small muted", text: c.notes.unattached ? `${plural(c.notes.unattached, "certificate is", "certificates are")} not attached to anything and was not scanned.` : "" }) : null),
        h("div", { className: "ob-step ob-sample" },
          h("p", { className: "small muted", text: "No account to hand? Load a fictional sample for this source to see the result. It is clearly marked as sample data, and a real sync replaces it." }),
          h("button", { className: "btn btn-quiet", type: "button", disabled: state.busy || undefined, text: c.synced && c.simulated ? "Reload sample data" : "Use sample data", onclick: () => act(async () => { await opts.api("POST", `/api/onboarding/${c.id}/sample`); }) })));
    }

    function connect(v) {
      const chosen = v.connectors.filter((c) => c.selected);
      return h("section", { className: "ob-section", "aria-labelledby": "ob-h-connect" },
        h("h2", { id: "ob-h-connect", text: "2. Connect each source" }),
        chosen.length
          ? [h("p", { className: "standfirst", text: "Each source needs three things: read-only access, a sync token, and one command run next to your own credentials. Your cloud and ServiceNow credentials never reach this workspace." }),
            h("div", { className: "ob-cards" }, chosen.map(connectorCard)),
            h("div", { className: "ob-actions" }, h("button", { className: "btn", type: "button", text: "Check status", disabled: state.busy || undefined, onclick: () => act(async () => {}) }))]
          : h("p", { className: "muted", text: "Choose sources above, then connect them here." }));
    }

    // ---- 3. Review --------------------------------------------------------------
    function review(v) {
      const s = state.summary;
      const c = v.compose;
      return h("section", { className: "ob-section", "aria-labelledby": "ob-h-review" },
        h("h2", { id: "ob-h-review", text: "3. Review your plan" }),
        !v.ready
          ? h("p", { className: "muted", text: "Once your first cloud source has synced, your CBOM and Quantum Readiness plan appear here." })
          : [
            h("p", { className: "standfirst", text: s ? `${opts.orgName ?? "Your company"}'s quantum readiness is ${s.qri.score === null ? "not yet measured" : `${s.qri.score} of 100`}, against a target of ${s.qri.target}. ${plural(s.posture.findings.length, "finding", "findings")} collapse into ${plural(s.posture.rootCauses.length, "root cause", "root causes")}.` : "Your first sync arrived." }),
            h("div", { className: "figures", role: "group", "aria-label": "What was found" },
              figure("Endpoints in the CBOM", String(c.endpoints)),
              figure("Matched to ServiceNow", v.connectors.some((x) => x.id === "servicenow" && x.synced) ? `${c.matched} of ${c.endpoints}` : "Not connected"),
              figure("Readiness index", !s || s.qri.score === null ? "None" : String(s.qri.score)),
              figure("Root causes", s ? String(s.posture.rootCauses.length) : "None")),
            v.connectors.some((x) => x.synced && x.simulated) ? h("p", { className: "callout-note small", text: "Some of this is sample data. Connect a real agent to replace it." }) : null,
            h("div", { className: "ob-actions" },
              h("button", { className: "btn btn-primary", type: "button", text: "Open Quantum Readiness", onclick: opts.openQuantum }),
              h("button", { className: "btn", type: "button", text: "Open Cyber Resiliency", onclick: opts.openResilience })),
            h("p", { className: "small muted", text: "Quantum Readiness is complete with these sources. The resilience brief also wants your software, network, and recovery detail: add those under Advanced below." }),
          ]);
    }

    function draw() {
      const v = state.view;
      fill(root,
        h("p", { className: "kicker", text: "Get started" }),
        h("h1", { text: `Connect ${opts.orgName ?? "your company"}` }),
        h("p", { className: "standfirst", text: "Three steps take you from nothing to a cryptographic bill of materials and a quantum readiness plan, using read-only access to your cloud and ServiceNow." }),
        v ? progress(v) : null,
        state.error ? h("p", { className: "form-error", role: "alert", text: state.error }) : null,
        v ? [choose(v), connect(v), review(v)] : h("p", { className: "muted", text: "Loading…" }));
    }

    draw();
    load().then(draw).catch((err) => { state.error = err.message; draw(); });
    if (opts.poll !== false) {
      const timer = setInterval(() => {
        if (root.isConnected === false) { clearInterval(timer); return; }
        const waiting = state.view?.connectors.some((c) => c.selected && !c.synced && c.tokenIssuedAt);
        if (waiting && !state.busy) load().then(draw).catch(() => {});
      }, 6000);
      timer.unref?.();
    }
    return { reload: () => load().then(draw) };
  }

  window.TrancheOnboarding = { mount };
})();
