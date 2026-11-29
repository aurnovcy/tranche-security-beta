import type { SharedVulnerability } from "../lib/crossPortfolio";

export function SharedVulnsPanel({ rows }: { rows: SharedVulnerability[] }) {
  return (
    <section className="card">
      <h2>Shared vulnerabilities</h2>
      <p className="muted small">The same issue found at more than one portco. One fix playbook can cover all of them.</p>
      {rows.length === 0 && <p className="muted">None found.</p>}
      <ul className="list">
        {rows.map((r) => (
          <li key={r.cve}>
            <span className={`pill ${r.severity}`}>{r.severity}</span> <strong>{r.title}</strong>
            <div className="muted small">
              {r.cve} · {r.companies.length} portcos: {r.companies.join(", ")}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
