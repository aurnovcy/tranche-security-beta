import { useState } from "react";
import type { PortfolioCompany } from "../types";
import type { PillarKey } from "../engine/assessmentTypes";
import type { FundResilience, ResilienceRow } from "../lib/resilienceView";
import { PILLARS, PILLAR_LABEL, PILLAR_QUESTION } from "../lib/resilienceView";
import { countBySeverity, riskBand } from "../lib/crossPortfolio";
import { BandTag, ScoreBar } from "./ui";

interface Props {
  companies: PortfolioCompany[];
  scope: string;
  onOpen: (id: string) => void; // open one portco's dossier
  fund?: FundResilience | null; // resilience for the companies in scope, when the engine supplies it
}

type SortKey = "resilience" | "risk" | "name" | PillarKey;

/**
 * The portfolio ledger. With resilience data it is a portco-by-pillar matrix, least resilient first,
 * with the older risk score kept as evidence. Without it, it is the risk table.
 */
export function CompanyTable({ companies, scope, onOpen, fund }: Props) {
  const [sort, setSort] = useState<SortKey>(fund ? "resilience" : "risk");
  const rows = new Map((fund?.rows ?? []).map((r) => [r.id, r]));
  const key = !fund && sort !== "risk" && sort !== "name" ? "risk" : sort;

  const value = (c: PortfolioCompany): number => {
    const r = rows.get(c.id);
    if (key === "risk") return -c.riskScore; // riskiest first
    if (key === "resilience") return r?.score ?? 101; // least resilient first
    if (key === "name") return 0;
    return r?.pillars[key] ?? 101; // weakest pillar score first
  };
  const sorted = [...companies].sort((a, b) => value(a) - value(b) || a.name.localeCompare(b.name));

  const sortHead = (k: SortKey, label: string, title?: string) => (
    <th aria-sort={key === k ? "ascending" : undefined} title={title}>
      <button type="button" className="th-sort" aria-pressed={key === k} onClick={() => setSort(k)}>
        {label}
        {key === k && <span aria-hidden="true"> ↓</span>}
      </button>
    </th>
  );

  const pillarCell = (r: ResilienceRow, p: PillarKey) => {
    const s = r.pillars[p];
    if (s === null) return <td key={p} className="muted small">Not measured</td>;
    const weakest = r.weakest === p;
    return (
      <td key={p} className={`pillar-cell ${weakest ? "weakest" : ""}`}>
        <span className="num">{s}</span>
        {r.estimated.includes(p) && <span className="muted small" title="Estimated, not measured"> est.</span>}
        <ScoreBar score={s} flag={weakest} label={`${PILLAR_LABEL[p]} ${s} of 100${weakest ? ", the weakest pillar" : ""}`} />
      </td>
    );
  };

  return (
    <section className="card">
      <div className="card-head">
        <h2>{fund ? "Resilience by portfolio company" : "Portfolio companies"}</h2>
        <span className="scope">{scope}</span>
      </div>
      <p className="muted small">
        {fund
          ? "Scores run 0 to 100 and higher is better. The red bar marks the pillar that caps each company. Select a company to open its dossier, or a column heading to sort."
          : "Select a company to open its dossier."}
      </p>
      {fund && fund.lookSafe.length > 0 && (
        <p className="callout small">
          <strong>Low risk score, low resilience:</strong> {fund.lookSafe.map((r) => `${r.name} (risk ${r.riskScore}, resilience ${r.score})`).join("; ")}. The risk score counts
          open findings. It does not see a backup vault on the production network or a platform about to leave support.
        </p>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            {fund ? (
              <tr>
                {sortHead("name", "Company")}
                {sortHead("resilience", "Resilience")}
                {PILLARS.map((p) => sortHead(p, PILLAR_LABEL[p], PILLAR_QUESTION[p]))}
                <th>What caps it</th>
                <th>After 3 moves</th>
                {sortHead("risk", "Risk score", "The earlier 0 to 100 score, where higher is riskier. Kept as evidence.")}
              </tr>
            ) : (
              <tr>
                {sortHead("name", "Company")}
                <th>Sector</th>
                {sortHead("risk", "Risk (0–100)")}
                <th>Critical</th>
                <th>High</th>
                <th>Vendors</th>
              </tr>
            )}
          </thead>
          <tbody>
            {sorted.map((c) => {
              const s = countBySeverity(c);
              const band = riskBand(c.riskScore);
              const r = rows.get(c.id);
              const open = (
                <button type="button" className="linkbtn" onClick={() => onOpen(c.id)}>
                  {c.name}
                </button>
              );
              if (!fund) {
                return (
                  <tr key={c.id}>
                    <td>{open}</td>
                    <td>{c.sector}</td>
                    <td>
                      <span className={`pill band-${band.toLowerCase()}`}>{c.riskScore} · {band}</span>
                    </td>
                    <td>{s.critical}</td>
                    <td>{s.high}</td>
                    <td>{c.vendors.length}</td>
                  </tr>
                );
              }
              return (
                <tr key={c.id}>
                  <td>
                    {open}
                    <div className="muted small">{c.sector}</div>
                  </td>
                  {r ? (
                    <>
                      <td className="score-cell">
                        <span className="num big">{r.score ?? "–"}</span> <BandTag band={r.band} />
                        <div className="muted small">{r.confidence} confidence</div>
                      </td>
                      {PILLARS.map((p) => pillarCell(r, p))}
                      <td className="small caps-cell">{r.weakestHeadline ?? "–"}</td>
                      <td className="num-cell">
                        {r.projected !== null && r.score !== null && r.projected > r.score ? (
                          <>
                            <span className="num">{r.projected}</span>
                            <div className="muted small">+{r.projected - r.score}</div>
                          </>
                        ) : (
                          "–"
                        )}
                      </td>
                    </>
                  ) : (
                    <td colSpan={7} className="muted small">No resilience assessment yet.</td>
                  )}
                  <td className="num-cell">
                    <span className="num">{c.riskScore}</span>
                    <div className="muted small">{s.critical} critical</div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          {fund && fund.scored > 1 && (
            <tfoot>
              <tr>
                <td>Average</td>
                <td>
                  <span className="num">{fund.average}</span>
                </td>
                {PILLARS.map((p) => (
                  <td key={p} className={fund.weakestPillar === p ? "weakest" : ""}>
                    <span className="num">{fund.pillarAverages[p] ?? "–"}</span>
                    {fund.weakestPillar === p && <span className="muted small"> lowest</span>}
                  </td>
                ))}
                <td />
                <td className="num-cell">
                  <span className="num">{fund.projectedAverage}</span>
                </td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </section>
  );
}
