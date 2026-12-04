# Data contract (draft v0.1)

This is the format the risk engine outputs and both dashboards read. Agree on it as a team before anyone
builds much. The draft below is a starting point, so change field names freely, but change them here first.

The TypeScript version lives in `pe-dashboard/src/types.ts`.

## Top level: `Portfolio`
```json
{
  "fund": "Fund III",
  "generatedAt": "2026-11-29T00:00:00Z",
  "companies": [ PortfolioCompany, ... ]
}
```

## `PortfolioCompany`
| Field | Type | Notes |
|---|---|---|
| `id` | string | Stable ID, e.g. `"pc-001"` |
| `name` | string | |
| `sector` | string | e.g. `"Healthcare"` |
| `riskScore` | number 0–100 | Higher = riskier. The risk engine decides how to calculate it |
| `vendors` | `Vendor[]` | Third-party services the company depends on |
| `findings` | `Finding[]` | Risks the engine identified |

## `Vendor`
| Field | Type | Notes |
|---|---|---|
| `name` | string | Use one consistent spelling across companies. Cross-portfolio matching depends on it |
| `category` | string | e.g. `"Cloud"`, `"Identity"`, `"Payroll"`, `"MSP"` |
| `critical` | boolean | Would an outage or breach at this vendor stop the business? |

## `Finding`
| Field | Type | Notes |
|---|---|---|
| `id` | string | |
| `title` | string | |
| `severity` | `"critical" \| "high" \| "medium" \| "low"` | |
| `category` | string | e.g. `"Patching"`, `"Access control"`, `"Third party"` |
| `cve` | string, optional | Lets the PE dashboard spot the same vulnerability across portcos |

## Open questions for the team
- How does the risk engine calculate `riskScore`?
- Do we need history (scores over time) for trend charts?
- How do we standardize vendor names (e.g. "MSFT 365" vs "Microsoft 365")? The engine or the dashboard?

---

# Proposal v0.2: SBOM, CBOM, and per-company assessment

**Status: proposed, not yet agreed.** `pe-dashboard/src/types.ts` is unchanged. The customer view uses these
shapes from `risk-engine/src/assess.mjs` and writes them to `risk-engine/out/<companyId>/`.

## `Sbom` (software bill of materials)
Written by the risk engine from a lockfile. Today the only input is `package-lock.json`.
```json
{ "components": [
  { "name": "lodash", "version": "4.17.20", "purl": "pkg:npm/lodash@4.17.20",
    "supplier": "OpenJS Foundation", "exposure": "internet", "license": "MIT" }
] }
```
| Field | Type | Notes |
|---|---|---|
| `purl` | string | Package URL. Stable join key across companies and vulnerability feeds. Scoped npm names encode `@` as `%40` |
| `supplier` | string or null | Null scores as a small penalty until someone confirms it |
| `exposure` | `"internet"` or `"internal"` | Internet-facing components count double in the score |

## `Cbom` (cryptographic bill of materials)
Written by the risk engine from a TLS scan. Each endpoint becomes one or more assets.
```json
{ "cryptoAssets": [
  { "kind": "certificate", "algorithm": "RSA", "keyBits": 1024, "expiresAt": "2026-12-10T00:00:00Z",
    "location": "api.example.com", "exposure": "internet" }
] }
```
| Field | Type | Notes |
|---|---|---|
| `kind` | `"protocol"`, `"certificate"`, or `"cipher"` | |
| `algorithm` | string | e.g. `"TLS"`, `"RSA"`, `"ECDSA"`, `"3DES"` |
| `version` | string, optional | Protocol version, for `kind: "protocol"` |
| `keyBits` | number, optional | Certificate key size |
| `expiresAt` | ISO date, optional | Certificate expiry |

