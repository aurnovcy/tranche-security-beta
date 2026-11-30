import { useState } from "react";
import data from "./data/mockPortfolio.json";
import type { Portfolio } from "./types";
import {
  averageRisk,
  countCritical,
  filterBySector,
  sectorByCompany,
  sectors,
  sharedVulnerabilities,
  sharedVulnerabilitiesTouching,
  vendorConcentrationScoped,
} from "./lib/crossPortfolio";
import { KpiRow } from "./components/KpiRow";
import { SectorFilter } from "./components/SectorFilter";
import { VendorConcentrationPanel } from "./components/VendorConcentrationPanel";
import { SharedVulnsPanel } from "./components/SharedVulnsPanel";
import { CompanyTable } from "./components/CompanyTable";

// Swap this for the risk engine's output once it's ready.
const portfolio = data as Portfolio;
const allSectors = sectors(portfolio);
const sectorCounts = Object.fromEntries(allSectors.map((s) => [s, filterBySector(portfolio, s).companies.length]));
const sectorOf = sectorByCompany(portfolio);

export default function App() {
  const [sector, setSector] = useState<string | null>(null);

  // Everything below is computed for the current slice, with the whole portfolio alongside for comparison.
  const scoped = filterBySector(portfolio, sector);
  const n = scoped.companies.length;
  const total = portfolio.companies.length;
  const scope = sector ? `${sector} · ${n} of ${total} portcos` : `All sectors · ${total} portcos`;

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

  return (
    <main>
      <header className="masthead">
        <p className="kicker"><img className="logo-mark" src="/favicon.svg" alt="" />Portfolio edition · {portfolio.fund}</p>
        <h1>Portfolio cyber risk</h1>
        <p className="muted">
          {total} portfolio companies · mock data
        </p>
      </header>

      <SectorFilter sectors={allSectors} counts={sectorCounts} total={total} active={sector} onChange={setSector} />

      <KpiRow
        items={[
          {
            label: "Average risk score",
            value: String(avg),
            note: sector ? `Portfolio ${avgAll} (${delta >= 0 ? "+" : ""}${delta}) · 0–100` : "0–100, higher is riskier",
          },
          {
            label: "Critical findings",
            value: String(critical),
            note: sector ? `of ${criticalAll} across portfolio` : "Highest-severity findings",
          },
          {
            label: "Top vendor concentration",
            value: top ? (sector && tooFewToRank ? `${top.companies.length} of ${n}` : `${Math.round(top.share * 100)}%`) : "–",
            note: top ? (sector ? `${top.vendor} · ${top.portfolioCount} of ${total} portfolio-wide` : `${top.vendor} · share of portcos`) : undefined,
          },
          {
            label: "Shared vulnerabilities",
            value: String(shared.length),
            note: sector ? `touching ${sector} · ${sharedAll} portfolio-wide` : "Same CVE at 2+ portcos",
          },
        ]}
      />

      <div className="grid">
        <VendorConcentrationPanel rows={vendors} threshold={0.5} scope={scope} sliceSize={n} portfolioSize={total} filtered={sector !== null} />
        <SharedVulnsPanel rows={shared} scope={scope} activeSector={sector} sectorOf={sectorOf} />
      </div>

      <CompanyTable companies={scoped.companies} scope={scope} />
    </main>
  );
}
