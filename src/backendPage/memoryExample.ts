/**
 * One user's Memory: what the card of Save user data shows with "See the data", to make the
 * shape of what Memory keeps something to see. It is in the shape memory.read(user) gives back
 * (app/memory.py in the backend): the seven groups, each as the backend reads it.
 *
 * It is an example made for the page, for showing only (Kate, 2026-12-09): not a user anyone
 * stored, and not kept in step with the backend by a test. The user is Maya, and her walk on
 * Dec 8 is the walk of "One workout's journey" (journey.ts). Lists are cut to a few items.
 */

export const MEMORY_TITLE = "One user's Memory";
/** On the card, under the title: what the example is. */
export const MEMORY_HINT = "An example user, to show what Memory keeps.";
/** Above the data, beside the way back to the diagram. */
export const MEMORY_LABEL = "One user's Memory · an example: Maya";
/** Above the JSON: where it comes from, and that it is cut short. */
export const MEMORY_HOW = "read(user) gives back seven groups, in this shape. Lists are cut to a few items.";

export const MEMORY_EXAMPLE = `{
  "who": {
    "name": "Maya",
    "fitbit_connected": true
  },
  "preferences": {
    "categories": { "Walking": "like", "Dancing": "like" },
    "equipment": { "home": [], "gym": null },
    "no_vigorous": false
  },
  "goals": [
    {
      "week_start": "2026-12-06",
      "goal_met_hours": 7.5,
      "goal_set_by": "default",
      "plan": ["off", "10", "10", "10", "10", "10", "off"]
    }
  ],
  "daily": {
    "check_ins": [
      {
        "date": "2026-12-08", "minutes": 10, "place": "outside",
        "energy": "normal", "mood": "good"
      }
    ],
    "suggestions": [
      {
        "id": "s-1208", "date": "2026-12-08", "place": "outside",
        "activity_code": null, "activity_name": "Walking",
        "outcome": "accepted", "reason": null, "note": null
      }
    ],
    "workouts": [
      {
        "id": "users/111/dataTypes/exercise/dataPoints/8841",
        "date": "2026-12-08", "activity_code": null, "activity_name": "Walking",
        "met": 3.8, "duration_min": 30, "source": "fitbit",
        "confirmed": true, "band": "fairly", "start_time": "12:15 pm"
      }
    ],
    "app_opens": ["2026-12-07", "2026-12-08", "2026-12-09"]
  },
  "health": {
    "vo2_max": [
      { "month": "2026-11", "ml_kg_min": 36.0, "source": "fitbit" },
      { "month": "2026-12", "ml_kg_min": 35.0, "source": "fitbit" }
    ],
    "heart_rates": [
      {
        "workout_id": "users/111/dataTypes/exercise/dataPoints/8841",
        "avg_bpm": 112
      }
    ]
  },
  "chat": [
    {
      "id": "u-1208-1", "role": "user",
      "text": "How much did I do this week?",
      "at": "2026-12-08T18:02:10Z", "reply": null, "app": null
    },
    {
      "id": "a-1208-2", "role": "agent",
      "text": "1.9 of your 7.5 MET-hours so far, all from Tuesday's walk.",
      "at": "2026-12-08T18:02:13Z", "reply": "model", "app": null
    }
  ],
  "other": {
    "today": { "step": "done", "boost": false }
  }
}`;

/** The seven groups, in the order read(user) gives them back. Each has its own colour on the page (styles.css). */
export const MEMORY_GROUPS = ["who", "preferences", "goals", "daily", "health", "chat", "other"] as const;
export type MemoryGroup = (typeof MEMORY_GROUPS)[number];

/**
 * The example cut into its seven groups, to draw each in its own block: the opening brace, each
 * group with its lines (from its name to its closing bracket), and the closing brace.
 */
export function groupsOf(text: string): { name: MemoryGroup; lines: string[] }[] {
  const lines = text.split("\n").slice(1, -1);
  const groups: { name: MemoryGroup; lines: string[] }[] = [];
  for (const line of lines) {
    const start = line.match(/^ {2}"(\w+)":/);
    if (start) groups.push({ name: start[1] as MemoryGroup, lines: [] });
    groups[groups.length - 1]?.lines.push(line);
  }
  return groups;
}

/** What a piece of a line is, for its colour: a field's name, a text, a number (or true, false, null), or the rest. */
export type TokenKind = "key" | "text" | "value" | "plain";

/** A line of the example in pieces, each with its kind. A text followed by a colon is a field's name. */
export function tokensOf(line: string): { text: string; kind: TokenKind }[] {
  const out: { text: string; kind: TokenKind }[] = [];
  const pattern = /("(?:[^"\\]|\\.)*")(?=\s*:)|("(?:[^"\\]|\\.)*")|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g;
  let at = 0;
  for (const m of line.matchAll(pattern)) {
    if (m.index! > at) out.push({ text: line.slice(at, m.index), kind: "plain" });
    out.push({ text: m[0], kind: m[1] ? "key" : m[2] ? "text" : "value" });
    at = m.index! + m[0].length;
  }
  if (at < line.length) out.push({ text: line.slice(at), kind: "plain" });
  return out;
}
