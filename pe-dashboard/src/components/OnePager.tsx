import type { IcSummary } from "../lib/icSummary";
import { CONCENTRATION_THRESHOLD } from "../lib/icSummary";

interface Props {
  summary: IcSummary;
  portfolioSize: number;
  onBack: () => void;
}

/** One printed page for the investment committee. Screen shows the same page with a back link and a print button. */
export function OnePager({ summary: s, portfolioSize: n, onBack }: Props) {
  return (
    <>
      <nav className="backnav no-print">
        <button type="button" className="linkbtn" onClick={onBack}>
          ← Back to portfolio
        </button>
        <button type="button" className="chip print-btn" onClick={() => window.print()}>
          Print / save as PDF
        </button>
      </nav>

      <article className="onepager">
        <header className="masthead">
          <p className="kicker">
            <img className="logo-mark" src="/favicon.svg" alt="" />
            Investment committee · cyber risk · {s.fund}
          </p>
          <h1>{s.headline}</h1>
          <p className="standfirst">{s.standfirst}</p>
          <p className="muted small">As of {s.asOf} · {n} portfolio companies · scores run 0 to 100, higher is riskier</p>
        </header>

        <section className="kpis">
          {s.kpis.map((k) => (
            <div className="card kpi" key={k.label}>
              <div className="muted small">{k.label}</div>
              <div className="kpi-value">{k.value}</div>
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

        <div className="grid">
          <section className="card">
            <h2>Vendor concentration</h2>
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
        </div>

        <section className="card">
          <h2>Highest-risk portfolio companies</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Sector</th>
                  <th>Risk</th>
                  <th>Critical</th>
                  <th>High</th>
                  <th>Most serious finding</th>
                </tr>
              </thead>
              <tbody>
                {s.ledger.map((l) => (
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
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small source">Source: Tranche Security risk engine. Company and vendor names are fictional.</p>
        </section>
      </article>
    </>
  );
}
