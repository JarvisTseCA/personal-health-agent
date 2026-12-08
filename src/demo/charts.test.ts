/**
 * The demo's four charts: the shapes the backend sends, filled with the app's own numbers.
 */
import { describe, expect, it } from "vitest";
import { fmt } from "../lib/met";
import { readChart } from "../services/chatCharts";
import { buildAgentContext } from "../services/context";
import { reducer } from "../state/store";
import { pastWeeksChart, thisWeekChart, vo2Chart, workoutsChart } from "./charts";
import { opened, startOf } from "./reel";

/** Priya on her Thursday, as Chat's flows start. */
const priya = () => opened(startOf("priya", 4));

describe("the charts a demo shows in Chat", () => {
  it("are charts the app's own check takes as they are", () => {
    const state = priya();
    for (const chart of [thisWeekChart(state), pastWeeksChart(state), vo2Chart(state), workoutsChart(state)]) {
      expect(readChart(JSON.parse(JSON.stringify(chart)))).toEqual(chart);
    }
  });

  it("this week: seven days from Sunday, each with what is done and its target, as Today and Progress show them", () => {
    const state = priya();
    const ctx = buildAgentContext(state);
    const chart = thisWeekChart(state);
    expect(chart.days.map((d) => d.day)).toEqual(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
    expect(chart.today_index).toBe(4);
    expect(chart.days[0].date).toBe(chart.week_start);
    expect(chart.days.map((d) => fmt(d.done_met_hours))).toEqual(ctx.week.doneByDay.map(fmt));
    expect(chart.days.map((d) => fmt(d.target_met_hours))).toEqual(ctx.targets.map(fmt));
    expect(fmt(chart.done_met_hours)).toBe(fmt(ctx.week.done));
    expect(chart.goal_met_hours).toBe(ctx.goal);
    // Nothing is done on the days that haven't come yet.
    expect(chart.days.slice(5).every((d) => d.done_met_hours === 0)).toBe(true);
  });

  it("the last four weeks: full weeks only, oldest first, ending with last week, each with its goal and trophy", () => {
    const state = priya();
    const past = buildAgentContext(state).past;
    const chart = pastWeeksChart(state);
    expect(chart.weeks).toHaveLength(4);
    expect(chart.weeks.map((w) => fmt(w.done_met_hours))).toEqual(past.slice(-4).map((w) => fmt(w.totals.done)));
    expect(chart.weeks.map((w) => w.trophy)).toEqual(past.slice(-4).map((w) => w.trophy));
    expect(chart.weeks.map((w) => w.goal_met_hours)).toEqual(past.slice(-4).map((w) => w.goal));
    const starts = chart.weeks.map((w) => w.week_start);
    expect([...starts].sort()).toEqual(starts);
    // Last week ends the day before this week begins: seven days before this week's Sunday.
    const thisSunday = new Date(`${thisWeekChart(state).week_start}T00:00:00`);
    const lastSunday = new Date(`${starts[3]}T00:00:00`);
    expect(Math.round((thisSunday.getTime() - lastSunday.getTime()) / 86_400_000)).toBe(7);
  });

  it("VO2 max: the last six monthly readings, oldest first, one month apart", () => {
    const state = priya();
    const chart = vo2Chart(state);
    expect(chart.readings.map((r) => r.ml_kg_min)).toEqual(state.vo2!.slice(-6));
    expect(chart.readings).toHaveLength(6);
    const months = chart.readings.map((r) => Number(r.month.slice(0, 4)) * 12 + Number(r.month.slice(5, 7)));
    expect(months.map((m) => m - months[0])).toEqual([0, 1, 2, 3, 4, 5]);
    for (const r of chart.readings) expect(r.month).toMatch(/^\d{4}-\d{2}$/);
  });

  it("workouts: the last fourteen days up to today, newest first, with what each one counted", () => {
    const state = priya();
    const chart = workoutsChart(state);
    expect(chart.rows.length).toBeGreaterThan(2);
    const dates = chart.rows.map((r) => r.date);
    expect([...dates].sort().reverse()).toEqual(dates);
    for (const row of chart.rows) {
      expect(row.date >= chart.from && row.date <= chart.to).toBe(true);
      expect(row.unconfirmed).toBe(false);
      expect(row.counted_met).toBeNull();
    }
    const days = (new Date(`${chart.to}T00:00:00`).getTime() - new Date(`${chart.from}T00:00:00`).getTime()) / 86_400_000;
    expect(Math.round(days)).toBe(13);
    // This week's rows add up to this week's total.
    const thisWeek = chart.rows.filter((r) => r.date >= thisWeekChart(state).week_start);
    expect(fmt(thisWeek.reduce((sum, r) => sum + r.met_hours, 0))).toBe(fmt(buildAgentContext(state).week.done));
  });

  it("marks a workout the user hasn't confirmed yet, with the MET it counts at for now", () => {
    // Alex's Wednesday after a sync: one unplanned workout, waiting for "Right?".
    const state = opened(startOf("alex", 3));
    const before = workoutsChart(state).rows.length;
    const chart = workoutsChart(reducer(state, { type: "sync" }));
    expect(chart.rows).toHaveLength(before + 1);
    expect(chart.rows[0]).toMatchObject({ day: "Wed", minutes: 32, source: "fitbit", unconfirmed: true, counted_met: 6 });
    expect(readChart(JSON.parse(JSON.stringify(chart)))).toEqual(chart);
  });
});
