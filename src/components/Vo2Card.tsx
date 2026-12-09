import { useLayoutEffect, useRef } from "react";
import type { Vo2 } from "../services/context";
import { drawIn as drawChartIn, onTheWay, useCountIn } from "./Motion";

/**
 * The mission, in one card: the user's VO2 max (Fitbit's estimate) and its
 * monthly trend. VO2 max is measured in mL of oxygen per kg per minute; one
 * MET is 3.5 of those, so the same number also reads as peak METs, which
 * ties it to the MET-hours the app counts every week.
 *
 * `drawIn` (a demo flow asks for it): the line draws from left to right, each month's point and
 * value come in as it reaches them, and the number follows it from the first month to this one,
 * the way a chart in Chat draws in when it arrives. Each time it turns on, it draws again.
 */
/** The card's label: whose number it is, and where it comes from (Jarvis, 2026-12-09). */
export const VO2_LABEL = "Your VO2 max";
export const VO2_SOURCE = "(estimated with Fitbit data)";

function Vo2Kicker() {
  return <p className="vo2-kicker">{VO2_LABEL} <span className="vo2-source">{VO2_SOURCE}</span></p>;
}

export function Vo2Card({ vo2, live = false, drawIn = false }: { vo2: Vo2 | null; live?: boolean; drawIn?: boolean }) {
  const chart = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    if (drawIn && chart.current) return drawChartIn(chart.current);
  }, [drawIn]);
  const latest = useCountIn(vo2?.latest ?? 0, vo2?.series[0]?.value ?? 0, drawIn ? "count" : undefined);
  if (!vo2) {
    return (
      <section className="vo2-card" aria-label="VO2 max">
        <Vo2Kicker />
        <p className="small" style={{ marginTop: 6 }}>No estimate yet. Fitbit estimates VO2 max from outdoor runs with GPS on, and it can take a few runs.</p>
        <p className="xs muted" style={{ marginTop: 6 }}>Your weekly MET-hours are still the training that raises it.</p>
      </section>
    );
  }
  const vals = vo2.series.map((x) => x.value);
  // The lowest month sits a little above the floor, so the shade under the line shows.
  const spread = Math.max(1, Math.max(...vals) - Math.min(...vals));
  const lo = Math.min(...vals) - spread * 0.8;
  const hi = Math.max(...vals) + spread * 0.1;
  // The monthly trend, the full width of the card: a line over a light shade, each month's
  // value above its point and the month below, this month in bold.
  const W = 300;
  const H = 92;
  const top = 18;
  const base = H - 20;
  const x = (i: number) => (vals.length === 1 ? W / 2 : 14 + (i * (W - 28)) / (vals.length - 1));
  const y = (v: number) => base - 4 - ((v - lo) / (hi - lo)) * (base - 4 - top);
  const points = vals.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`);
  const line = `M${points.join(" L")}`;
  const shade = `${line} L${x(vals.length - 1).toFixed(1)} ${base} L${x(0).toFixed(1)} ${base} Z`;
  const last = vals.length - 1;
  const first = vo2.series[0];
  const change = vo2.change;
  const trend = vo2.series.length < 2 ? "First reading" : change > 0 ? `Up ${change} since ${first.label}` : change < 0 ? `${first.value} in ${first.label}` : `Steady since ${first.label}`;

  return (
    <section className="vo2-card" aria-label="VO2 max">
      <Vo2Kicker />
      <div className="vo2-head">
        <p className="vo2-value"><span className="num">{onTheWay(latest, vo2.latest)}</span><span className="vo2-unit">mL/kg/min</span></p>
        <p className={`vo2-trend${change > 0 ? " up" : ""}`}>{trend}</p>
      </div>
      <svg ref={chart} viewBox={`0 0 ${W} ${H}`} className="vo2-chart" role="img" aria-label={`Monthly estimates: ${vo2.series.map((p) => `${p.label} ${p.value}`).join(", ")}`}>
        {vals.length > 1 && <path d={shade} className="vo2-shade" data-draw="shade" />}
        {vals.length > 1 && <path d={line} className="vo2-line" data-draw="line" />}
        {vals.map((v, i) => (
          <g key={i} className={i === last ? "now" : undefined}>
            <g data-draw="point">
              <circle cx={x(i)} cy={y(v)} r={i === last ? 4.5 : 3} className="vo2-point" />
              <text x={x(i)} y={y(v) - 9} textAnchor="middle" className="vo2-val">{v}</text>
            </g>
            <text x={x(i)} y={H - 4} textAnchor="middle" className="vo2-month">{vo2.series[i].label}</text>
          </g>
        ))}
      </svg>
      <p className="xs muted vo2-note">
        Rises with weeks of regular activity. {live ? "Monthly Fitbit estimate." : "Monthly Fitbit estimate (simulated)."}
      </p>
    </section>
  );
}
