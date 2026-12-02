# PE dashboard (Lewis's piece)

The PE owner's view of cyber risk across all portfolio companies. Read `../CLAUDE.md` first.

## Layout
- `src/types.ts`: data types. They mirror `../docs/data-contract.md`, so change the doc first.
- `src/data/mockPortfolio.json`: fictional mock data (8 portcos), used until the risk engine is ready
- `src/lib/crossPortfolio.ts`: cross-portfolio analysis (vendor concentration, shared vulnerabilities).
  This is the core of what makes the PE view different, so keep the logic here and out of components.
- `src/components/`: UI panels. Plain React and CSS, no chart library yet.
- `src/lib/crossPortfolio.test.ts`: Vitest unit tests, plus a check that the mock data matches the contract.

## Built
- Sector filter: chips under the header re-scope every panel. Always shows sector vs. whole portfolio
  (never sector alone), keeps cross-sector shared CVEs visible, and drops % / flags when a sector has <3 portcos.

- Company dossier: click a company in the table to open `src/components/CompanyDetail.tsx`. Top half is relative
  (rank, gap to portfolio and sector average, vendors and vulnerabilities shared with sibling portcos, via
  `companyContext` in crossPortfolio.ts); bottom half is the company detail (ranked fixes, suppliers, TLS endpoints
  when the risk engine is the source).

## Ideas backlog (not built yet)
- Filter by fund (blocked: contract has one `fund` per file, not per company)
- Click a vendor to see which portcos depend on it and how critical it is for each (the company dossier covers the reverse: vendors a portco shares)
- Risk score trend over time (needs history in the data contract)
- "What if this vendor is breached?" view showing which portcos and how much EV is exposed
- Exportable one-page summary for the investment committee

## Risk engine data (added Dec 2026)
- `src/engine/assessmentTypes.ts`: the engine's v0.2 `CompanyAssessment` shape (proposal in the contract doc). Not the contract.
- `src/data/engineAssessments.ts`: loads `../risk-engine/out/*/assessment.json` with a Vite glob. Refresh with `node risk-engine/src/assess.mjs` from the repo root.
- `src/lib/fromAssessments.ts`: adapts v0.2 into the v0.1 `Portfolio` so every existing panel works unchanged. Mapping table lives in `docs/data-contract.md`.
- `src/lib/engineView.ts`: v0.2-only cross-portfolio signals (shared components, fleet readiness).
- The app has a data-source toggle (risk engine vs. mock). Engine is the default when assessments exist.
