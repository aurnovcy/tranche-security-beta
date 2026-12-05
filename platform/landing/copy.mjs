// The human-written lines the landing page puts next to each product tab (one short line each, for the For companies
// panel; evidence tabs are listed by name only). Tab names themselves come from the product
// (see facts.mjs), so a renamed tab shows its new name and a removed tab drops off the page by itself.
// A new tab with no line here still appears, by name only, and the build prints a reminder to write its line.

export const TAB_NOTES = {
  brief: "Your resilience score against target, and the biggest gap.",
  services: "How long each service can be down, checked against your restore tests.",
  runway: "Which systems lose security updates, and when.",
  drill: "What an attacker could reach from a given entry point.",
  plan: "Every fix with its score impact, effort and owner.",
  thirdparty: "Your critical suppliers, and how resilient each one is.",
  quantum: "Where each endpoint stands on the path to post-quantum cryptography.",
  controls: "Perimeter, segmentation, recovery-system isolation and end-of-support platforms.",
  connectors: "Setup guides for the tools you already run.",
};

// The landing page's positioning line (the kicker above the headline). Hand-written on purpose: positioning is a
// judgment for June and the team, not something to read out of the app's code. The headline is in the template.
export const POSITIONING = "Cyber resilience for private equity portfolios";

// Drift check (drift.mjs): every view the live site shows, and where the landing page covers it. A value is the id of
// a section in landing.template.html, or "not marketed". A view with no entry here, or an entry for a view that no
// longer exists, is named by the drift check, so nothing reaches the live site without a decision about the page.
// Company dossier tabs are covered by TAB_NOTES above.
export const COVERAGE = {
  // Signed-in app views (design/names.js)
  "view:start": "access",
  "view:portfolio": "funds",
  "view:fund": "funds",
  "view:dossier": "company-view",
  "view:quantum": "quantum",
  "view:add": "not marketed",
  // Lewis's fund dashboard at /fund/ (pe-dashboard/src/App.tsx)
  "fundview:overview": "top",
  "fundview:breach": "funds",
  "fundview:deadlines": "deadlines",
  "fundview:plan": "fund-plan",
  "fundview:ic": "ic-page",
};
