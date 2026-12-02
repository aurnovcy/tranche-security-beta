import { useState } from "react";
import mock from "./data/mockPortfolio.json";
import { engineAssessments } from "./data/engineAssessments";
import type { Portfolio } from "./types";
import {
  averageRisk,
  companyContext,
  countCritical,
  filterBySector,
  sectorByCompany,
  sectors,
  sharedVulnerabilities,
  sharedVulnerabilitiesTouching,
  vendorConcentrationScoped,
} from "./lib/crossPortfolio";
import { toPortfolio } from "./lib/fromAssessments";
import { fleetReadiness, sharedComponents } from "./lib/engineView";
import { KpiRow } from "./components/KpiRow";
import { SectorFilter } from "./components/SectorFilter";
import { VendorConcentrationPanel } from "./components/VendorConcentrationPanel";
import { SharedVulnsPanel } from "./components/SharedVulnsPanel";
import { SharedComponentsPanel } from "./components/SharedComponentsPanel";
import { FleetReadinessPanel } from "./components/FleetReadinessPanel";
import { CompanyTable } from "./components/CompanyTable";
import { CompanyDetail } from "./components/CompanyDetail";
import { OnePager } from "./components/OnePager";
import { icSummary } from "./lib/icSummary";

// Two sources, one contract shape. The engine output is adapted in src/lib/fromAssessments.ts.
type Source = "engine" | "mock";
const SOURCES: Record<Source, { label: string; portfolio: Portfolio }> = {
  engine: { label: "Risk engine", portfolio: toPortfolio(engineAssessments, "Fund III (fictional)") },
  mock: { label: "Mock data", portfolio: mock as Portfolio },
};
const defaultSource: Source = engineAssessments.length ? "engine" : "mock";

export default function App() {
  const [source, setSource] = useState<Source>(defaultSource);
  const [sector, setSector] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null); // company dossier, null = portfolio view
  const [onePager, setOnePager] = useState(false); // investment committee summary

  const portfolio = SOURCES[source].portfolio;
  if (onePager) {
    const fleet = source === "engine" ? fleetReadiness(engineAssessments) : null;
    return (
      <main>
        <OnePager summary={icSummary(portfolio, fleet)} portfolioSize={portfolio.companies.length} onBack={() => setOnePager(false)} />
      </main>
    );
  }
  const openCtx = openId ? companyContext(portfolio, openId) : null;
  if (openCtx) {
    return (
      <main>
        <CompanyDetail
          ctx={openCtx}
          assessment={source === "engine" ? engineAssessments.find((a) => a.companyId === openId) : undefined}
          onBack={() => setOpenId(null)}
        />
      </main>
    );
  }

  const allSectors = sectors(portfolio);
  const sectorCounts = Object.fromEntries(allSectors.map((s) => [s, filterBySector(portfolio, s).companies.length]));
  const sectorOf = sectorByCompany(portfolio);
  const activeSector = sector && allSectors.includes(sector) ? sector : null;

  // Everything below is computed for the current slice, with the whole portfolio alongside for comparison.
  const scoped = filterBySector(portfolio, activeSector);
  const n = scoped.companies.length;
  const total = portfolio.companies.length;
  const scope = activeSector ? `${activeSector} · ${n} of ${total} portcos` : `All sectors · ${total} portcos`;

  const vendors = vendorConcentrationScoped(portfolio, scoped);
  const shared = sharedVulnerabilitiesTouching(portfolio, scoped);
  const avg = averageRisk(scoped);
  const avgAll = averageRisk(portfolio);
  const delta = avg - avgAll;
  const critical = countCritical(scoped);
  const criticalAll = countCritical(portfolio);
  const sharedAll = sharedVulnerabilities(portfolio).length;
  const top = vendors[0];
  const tooFewToRank = n < 3; // "2 of 2" is not a concentration signal

  // v0.2-only panels: available when the risk engine's assessments are the source.
  const engineOn = source === "engine";
  const inScope = new Set(scoped.companies.map((c) => c.id));
  const scopedAssessments = engineAssessments.filter((a) => inScope.has(a.companyId));
  const components = engineOn ? sharedComponents(engineAssessments).filter((r) => r.companies.some((name) => scoped.companies.some((c) => c.name === name))) : [];
  const fleet = engineOn ? fleetReadiness(scopedAssessments) : null;

  return (
    <main>
      <header className="masthead">
        <p className="kicker">
          <img className="logo-mark" src="/favicon.svg" alt="" />
          Portfolio edition · {portfolio.fund}
        </p>
        <h1>Portfolio cyber risk</h1>
        <p className="muted">
          {total} portfolio companies · {engineOn ? `risk engine assessments, generated ${portfolio.generatedAt.slice(0, 10)}` : "mock data"}
        </p>
        <button type="button" className="chip onepager-btn" onClick={() => setOnePager(true)}>
          IC one-pager
        </button>
      </header>

      <nav className="chips source-toggle" aria-label="Data source">
        {(Object.keys(SOURCES) as Source[]).map((s) => (
          <button key={s} className="chip" aria-pressed={source === s} onClick={() => { setSource(s); setOpenId(null); }}>
            {SOURCES[s].label} ({SOURCES[s].portfolio.companies.length})
          </button>
        ))}
      </nav>

      <SectorFilter sectors={allSectors} counts={sectorCounts} total={total} active={activeSector} onChange={setSector} />

      <KpiRow
        items={[
          {
            label: "Average risk score",
            value: String(avg),
            note: activeSector ? `Portfolio ${avgAll} (${delta >= 0 ? "+" : ""}${delta}) · 0–100` : "0–100, higher is riskier",
          },
          {
            label: "Critical findings",
            value: String(critical),
            note: activeSector ? `of ${criticalAll} across portfolio` : "Highest-severity findings",
          },
          {
            label: "Top vendor concentration",
            value: top ? (activeSector && tooFewToRank ? `${top.companies.length} of ${n}` : `${Math.round(top.share * 100)}%`) : "–",
            note: top ? (activeSector ? `${top.vendor} · ${top.portfolioCount} of ${total} portfolio-wide` : `${top.vendor} · share of portcos`) : undefined,
          },
          {
            label: "Shared vulnerabilities",
            value: String(shared.length),
            note: activeSector ? `touching ${activeSector} · ${sharedAll} portfolio-wide` : engineOn ? "Same vulnerable package at 2+ portcos" : "Same CVE at 2+ portcos",
          },
          ...(fleet
            ? [
                { label: "Endpoints ready", value: `${fleet.endpointsReadyPct}%`, note: `${fleet.ready} of ${fleet.endpoints} TLS endpoints` },
                { label: "Dependencies clean", value: `${fleet.dependenciesReadyPct}%`, note: `${fleet.clean} of ${fleet.dependencies} packages` },
              ]
            : []),
        ]}
      />

      <div className="grid">
        <VendorConcentrationPanel rows={vendors} threshold={0.5} scope={scope} sliceSize={n} portfolioSize={total} filtered={activeSector !== null} />
        <SharedVulnsPanel rows={shared} scope={scope} activeSector={activeSector} sectorOf={sectorOf} />
      </div>

      {engineOn && fleet && (
        <div className="grid">
          <SharedComponentsPanel rows={components} scope={scope} activeSector={activeSector} sectorOf={sectorOf} />
          <FleetReadinessPanel fleet={fleet} scope={scope} />
        </div>
      )}

      <CompanyTable companies={scoped.companies} scope={scope} onOpen={setOpenId} />
    </main>
  );
}
