/**
 * Today's demo flows: the first day, the daily check-in and its suggestion, what a Fitbit sync
 * does, a calendar change, a new week and a day off. Each is the app's own steps from a demo
 * user's week (demo/reel.ts), so every sentence and number on the phone is the app's.
 */
import { START_PLAN } from "../../lib/plan";
import { DEFAULT_PROFILE, reducer } from "../../state/store";
import { keepTimeLabel, recapText, SETUP_PLAN_DONE, setupGoalOptions } from "../../state/today";
import type { UserProfile } from "../../state/types";
import { ENERGY_LABEL, opened, PLACE_LABEL, Reel, tapped, type FlowScript } from "../reel";

/** The new user of the demo flows, as onboarding leaves them: a name, a Fitbit, and two kinds of activity they like. */
export const NEW_USER: UserProfile = {
  ...DEFAULT_PROFILE,
  name: "Taylor",
  fitbitConnected: true,
  categoryPrefs: { Bicycling: "like", Dancing: "like" },
};

const firstDay: FlowScript = {
  id: "today-first-day",
  page: "today",
  title: "A new user's first day",
  user: "fresh",
  day: 3,
  film: (start) => {
    const r = new Reel(reducer(start, { type: "completeOnboarding", profile: NEW_USER, plan: START_PLAN, setUpWeek: true }), "today");
    const [goal, to] = setupGoalOptions(r.state)[0];
    r.step("Set a weekly goal").tap(goal);
    r.act({ type: "setupGoal", label: goal, to });
    r.step("Set the time for each day");
    // Friday and Saturday: the two days in view when the question comes up.
    r.act({ type: "setSlot", day: 5, slot: "off" }, { type: "setSlot", day: 6, slot: "45" });
    r.shot().tap(SETUP_PLAN_DONE);
    r.act({ type: "setupPlanDone", label: SETUP_PLAN_DONE });
    r.step("Today's check-in begins");
    return r;
  },
};

const checkIn: FlowScript = {
  id: "today-check-in",
  page: "today",
  title: "Check-in and suggestion",
  user: "priya",
  day: 1,
  film: (start) => {
    const r = new Reel(opened(start), "today");
    r.step("Confirm today's time").tap(keepTimeLabel(r.state));
    r.act(tapped.keepTime());
    r.step("Where you'll exercise").tap(PLACE_LABEL.outside);
    r.act(tapped.place("outside"));
    r.step("How you feel").tap(ENERGY_LABEL.normal);
    r.act(tapped.energy("normal"));
    r.step("A suggestion").options(
      { label: "Let's start", main: true },
      {
        label: "Remind me later",
        film: (side) => {
          side.tap("Remind me later");
          side.act({ type: "remindLater" }).shot().tap("In 1 hour");
          side.act({ type: "setReminder", when: "In 1 hour" }).shot();
        },
      },
      {
        label: "Give me another option",
        film: (side) => {
          side.tap("Give me another option");
          side.act({ type: "another" }).shot();
        },
      },
    ).tap("Let's start");
    r.act(tapped.start(r.state));
    r.step("Accepted");
    return r;
  },
};

const syncPlanned: FlowScript = {
  id: "today-sync-planned",
  page: "today",
  title: "Sync Fitbit after a workout",
  user: "priya",
  day: 6,
  film: (start) => {
    const r = new Reel(opened(start), "today");
    r.act(tapped.keepTime(), tapped.place("outside"), tapped.energy("normal"));
    r.act(tapped.start(r.state));
    r.step("A suggestion was accepted").tap("Sync Fitbit (demo)");
    r.act({ type: "sync" });
    r.step("Fitbit syncs: it matches the plan, so it's logged", { focus: "text:Fitbit synced" });
    r.step("This week's numbers update", { focus: "top" });
    r.step("Goal reached: a trophy", { focus: ".trophy-moment" });
    return r;
  },
};

const syncUnplanned: FlowScript = {
  id: "today-sync-unplanned",
  page: "today",
  title: "An unplanned workout from Fitbit",
  user: "alex",
  day: 3,
  film: (start) => {
    const r = new Reel(opened(start), "today");
    r.step("Nothing is planned yet");
    r.act({ type: "sync" });
    r.step("Fitbit syncs: is this the workout?").options(
      { label: "Yes", main: true },
      {
        label: "It was something else",
        film: (side) => {
          side.tap("Other…");
          side.act({ type: "confirm", answer: "other" }).shot().tap("Dancing");
          side.act({ type: "confirm", answer: { familyId: "dancing" } }).shot();
        },
      },
    ).tap("Yes");
    r.act({ type: "confirm", answer: "yes" });
    r.step("Confirmed: it's counted");
    r.step("This week's numbers update", { focus: "top" });
    return r;
  },
};

const calendar: FlowScript = {
  id: "today-calendar",
  page: "today",
  title: "The calendar block changed",
  user: "sam",
  day: 6,
  film: (start) => {
    const r = new Reel(opened(start), "today");
    r.step("Today's plan has 30 min");
    r.act({ type: "calendarEdit" });
    r.step("The block is shortened on the calendar").tap(keepTimeLabel(r.state));
    r.act(tapped.keepTime());
    r.step("The check-in starts over").tap(PLACE_LABEL.outside);
    r.act(tapped.place("outside"), tapped.energy("normal"));
    r.step("A suggestion for the new time");
    return r;
  },
};

const newWeek: FlowScript = {
  id: "today-new-week",
  page: "today",
  title: "A new week begins",
  user: "sam",
  day: 0,
  film: (start) => {
    // The week's first log-in. The app adds last week's recap as soon as Today opens (state/store.tsx).
    const first = opened(start);
    const r = new Reel(first, "today").act({ type: "weekRecap", dayKey: first.today.dayKey, text: recapText(first) ?? "" });
    const [keep, to] = setupGoalOptions(r.state)[0];
    r.step("Last week's recap", { focus: "text:Last week" });
    r.step("Keep this week's goal?").tap(keep);
    r.act({ type: "setupGoal", label: keep, to });
    r.step("Set each day's time again");
    // Friday: one of the days in view when the question comes up.
    r.act({ type: "setSlot", day: 5, slot: "off" });
    r.shot().tap(SETUP_PLAN_DONE);
    r.act({ type: "setupPlanDone", label: SETUP_PLAN_DONE });
    r.step("Today's check-in begins");
    return r;
  },
};

const dayOff: FlowScript = {
  id: "today-day-off",
  page: "today",
  title: "A day off",
  user: "priya",
  day: 3,
  film: (start) => {
    const r = new Reel(opened(start), "settings");
    r.step("The plan has today as a day off", { focus: ".plan-grid" });
    r.go("today").step("No questions and no suggestion");
    return r;
  },
};

export const TODAY_FLOWS: FlowScript[] = [firstDay, checkIn, syncPlanned, syncUnplanned, calendar, newWeek, dayOff];