## `CompanyAssessment`
```json
{ "companyId": "pc-001", "name": "Acme Health", "sector": "Healthcare", "generatedAt": "...",
  "scores": { "software": 42.1, "crypto": 60.3, "overall": 51, "band": "high" },
  "actions": [ { "id": "sw-vuln:pkg:npm/axios@0.21.1", "area": "software", "title": "...",
                 "action": "Upgrade axios to 0.21.4", "effort": "low",
                 "scoreReduction": 12.4, "priority": 12.4 } ],
  "vulnerablePurls": [ "pkg:npm/axios@0.21.1" ] }
```
- `band` is `low` (<25), `moderate` (<50), `high` (<75), or `critical` (75+).
- `overall` = 0.55 × software + 0.45 × crypto, rounded. Both domain scores use a saturating curve, `100 × (1 − e^(−raw/50))`.
- `scoreReduction` is the exact drop in `overall` if that action is completed. `priority` = `scoreReduction` ÷ effort (low 1, medium 2, high 3).

## Open questions for proposal v0.2
- Are the scoring weights (0.55 / 0.45) and point values right? They are a starting point for the team to debate.
- Should the risk engine also emit CycloneDX, for interop with other tools? The first version uses a simpler JSON.
- Where does the third-party (TPRM) vendor network live? The prototype uses `customer-agents/fixtures/tprm-network.json`.
- Vulnerability feed: fixtures use placeholder IDs (`FIX-0001`), not real CVEs. Which live feed do we use?

## Proposal v0.2 addendum: readiness, supplier options, connectors

**Status: proposed.** These fields are added to `CompanyAssessment`. They are computed by the risk engine and do not change the portfolio-level types.

### `CompanyAssessment.crypto` (CBOM readiness)
```json
{ "endpointCount": 3, "ready": 0, "partial": 1, "remediate": 2, "readyPct": 0, "pqcPlanned": 3,
  "endpoints": [ { "location": "api.example.com", "exposure": "internet", "tls": "1.0",
    "key": { "algorithm": "RSA", "bits": 1024, "expiresAt": "2026-12-10T00:00:00Z" },
    "ciphers": ["3DES"], "readiness": "remediate", "steps": ["Disable TLS 1.0 and require TLS 1.2 or higher"] } ] }
```
- Endpoint readiness is the worst of its checks: `remediate` (TLS 1.0/1.1, RSA under 2048, broken cipher, expired certificate), `partial` (TLS 1.2 only, RSA 2048 to 3071, CBC cipher, certificate expiring within 30 days), or `ready`.
- `pqcPlanned` counts endpoints with quantum-vulnerable keys (RSA, ECDSA, ECDH, DH). Internet-facing ones get a step to plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203).

### `CompanyAssessment.vendors` (SBOM supplier resilience)
```json
[ { "vendor": "OpenJS Foundation", "components": ["express@4.17.1"], "criticalComponents": 0,
    "tier": "watch",
    "options": [ { "kind": "internet-facing", "text": "..." }, { "kind": "pin", "text": "..." } ] } ]
```
- `tier`: `act` (a dependency has no fix path or is end-of-life), `watch` (a critical vulnerability has a fix), or `stable`.
- `options[].kind` is one of `no-fix-path`, `end-of-life`, `internet-facing`, `pin`. Options are recommendations, and the owning team decides.

### `CompanyAssessment.dependencies`
`{ total, clean, fixable, noFixPath, eol, readyPct }`. `clean` means no open vulnerability and not end-of-life. `readyPct` counts only clean dependencies.

### Connector catalog (`customer-agents/connectors/registry.mjs`)
Each connector has `id`, `name`, `category` (`Code`, `ITSM`, `Infrastructure`, `Security scanners`, `Identity`, or `Certificates`), `status` (`code-ready` or `planned`), `provides`, `secrets` (names only), `setup` (ordered steps), and `notes`. Secret values never appear in the repo.

### Vendor status and alerts
`customer-agents/fixtures/vendor-status.json` holds each vendor's incidents. In production, a connector would read these from the vendor's status page API. TPRM alerts now include `vendor-incident` and `vendor-needs-action`.

