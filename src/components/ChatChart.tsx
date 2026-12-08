/**
 * The user's own data in a Chat reply, drawn one fixed way for each of the four contents
 * (services/chatCharts.ts). Every number comes with the reply from the backend, as it was
 * when the reply was written: nothing here is worked out again, so an old message keeps
 * showing what it showed.
 *
 *   this_week    a bar a day, with a line at the day's target
 *   past_weeks   a bar a week, with a line at the week's goal
 *   vo2_max      a line through the monthly readings
 *   workouts     a table: date, activity, minutes, MET-hours, average heart rate, source
 *
 * Colors are the app's: green for what is done, as on Today and Progress.
 *
 * A chart that arrives with a reply draws itself in (Kate, 2026-12-07): the line from left to
 * right with its points one after another and the number following it, the bars growing one
 * after another, the table's rows one after another (components/Motion.tsx, drawIn). A chart
 * already there when Chat opens stands still.
 */
import { createContext, useContext, useLayoutEffect, useRef, useState } from "react";
import { fmt, fmtGoal } from "../lib/met";
import { drawIn as drawChartIn, onTheWay, useCountIn } from "./Motion";
import { shortDay, sourceLabel, unconfirmedLabel } from "../services/chatCharts";
import type { ChatChart, PastWeeksChart, ThisWeekChart, Vo2MaxChart, WorkoutsChart } from "../state/types";

/** The chart is drawing itself in: it arrived just now. */
const Drawing = createContext(false);

/** `drawIn`: the chart came with a reply just now, so it draws itself in; read once, when it is first drawn. */
export function ChatChartView({ chart, drawIn = false }: { chart: ChatChart; drawIn?: boolean }) {
  const [drawing] = useState(drawIn);
  return (
    <Drawing.Provider value={drawing}>
      {chart.chart === "this_week" ? <ThisWeek chart={chart} />
        : chart.chart === "past_weeks" ? <PastWeeks chart={chart} />
        : chart.chart === "vo2_max" ? <Vo2Max chart={chart} />
        : <Workouts chart={chart} />}
    </Drawing.Provider>
  );
}

/** A ref for the chart's figure, which draws itself in when the chart came just now. */
function useDrawIn() {
  const drawing = useContext(Drawing);
  const figure = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (drawing && figure.current) return drawChartIn(figure.current);
  }, [drawing]);
  return figure;
}

interface Bar {
  label: string;
  done: number;
  /** Where the line goes: the day's target, or the week's goal */
  mark: number;
  /** A day that hasn't come yet: its target is shown, lighter, and no bar */
  ahead?: boolean;
  /** The bar that stands for today */
  now?: boolean;
}

const W = 300;
const H = 150;
const TOP = 18;
const BOTTOM = 22;

/** Bars with a line across each at its mark. `markName` is what the line is, for the legend. */
function Bars({ bars, markName, label }: { bars: Bar[]; markName: string; label: string }) {
  const top = Math.max(1, ...bars.map((b) => Math.max(b.done, b.mark)));
  const slot = W / bars.length;
  const width = Math.min(34, slot * 0.56);
  const y = (v: number) => TOP + (1 - v / top) * (H - TOP - BOTTOM);
  const base = y(0);
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="cc-svg" role="img" aria-label={label}>
        <line x1="0" x2={W} y1={base} y2={base} stroke="var(--line-strong)" strokeWidth="1" />
        {bars.map((b, i) => {
          const cx = slot * i + slot / 2;
          // The number done sits on its bar (on the baseline when nothing is done), and moves above the line only where the line would run through it.
          const lineThroughNumber = b.mark > 0 && y(b.mark) <= y(b.done) && y(b.mark) > y(b.done) - 16;
          const numberY = (lineThroughNumber ? y(b.mark) : y(b.done)) - 5;
          return (
            <g key={i}>
              {b.done > 0 && <rect x={cx - width / 2} y={y(b.done)} width={width} height={base - y(b.done)} rx="4" fill="var(--good)" data-draw="bar" data-i={i} />}
              {b.mark > 0 && (
                <line
                  x1={cx - width / 2 - 4} x2={cx + width / 2 + 4} y1={y(b.mark)} y2={y(b.mark)}
                  stroke={b.ahead ? "var(--ink-3)" : "var(--ink)"} strokeWidth="2" strokeLinecap="round" strokeDasharray={b.ahead ? "3 4" : undefined}
                />
              )}
              {!b.ahead && (
                <text x={cx} y={numberY} className="cc-value" textAnchor="middle" data-draw="bar-value" data-i={i}>{fmt(b.done)}</text>
              )}
              <text x={cx} y={H - 6} className={`cc-axis${b.now ? " now" : ""}`} textAnchor="middle">{b.label}</text>
            </g>
          );
        })}
      </svg>
      <ul className="cc-legend" aria-hidden>
        <li><span className="cc-swatch" />Done</li>
        <li><span className="cc-mark" />{markName}</li>
      </ul>
    </>
  );
}

function ThisWeek({ chart }: { chart: ThisWeekChart }) {
  const figure = useDrawIn();
  const bars = chart.days.map((d, i): Bar => ({
    label: d.day, done: d.done_met_hours, mark: d.target_met_hours, ahead: i > chart.today_index, now: i === chart.today_index,
  }));
  const said = chart.days
    .map((d, i) => (i > chart.today_index ? `${d.day}: target ${fmt(d.target_met_hours)}` : `${d.day}: ${fmt(d.done_met_hours)} done, target ${fmt(d.target_met_hours)}`))
    .join("; ");
  return (
    <figure className="chat-chart" ref={figure}>
      <figcaption>
        <b>This week</b>
        <span className="num">{fmt(chart.done_met_hours)}<small> of {fmtGoal(chart.goal_met_hours)} MET-hours</small></span>
      </figcaption>
      <Bars bars={bars} markName="Day's target" label={`This week in MET-hours, day by day. ${said}.`} />
    </figure>
  );
}

