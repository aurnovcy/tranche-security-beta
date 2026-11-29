import type { SharedVulnerability } from "../lib/crossPortfolio";

interface Props {
  rows: SharedVulnerability[];
  scope: string;
  activeSector: string | null;
  sectorOf: Record<string, string>; // company name -> sector
}

export function SharedVulnsPanel({ rows, scope, activeSector, sectorOf }: Props) {
  // When a sector is active, name its companies first and tag the others with their sector.
  // One fix may cover all of them, so the outside companies stay visible.
  function describe(companies: string[]) {
    if (!activeSector) return companies.join(", ");
    const inside = companies.filter((c) => sectorOf[c] === activeSector);
    const outside = companies.filter((c) => sectorOf[c] !== activeSector).map((c) => `${c} (${sectorOf[c]})`);
    return inside.join(", ") + (outside.length ? `; also ${outside.join(", ")}` : "");
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>Shared vulnerabilities</h2>
        <span className="scope">{scope}</span>
      </div>
      <p className="muted small">The same issue found at more than one portco. One fix playbook can cover all of them.</p>
      {rows.length === 0 && (
        <p className="muted">{activeSector ? `No shared vulnerabilities touch ${activeSector} companies.` : "None found."}</p>
      )}
      <ul className="list">
        {rows.map((r) => (
          <li key={r.cve}>
            <span className={`pill ${r.severity}`}>{r.severity}</span> <strong>{r.title}</strong>
            <div className="muted small">
              {r.cve} · {r.companies.length} portcos: {describe(r.companies)}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
