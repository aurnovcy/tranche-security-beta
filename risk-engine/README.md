# Risk engine

Owned by a teammate. Outputs a `Portfolio` JSON in the format in `../docs/data-contract.md`.

## Customer-view additions (proposal v0.2)
`src/assess.mjs` builds a software bill of materials (SBOM) and a cryptographic bill of materials (CBOM) for each company, scores them, and ranks the fixes by how much each one lowers the overall score.

- `fixtures/<company>/`: inputs. `package-lock.json`, `tls-scan.json`, `vulns.json`, `meta.json`. Companies are fictional.
- `out/<companyId>/`: generated `sbom.json`, `cbom.json`, and `assessment.json`.
- `test/assess.test.mjs`: tests for the scoring.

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
