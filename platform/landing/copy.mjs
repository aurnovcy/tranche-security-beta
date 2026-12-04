// The human-written lines the landing page puts next to each product tab. Tab names themselves come from the product
// (see facts.mjs), so a renamed tab shows its new name and a removed tab drops off the page by itself.
// A new tab with no line here still appears, by name only, and the build prints a reminder to write its line.

export const TAB_NOTES = {
  brief: "The score against a target, pillar by pillar, and what caps it.",
  services: "Each service's outage tolerance, next to the restore tests that show whether it can be met.",
  runway: "Which systems already run without security updates, which lose them next, and the ways to buy time.",
  drill: "Pick an entry point and see which crown-jewel workloads an intruder could reach.",
  plan: "Every move with its exact score gain, its effort and an owner.",
  thirdparty: "Which suppliers the company depends on, and how sound each one is.",
  quantum: "Where each endpoint stands on the move to post-quantum encryption.",
  controls: "Perimeter, segmentation, isolation of recovery systems and end-of-support platforms.",
  connectors: "Setup guides for the tools a company already runs.",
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
  "view:dossier": "companies",
  "view:quantum": "quantum",
  "view:add": "not marketed",
  // Lewis's fund dashboard at /fund/ (pe-dashboard/src/App.tsx)
  "fundview:overview": "funds",
  "fundview:breach": "funds",
  "fundview:deadlines": "funds",
  "fundview:plan": "funds",
  "fundview:ic": "funds",
};