### Platform additions (proposed)
- **`portfolioView`** (`risk-engine/src/portfolio.mjs`): computed from `CompanyAssessment[]`. Returns `companyCount`, `averageOverall`, `materialCount`, `suppliers[]` (vendor, share, companies, needsAction), `sharedComponents[]` (component, vendor, companies, critical), `crypto` and `dependencies` fleet totals, and a `ledger[]` sorted by overall risk.
- **Workspace storage** (platform): per company, `{ meta, sbom, cbom, vulns, updatedAt }`. The assessment is recomputed on each read, so certificate expiry stays current. `meta` holds `name`, `sector`, `internetFacing[]`, and `suppliers{}`.
- **Scoring change:** components with no recorded supplier now produce one grouped action, capped at 25 raw points in total, so a large lockfile with no supplier data cannot saturate the score.
- **Lockfile parsing:** workspace folders, linked packages, and entries without a version are skipped, because they are the customer's own code.


## PE dashboard adapter (proposed, v0.2 to v0.1)

**Status: proposed.** `pe-dashboard/src/types.ts` stays on v0.1. The PE dashboard reads `risk-engine/out/*/assessment.json`
(`CompanyAssessment`) and adapts each one into a `PortfolioCompany` in `pe-dashboard/src/lib/fromAssessments.ts`, so the
cross-portfolio analysis keeps one input shape.

| v0.1 field | From `CompanyAssessment` |
|---|---|
| `id`, `name`, `sector` | `companyId`, `name`, `sector` |
| `riskScore` | `scores.overall`, rounded and clamped to 0–100 |
| `vendors[]` | `vendors[]` minus `"Unknown supplier"`. `category` is `"Software supplier"`. `critical` = `tier === "act"` or `criticalComponents > 0` |
| `findings[]` | one per `actions[]` entry. `id` = `companyId:action.id`. `category` = `"Software supply chain"` or `"Cryptography"` |
| `findings[].severity` | by action id prefix: `cr-expired` critical; `sw-vuln`, `sw-eol`, `cr-broken`, `cr-tls`, `cr-weak-key` high; `cr-expiring` medium; `sw-supplier`, `cr-pqc` low. A `sw-vuln` whose purl is in `vulnerablePurls` is critical |
| `findings[].cve` | the purl for `sw-vuln` actions only (`pkg:npm/axios@0.21.1`), so "shared vulnerabilities" joins on package version. Empty for `sw-supplier`, `sw-eol`, and crypto actions |
| `fund`, `generatedAt` | fund name is a dashboard constant for now; `generatedAt` is the latest across assessments |

Two cross-portfolio signals need v0.2 data directly and are computed in `pe-dashboard/src/lib/engineView.ts`:
shared components (same `name@version` at 2+ portcos) and fleet readiness (summed `crypto` and `dependencies` counts).
These match `risk-engine/src/portfolio.mjs`.

Open questions for the adapter:
- Should `Finding.cve` be renamed to a neutral `key` (CVE or purl) in v0.3, instead of overloading it?
- Should `Portfolio` carry a `fund` per company so the dashboard can filter by fund?
- Severity thresholds above are a first pass. Should the engine emit severity itself so all three pieces agree?


## Proposal v0.3 addendum: Quantum Safe, Third Party Risk, Compensating Controls
Proposed in this pull request. Existing fields do not change. Everything below is added.

### Renamed views (no field changes)
- "Crypto readiness" is now **Quantum Safe**. `CompanyAssessment.crypto` keeps its shape and still feeds the TLS and certificate hygiene section.
- "Dependencies" is now **Third Party Risk**. `dependencies` and `vendors` keep their shape.

### `CompanyAssessment.quantum` (new)
`asOf`, `asOfYear`, `planningYear` (2030), `endpointCount`, `protected` (hybrid ML-KEM), `exposed`, `blocked` (needs TLS 1.3 first), `classical` (inside the margin), `harvestNowDecryptLater` (endpoints whose data must stay confidential past the planning year), `safePct`, `keyExchangeMix[]`, `signatureMix[]`, `waves[]` (`wave`, `label`, `window`, `count`, `endpoints[]`), `phases[]`, `milestones[]`, and `endpoints[]` (location, key exchange, TLS version, data shelf life, status, wave, next steps).

