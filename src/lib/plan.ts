/**
 * Weekly planning and daily targets.
 *
 * The user marks the days they can't exercise at all ("off") and how much
 * time they have on the rest, from the same list as Today's check-in
 * (0, 5, 10, 30 or 45+ min; 0 means desk moves only). The weekly goal never drops because of off
 * days; it is split across the available days, weighted by their time:
 *
 *   daily target(d) = MET-hours left × minutes on d / minutes on all remaining days
 *
 * A day's target stays within its planned time: at most its minutes at CAP_MET (6 MET, where
 * vigorous starts), so 10 min holds at most 1.0 MET-hours. What a day can't hold goes to the other
 * days that still have room; a 45+ min day has no limit. What no day can hold is "unplanned"
 * (unplannedLeft): the plan's time is too short for the goal, and the app says so.
 *
 * Today's target is fixed at the start of the day (what's left before today,
 * split over today and the days after it), so silver is judged against a
 * number that doesn't move while you work out. Anything done today then
 * re-divides the rest of the week, so extra effort today lowers later days.
 * Later days assume today's target gets met; if it doesn't, tomorrow's
 * start-of-day split picks up the shortfall.
 */
export type DaySlot = "off" | "0" | "5" | "10" | "30" | "45";

export const SLOT_MINUTES: Record<DaySlot, number> = { off: 0, "0": 0, "5": 5, "10": 10, "30": 30, "45": 45 };
export const SLOT_LABEL: Record<DaySlot, string> = { off: "Off", "0": "0 min", "5": "5 min", "10": "10 min", "30": "30 min", "45": "45+ min" };
export const SLOT_HINT: Record<DaySlot, string> = {
  off: "Can't exercise", "0": "Desk moves only", "5": "About 5 min", "10": "About 10 min", "30": "About 30 min", "45": "45 min or more",
};
export const SLOTS: DaySlot[] = ["off", "0", "5", "10", "30", "45"];
/** How the options are laid out on Today and Progress: Off / 0, 5, 10, 30 min / 45+ min. */
export const SLOT_ROWS: DaySlot[][] = [["off"], ["0", "5", "10", "30"], ["45"]];

export type WeekPlan = DaySlot[];

export const DEFAULT_PLAN: WeekPlan = ["30", "off", "30", "10", "off", "45", "10"];

/** The plan a new user leaves onboarding with: every day starts at 10 min, and Today's first conversation changes the days that differ. */
export const START_PLAN: WeekPlan = ["10", "10", "10", "10", "10", "10", "10"];

/**
 * Where a day's time came from. The weekly planning session sets every day
 * ("plan"), and the app puts each day's time on the user's calendar as an
 * exercise block. If the user edits a block on their calendar, that day's
 * time follows the block ("calendar"). Empty space on the calendar is never
 * treated as free time: only these two sources count.
 */
export type DaySource = "plan" | "calendar";
export const ALL_FROM_PLAN: DaySource[] = Array(7).fill("plan");

/** Saves from before calendar blocks: every day came from the plan. */
export function migrateSources(sources: readonly string[] | undefined): DaySource[] {
  return Array.from({ length: 7 }, (_, i) => (sources?.[i] === "calendar" ? "calendar" : "plan"));
}

/**
 * Demo stand-in for the user shortening a day's exercise block on their
 * calendar: the next shorter time on the list (45 → 30 → 10 → 5). Null when
 * the day has no block to shorten (off, desk moves only, or already 5 min).
 */
export function shorterSlot(slot: DaySlot): DaySlot | null {
  const order: DaySlot[] = ["45", "30", "10", "5"];
  const i = order.indexOf(slot);
  return i < 0 || i === order.length - 1 ? null : order[i + 1];
}

/** A day's exercise block was changed on the calendar: the plan follows it. */
export function applyCalendarEdit(plan: WeekPlan, sources: DaySource[], day: number, slot: DaySlot): { plan: WeekPlan; sources: DaySource[] } {
  return {
    plan: plan.map((s, i) => (i === day ? slot : s)),
    sources: sources.map((s, i) => (i === day ? "calendar" : s)),
  };
}

/** Saves from before the time list: Short → 10, Medium → 30, Long → 45 min. */
const LEGACY: Record<string, DaySlot> = { short: "10", medium: "30", long: "45" };
export function migratePlan(plan: readonly string[]): WeekPlan {
  return plan.map((s) => (s in SLOT_MINUTES ? (s as DaySlot) : LEGACY[s] ?? "30"));
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** The MET a day's planned minutes are counted at for its limit: 6, where vigorous starts. */
export const CAP_MET = 6;

/** The most a day's target can be, in MET-hours: its minutes at CAP_MET. A 45+ min day has no limit. */
export function slotCap(slot: DaySlot): number {
  return slot === "45" ? Infinity : (SLOT_MINUTES[slot] * CAP_MET) / 60;
}

/**
 * `left` split over the days by their minutes, no day above its cap. What a capped day can't hold
 * is split again over the days with room, until nothing is left or every day is full.
 */
export function splitWithin(left: number, minutes: number[], caps: number[]): number[] {
  const out = minutes.map(() => 0);
  let open = minutes.map((m, i) => (m > 0 ? i : -1)).filter((i) => i >= 0);
  let rest = Math.max(0, left);
  while (open.length > 0 && rest > 1e-12) {
    const denom = sum(open.map((i) => minutes[i]));
    const full = open.filter((i) => (rest * minutes[i]) / denom >= caps[i]);
    if (full.length === 0) {
      for (const i of open) out[i] = (rest * minutes[i]) / denom;
      return out;
    }
    for (const i of full) {
      out[i] = caps[i];
      rest -= caps[i];
    }
    open = open.filter((i) => !full.includes(i));
  }
  return out;
}

export function dailyTargets(goal: number, plan: WeekPlan, doneByDay: number[], todayIndex: number): number[] {
  const w = plan.map((s) => SLOT_MINUTES[s]);
  const caps = plan.map(slotCap);
  const targets = Array(7).fill(0) as number[];

  // Past days and today: what was left at the start of that day, split over that day onward.
  for (let d = 0; d <= todayIndex; d++) {
    const left = Math.max(0, goal - sum(doneByDay.slice(0, d)));
    targets[d] = splitWithin(left, w.slice(d), caps.slice(d))[0];
  }

  // Future days: what's left after today, split over the remaining available days.
  // Today counts as at least its own target, so later days don't look bigger
  // just because today isn't over yet; any shortfall moves on tomorrow.
  const ahead = splitWithin(leftAfter(goal, doneByDay, todayIndex, targets[todayIndex]), w.slice(todayIndex + 1), caps.slice(todayIndex + 1));
  ahead.forEach((t, i) => { targets[todayIndex + 1 + i] = t; });
  return targets;
}

function leftAfter(goal: number, doneByDay: number[], todayIndex: number, todayTarget: number): number {
  return Math.max(0, goal - sum(doneByDay.slice(0, todayIndex)) - Math.max(todayTarget, doneByDay[todayIndex]));
}

/** MET-hours no day left this week can hold: the days after today are off, or their planned time is too short. */
export function unplannedLeft(goal: number, plan: WeekPlan, doneByDay: number[], todayIndex: number): number {
  const targets = dailyTargets(goal, plan, doneByDay, todayIndex);
  const rest = leftAfter(goal, doneByDay, todayIndex, targets[todayIndex]) - sum(targets.slice(todayIndex + 1));
  return rest > 1e-9 ? rest : 0;
}
