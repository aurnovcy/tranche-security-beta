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