### `CompanyAssessment.controls` (new, null when no inventory was supplied)
`exposureScore` (0 to 100, higher is more exposed), `band`, `perimeter` (`score`, `services[]` with `severity`, `points`, `action`; WAF coverage), `segmentation` (`score`, `coveragePct`, `workloads`, `segmented`, `flatCount`), `isolation` (`score`, `required`, `airGapped`, `logical`, `connected`), `environments[]`, `legacy` (`score`, `assets[]` with `label`, `count`, `endOfSupport`, `esuThrough`, `status` of `supported`, `ending-soon`, `esu`, or `unsupported`), and `findings[]`. These scores do not change `scores.overall`.

### New inputs
- `controls.json` (optional): `perimeter.services[]` (`host`, `port`, `service`, `product`, `mfa`, `behindWaf`), `perimeter.wafCoverage` (`covered`, `total`), `environments[]` (`name`, `criticality`, `workloads`, `segmented`, `flat`, `isolation`, `isolationRequired`), `infrastructure[]` (`product`, `version`, `count`, `environment`, `internetFacing`, `esuEnrolled`, `endOfSupport`).
- `tls-scan.json` endpoints gain optional `keyExchange`, `system`, `dataShelfLifeYears`, and `terminator`.
- The CBOM gains `key-exchange` assets, and `protocol` assets can carry `system`, `dataShelfLifeYears`, and `terminator`.
- The platform workspace `coverage` gains `controls` (boolean). `PUT /api/companies/:id` accepts a `controls` body.

### Portfolio view (new fields)
`quantum` (endpoint totals across the fund), `controls[]` (per-company exposure, perimeter, segmentation, isolation, legacy, and top finding), and `sharedLegacy[]` (platforms past or near end of support that several portcos run, such as Windows Server 2016 on January 12, 2027).

### Connector catalog
41 entries in 15 categories. New categories: Endpoint security, Network security, Exposure management, Zero trust and SSE, Micro-segmentation, Virtualization and platforms, Third-party risk ratings, Machine identity, and Backup and recovery.

### Demo accounts
The company demo (`info@contoso.com`) holds one company, `co-contoso`, and no portfolio. The PE demo holds `pc-001` to `pc-004`. Neither account can open the other's companies.


## Proposal v0.4 addendum: resilience
Proposed in this pull request. Existing fields do not change. The PE dashboard does not read these fields yet. A portfolio rollup is future work.

### `CompanyAssessment.resilience` (new)
`asOf`, `score` (0 to 100, higher is better, or null when no pillar has data), `target` (default 70), `band` (`meets`, `near`, `below`, `not-measured`), `gap`, `confidence` (`high`, `medium`, `low`) with `confidenceReasons[]`, `weakest`, `verdict` and `outlook` (sentences generated from the numbers), `formula`, `assumptions[]`, plus:
- `pillars` keyed `velocity`, `exposure`, `recoverability`, `durability`. Each has `score` (null when not measured), `measured` (false when estimated), `basis`, `headline`, `detail`, `weakest`.
- `plan` with `moves[]` (`id`, `pillar`, `text`, `short`, `buys`, `effort`, `owner`, `gain`, `priority`) and `projected` (score with the top three applied). `gain` is the exact change in `score` when that move alone is completed.
- `targets[]` (`id`, `label`, `status` of `met`, `not-met`, `not-measured`, `detail`).
- `runway[]` (`category`, `label`, `systems`, `status` of `unsafe-now`, `ending`, `extended`, `safe`, `detail`, `endsAt`, `bars[]`, `options[]` for migrate, extend, contain, retire).
- `services` (`list[]` with `tolerance`, per-pillar scores, `shortestRunway`; `unmapped[]`; `suggested[]`).
- `drill` (`assumed`, `connections[]`, `entries[]` with `hops[]`, `crownReached`, `crownTotal`, `cut`, `affected[]`, `recoveryHit[]`), or null without perimeter services and environments.

