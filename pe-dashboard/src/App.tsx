import { useEffect, useState } from "react";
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
import { PILLAR_LABEL, companyResilienceContext, fleetQuantum, fundPlaybooks, fundResilience, rankedMoves, runwayCalendar } from "./lib/resilienceView";
import { KpiRow } from "./components/KpiRow";
import { SectorFilter } from "./components/SectorFilter";
import { VendorConcentrationPanel } from "./components/VendorConcentrationPanel";
import { SharedVulnsPanel } from "./components/SharedVulnsPanel";
import { SharedComponentsPanel } from "./components/SharedComponentsPanel";
import { FleetReadinessPanel } from "./components/FleetReadinessPanel";
import { CompanyTable } from "./components/CompanyTable";
import { CompanyDetail } from "./components/CompanyDetail";
import { OnePager } from "./components/OnePager";
import { DeadlinesView } from "./components/DeadlinesView";
import { FundPlanView } from "./components/FundPlanView";
import { BreachView } from "./components/BreachView";
import { entryPointScenarios, thirdPartyScenarios } from "./lib/breachView";
import { icSummary } from "./lib/icSummary";

// Two sources, one contract shape. The engine output is adapted in src/lib/fromAssessments.ts.
type Source = "engine" | "mock";
const SOURCES: Record<Source, { label: string; portfolio: Portfolio }> = {
  engine: { label: "Risk engine", portfolio: toPortfolio(engineAssessments, "Fund III (fictional)") },
  mock: { label: "Mock data", portfolio: mock as Portfolio },
};
const defaultSource: Source = engineAssessments.length ? "engine" : "mock";

// The view lives in the URL hash, so the browser's back button works and a view can be shared as a link.
type View = "overview" | "breach" | "deadlines" | "plan" | "ic";
const VIEW_LABEL: Record<View, string> = { overview: "Overview", breach: "Breach scenarios", deadlines: "Deadlines", plan: "Fund plan", ic: "IC one-pager" };
const VIEW_TITLE: Record<View, string> = {
  overview: "Portfolio cyber resilience",
  breach: "Breach scenarios",
  deadlines: "Fund deadlines",
  plan: "Fund resilience plan",
  ic: "",
};

