/**
 * Showing the user's own data in Chat: the app's side (the backend's is backend/app/chat_data.py
 * and chat_show.py).
 *
 * With a reply the backend can send one of four fixed charts, as data: this week day by day,
 * the last full weeks, VO2 max by month, and a table of recent workouts. The numbers are the
 * backend's, the same as on Today and Progress. The app draws each one a fixed way
 * (components/ChatChart.tsx) and keeps it with its message, so it looks the same later.
 *
 * When the user asked about a day without workouts and has a Fitbit, the reply is an offer
 * to get the latest from it, with two buttons. Yes: the app does what the Sync Fitbit button
 * on Today does and asks the agent again. That is the one thing about the user's health data
 * Chat can set off.
 *
 * Everything that arrives is checked here, field by field: what doesn't fit is not shown.
 */
import type { ChatChart, ChatMessage, SyncOffer, WorkoutRow } from "../state/types";

type Raw = Record<string, unknown>;

const isRaw = (x: unknown): x is Raw => !!x && typeof x === "object" && !Array.isArray(x);
const isText = (x: unknown, max = 80): x is string => typeof x === "string" && x.trim() !== "" && x.length <= max;
const isNumber = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0 && x < 100000;
const isDate = (x: unknown): x is string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);

/** A list of 1 to `most` entries, each read by `one`; null when any entry doesn't fit. */
function listOf<T>(raw: unknown, most: number, one: (entry: Raw) => T | null): T[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > most) return null;
  const out: T[] = [];
  for (const entry of raw) {
    const read = isRaw(entry) ? one(entry) : null;
    if (!read) return null;
    out.push(read);
  }
  return out;
}

function workoutRow(r: Raw): WorkoutRow | null {
  if (!isDate(r.date) || !isText(r.day, 3) || !isText(r.activity, 120) || !isNumber(r.minutes) || !isNumber(r.met_hours)) return null;
  if (r.source !== "fitbit" && r.source !== "manual") return null;
  if (r.avg_heart_rate !== null && !isNumber(r.avg_heart_rate)) return null;
  if (typeof r.unconfirmed !== "boolean" || (r.counted_met !== null && !isNumber(r.counted_met))) return null;
  return {
    date: r.date, day: r.day, activity: r.activity, minutes: r.minutes, met_hours: r.met_hours,
    avg_heart_rate: r.avg_heart_rate, source: r.source, unconfirmed: r.unconfirmed, counted_met: r.counted_met,
  };
}

/** A chart as the backend sent it, or as Memory kept it, checked. null when it isn't one of the four as the app draws them. */
export function readChart(raw: unknown): ChatChart | null {
  if (!isRaw(raw) || raw.kind !== "chart") return null;
  const day = isDate(raw.day) ? raw.day : null;
  switch (raw.chart) {
    case "this_week": {
      const days = listOf(raw.days, 7, (d) => (
        isText(d.day, 3) && isDate(d.date) && isNumber(d.done_met_hours) && isNumber(d.target_met_hours)
          ? { day: d.day, date: d.date, done_met_hours: d.done_met_hours, target_met_hours: d.target_met_hours }
          : null
      ));
      const today = raw.today_index;
      if (!days || days.length !== 7 || !isDate(raw.week_start) || !isNumber(raw.goal_met_hours) || !isNumber(raw.done_met_hours)) return null;
      if (!isNumber(today) || !Number.isInteger(today) || today > 6) return null;
      return { kind: "chart", chart: "this_week", day, week_start: raw.week_start, today_index: today, goal_met_hours: raw.goal_met_hours, done_met_hours: raw.done_met_hours, days };
    }
    case "past_weeks": {
      const weeks = listOf(raw.weeks, 8, (w) => (
        isDate(w.week_start) && isText(w.label, 12) && isNumber(w.done_met_hours) && isNumber(w.goal_met_hours) && typeof w.trophy === "boolean"
          ? { week_start: w.week_start, label: w.label, done_met_hours: w.done_met_hours, goal_met_hours: w.goal_met_hours, trophy: w.trophy }
          : null
      ));
      return weeks && { kind: "chart", chart: "past_weeks", day, weeks };
    }
    case "vo2_max": {
      const readings = listOf(raw.readings, 12, (r) => (
        isText(r.month, 7) && isText(r.label, 12) && isNumber(r.ml_kg_min) ? { month: r.month, label: r.label, ml_kg_min: r.ml_kg_min } : null
      ));
      return readings && { kind: "chart", chart: "vo2_max", day, readings };
    }
    case "workouts": {
      const rows = listOf(raw.rows, 100, workoutRow);
      if (!rows || !isDate(raw.from) || !isDate(raw.to)) return null;
      return { kind: "chart", chart: "workouts", day, from: raw.from, to: raw.to, rows };
    }
    default:
      return null;
  }
}

