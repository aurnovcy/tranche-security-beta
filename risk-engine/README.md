# Risk engine

Owned by a teammate. Outputs a `Portfolio` JSON in the format in `../docs/data-contract.md`.

## Customer-view additions (proposal v0.2)
`src/assess.mjs` builds a software bill of materials (SBOM) and a cryptographic bill of materials (CBOM) for each company, scores them, and ranks the fixes by how much each one lowers the overall score.

- `fixtures/<company>/`: inputs for the four-company demo fund. `package-lock.json`, `tls-scan.json`, `vulns.json`, `meta.json`, and an optional `controls.json`. Companies are fictional.
- `demo-company/contoso/`: the standalone company demo, kept apart so it never appears in a portfolio view. It feeds `company-dashboard/data.js` and the platform's company demo.
- `out/<companyId>/`: generated `sbom.json`, `cbom.json`, and `assessment.json`.
- `src/quantum.mjs`: Quantum Safe. Per-endpoint post-quantum status, harvest-now-decrypt-later exposure, migration waves, and the timeline.
- `src/controls.mjs`: Compensating Controls. Perimeter exposure, micro-segmentation, isolation (air-gapping) of recovery systems, and end-of-support infrastructure, with a lifecycle table of published vendor dates.
- `test/assess.test.mjs`, `test/core.test.mjs`, `test/readiness.test.mjs`, `test/quantum-controls.test.mjs`: tests.

Run from the repo root (Node 18+, no npm install):
```
node risk-engine/src/assess.mjs
node --test risk-engine/test/assess.test.mjs
```

### How the score works
- Software points come from vulnerabilities (critical 25, high 10, medium 4, low 1, capped at 30 per package), end-of-life packages (15), and packages with no supplier (5). Internet-facing packages count double.
- Crypto points come from broken ciphers such as 3DES (30), TLS 1.0 or 1.1 (25), RSA keys under 2048 bits (25), expired certificates (40), certificates expiring within 30 days (15), and quantum-vulnerable keys (3, a planning item). Internet-facing endpoints count double.
- Each domain's raw points go through a saturating curve, `100 × (1 − e^(−raw/150))`. The overall score is 0.55 × software + 0.45 × crypto.
- Each fix's `scoreReduction` is the exact drop in the overall score if that fix is completed. The ranking uses `priority = scoreReduction ÷ effort`.

The weights and point values are starting points for the team to debate. See `docs/data-contract.md` proposal v0.2.

### Quantum Safe and Compensating Controls
Both are planning views. They do not change the overall risk score.

- **Quantum Safe** sorts each endpoint into: already on hybrid ML-KEM key exchange (FIPS 203), classical but inside the margin, needs TLS 1.3 first, or exposed now. An endpoint is exposed when the years it takes to migrate plus the years its data must stay confidential run past the planning year, 2030 (NIST IR 8547). Optional fields in `tls-scan.json` improve it: `keyExchange`, `system`, `dataShelfLifeYears`, and `terminator` (`cdn`, `load-balancer`, `server`, `appliance`, `mainframe`, `partner`).
- **Compensating Controls** reads an optional `controls.json` with `perimeter.services`, `perimeter.wafCoverage`, `environments` (workloads, segmented, `flat`, `isolation`), and `infrastructure` (product, version, count). Exposure is 0 to 100, higher is more exposed: 30% perimeter, 25% micro-segmentation, 20% isolation, 25% end-of-support infrastructure.

## Resilience
`src/resilience.mjs` scores how fast a company absorbs, contains, and recovers: Velocity, Exposure, Recoverability, and Durability, combined by a weighted geometric mean against a target (default 70). A pillar with no data is reported as not measured and lowers confidence. Every move in the plan carries the exact score gain, found by applying it to a copy of the inputs and recomputing. The existing risk score stays as evidence. See `docs/data-contract.md`, v0.4 addendum.

## Quantum readiness
`src/qbom.mjs` builds the Quantum CBOM, a CycloneDX 1.6 document generated from the SBOM (libraries and the algorithms they implement) and the TLS scan (protocols and certificates), and measures a Quantum Readiness Index: six counted ratios combined by a weighted mean, with a target of 75. Each migration move carries its exact index gain. Fund rollup: `portfolioQuantum`.
