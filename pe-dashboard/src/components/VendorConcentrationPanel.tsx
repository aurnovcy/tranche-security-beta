import type { ScopedVendorConcentration } from "../lib/crossPortfolio";

interface Props {
  rows: ScopedVendorConcentration[];
  threshold: number; // 0–1, share at which a vendor is flagged
  scope: string; // "Healthcare · 2 of 8 portcos"
  sliceSize: number; // companies in the current filter
  portfolioSize: number;
  filtered: boolean;
}

/** "X% of portcos depend on this one vendor." Bars past the threshold are flagged. */
export function VendorConcentrationPanel({ rows, threshold, scope, sliceSize, portfolioSize, filtered }: Props) {
  // With one or two companies, 100% is not a signal, so show counts and skip the flag.
  const tooFewToRank = sliceSize < 3;
  return (
    <section className="card">
      <div className="card-head">
        <h2>Third-party concentration</h2>
        <span className="scope">{scope}</span>
      </div>
      <p className="muted small">
        {tooFewToRank
          ? "Too few companies to flag concentration. Bars show portfolio-wide share; counts are for this sector."
          : `Share of these portcos relying on each third party. Flagged at ${Math.round(threshold * 100)}%+.`}
      </p>
      {rows.length === 0 && <p className="muted">No vendors recorded for {scope}.</p>}
      {rows.map((r) => {
        const pct = Math.round(r.share * 100);
        const barPct = tooFewToRank ? Math.round((r.portfolioCount / portfolioSize) * 100) : pct;
        const flagged = !tooFewToRank && r.share >= threshold;
        return (
          <div className="bar-row" key={r.vendor} title={r.companies.join(", ")}>
            <div className="bar-label">
              {r.vendor} <span className="muted small">· {r.category}</span>
            </div>
            <div className="bar-track">
              <div className={`bar-fill ${flagged ? "flag" : ""}`} style={{ width: `${barPct}%` }} />
            </div>
            <div className="bar-value">
              <div>{tooFewToRank ? `${r.companies.length} of ${sliceSize}` : `${pct}%`}</div>
              <div className="muted small">
                {r.criticalFor} critical{filtered && ` · ${r.portfolioCount}/${portfolioSize} portfolio`}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
