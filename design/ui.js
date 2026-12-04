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
  function quantumTag(status) {
    if (status === "protected") return h("span", { className: "tag tag-clear" }, "Hybrid ML-KEM");
    if (status === "exposed") return h("span", { className: "tag tag-material" }, "Exposed");
    if (status === "blocked") return h("span", { className: "tag tag-monitored" }, "Needs TLS 1.3");
    return h("span", { className: "tag tag-monitored" }, "Classical");
  }
  function severityTag(sev) {
    const cls = sev === "critical" || sev === "high" ? "tag-material" : sev === "medium" ? "tag-monitored" : "tag-clear";
    return h("span", { className: `tag ${cls}` }, sev);
  }
  function lifecycleTag(status) {
    if (status === "unsupported") return h("span", { className: "tag tag-material" }, "Out of support");
    if (status === "ending-soon") return h("span", { className: "tag tag-material" }, "Ending soon");
    if (status === "esu") return h("span", { className: "tag tag-monitored" }, "Extended updates");
    if (status === "unknown") return h("span", { className: "tag tag-clear" }, "Date not recorded");
    return h("span", { className: "tag tag-clear" }, "Supported");
  }
  function isolationTag(iso) {
    if (iso === "air-gapped") return h("span", { className: "tag tag-clear" }, "Air-gapped");
    if (iso === "logically-isolated") return h("span", { className: "tag tag-monitored" }, "Logically isolated");
    return h("span", { className: "tag tag-material" }, "Connected");
  }
  /** "2027-01-12" to "January 12, 2027". UTC, so the day does not shift with the viewer's time zone. */
  function longDate(iso) {
    if (!iso) return "Not recorded";
    return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  }
  const isoYear = (iso) => {
    const d = new Date(iso);
    return d.getUTCFullYear() + (d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / (365.25 * 86_400_000);
  };

  /**
   * Generic stacked bar with a legend. parts = [{ label, n, color }], color is a CSS variable name.
   * Zero-count parts stay in the legend so the categories read the same across companies.
   */
  function stackBar(parts, ariaLabel) {
    const total = parts.reduce((t, p) => t + p.n, 0) || 1;
    return [
      h("div", { className: "stack", role: "img", "aria-label": ariaLabel ?? parts.map((p) => `${p.n} ${p.label}`).join(", ") },
        parts.filter((p) => p.n).map((p) => h("span", { style: `width: ${(100 * p.n) / total}%; background: var(${p.color})` }))),
      h("div", { className: "legend" }, parts.map((p) => h("span", null, h("i", { style: `background: var(${p.color})` }), `${p.label} ${p.n}`))),
    ];
  }

  /**
   * Calendar timeline. Each row is a track with segments placed by year; marks are vertical rules shared by
   * every track (today, a deadline). Values are decimal years, for example 2030.0 is the start of 2030.
   *   timeline({ from, to, rows: [{ label, sub, segments: [{ from, to, color, text }], value }], marks: [{ at, label, color }] })
   */
  function timeline({ from, to, rows, marks = [], ariaLabel }) {
    const span = to - from;
    const pct = (y) => Math.max(0, Math.min(100, (100 * (y - from)) / span));
    const ticks = [];
    for (let y = Math.ceil(from); y <= Math.floor(to); y++) ticks.push(y);
    const step = ticks.length > 14 ? 4 : ticks.length > 8 ? 2 : 1;
    const markLines = () => marks.map((m) => h("span", { className: "tl-mark", style: `left: ${pct(m.at)}%; border-color: var(${m.color ?? "--color-ink"})`, title: m.label }));
    return h("div", { className: "timeline", role: "img", "aria-label": ariaLabel ?? "Timeline" },
      h("div", { className: "tl-row tl-axis", "aria-hidden": "true" },
        h("div", { className: "tl-label" }),
        h("div", { className: "tl-track" },
          ticks.filter((y) => (y - ticks[0]) % step === 0).map((y) => h("span", { className: "tl-tick", style: `left: ${pct(y)}%`, text: String(y) })),
          markLines()),
        h("div", { className: "tl-value" })),
      rows.map((r) => h("div", { className: "tl-row" },
        h("div", { className: "tl-label" }, h("span", { text: r.label }), r.sub ? h("span", { className: "tl-sub", text: r.sub }) : null),
        h("div", { className: "tl-track" },
          r.segments.map((g) => {
            const left = pct(g.from);
            const width = Math.max(0.6, pct(g.to) - left);
            return h("span", { className: `tl-seg${g.to > to ? " tl-more" : ""}`, style: `left: ${left}%; width: ${width}%; background: var(${g.color})`, title: g.text ?? "" });
          }),
          markLines()),
        h("div", { className: "tl-value" }, r.value ?? ""))),
      marks.length
        ? h("div", { className: "legend" }, marks.map((m) => h("span", null, h("i", { className: "tl-key", style: `border-color: var(${m.color ?? "--color-ink"})` }), m.label)))
        : null);
  }

  /** One horizontal bar with a label and a value. pct is 0 to 100. */
  function barRow(label, pct, value, cls = "") {
    return h("div", { className: "bar-row" },
      h("div", { className: "bar-label" }, label),
      h("div", { className: "bar-track" }, h("div", { className: `bar-fill${cls ? ` ${cls}` : ""}`, style: `width: ${Math.max(0, Math.min(100, pct))}%` })),
      h("div", { className: "bar-value" }, value));
  }

  function connectorCard(k) {
    const statusTag = k.status === "code-ready"
      ? h("span", { className: "tag tag-monitored", text: "Code path ready" })
      : h("span", { className: "tag tag-clear", text: "Planned" });
    return h("article", { className: "connector" },
      h("h3", { text: k.name }),
      h("p", { className: "small" }, statusTag),
      h("p", { className: "small muted", style: "margin-top: 8px" }, "Provides: ", k.provides.join("; ")),
      k.feeds && k.feeds.length ? h("p", { className: "small muted", style: "margin-top: 4px" }, "Feeds: ", k.feeds.join(", ")) : null,
      k.tiedTo && k.tiedTo.length ? h("p", { className: "small muted", style: "margin-top: 4px" }, "Tied to: ", k.tiedTo.join(", ")) : null,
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

  window.TrancheUI = {
    h, round1, plural, lower1, bandTag, tierTag, readinessTag, quantumTag, severityTag, lifecycleTag, isolationTag,
    longDate, isoYear, table, figure, readinessBar, stackBar, timeline, barRow, connectorCards,
  };
})();
