// Small shared pieces for the resilience views: band tags, a score bar with a target tick, status tags.
import type { PillarKey, ResilienceBand, RunwayStatus } from "../engine/assessmentTypes";
import { PILLAR_LABEL } from "../lib/resilienceView";

const BAND_TEXT: Record<ResilienceBand, string> = { meets: "At target", near: "Near target", below: "Below target", "not-measured": "Not measured" };
const BAND_CLASS: Record<ResilienceBand, string> = { meets: "low", near: "high", below: "critical", "not-measured": "medium" };

export function BandTag({ band }: { band: ResilienceBand }) {
  return <span className={`pill ${BAND_CLASS[band]}`}>{BAND_TEXT[band]}</span>;
}

const STATUS_TEXT: Record<RunwayStatus, string> = { "unsafe-now": "Unsafe now", ending: "Ending", extended: "Extended", safe: "Supported" };
const STATUS_CLASS: Record<RunwayStatus, string> = { "unsafe-now": "critical", ending: "high", extended: "medium", safe: "low" };

export function StatusTag({ status }: { status: RunwayStatus }) {
  return <span className={`pill ${STATUS_CLASS[status]}`}>{STATUS_TEXT[status]}</span>;
}

export function PillarTag({ pillar }: { pillar: PillarKey }) {
  return <span className="pill medium">{PILLAR_LABEL[pillar]}</span>;
}

/**
 * A 0 to 100 score bar. `projected` draws a lighter extension for the score after the plan,
 * and `target` draws a tick. The numbers are always printed beside the bar by the caller.
 */
export function ScoreBar({ score, projected, target, flag, label }: { score: number | null; projected?: number | null; target?: number | null; flag?: boolean; label: string }) {
  const s = score ?? 0;
  const p = projected != null && projected > s ? projected : null;
  return (
    <div className="bar-track score-track" role="img" aria-label={label} title={label}>
      {p !== null && <div className="bar-fill projected" style={{ width: `${p}%` }} />}
      <div className={`bar-fill ${flag ? "flag" : ""}`} style={{ width: `${s}%` }} />
      {target != null && <div className="target-tick" style={{ left: `${target}%` }} />}
    </div>
  );
}

/** Score-bar legend, shown once per panel so the lighter extension and the tick are never guessed at. */
export function ScoreLegend({ projected, target }: { projected?: boolean; target?: number | null }) {
  return (
    <p className="legend small muted">
      <span className="swatch" /> Score now
      {projected && (
        <>
          <span className="swatch projected" /> After the top three moves
        </>
      )}
      {target != null && (
        <>
          <span className="swatch tick" /> Target {target}
        </>
      )}
    </p>
  );
}
