# PE dashboard (Lewis's piece)

The PE owner's view of cyber resilience across all portfolio companies. Read `../CLAUDE.md` first.

The project moved from cyber risk to cyber resilience in Dec 2026. Resilience (0 to 100, higher is better) leads every view.
The older risk score (0 to 100, higher is riskier) stays as evidence one level down.

## Layout
- `src/types.ts`: data types. They mirror `../docs/data-contract.md`, so change the doc first.
- `src/data/mockPortfolio.json`: fictional mock data (8 portcos). It has a risk score only, so the mock source shows the risk view.
- `src/lib/crossPortfolio.ts`: cross-portfolio analysis on the v0.1 contract (vendor concentration, shared vulnerabilities).
- `src/lib/resilienceView.ts`: the portfolio resilience rollup (fund score, pillar averages, deadlines, programs).
  This and `crossPortfolio.ts` are the core of what makes the PE view different, so keep the logic here and out of components.
- `src/components/`: UI panels. Plain React and CSS, no chart library.
- `src/lib/*.test.ts`: Vitest unit tests, plus checks that the mock data and the engine output match the contract.

## Views (URL hash routes, so back and share links work)
- **Overview** (`#/`): fund resilience KPIs, a portco-by-pillar table (sortable, least resilient first) with a callout for
  portcos that score low on risk but below target on resilience, then third-party concentration, shared vulnerabilities,
  shared components, and Quantum Safe.
- **Breach scenarios** (`#/breach`, `#/breach/entry`): pick a third party and see which portcos are reached, how far an
  intruder spreads, and whether recovery survives; or see each portco's worst internet-facing entry point from the
  engine's breach drill. Logic is in `src/lib/breachView.ts`. The dashboard joins engine results and simulates nothing.
- **Deadlines** (`#/deadlines`): every dated cliff across the fund on one calendar. The same platform leaving support at
  several portcos is marked "One program".
- **Fund plan** (`#/plan`): where three moves take each portco, the programs that repeat across portcos, and every move
  ranked by gain per effort.
- **IC one-pager** (`#/ic`): one printed page. Leads with resilience when the engine supplies it.
- **Company dossier** (`#/company/<id>`): `CompanyDetail.tsx` plus `ResilienceBrief.tsx`. Pillars, plan, runway, and targets,
  each naming the sibling portcos that share a move or a deadline. The risk evidence sits below.
- The sector filter re-scopes every view. It always shows sector vs. whole portfolio (never sector alone), keeps
  cross-sector shared items visible, and drops % / flags when a sector has <3 portcos.

## Risk engine data
- `src/engine/assessmentTypes.ts`: the engine's `CompanyAssessment` shape (v0.2, with the v0.3 and v0.4 fields the dashboard reads). Not the contract.
- `src/data/engineAssessments.ts`: loads `../risk-engine/out/*/assessment.json` with a Vite glob. Refresh with `node risk-engine/src/assess.mjs` from the repo root.
- `src/lib/fromAssessments.ts`: adapts v0.2 into the v0.1 `Portfolio` so the risk panels work unchanged. Mapping table lives in `docs/data-contract.md`.
- `src/lib/engineView.ts`: v0.2-only cross-portfolio signals (shared components, fleet readiness).
- The rollup rules are written up in `docs/data-contract.md`, "Proposal v0.5 addendum". Breach rules are in the v0.6 addendum.
- The app has a data-source toggle (risk engine vs. mock). Engine is the default when assessments exist.

## Ideas backlog (not built yet)
- Filter by fund (blocked: contract has one `fund` per file, not per company)
- Click a vendor to see which portcos depend on it and how critical it is for each
- Resilience trend over time (needs history in the data contract)
- Weight the fund average by enterprise value (needs a weight per company in the contract)
