/**
 * One workout's journey: the same walk at three points on its way from the watch to Memory.
 * The cards of Fitbit sync and Fitbit show it, to make the path of the data something to see.
 *
 * It is an example made for the page, not a workout anyone stored. The three forms are kept
 * true to each other and to the code: the second is what the backend makes of the first
 * (fitbit_data.py in the backend), and the row is what the frontend then sends to Memory
 * (lib/fitbit.ts, services/toMemory.ts). journey.test.ts checks both.
 */
import type { DiagramIcon } from "./Diagram";

export const JOURNEY_TITLE = "One workout's journey";
export const SEE_DATA = "See the data →";
/** Under the three parts: before one is chosen, and once one is. */
export const PART_HINT = "An example walk, to show the path. Or click a part.";
export const PART_HINT_CHOSEN = "Click another part to light up its data.";
/** Above the data, beside the way back to the diagram. */
export const DATA_LABEL = "One workout's journey · an example walk";

export interface Part {
  /** Names the part's colour in the styles */
  id: "fitbit" | "backend" | "memory";
  name: string;
  icon: DiagramIcon;
  /** On its card: what the data is here, and what marks it */
  line: string;
  sub: string;
  /** Above its data, after its name */
  title: string;
  /** Above its data, from the second part on: what was done to the data on the way here */
  how?: string;
}

export const PARTS: Part[] = [
  {
    id: "fitbit", name: "Fitbit", icon: "watch", line: "Raw JSON", sub: "UTC time, seconds",
    title: "raw JSON, as Google sends it",
  },
  {
    id: "backend", name: "Backend", icon: "sync", line: "Simpler JSON", sub: "Own clock, minutes",
    title: "simpler JSON",
    how: "Kept: type, start, duration, heart rate. Time moved to the user's clock (17:15 UTC − 5 h = 12:15); seconds became minutes.",
  },
  {
    id: "memory", name: "Memory", icon: "database", line: "A table row", sub: "Workouts table",
    title: "one row of the workouts table",
    how: "WALKING with mostly moderate heart rate = a regular walk, 3.8 MET. The frontend saves it; Memory stores one row.",
  },
];

/** The walk as Google's Health API sends it. */
export const RAW = `{
  "name": "users/111/dataTypes/exercise/dataPoints/8841",
  "exercise": {
    "exerciseType": "WALKING",
    "displayName": "Walk",
    "interval": {
      "startTime": "2026-12-08T17:15:00Z",
      "startUtcOffset": "-18000s",
      "endTime": "2026-12-08T17:45:00Z",
      "endUtcOffset": "-18000s"
    },
    "activeDuration": "1800s",
    "metricsSummary": {
      "averageHeartRateBeatsPerMinute": "112",
      "heartRateZoneDurations": {
        "lightTime": "300s",
        "moderateTime": "1500s"
      }
    }
  }
}`;

/** The same walk as the backend hands it to the frontend. */
export const SIMPLE = `{
  "id": "users/111/dataTypes/exercise/dataPoints/8841",
  "exercise_type": "WALKING",
  "name": "Walk",
  "start": "2026-12-08T12:15:00",
  "duration_min": 30,
  "avg_heart_rate": 112,
  "zone_min": { "light": 5, "moderate": 25, "vigorous": 0, "peak": 0 }
}`;

/**
 * The same walk as one row of Memory's workouts table: every column of the table, in the
 * table's order, with this row's value. activity_code is empty: the walk is one of the
 * frontend's own activities, not one from the activity table.
 */
export const ROW: [column: string, value: string][] = [
  ["user_id", "demo.maya"],
  ["id", "users/111/dataTypes/exercise/dataPoints/8841"],
  ["date", "2026-12-08"],
  ["activity_code", ""],
  ["activity_name", "Walking"],
  ["met", "3.8"],
  ["duration_min", "30"],
  ["source", "fitbit"],
  ["confirmed", "1"],
  ["band", "fairly"],
  ["start_time", "12:15 pm"],
];
