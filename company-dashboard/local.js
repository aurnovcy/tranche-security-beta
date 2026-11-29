// Local file view: renders the data the risk engine wrote to data.js.
(function () {
  const root = document.getElementById("root");
  const data = window.TRANCHE_DATA;
  if (!data) {
    root.textContent = "No data loaded. Run: node risk-engine/src/assess.mjs";
    return;
  }
  window.TrancheDossier.mount(root, data, {
    sourceNote: `Generated ${new Date(data.generatedAt).toLocaleDateString()}. Fictional companies and vendors. Vulnerability IDs are placeholders, not CVEs.`,
  });
})();
