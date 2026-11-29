# Tranche Security (beta) — HBS LTV final project

## What we're building
A tool that monitors cybersecurity risk across a private equity (PE) firm's portfolio companies ("portcos").
It has three pieces:

| Folder | Piece | Owner |
|---|---|---|
| `risk-engine/` | The algorithm that finds risks for each portco and outputs findings | Teammate |
| `company-dashboard/` | A dashboard for one portco's management team | Teammate |
| `pe-dashboard/` | A dashboard for the PE owner: the whole portfolio plus **cross-portfolio** risk | **Lewis** |

What makes the PE dashboard different: the PE owner cares about risk that only shows up across companies.
For example, "80% of portcos depend on one service provider," a vulnerability shared by several portcos,
or the portfolio's exposure grouped by fund or sector.

## Rules for Claude Code in this repo
- Lewis works only in `pe-dashboard/`. Don't edit `risk-engine/` or `company-dashboard/` unless he asks.
- All three pieces share the data format in `docs/data-contract.md`.
  - The PE dashboard reads that format and nothing else.
  - If a change to the format is needed, propose it in the contract doc first. Don't quietly change the types.
- Until the risk engine is ready, the dashboard uses mock data in `pe-dashboard/src/data/mockPortfolio.json`.
  Keep the mock data valid against the contract.
- Use fictional company and vendor names in mock data. Never use real portco data.
- Keep it simple. This is a class prototype, not production software.

## Commands (run inside `pe-dashboard/`)
- `npm install`: install dependencies (first time only)
- `npm run dev`: start the dashboard at http://localhost:5173
- `npm run test`: run unit tests for `src/lib/` (Vitest)
- `npm run build`: type-check and build (run before committing)
