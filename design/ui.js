// Shared UI helpers for the Tranche Security views. A classic script, so it works from file:// and under a strict CSP.
// Everything goes through textContent and DOM nodes, so data is never parsed as HTML.
(function () {
  function h(tag, attrs, ...kids) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "className") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k === "style") node.style.cssText = v; // CSSOM, allowed under style-src 'self'
      else if (k === "hidden") node.hidden = Boolean(v);
      else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid === undefined || kid === null || kid === false) continue;
      node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
    return node;
  }

  const round1 = (x) => Math.round(x * 10) / 10;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const lower1 = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

  function bandTag(band) {
    const cls = band === "critical" || band === "high" ? "tag-material" : band === "moderate" ? "tag-monitored" : "tag-clear";
    return h("span", { className: `tag ${cls}` }, band);
  }
  function tierTag(tier) {
    if (tier === "act") return h("span", { className: "tag tag-material" }, "Action needed");
    if (tier === "watch") return h("span", { className: "tag tag-monitored" }, "Watch");
    return h("span", { className: "tag tag-clear" }, "Stable");
  }
  function readinessTag(r) {
    if (r === "remediate") return h("span", { className: "tag tag-material" }, "Remediate");
    if (r === "partial") return h("span", { className: "tag tag-monitored" }, "Partial");
    return h("span", { className: "tag tag-clear" }, "Ready");
  }
  function table(headers, rows, numericCols = []) {
    const thead = h("thead", null, h("tr", null, headers.map((t, i) => h("th", { className: numericCols.includes(i) ? "num" : "", text: t }))));
    const tbody = h("tbody", null, rows.map((r) => h("tr", null, r.map((cell, i) => h("td", { className: numericCols.includes(i) ? "num" : "" }, cell)))));
    return h("div", { className: "table-wrap" }, h("table", null, thead, tbody));
  }
  function figure(label, value, extra) {
    return h("div", { className: "figure" }, h("div", { className: "label", text: label }), h("div", { className: "value" }, value), extra || null);
  }
  /** Stacked readiness bar with a legend. counts = {ready, partial, remediate}. */
  function readinessBar(counts, total) {
    const t = total || 1;
    const seg = (cls, n) => (n ? h("span", { className: cls, style: `width: ${(100 * n) / t}%` }) : null);
    return [
      h("div", { className: "stack", role: "img", "aria-label": `${counts.ready} ready, ${counts.partial} partial, ${counts.remediate} remediate` },
        seg("ready", counts.ready), seg("partial", counts.partial), seg("remediate", counts.remediate)),
      h("div", { className: "legend" },
        h("span", null, h("i", { style: "background: var(--viz-teal)" }), `Ready ${counts.ready}`),
        h("span", null, h("i", { style: "background: var(--viz-amber)" }), `Partial ${counts.partial}`),
        h("span", null, h("i", { style: "background: var(--viz-crimson)" }), `Remediate ${counts.remediate}`)),
    ];
  }
  function connectorCard(k) {
    const statusTag = k.status === "code-ready"
      ? h("span", { className: "tag tag-monitored", text: "Code path ready" })
      : h("span", { className: "tag tag-clear", text: "Planned" });
    return h("article", { className: "connector" },
      h("h3", { text: k.name }),
      h("p", { className: "small" }, statusTag),
      h("p", { className: "small muted", style: "margin-top: 8px" }, "Provides: ", k.provides.join("; ")),
      h("details", null, h("summary", { text: "Setup steps" }), h("ol", null, k.setup.map((s) => h("li", { text: s })))),
      h("p", { className: "small", style: "margin-top: 10px" }, "Secrets: ", k.secrets.flatMap((s, i) => (i ? [" ", h("span", { className: "secret", text: s })] : [h("span", { className: "secret", text: s })]))),
      h("p", { className: "small muted", text: k.notes }));
  }
  // Grouped by category, in the order each category first appears in the catalog.
  function connectorCards(list) {
    const groups = new Map();
    for (const k of list) groups.set(k.category, [...(groups.get(k.category) || []), k]);
    return h("div", null, [...groups].map(([category, entries]) =>
      h("section", { className: "connector-group" },
        h("p", { className: "kicker neutral", text: `${category} · ${entries.length}` }),
        h("div", { className: "connectors" }, entries.map(connectorCard)))));
  }

  window.TrancheUI = { h, round1, plural, lower1, bandTag, tierTag, readinessTag, table, figure, readinessBar, connectorCards };
})();