function readHash() {
  return decodeURIComponent(window.location.hash.replace(/^#\/?/, ""));
}
function useRoute(): [string, (route: string) => void] {
  const [route, setRoute] = useState(readHash);
  useEffect(() => {
    const onChange = () => setRoute(readHash());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  const go = (next: string) => {
    window.location.hash = next ? `#/${next}` : "#/";
    window.scrollTo(0, 0);
  };
  return [route, go];
}

export default function App() {
  const [source, setSource] = useState<Source>(defaultSource);
  const [sector, setSector] = useState<string | null>(null);
  const [route, go] = useRoute();

  const portfolio = SOURCES[source].portfolio;
  const engineOn = source === "engine";
  const assessments = engineOn ? engineAssessments : [];
  const fundAll = fundResilience(assessments); // null with mock data or older engine output
  const openId = route.startsWith("company/") ? route.slice("company/".length) : null;
  const requested = (["breach", "deadlines", "plan", "ic"] as View[]).find((v) => v === route.split("/")[0]) ?? "overview";
  // Breach scenarios, deadlines, and the fund plan need resilience data. Without it they fall back to the overview.
  const view: View = !fundAll && (requested === "breach" || requested === "deadlines" || requested === "plan") ? "overview" : requested;
  const openCompany = (id: string) => go(`company/${id}`);

  const openCtx = openId ? companyContext(portfolio, openId) : null;
  if (openCtx) {
    return (
      <main>
        <CompanyDetail
          ctx={openCtx}
          assessment={assessments.find((a) => a.companyId === openId)}
          resCtx={companyResilienceContext(assessments, openId!)}
          onBack={() => go("")}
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

  // Engine-only signals for the companies in scope.
  const inScope = new Set(scoped.companies.map((c) => c.id));
  const scopedAssessments = assessments.filter((a) => inScope.has(a.companyId));
  const components = engineOn ? sharedComponents(engineAssessments).filter((r) => r.companies.some((name) => scoped.companies.some((c) => c.name === name))) : [];
  const fleet = engineOn ? fleetReadiness(scopedAssessments) : null;
  const fund = fundResilience(scopedAssessments);
  // Cliffs and programs are matched across the WHOLE fund, then kept when they touch the slice,
  // so a sector filter never hides that a deadline is shared with a portco outside it.
  const cliffs = runwayCalendar(assessments).filter((c) => c.companies.some((co) => inScope.has(co.id)));
  const nextShared = cliffs.find((c) => c.shared && c.bucket !== "past" && c.days !== null && c.category !== "crypto");

  const vendorKpi = {
    label: "Top third-party concentration",
    value: top ? (activeSector && tooFewToRank ? `${top.companies.length} of ${n}` : `${Math.round(top.share * 100)}%`) : "–",
    note: top ? (activeSector ? `${top.vendor} · ${top.portfolioCount} of ${total} portfolio-wide` : `${top.vendor} · share of portcos`) : undefined,
  };
  const sharedKpi = {
    label: "Shared vulnerabilities",
    value: String(shared.length),
    note: activeSector ? `touching ${activeSector} · ${sharedAll} portfolio-wide` : engineOn ? "Same vulnerable package at 2+ portcos" : "Same CVE at 2+ portcos",
  };

  let standfirst: string | null = null;
  if (fund && fund.average !== null && view === "overview") {
    const weak = fund.weakestPillar;
    standfirst =
      `${fund.meeting} of ${fund.scored} ${fund.scored === 1 ? "portco" : "portcos"} ${fund.meeting === 1 ? "meets" : "meet"} ${fund.target != null ? `the resilience target of ${fund.target}` : "target"}.` +
      (weak ? ` ${PILLAR_LABEL[weak]} holds the ${activeSector ? "sector" : "fund"} back most, at an average of ${fund.pillarAverages[weak]}.` : "") +
      (fund.projectedAverage !== null && fund.projectedAverage > fund.average ? ` Three moves at each portco would lift the average from ${fund.average} to ${fund.projectedAverage}.` : "");
  } else if (view === "breach") {
    standfirst = "Pick a third party or an entry point and see which portcos are reached, how far an intruder spreads, and whether recovery survives.";
  } else if (view === "deadlines") {
    standfirst = "Every platform, certificate, and package with a date on it, across the fund. Shared deadlines are where the owner can act once for several companies.";
  } else if (view === "plan") {
    standfirst = "Where the next unit of effort buys the most resilience, and which moves the fund should run once across several companies.";
  }

  const views: View[] = fundAll ? ["overview", "breach", "deadlines", "plan", "ic"] : ["overview", "ic"];

  return (
    <main>
      <header className={view === "ic" ? "topbar no-print" : "masthead"}>
        {view !== "ic" && (
          <>
            <p className="kicker">
              <img className="logo-mark" src="/favicon.svg" alt="" />
              Portfolio edition · {portfolio.fund}
            </p>
            <h1>{fundAll ? VIEW_TITLE[view] : "Portfolio cyber risk"}</h1>
            {standfirst && <p className="standfirst">{standfirst}</p>}
            <p className="muted small">
              {total} portfolio companies · {engineOn ? `risk engine assessments, generated ${portfolio.generatedAt.slice(0, 10)}` : "mock data, risk score only"}
            </p>
          </>
        )}
        <nav className="tabs" aria-label="Views">
          {views.map((v) => (
            <button key={v} type="button" className="tab" aria-current={view === v ? "page" : undefined} onClick={() => go(v === "overview" ? "" : v)}>
              {VIEW_LABEL[v]}
            </button>
          ))}
        </nav>
      </header>

      <div className="controls">
        <nav className="chips source-toggle" aria-label="Data source">
          {(Object.keys(SOURCES) as Source[]).map((s) => (
            <button key={s} className="chip" aria-pressed={source === s} onClick={() => setSource(s)}>
              {SOURCES[s].label} ({SOURCES[s].portfolio.companies.length})
            </button>
          ))}
        </nav>
        {view !== "ic" && <SectorFilter sectors={allSectors} counts={sectorCounts} total={total} active={activeSector} onChange={setSector} />}
      </div>

      {view === "ic" && (
        <OnePager
          summary={icSummary(portfolio, engineOn ? fleetReadiness(engineAssessments) : null, fundAll ? { fund: fundAll, cliffs: runwayCalendar(assessments), playbooks: fundPlaybooks(assessments) } : null)}
          portfolioSize={total}
        />
      )}

      {view === "breach" && (
        <BreachView
          thirdParties={thirdPartyScenarios(assessments).filter((s) => s.reached.some((r) => inScope.has(r.id)))}
          entry={entryPointScenarios(scopedAssessments)}
          mode={route === "breach/entry" ? "entry" : "third-party"}
          onMode={(m) => go(m === "entry" ? "breach/entry" : "breach")}
          scope={scope}
          portfolioSize={total}
          inScope={inScope}
          filtered={activeSector !== null}
          onOpen={openCompany}
        />
      )}

      {view === "deadlines" && <DeadlinesView cliffs={cliffs} scope={scope} portfolioSize={total} inScope={inScope} filtered={activeSector !== null} onOpen={openCompany} />}

      {view === "plan" && fund && <FundPlanView fund={fund} playbooks={fundPlaybooks(scopedAssessments)} moves={rankedMoves(scopedAssessments)} scope={scope} onOpen={openCompany} />}

      {view === "overview" && (
        <>
          <KpiRow
            items={
              fund && fund.average !== null
                ? [
                    {
                      label: "Resilience",
                      value: String(fund.average),
                      note: activeSector && fundAll ? `Fund ${fundAll.average} · target ${fund.target ?? "varies"}` : `Fund average · target ${fund.target ?? "varies"}, higher is better`,
                    },
                    { label: "At target", value: `${fund.meeting} of ${fund.scored}`, note: `${fund.meetingAfter} of ${fund.scored} after three moves each` },
                    {
                      label: "Weakest pillar",
                      value: fund.weakestPillar ? PILLAR_LABEL[fund.weakestPillar] : "–",
                      note: fund.weakestPillar ? `Average ${fund.pillarAverages[fund.weakestPillar]} · caps ${fund.weakestCounts[fund.weakestPillar]} of ${fund.scored} portcos` : undefined,
                    },
                    {
                      label: "Next shared deadline",
                      value: nextShared ? (nextShared.days! <= 120 ? `${nextShared.days} days` : `${Math.round(nextShared.days! / 30.44)} months`) : "–",
                      note: nextShared ? `${nextShared.label} · ${nextShared.companies.length} portcos, ${nextShared.systems} systems` : "No deadline shared across portcos",
                    },
                    vendorKpi,
                    sharedKpi,
                  ]
                : [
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
                    vendorKpi,
                    sharedKpi,
                    ...(fleet
                      ? [
                          { label: "Endpoints ready", value: `${fleet.endpointsReadyPct}%`, note: `${fleet.ready} of ${fleet.endpoints} TLS endpoints` },
                          { label: "Dependencies clean", value: `${fleet.dependenciesReadyPct}%`, note: `${fleet.clean} of ${fleet.dependencies} packages` },
                        ]
                      : []),
                  ]
            }
          />

          <CompanyTable companies={scoped.companies} scope={scope} onOpen={openCompany} fund={fund} />

          <div className="grid">
            <VendorConcentrationPanel rows={vendors} threshold={0.5} scope={scope} sliceSize={n} portfolioSize={total} filtered={activeSector !== null} />
            <SharedVulnsPanel rows={shared} scope={scope} activeSector={activeSector} sectorOf={sectorOf} />
          </div>

          {engineOn && fleet && (
            <div className="grid">
              <SharedComponentsPanel rows={components} scope={scope} activeSector={activeSector} sectorOf={sectorOf} />
              <FleetReadinessPanel fleet={fleet} quantum={fleetQuantum(scopedAssessments)} scope={scope} />
            </div>
          )}
        </>
      )}
    </main>
  );
}
