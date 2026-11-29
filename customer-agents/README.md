# Customer agents

Runs the refresh for customer companies on a schedule and raises third-party (TPRM) alerts.

## Files
- `refresh.mjs`: rebuilds SBOMs, CBOMs, and scores from the inputs, writes `changes.json` and `alerts.json`, and updates the company dashboard.
- `tprm.mjs`: builds alerts from the vendor network. Alerts fire when a company that depends on a vendor is rated high or critical, or when a component that vendor supplies has a critical vulnerability at a linked company.
- `fixtures/tprm-network.json`: example vendor network with fictional companies (`pc-001`, `pc-002`).
- `agents/dependency-refresher.md`: a Claude Code subagent that runs the refresh and reports the changes in plain English. It contains the scheduling commands.
- `out/`: generated `changes.json` and `alerts.json`.

## Run it
From the repo root:
```
node customer-agents/refresh.mjs
```
Optional arguments: an inputs folder, an ISO timestamp for "now", and a TPRM network file.

## Schedule it
The scheduling commands are in `agents/dependency-refresher.md`. The refresh is plain Node with no network calls, so it runs the same on any machine that has Node.

## Not built yet
- Live connectors. The inputs are files today. ServiceNow (ITSM), GitHub (code), and Azure, AWS, and GCP (infrastructure) need a connector that writes `package-lock.json` and `tls-scan.json` into the inputs folder, plus credentials. The next milestone is a connector interface, with fixture adapters for tests.
- Real vulnerability feeds. Fixtures use placeholder IDs (`FIX-0001`), not real CVEs.
- Alert delivery. Alerts are written to `alerts.json`. Email, Slack, or ServiceNow tickets are a follow-up.
