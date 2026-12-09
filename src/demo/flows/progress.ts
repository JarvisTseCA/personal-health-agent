/**
 * Progress's demo flows, in two groups (Kate, 2026-12-07). Actions: a workout synced on Today, a
 * workout logged by hand, last week's goal offer, and this week's trophy. Views, with no taps: a
 * month's calendar, and VO2 max. Each is the app's own steps from a demo user's week
 * (demo/reel.ts), so every number on the phone is the app's.
 */
import { getFamily } from "../../lib/activities";
import { DAY_NAMES, DAY_NAMES_LONG, fmt, fmtGoal } from "../../lib/met";
import { monthsOf } from "../../screens/ProgressScreen";
import { buildAgentContext } from "../../services/context";
import { newId } from "../../state/store";
import type { AppState } from "../../state/types";
import { opened, Reel, tapped, type FlowScript } from "../reel";
import type { DemoView, ProgressView } from "../types";

/** Where Progress shows the week: its bars, with the total above them and a tapped day's workouts below. */
const THE_WEEK = ".pg-bars";
/** This week's trophy card, under the bars */
const THE_TROPHY = ".pg-reward";

/** Today's suggestion, accepted: the workout itself hasn't come in yet. */
function accept(r: Reel) {
  r.act(tapped.keepTime(), tapped.place("outside"), tapped.energy("normal"));
  r.act(tapped.start(r.state));
}

/** From Progress to Today, where the Fitbit sync brings the workout in. */
function syncOnToday(r: Reel, label: string) {
  r.begin(label).tap("Today");
  r.go("today").shot().tap("Sync Fitbit (demo)");
  r.act({ type: "sync" });
  r.shot();
}

/**
 * Back to Progress (Kate, 2026-12-07): the page comes in with the numbers as they were before the
 * sync, then the week's total and bars move to the new ones, then the trophy card's.
 */
function backOnProgress(r: Reel, label: string, before: AppState) {
  r.begin(label).tap("Progress");
  r.go("progress").shot({ was: before });
  r.shot({ focus: THE_WEEK });
  r.shot({ focus: THE_TROPHY });
}

const workout: FlowScript = {
  id: "progress-workout",
  page: "progress",
  group: "actions",
  title: "How a workout shows up here",
  user: "sam",
  day: 5,
  film: (start) => {
    const r = new Reel(opened(start), "progress");
    accept(r);
    const before = r.state;
    r.step("Progress before the workout", { focus: THE_WEEK });
    syncOnToday(r, "Sync a workout on Today");
    backOnProgress(r, "Open Progress: the week's total and bars changed", before);
    return r;
  },
};

/** The day Fitbit missed, and the workout logged for it. */
const MISSED = { day: 3, family: "dancing", minutes: 40 };

const logMissed: FlowScript = {
  id: "progress-log",
  page: "progress",
  group: "actions",
  title: "Log a workout Fitbit missed",
  user: "maya",
  day: 4,
  film: (start) => {
    const r = new Reel(opened(start), "progress");
    const { day, family, minutes } = MISSED;
    const kind = getFamily(family);
    const done = buildAgentContext(r.state).week.doneByDay[day];
    /** The page with the day tapped, and the sheet with what is picked in it so far */
    const page = (log?: ProgressView["log"]): DemoView => ({ progress: { picked: day, ...(log ? { log } : {}) } });

    // The day's bar is called by its name and what was done (screens/ProgressScreen.tsx, DayBars).
    r.step(`${DAY_NAMES_LONG[day]} has no workout`).tap(`${DAY_NAMES_LONG[day]}: ${fmt(done)} MET-hours`);
    r.shot({ focus: ".day-detail" }, page()).tap("Log a workout Fitbit missed");
    // The sheet's own steps, one tap each: the activity, 5 minutes more twice, the day.
    r.step("Fill in the workout", {}, page({}))
      .tap(kind.name)
      .tap("5 minutes more", page({ family }))
      .tap("5 minutes more", page({ family, minutes: minutes - 5 }))
      .tap(DAY_NAMES[day], page({ family, minutes }))
      .shot({}, page({ family, minutes, day }))
      .tap("Add workout");
    // What "Add workout" sends (screens/LogWorkoutSheet.tsx); the sheet closes.
    r.act({ type: "addSessionManual", session: { id: newId("m"), variantId: kind.variants[0].id, durationMin: minutes, dayIndex: day, source: "manual", confirmed: true } });
    r.step("The day and the week update", { focus: THE_WEEK }, page());
    return r;
  },
};

const lastWeek: FlowScript = {
  id: "progress-last-week",
  page: "progress",
  group: "actions",
  title: "Last week and next week's goal",
  user: "priya",
  day: 1,
  film: (start) => {
    const r = new Reel(opened(start), "progress");
    const back: DemoView = { progress: { back: 1 } };
    r.step("Step back to last week").tap("Earlier week");
    r.step("Last week's recap", { focus: THE_WEEK }, back).shot({ focus: ".pg-recap" }, back);
    const { offer } = buildAgentContext(r.state);
    // The finger alone points while it taps, so the card can light up again once it says the new goal.
    r.step("The goal suggestion", { focus: ".goal-offer" }, back).options({
      label: "Keep the goal",
      film: (side) => {
        side.tap(`Keep ${fmtGoal(offer.from)}`, back);
        side.act({ type: "keepGoal" }).shot({ focus: ".goal-offer" }, back);
      },
    }).tap(`Change to ${fmtGoal(offer.to)}`, { focus: undefined });
    r.act({ type: "acceptGoal", to: offer.to, reason: offer.reason });
    r.step("The new goal is set", { focus: ".goal-offer" }, back);
    return r;
  },
};

const trophy: FlowScript = {
  id: "progress-trophy",
  page: "progress",
  group: "actions",
  title: "Earn this week's trophy",
  user: "jordan",
  day: 6,
  film: (start) => {
    const r = new Reel(opened(start), "progress");
    accept(r);
    const before = r.state;
    r.step("Almost at this week's trophy", { focus: THE_TROPHY });
    syncOnToday(r, "Sync the last workout on Today");
    backOnProgress(r, "The trophy is yours", before);
    return r;
  },
};

const months: FlowScript = {
  id: "progress-months",
  page: "progress",
  group: "views",
  title: "Month by month",
  user: "sam",
  day: 3,
  film: (start) => {
    const r = new Reel(opened(start), "progress");
    // The latest month that is over: the one going on now may have only a week in it so far.
    const list = monthsOf(buildAgentContext(r.state));
    const back = Math.max(0, list.findIndex((m) => !m.partial));
    const month = (reveal: ProgressView["reveal"]): DemoView => ({ progress: { view: "month", back, reveal } });
    r.step("Each day you opened the app", { focus: ".pg-cal-card" }, month("flames"));
    r.step("Trophy weeks", {}, month("trophies"));
    return r;
  },
};

const vo2: FlowScript = {
  id: "progress-vo2",
  page: "progress",
  group: "views",
  title: "VO2 max and your training",
  user: "priya",
  day: 3,
  film: (start) => {
    const r = new Reel(opened(start), "progress");
    r.step("Your VO2 max, month by month", { focus: ".vo2-card" }, { progress: { drawVo2: true } });
    // What raises it: weeks of regular activity, which are the week's bars below.
    r.step("It rises with weeks of regular activity", { focus: ".vo2-note" }).shot({ focus: THE_WEEK });
    return r;
  },
};

export const PROGRESS_FLOWS: FlowScript[] = [workout, logMissed, lastWeek, trophy, months, vo2];
