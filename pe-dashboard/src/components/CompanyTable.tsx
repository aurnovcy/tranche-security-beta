import type { PortfolioCompany } from "../types";
import { countBySeverity, riskBand } from "../lib/crossPortfolio";

export function CompanyTable({ companies }: { companies: PortfolioCompany[] }) {
  const sorted = [...companies].sort((a, b) => b.riskScore - a.riskScore);
  return (
    <section className="card">
      <h2>Portfolio companies</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Company</th>
              <th>Sector</th>
              <th>Risk</th>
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
                  <td>{c.name}</td>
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
