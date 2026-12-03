import type { IcSummary } from "../lib/icSummary";
import { CONCENTRATION_THRESHOLD } from "../lib/icSummary";
import { whenText } from "../lib/resilienceView";
import type { ResilienceBand } from "../engine/assessmentTypes";
import { BandTag, StatusTag } from "./ui";
import { kpiValueClass } from "./KpiRow";

interface Props {
  summary: IcSummary;
  portfolioSize: number;
}

/** One printed page for the investment committee. Screen shows the same page with a print button. */
export function OnePager({ summary: s, portfolioSize: n }: Props) {
  const res = s.mode === "resilience";
  return (
    <>
      <nav className="backnav no-print">
        <span className="muted small">One page for the investment committee. Prints on a single letter sheet.</span>
        <button type="button" className="chip print-btn" onClick={() => window.print()}>
          Print / save as PDF
        </button>
      </nav>

      <article className="onepager">
        <header className="masthead">
          <p className="kicker">
            <img className="logo-mark" src="/favicon.svg" alt="" />
            Investment committee · cyber {res ? "resilience" : "risk"} · {s.fund}
          </p>
          <h1>{s.headline}</h1>
          <p className="standfirst">{s.standfirst}</p>
          <p className="muted small">
            As of {s.asOf} · {n} portfolio companies · {res ? "resilience runs 0 to 100, higher is better" : "scores run 0 to 100, higher is riskier"}
          </p>
        </header>

        <section className="kpis">
          {s.kpis.map((k) => (
            <div className="card kpi" key={k.label}>
              <div className="muted small">{k.label}</div>
              <div className={kpiValueClass(k.value)}>{k.value}</div>
              <div className="muted small">{k.note}</div>
            </div>
          ))}
        </section>

        <section className="card asks">
          <h2>Decisions for the committee</h2>
          <ol>
            {s.asks.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ol>
        </section>

        <section className="card">
          <h2>{res ? "Least resilient portfolio companies" : "Highest-risk portfolio companies"}</h2>
          <div className="table-wrap">
            <table>
              <thead>
                {res ? (
                  <tr>
                    <th>Company</th>
                    <th>Resilience</th>
                    <th>After 3 moves</th>
                    <th>Capped by</th>
                    <th>First move</th>
                    <th>Risk score</th>
                  </tr>
                ) : (
                  <tr>
                    <th>Company</th>
                    <th>Sector</th>
                    <th>Risk</th>
                    <th>Critical</th>
                    <th>High</th>
                    <th>Most serious finding</th>
                  </tr>
                )}
              </thead>
              <tbody>
                {s.ledger.map((l) =>
                  res ? (
                    <tr key={l.id}>
                      <td>
                        {l.name}
                        <div className="muted small">{l.sector}</div>
                      </td>
                      <td>
                        <span className="num">{l.resilience ?? "–"}</span> {l.resilienceBand && <BandTag band={l.resilienceBand as ResilienceBand} />}
                      </td>
                      <td>{l.projected ?? "–"}</td>
                      <td>{l.cappedBy ?? "–"}</td>
                      <td>{l.topMove ?? "–"}</td>
                      <td>{l.riskScore}</td>
                    </tr>
                  ) : (
                    <tr key={l.id}>
                      <td>{l.name}</td>
                      <td>{l.sector}</td>
                      <td>
                        <span className={`pill band-${l.band.toLowerCase()}`}>
                          {l.riskScore} · {l.band}
                        </span>
                      </td>
                      <td>{l.critical}</td>
                      <td>{l.high}</td>
                      <td>{l.topFinding ?? "–"}</td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid">
          {res && (
            <section className="card">
              <h2>Past due and due inside 12 months</h2>
              <p className="muted small">Shared deadlines first. The same platform at several portcos is one program.</p>
              {s.cliffs.length === 0 && <p className="muted">None recorded.</p>}
              <ul className="list">
                {s.cliffs.map((c) => (
                  <li key={c.key}>
                    <StatusTag status={c.status} /> <strong>{c.label}</strong>
                    <div className="muted small">
                      {whenText(c)} · {c.systems} {c.systems === 1 ? "system" : "systems"} · {c.companies.map((x) => x.name).join(", ")}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card">
            <h2>Third-party concentration</h2>
            <p className="muted small">Share of portcos depending on each vendor. Flagged at {Math.round(CONCENTRATION_THRESHOLD * 100)}% or more.</p>
            {s.concentrations.length === 0 && <p className="muted">No vendors recorded.</p>}
            {s.concentrations.map((r) => {
              const pct = Math.round(r.share * 100);
              const flagged = n >= 3 && r.share >= CONCENTRATION_THRESHOLD;
              return (
                <div className="bar-row" key={r.vendor}>
                  <div className="bar-label">{r.vendor}</div>
                  <div className="bar-track">
                    <div className={`bar-fill ${flagged ? "flag" : ""}`} style={{ width: `${pct}%` }} />
                  </div>
                  <div className="bar-value">
                    {r.companies.length} of {n}
                  </div>
                </div>
              );
            })}
          </section>

          {!res && (
            <section className="card">
              <h2>Shared vulnerabilities</h2>
              <p className="muted small">The same issue open at more than one portco. One fix playbook covers all of them.</p>
              {s.sharedVulns.length === 0 && <p className="muted">None found.</p>}
              <ul className="list">
                {s.sharedVulns.map((r) => (
                  <li key={r.cve}>
                    <span className={`pill ${r.severity}`}>{r.severity}</span> <strong>{r.title}</strong>
                    <div className="muted small">
                      {r.companies.length} portcos: {r.companies.join(", ")}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <p className="muted small source">Source: Tranche Security risk engine. Company and vendor names are fictional.</p>
      </article>
    </>
  );
}
