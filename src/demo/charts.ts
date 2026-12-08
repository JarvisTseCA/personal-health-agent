/**
 * The four charts Chat can show, made in the app for a demo flow. With the backend they arrive
 * with a reply (backend/app/chat_data.py); a demo asks no one, so here the same four shapes are
 * filled from the demo user's own weeks, with the numbers the app's calculator works out.
 * The rounding and the counts (four weeks, six readings, fourteen days) are the backend's.
 */
import { getVariant } from "../lib/activities";
import { DAY_NAMES, type SessionWithCredit } from "../lib/met";
import { MONTHS, shortDay } from "../services/chatCharts";
import { buildAgentContext, weekStart } from "../services/context";
import type { AppState, PastWeeksChart, ThisWeekChart, Vo2MaxChart, WorkoutRow, WorkoutsChart } from "../state/types";

/** Full weeks in "past_weeks", ending with last week */
const PAST_WEEKS = 4;
/** Monthly readings in "vo2_max", ending with this month's */
const VO2_READINGS = 6;
/** Days in "workouts", ending today */
const WORKOUT_DAYS = 14;

/** A number to one decimal, halves rounded up, as the screens write MET-hours. */
const shown = (value: number) => Math.floor(value * 10 + 0.5) / 10;
/** A weekly goal, or a MET value: up to two decimals. */
const goalShown = (value: number) => Math.floor(value * 100 + 0.5) / 100;

const two = (n: number) => String(n).padStart(2, "0");
/** "2026-11-23" */
const iso = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const plusDays = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);

/** A bar for each day of this week, with the day's target. */
export function thisWeekChart(state: AppState): ThisWeekChart {
  const ctx = buildAgentContext(state);
  const sunday = weekStart(0);
  return {
    kind: "chart",
    chart: "this_week",
    day: null,
    week_start: iso(sunday),
    today_index: state.todayIndex,
    goal_met_hours: goalShown(ctx.goal),
    done_met_hours: shown(ctx.week.done),
    days: DAY_NAMES.map((day, i) => ({
      day,
      date: iso(plusDays(sunday, i)),
      done_met_hours: shown(ctx.week.doneByDay[i]),
      target_met_hours: shown(ctx.targets[i]),
    })),
  };
}

/** A bar for each of the last four full weeks, oldest first, with the week's goal. */
export function pastWeeksChart(state: AppState): PastWeeksChart {
  const weeks = buildAgentContext(state).past.slice(-PAST_WEEKS).map((w) => ({
    week_start: iso(w.start),
    label: shortDay(iso(w.start)),
    done_met_hours: shown(w.totals.done),
    goal_met_hours: goalShown(w.goal),
    trophy: w.trophy,
  }));
  return { kind: "chart", chart: "past_weeks", day: null, weeks };
}

/** The last six monthly VO2 max readings, oldest first. The last one is this month's. */
export function vo2Chart(state: AppState): Vo2MaxChart {
  const values = (state.vo2 ?? []).slice(-VO2_READINGS);
  const now = new Date();
  const readings = values.map((value, i) => {
    const month = new Date(now.getFullYear(), now.getMonth() - (values.length - 1 - i), 1);
    return { month: `${month.getFullYear()}-${two(month.getMonth() + 1)}`, label: MONTHS[month.getMonth()], ml_kg_min: value };
  });
  return { kind: "chart", chart: "vo2_max", day: null, readings };
}

function rowOf(s: SessionWithCredit, sunday: Date): WorkoutRow {
  return {
    date: iso(plusDays(sunday, s.dayIndex)),
    day: DAY_NAMES[s.dayIndex],
    activity: getVariant(s.variantId).family.name,
    minutes: s.durationMin,
    met_hours: shown(s.credit),
    avg_heart_rate: s.avgHeartRate != null ? Math.round(s.avgHeartRate) : null,
    source: s.source,
    unconfirmed: !s.confirmed,
    // While unconfirmed: the MET it counts at for now.
    counted_met: s.confirmed ? null : goalShown(s.met),
  };
}

/** A table of the workouts of the last two weeks, newest first. */
export function workoutsChart(state: AppState): WorkoutsChart {
  const ctx = buildAgentContext(state);
  const today = plusDays(weekStart(0), state.todayIndex);
  const from = iso(plusDays(today, -(WORKOUT_DAYS - 1)));
  const to = iso(today);
  const rows = [
    ...ctx.past.flatMap((w) => w.totals.sessions.map((s) => rowOf(s, w.start))),
    ...ctx.week.sessions.map((s) => rowOf(s, weekStart(0))),
  ].filter((row) => row.date >= from && row.date <= to);
  // Newest day first; within a day, in the order they were done.
  const newestFirst = rows.map((row, i) => ({ row, i })).sort((a, b) => (a.row.date === b.row.date ? a.i - b.i : a.row.date < b.row.date ? 1 : -1)).map(({ row }) => row);
  return { kind: "chart", chart: "workouts", day: null, from, to, rows: newestFirst };
}
