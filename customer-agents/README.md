# Customer agents

Connects customer data sources, refreshes third-party risk and Quantum Safe status on a schedule, and raises supplier (TPRM) alerts. Agents draft plans. They never change production systems.

## Connect a data source
The connector catalog is in `connectors/registry.mjs`. The dashboard's **Connectors** tab shows the same catalog, with setup steps for each source.

| Source | Category | Status |
|---|---|---|
| GitHub | Code | Code path ready. Tested with a stubbed API response. Not yet run against a live organization. |
| ServiceNow | ITSM | Planned. Setup guide only. |
| AWS, Azure, Google Cloud | Infrastructure | Planned. Setup guides only. |

GitHub connector, from the repo root:
```
GITHUB_TOKEN=<token> node customer-agents/connectors/github.mjs <owner>/<repo> risk-engine/fixtures/<company-id>
```
On Windows PowerShell, set the token first with `$env:GITHUB_TOKEN = "<token>"`. The command writes `sbom.json` into the company folder. The risk engine then uses that file instead of a lockfile.

## Self-serve agent

`node customer-agents/tranche-agent.mjs <aws|azure|gcp|servicenow> --url <workspace> [--dry-run]` reads your provider with its own CLI (aws, az, gcloud) or the ServiceNow table API using read-only calls, probes internet-facing hosts for the live TLS handshake, and posts the mapped inventory with `TRANCHE_TOKEN`. Create the token in the workspace's Get started page. The adapters are tested against stubbed responses, not live accounts.

## Files
- `refresh.mjs`: rebuilds SBOMs, CBOMs, and scores from the inputs. Writes `changes.json`, `alerts.json`, and `resilience-plan.md`, and updates the company dashboard.
- `tprm.mjs`: builds supplier alerts. Four kinds: a linked company rated high or critical, a critical vulnerability in a supplier's component, a supplier needing action (no fix path or end-of-life), and an open vendor incident.
- `connectors/registry.mjs`: connector catalog, including setup steps and secret names. Never secret values.
- `connectors/github.mjs`: GitHub dependency-graph connector.
- `fixtures/tprm-network.json`: example supplier network, with fictional companies (`pc-001`, `pc-002`).
- `fixtures/vendor-status.json`: example vendor incident feed.
- `agents/dependency-refresher.md`: a Claude Code subagent that runs the refresh and explains the results. It contains the scheduling commands.
- `out/`: generated output.

## Run it
From the repo root:
```
node customer-agents/refresh.mjs
```
Optional arguments: an inputs folder, an ISO timestamp for "now", and a TPRM network file.

## Schedule it
The scheduling commands are in `agents/dependency-refresher.md`. The refresh is plain Node with no network calls, so it runs the same on any machine that has Node.

## What agents may and may not do
- They may read inputs, rescore, write reports, and raise alerts.
- They may draft a resilience plan in `out/resilience-plan.md`.
- They may not change a supplier, a configuration, or a certificate. Any change needs the owning team's approval.

## Not built yet
- Live connectors for ServiceNow, AWS, Azure, and Google Cloud. Each one needs its adapter and credentials.
- Real vulnerability feeds. Fixtures use placeholder IDs (`FIX-0001`), not real CVEs.
- Live status feeds. The vendor status file is an example. A real version would read each vendor's status page API.
- Alert delivery. Alerts are written to `alerts.json`. Email, Slack, and ServiceNow tickets are a follow-up.
