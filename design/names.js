// The names the product shows for its views and tabs, in one place. The app (platform/public/app.js and
// company-dashboard/dossier.js) and the public landing page (platform/landing/facts.mjs) both read this file, so a
// rename here shows up in the app and on the landing page together, and the app's code can be refactored freely
// without breaking the landing page. A classic script (sets window.TrancheNames); Node can import it too.
(function (root) {
  root.TrancheNames = {
    // Top-level views in the signed-in app. "fund" opens Lewis's fund dashboard (pe-dashboard) at /fund/.
    views: {
      start: "Get started",
      portfolio: "Portfolio",
      fund: "Fund resilience",
      dossier: "Cyber Resiliency",
      quantum: "Quantum Readiness",
      add: "Add a company",
    },
    // Tabs inside a company dossier, in order. Tabs from evidenceFrom on are grouped under "Evidence".
    companyTabs: [
      ["brief", "Resilience brief"], ["services", "Services"], ["runway", "Runway"], ["drill", "Breach drill"], ["plan", "Plan and targets"],
      ["thirdparty", "Third Party Risk"], ["quantum", "Quantum Safe"], ["controls", "Compensating Controls"], ["connectors", "Connectors"],
    ],
    evidenceFrom: "thirdparty",
  };
})(globalThis);
