/**
 * One workout's journey: the example walk in its three forms. It is made up for the page, so
 * these tests hold it to the real rules: each form has to be what the code would make of the
 * one before it.
 */
import { describe, expect, it } from "vitest";
import { getVariant } from "../lib/activities";
import { bandOf, clockTime, EXERCISE_VARIANTS, type FitbitWorkout } from "../lib/fitbit";
import { linesOf } from "./code";
import { PARTS, RAW, ROW, SIMPLE } from "./journey";

const raw = JSON.parse(RAW);
const simple = JSON.parse(SIMPLE) as FitbitWorkout;
const row = Object.fromEntries(ROW);
/** "1800s" → 1800, as the backend reads Google's durations (seconds() in fitbit_data.py). */
const seconds = (duration?: string) => (duration ? Number(duration.slice(0, -1)) : 0);

describe("the example walk", () => {
  it("the simpler JSON is what the backend makes of the raw JSON", () => {
    const ex = raw.exercise;
    const zones = ex.metricsSummary.heartRateZoneDurations;
    // Its own clock: the UTC start moved by the offset, with no zone left on it.
    const start = new Date(Date.parse(ex.interval.startTime) + seconds(ex.interval.startUtcOffset) * 1000).toISOString().slice(0, 19);
    expect(simple).toEqual({
      id: raw.name,
      exercise_type: ex.exerciseType,
      name: ex.displayName,
      start,
      duration_min: Math.round(seconds(ex.activeDuration) / 60),
      avg_heart_rate: Math.round(Number(ex.metricsSummary.averageHeartRateBeatsPerMinute)),
      zone_min: Object.fromEntries(["light", "moderate", "vigorous", "peak"].map((z) => [z, seconds(zones[`${z}Time`]) / 60])),
    });
    expect(start).toBe("2026-12-08T12:15:00");
    // The active time is the whole walk: it ends when the minutes are over.
    expect((Date.parse(ex.interval.endTime) - Date.parse(ex.interval.startTime)) / 1000).toBe(seconds(ex.activeDuration));
  });

  it("the row is what the frontend sends to Memory for it", () => {
    // Mostly moderate heart rate: Fitbit's "fairly active" band, and for a walk the regular one.
    const band = bandOf(simple);
    expect(band).toBe("fairly");
    const { family, variant } = getVariant(EXERCISE_VARIANTS[simple.exercise_type][band]);
    expect(variant.id).toBe("walking-moderate");
    expect(row).toMatchObject({
      id: simple.id,
      date: simple.start.slice(0, 10),
      activity_code: "",                 // not from the activity table, so Memory gets no code
      activity_name: family.name,
      met: String(variant.met),
      duration_min: String(simple.duration_min),
      source: "fitbit",
      band,
      start_time: clockTime(simple.start),
    });
    expect([row.activity_name, row.met, row.start_time]).toEqual(["Walking", "3.8", "12:15 pm"]);
  });

  it("the row has the columns of Memory's workouts table, in the table's order", () => {
    const memory = linesOf("app/memory.py");
    const from = memory.indexOf("CREATE TABLE IF NOT EXISTS memory_daily_workouts (");
    const to = memory.indexOf(");", from);
    const columns = memory.slice(from + 1, to).map((l) => l.trim().split(/\s+/)[0]).filter((name) => /^[a-z_]+$/.test(name));
    expect(ROW.map(([column]) => column)).toEqual(columns);
    expect(columns).toHaveLength(11);
  });

  it("the notes between the forms say what the numbers show", () => {
    // 17:15 UTC, five hours behind, is 12:15.
    expect(raw.exercise.interval.startTime).toContain("T17:15:00Z");
    expect(seconds(raw.exercise.interval.startUtcOffset)).toBe(-5 * 3600);
    expect(PARTS[1].how).toContain("17:15 UTC − 5 h = 12:15");
    expect(PARTS[2].how).toContain(`${row.met} MET`);
    expect(PARTS[0].how).toBeUndefined();
  });
});