/** The offer to sync, checked: from the backend, or as Memory kept it. */
export function readSyncOffer(raw: unknown): SyncOffer | null {
  if (!isRaw(raw) || raw.kind !== "offer_sync") return null;
  const { yes, no, declined } = raw;
  if (!isText(yes, 40) || !isText(no, 40) || !isText(declined, 300)) return null;
  const answer = raw.answer === "yes" || raw.answer === "no" ? raw.answer : undefined;
  return { kind: "offer_sync", yes, no, declined, ...(answer ? { answer } : {}) };
}

export type OpenSyncOffer = ChatMessage & { attached: SyncOffer };

/** The agent's offer to sync that still waits for the user's yes or no: the last thing said, not answered yet. */
export function openSyncOffer(chat: ChatMessage[]): OpenSyncOffer | undefined {
  const last = chat[chat.length - 1];
  return last?.role === "agent" && last.attached?.kind === "offer_sync" && !last.attached.answer ? (last as OpenSyncOffer) : undefined;
}

// A message that starts with a yes, or with a no. The backend reads the answer to its offer by
// the same rule (answered_the_offer in backend/app/chat_show.py), so the two agree on whether a sync happened.
const STARTS_WITH_YES = /^[^\p{L}\p{N}_]*(?:(?:yes|y|ok|okay|sure|yep|yeah|sync|please do|go ahead)(?![\p{L}\p{N}_])|好|是|同步)/iu;
const STARTS_WITH_NO = /^[^\p{L}\p{N}_]*(?:(?:no|n|nope|nah|not now|don['’]?t|never ?mind|cancel)(?![\p{L}\p{N}_])|不|取消|算了)/iu;

/**
 * A typed answer to "Want me to get the latest from your Fitbit?", in place of a button: a
 * message that starts with a yes ("yes please sync") or with a no. Looser than a typed answer
 * to "Save it?" (typedAnswer in chatChanges.ts), because a sync changes no setting.
 */
export function answerToOffer(text: string, offer: { yes: string; no: string }): "yes" | "no" | null {
  const t = text.trim();
  if (!t) return null;
  if (t === offer.yes || STARTS_WITH_YES.test(t)) return "yes";
  if (t === offer.no || STARTS_WITH_NO.test(t)) return "no";
  return null;
}

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-11-23" as "Nov 23". */
export function shortDay(date: string): string {
  return `${MONTHS[Number(date.slice(5, 7)) - 1] ?? ""} ${Number(date.slice(8, 10))}`.trim();
}

/** Where a workout came from, as the table says it (the Progress list says "from Fitbit" and "logged by you"). */
export function sourceLabel(source: WorkoutRow["source"]): string {
  return source === "fitbit" ? "Fitbit" : "Logged by you";
}

/** The mark on a workout the user hasn't confirmed yet, in the Progress list's words (lib/sessionMeta.ts). */
export function unconfirmedLabel(row: WorkoutRow): string | null {
  return row.unconfirmed ? `Unconfirmed, counted at ${row.counted_met ?? 3} MET` : null;
}