The score is a weighted geometric mean, `100 × Π (pillar ÷ 100)^weight`, equal weights over the measured pillars. A pillar with no data is left out and lowers `confidence`. It is never defaulted.

### New optional inputs
- `controls.json`: `services[]` (`name`, `toleranceHours`, `environments[]`, `hosts[]`, `platforms[]`), `connections[]` (`from`, `to`, `state` of `open` or `filtered`), `recoveryTests[]` (`environment` or `service`, `testedAt`, `restoreHours`, `toleranceHours`), `targets.score`, and `environment` on each `perimeter.services[]` entry.
- `vulns.json` entries may carry `detectedAt` and `resolvedAt` per vulnerability. With them Velocity is measured in days to fix. Without them it is estimated from dependency age.

### Demo date
The demo as-of date moves to December 3, 2026.


## Proposal v0.5 addendum: portfolio resilience rollup (PE dashboard)
Proposed in this pull request. No engine field changes. This records which v0.3 and v0.4 fields the PE dashboard now reads, and how it rolls them up, so the engine can change those fields only with notice.

### Fields the PE dashboard reads
- `CompanyAssessment.resilience`: `asOf`, `score`, `target`, `band`, `gap`, `confidence`, `confidenceReasons[]`, `weakest`, `verdict`, `outlook`, `pillars.*` (`score`, `measured`, `headline`, `detail`, `weakest`), `plan.moves[]` (`id`, `pillar`, `text`, `short`, `buys`, `effort`, `owner`, `gain`, `priority`), `plan.projected`, `targets[]`, `runway[]` (`id`, `category`, `label`, `systems`, `environment`, `status`, `detail`, `endsAt`), and `assumptions[]`.
- `CompanyAssessment.quantum`: `planningYear`, `endpointCount`, `protected`, `classical`, `blocked`, `exposed`, `harvestNowDecryptLater`, `safePct`.
- `CompanyAssessment.controls`: `exposureScore`, `segmentation.coveragePct`.
- All three are optional to the dashboard. Without `resilience` it falls back to the risk-score view.

### Rollup rules (in `pe-dashboard/src/lib/resilienceView.ts`)
- **Fund resilience** is the simple mean of the portcos' `score`, leaving out portcos with a null score. Pillar averages work the same way, per pillar.
- **Projected fund resilience** is the mean of each portco's `plan.projected` (its top three moves applied together).
- **Deadlines** group `runway[]` rows across portcos by `category` plus `label`. Days are counted from `resilience.asOf` to `endsAt`. A group at two or more portcos is a shared deadline.
- **Programs** group `plan.moves[]` across portcos. `platform:<label>`, `upgrade:<purl>`, and `successor:<purl>` join on the full `id`. `isolate:*`, `segment:*`, and `perimeter:*` join on the prefix before the colon, because the environment or host name differs by portco. `hybrid-kem`, `restore-test`, and `renew-certs` join on the `id`.
- A portco "looks safe" when `scores.band` is `low` or `moderate` and `resilience.band` is `below`.

### Open questions for the engine
- Should `portfolio.mjs` emit this rollup, so the platform's portfolio view and the PE dashboard show the same numbers?
- Move ids are the join key across portcos. Should the engine add an explicit `kind` field on each move, so the dashboard does not parse the `id`?
- Should the fund average be weighted (for example by enterprise value) once the contract carries a weight per company?


## Proposal v0.6 addendum: breach scenarios (PE dashboard)
Proposed in this pull request. No engine field changes. This records the extra v0.3 and v0.4 fields the PE dashboard's breach view reads.

### Fields the PE dashboard reads
- `resilience.drill`: `assumed`, `crownTotal`, and `entries[]` (`id`, `host`, `service`, `product`, `severity`, `hops[]` with `env`, `status`, `reachable`, `workloads`; `crownReached`, `crownTotal`, `crownPct`, `cut`, `recoveryHit[]`, `recoveryHeld[]`). The dashboard takes `entries[0]` as the worst entry point, so the engine's sort order matters.
- `resilience.pillars.exposure.blastRadiusPct` and `resilience.pillars.recoverability.connected[]` and `.untested`.
- `controls.environments[]`: `name`, `isolation`, `isolationRequired`.
- `vendors[]` and `vulnerablePurls[]` (already read since v0.2).