function PastWeeks({ chart }: { chart: PastWeeksChart }) {
  const figure = useDrawIn();
  const bars = chart.weeks.map((w): Bar => ({ label: w.label, done: w.done_met_hours, mark: w.goal_met_hours }));
  const said = chart.weeks.map((w) => `week of ${w.label}: ${fmt(w.done_met_hours)} of ${fmtGoal(w.goal_met_hours)}${w.trophy ? ", goal reached" : ""}`).join("; ");
  const reached = chart.weeks.filter((w) => w.trophy).length;
  return (
    <figure className="chat-chart" ref={figure}>
      <figcaption>
        <b>Last {chart.weeks.length === 1 ? "week" : `${chart.weeks.length} weeks`}</b>
        <span className="xs muted">{reached ? `Goal reached in ${reached}` : "MET-hours a week"}</span>
      </figcaption>
      <Bars bars={bars} markName="Weekly goal" label={`MET-hours in each of the last ${chart.weeks.length} weeks: ${said}.`} />
      <p className="cc-note">Each bar is a week, labeled with its Sunday.</p>
    </figure>
  );
}

function Vo2Max({ chart }: { chart: Vo2MaxChart }) {
  const figure = useDrawIn();
  const values = chart.readings.map((r) => r.ml_kg_min);
  const lo = Math.min(...values) - 1;
  const hi = Math.max(...values) + 1;
  const left = 16;
  const x = (i: number) => (values.length === 1 ? W / 2 : left + (i * (W - 2 * left)) / (values.length - 1));
  const y = (v: number) => TOP + 6 + (1 - (v - lo) / (hi - lo)) * (H - TOP - BOTTOM - 12);
  const path = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const latest = chart.readings[chart.readings.length - 1];
  // Drawing in, the number follows the line: from the first reading to the latest.
  const shown = useCountIn(latest.ml_kg_min, values[0], useContext(Drawing) ? "count" : undefined);
  return (
    <figure className="chat-chart" ref={figure}>
      <figcaption>
        <b>VO2 max</b>
        <span className="num">{onTheWay(shown, latest.ml_kg_min)}<small> mL/kg/min in {latest.label}</small></span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="cc-svg" role="img" aria-label={`VO2 max by month, in mL/kg/min: ${chart.readings.map((r) => `${r.label} ${r.ml_kg_min}`).join(", ")}.`}>
        <line x1="0" x2={W} y1={H - BOTTOM} y2={H - BOTTOM} stroke="var(--line-strong)" strokeWidth="1" />
        <path d={path} fill="none" stroke="var(--good)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" data-draw="line" />
        {chart.readings.map((r, i) => {
          const last = i === values.length - 1;
          return (
            <g key={r.month}>
              <g data-draw="point">
              <circle cx={x(i)} cy={y(r.ml_kg_min)} r={last ? 4 : 3} fill={last ? "var(--good)" : "var(--surface)"} stroke="var(--good)" strokeWidth="1.8" />
              <text x={x(i)} y={y(r.ml_kg_min) - 8} className="cc-value" textAnchor="middle">{r.ml_kg_min}</text>
              </g>
              <text x={x(i)} y={H - 6} className={`cc-axis${last ? " now" : ""}`} textAnchor="middle">{r.label}</text>
            </g>
          );
        })}
      </svg>
      <p className="cc-note">One reading a month, from your Fitbit's estimate.</p>
    </figure>
  );
}

function Workouts({ chart }: { chart: WorkoutsChart }) {
  const figure = useDrawIn();
  const oneDay = chart.from === chart.to;
  return (
    <figure className="chat-chart" ref={figure}>
      <figcaption>
        <b>{oneDay ? `Workouts on ${shortDay(chart.from)}` : "Your workouts"}</b>
        {!oneDay && <span className="xs muted">{shortDay(chart.from)} to {shortDay(chart.to)}</span>}
      </figcaption>
      <table className="cc-table">
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Activity</th>
            <th scope="col" className="n">Min</th>
            <th scope="col" className="n">MET-h</th>
            <th scope="col" className="n"><abbr title="Average heart rate, beats per minute">Avg HR</abbr></th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
          {chart.rows.map((r, i) => {
            const unconfirmed = unconfirmedLabel(r);
            return (
              <tr key={i} className={unconfirmed ? "unconfirmed" : undefined} data-draw="row">
                <td>{shortDay(r.date)}<small>{r.day}</small></td>
                <td>{r.activity}{unconfirmed && <small className="cc-flag">{unconfirmed}</small>}</td>
                <td className="n num">{r.minutes}</td>
                <td className="n num">{fmt(r.met_hours)}</td>
                <td className="n num">{r.avg_heart_rate ?? <span aria-label="not recorded">–</span>}</td>
                <td>{sourceLabel(r.source)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {chart.rows.some((r) => r.unconfirmed) && (
        <p className="cc-note">An unconfirmed workout came from your Fitbit. It counts at the value shown until you confirm what it was on Today.</p>
      )}
    </figure>
  );
}
