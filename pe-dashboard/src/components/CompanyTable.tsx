import type { PortfolioCompany } from "../types";
import { countBySeverity, riskBand } from "../lib/crossPortfolio";

interface Props {
  companies: PortfolioCompany[];
  scope: string;
  onOpen: (id: string) => void; // open one portco's dossier
}

export function CompanyTable({ companies, scope, onOpen }: Props) {
  const sorted = [...companies].sort((a, b) => b.riskScore - a.riskScore);
  return (
    <section className="card">
      <div className="card-head">
        <h2>Portfolio companies</h2>
        <span className="scope">{scope}</span>
      </div>
      <p className="muted small">Select a company to open its dossier.</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Company</th>
              <th>Sector</th>
              <th>Risk (0–100)</th>
              <th>Critical</th>
              <th>High</th>
              <th>Vendors</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((c) => {
              const s = countBySeverity(c);
              const band = riskBand(c.riskScore);
              return (
                <tr key={c.id}>
                  <td>
                    <button type="button" className="linkbtn" onClick={() => onOpen(c.id)}>
                      {c.name}
                    </button>
                  </td>
                  <td>{c.sector}</td>
                  <td>
                    <span className={`pill band-${band.toLowerCase()}`}>{c.riskScore} · {band}</span>
                  </td>
                  <td>{s.critical}</td>
                  <td>{s.high}</td>
                  <td>{c.vendors.length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