### Rules (in `pe-dashboard/src/lib/breachView.ts`)
- **Third party compromised**: a portco is reached when the supplier appears in its `vendors[]`. "Unknown supplier" is left out. The view assumes the compromised component gives an intruder a foothold inside the portco. The engine does not model where a package runs.
- **Outlook per portco**, first match wins: `Recovery at risk` when a recovery environment is on the production network; `Wide spread` when `blastRadiusPct` is 50 or more; `Recovery unproven` when no restore test is on record; otherwise `Contained`.
- **Entry point**: the fund total sums `crownReached` and `crownTotal` over each portco's worst entry.
- **Shared doors**: the same `service` facing the internet at two or more portcos. `HTTPS` and `HTTP` are left out because public web sites face the internet by design.

### Open question for the engine
- At Harbor Financial Services the drill holds the intruder in the corporate network (0% of crown-jewel workloads reached) although Core banking is flat and the backup vault is on the production network. Assumed connections run only outward from flat environments. Should a flat crown-jewel environment also be reachable from the corporate network when no flows are recorded?


## Proposal v0.5 addendum: Quantum Readiness
Proposed in this change. Existing fields do not change. The PE dashboard in `pe-dashboard/` does not read these fields.

### `CompanyAssessment.qri` (new)
The Quantum Readiness Index. `score` (0 to 100, higher is better, null when nothing is inventoried), `target` (75), `band` (`ready`, `progressing`, `exposed`, `not-measured`), `gap`, `confidence`, `verdict`, `formula`, and:
- `components[]`: `id`, `label`, `weight`, `score` (null when not measured), `measured`, `formula`, `detail`. The six are key establishment (30), harvest-now exposure (25), library readiness (15), authentication (10), crypto-agility (10), inventory completeness (10). The index is the weighted mean over the measured components.
- `endpoints` (totals by status), `waves[]`, `endpointRows[]`, `libraries` (`rows[]` with `role` of `implements` or `delegates` and `status` of `vulnerable`, `runtime`, `unaffected`, `pqc`), `inventory` (QBOM counts), `cisa[]` (checks with `status` and `evidence`).
- `guidance`: `moves[]` (`id`, `step`, `text`, `buys`, `effort`, `owner`, `gain`, `priority`), `trajectory[]` (index after each step), `projectedTop3`, `gapClosedByTop3`, `steps[]`. `gain` is the exact change in `score` when that move alone is completed.

### Quantum CBOM (new, generated, not stored)
`GET /api/companies/:id` returns `qbom`: a CycloneDX 1.6 document. Libraries come from the SBOM and carry `tranche:provenance = derived-from-sbom`. Algorithms, protocols, and certificates are `cryptographic-asset` components with `cryptoProperties` (`algorithmProperties` with `primitive`, `parameterSetIdentifier`, `cryptoFunctions`, `classicalSecurityLevel`, `nistQuantumSecurityLevel`). Scan-sourced assets carry `observed-by-scan`. A library depends on the algorithms it implements, and each algorithm lists where it was seen under `evidence.occurrences`.

### Portfolio view (new field)
`quantumReadiness`: `score` (weighted by endpoints), `band`, `belowTarget`, `ledger[]`, `components[]`, `vulnerableLibraries[]`, `sharedLibraries[]`, `trajectory[]`, `moves[]`.

### Connector catalog
12 new entries in three categories (Cryptographic discovery and CBOM, Post-quantum key management, Quantum testing). They feed `Quantum Readiness`, and an optional `tiedTo` field says which inputs they read or write (`SBOM`, `CBOM`, `Endpoints`, `Keys`, `Source code`). The catalog has 53 entries.

## Proposal v0.6 addendum: connector inventory

