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

## Ideas backlog (not built yet)
- Filter by fund (blocked: contract has one `fund` per file, not per company)
- Click a vendor to see which portcos depend on it and how critical it is for each
- Risk score trend over time (needs history in the data contract)
- "What if this vendor is breached?" view showing which portcos and how much EV is exposed
- Exportable one-page summary for the investment committee
