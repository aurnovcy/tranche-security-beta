import type { VendorConcentration } from "../lib/crossPortfolio";

/** "X% of portcos depend on this one vendor." Bars past the threshold are flagged. */
export function VendorConcentrationPanel({ rows, threshold }: { rows: VendorConcentration[]; threshold: number }) {
  return (
    <section className="card">
      <h2>Vendor concentration</h2>
      <p className="muted small">Share of portcos relying on each third party. Flagged at {Math.round(threshold * 100)}%+.</p>
      {rows.map((r) => {
        const pct = Math.round(r.share * 100);
        const flagged = r.share >= threshold;
        return (
          <div className="bar-row" key={r.vendor} title={r.companies.join(", ")}>
            <div className="bar-label">
              {r.vendor} <span className="muted small">· {r.category}</span>
            </div>
            <div className="bar-track">
              <div className={`bar-fill ${flagged ? "flag" : ""}`} style={{ width: `${pct}%` }} />
            </div>
            <div className="bar-value">
              {pct}% <span className="muted small">({r.criticalFor} critical)</span>
            </div>
          </div>
        );
      })}
    </section>
  );
}