`/api/companies/:id` gains `connectorInventory`, and `/api/workspace` gains `connectorFleet` (a map from company id to the same object).

```
connectorInventory: {
  asOf: ISO time,
  summary: { catalog, deployed, healthy, degraded, failing, deploying, available },
  deployments: [{
    connectorId, name, category, state: "healthy" | "degraded" | "failing" | "deploying",
    version, scope, owner, lastSync: ISO | null, nextSync: ISO | null, targetHours,
    records, unit,
    steps: [{ key: "credentials" | "permissions" | "reachable" | "freshness" | "match", label, status: "ok" | "warn" | "fail" | "pending", detail }]
  }]
}
```

Any connector in the catalog that is not in `deployments` is "available". Demo accounts return simulated deployments (`customer-agents/connectors/inventory.mjs`); every other account returns an empty list until a refresh job writes real ones.

## Proposal v0.7 addendum: quantum posture

`/api/companies/:id` gains `posture`, and `/api/workspace` gains `posture` for PE accounts (the fund roll-up). Both come from `risk-engine/src/posture.mjs` and are computed from the assessment, CBOM, and SBOM, so nothing new is uploaded.

```
posture: {
  asOf, inventory: { endpoints, certificates, components, assets, active, stale },
  stages: [{ id: "below" | "hygienic" | "capable" | "protected" | "complete", label, count, assets[] }],
  assets: [{ location, system, exposure, tls, keyExchange, family, signature, shelfLifeYears, terminator, hndl,
             certExpires, daysToExpiry, stage, findings[], rootCauses[] }],
  findings: [{ id, control, title, severity, severityLabel, criticality, exposureWeight, points, assets[], rootCause }],
  rootCauses: [{ id, key, kind, label, title, cause, fix, owner, class, className, closes, findings[], assets[], components[],
                 riskReduction, verified, unverified, confidence, rank }],
  verification: { loop[5], verified, unverified, anomalies: [{ id, pattern, title, evidence[], business, technical,
                  confidence, status, approval: "awaiting" }] },
  policy: [{ topic, controls: [{ id, title, rules: [{ id, text, frameworks[], violations, assets[] }] }] }]
}
```

Findings are ranked by severity x data criticality (shelf life) x exposure. Root causes group findings by the shared thing behind them: where TLS ends, the certificate issuance profile, a library, or a gap in the scan. The verification layer is deterministic and rule-based, and its recommendations start as `awaiting` human approval. Framework mappings are indicative, not an audit opinion.

## v0.8 addendum: guided onboarding and ingest

Company workspaces in full mode connect through four sources: `aws`, `azure`, `gcp` (cloud) and `servicenow` (ITSM). Credentials stay on the customer's agent machine. The workspace receives mapped inventory only.

```
GET  /api/onboarding            -> { selected[], connectors[{id,name,kind,summary,reads[],doesNotRead[],access[],agent,secrets,
                                     selected,tokenIssuedAt,synced,lastSync,count,simulated,notes}],
                                     compose:{endpoints,matched,unmatched,services}, ready }
PUT  /api/onboarding            { selected: ["aws","servicenow"] }   at least one cloud source; deselecting revokes its token and drops its data
POST /api/onboarding/:id/token  -> { token: "trn_<48 hex>" }         shown once; only a SHA-256 is stored; a new token revokes the old one
POST /api/onboarding/:id/sample -> marks the source as simulated sample data
POST /api/ingest/:id            Authorization: Bearer <token>        cloud: { endpoints[], notes?, agent? }  itsm: { services[], notes?, agent? }
```

Cloud endpoints use the TLS-scan endpoint shape (`host, internetFacing, version, keyAlgorithm, keyBits, notAfter, cipherAlgorithms, keyExchange`). ServiceNow services add `name, owner, hosts[], dataShelfLifeYears`. The workspace composes them into one TLS-scan document (first cloud source wins per host; ServiceNow supplies system, owner, and shelf life), then builds the CBOM, readiness index, and posture views as it does for an uploaded scan. The agent's `read-only` scope is self-declared.
