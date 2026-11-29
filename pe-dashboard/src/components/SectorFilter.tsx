interface Props {
  sectors: string[];
  counts: Record<string, number>; // sector -> number of portcos
  total: number;
  active: string | null; // null = all sectors
  onChange: (sector: string | null) => void;
}

/** One row of chips. Click a sector to scope every panel to it; "All" resets. */
export function SectorFilter({ sectors, counts, total, active, onChange }: Props) {
  return (
    <nav className="chips" aria-label="Filter by sector">
      <button className="chip" aria-pressed={active === null} onClick={() => onChange(null)}>
        All ({total})
      </button>
      {sectors.map((s) => (
        <button key={s} className="chip" aria-pressed={active === s} onClick={() => onChange(s)}>
          {s} ({counts[s]})
        </button>
      ))}
    </nav>
  );
}
