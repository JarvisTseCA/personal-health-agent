/**
 * Today's demo flows: the first day, the daily check-in and its suggestion, what a Fitbit sync
 * does, a calendar change, a new week and a day off. Each is the app's own steps from a demo
 * user's week (demo/reel.ts), so every sentence and number on the phone is the app's.
 */
import { DAY_NAMES_LONG } from "../../lib/met";
import { SLOT_LABEL, START_PLAN, type DaySlot } from "../../lib/plan";
import { DECLINE_LABEL, type DeclineReason } from "../../lib/suggest";
import { DEFAULT_PROFILE, reducer } from "../../state/store";
import { CHANGE_TIME_LABEL, keepTimeLabel, recapText, SETUP_PLAN_DONE, setupGoalOptions } from "../../state/today";
import type { UserProfile } from "../../state/types";
import { ENERGY_LABEL, opened, PLACE_LABEL, Reel, tapped, type FlowScript } from "../reel";
import { RHYTHM } from "../rhythm";

/** The new user of the demo flows, as onboarding leaves them: a name, a Fitbit, and two kinds of activity they like. */
export const NEW_USER: UserProfile = {
  ...DEFAULT_PROFILE,
  name: "Taylor",
  fitbitConnected: true,
  categoryPrefs: { Bicycling: "like", Dancing: "like" },
};

/**
 * What the app answers when a typed message is read as urgent: the backend's own fixed reply
 * (backend/chat_content/fixed_replies.csv, "urgent"), copied.
 */
export const URGENT_REPLY =
  "This sounds serious, and it's more than I can help with. If it's happening now or you feel you're in danger, please call 911 right away. " +
  "Otherwise, please talk to a clinician before you exercise again.";
/** What the user types into Today's check-in box in the urgent branch */
export const URGENT_TEXT = "My chest hurts";

/** A day's row in the week's plan (components/PlanDays.tsx), for going through the week one day at a time. */
const dayRow = (day: number) => `.plan-grid [data-day="${DAY_NAMES_LONG[day]}"]`;

/**
 * The week's plan, one day at a time, Sunday to Saturday (Kate, 2026-12-07): the page moves to the
 * day, and it stays marked `ms`. A day the user changes is tapped in its own row and stays marked
 * as long again after the tap; the other days keep their time. Then "Looks good", at the bottom.
 */
function walkTheWeek(r: Reel, changes: Partial<Record<number, DaySlot>>, ms: number): Reel {
  for (let day = 0; day < 7; day++) {
    r.shot({ ms }, { mark: dayRow(day) });
    const slot = changes[day];
    if (!slot) continue;
    r.tap(SLOT_LABEL[slot], { within: dayRow(day) });
    r.act({ type: "setSlot", day, slot });
    r.shot({ ms }, { mark: dayRow(day) });
  }
  r.tap(SETUP_PLAN_DONE);
  return r.act({ type: "setupPlanDone", label: SETUP_PLAN_DONE });
}

const firstDay: FlowScript = {
  id: "today-first-day",
  page: "today",
  group: "checkin",
  title: "A new user's first day",
  user: "fresh",
  day: 3,
  film: (start) => {
    const r = new Reel(reducer(start, { type: "completeOnboarding", profile: NEW_USER, plan: START_PLAN, setUpWeek: true }), "today");
    const [goal, to] = setupGoalOptions(r.state)[0];
    r.step("Set a weekly goal").tap(goal);
    r.act({ type: "setupGoal", label: goal, to });
    // The user takes Friday off and gives Saturday more time; the other days keep their 10 min.
    walkTheWeek(r.step("Set the time for each day"), { 5: "off", 6: "45" }, RHYTHM.mark);
    r.step("Today's check-in begins");
    return r;
  },
};

const checkIn: FlowScript = {
  id: "today-check-in",
  page: "today",
  group: "checkin",
  title: "Check-in and suggestion",
  user: "priya",
  day: 1,
  film: (start) => {
    const r = new Reel(opened(start), "today");
    // At the first step, "Off" is in the list that "Pick a different time" opens.
    r.step("Confirm today's time").options({
      label: "Take today off",
      film: (side) => {
        side.tap(CHANGE_TIME_LABEL);
        side.act({ type: "confirmTime", keep: false }).shot().tap("Off");
        side.act({ type: "dayOff" }).shot();
      },
    }).tap(keepTimeLabel(r.state));
    r.act(tapped.keepTime());
    r.step("Where you'll exercise").tap(PLACE_LABEL.outside);
    r.act(tapped.place("outside"));
    // Typed into the check-in box, the message is read as urgent: the check-in ends there.
    r.step("How you feel").options({
      label: "Type something urgent",
      film: (side) => {
        side.typeToday(URGENT_TEXT).tap("Send");
        side.act({ type: "todayQuestion", text: URGENT_TEXT, read: { topic: "urgent", reply: URGENT_REPLY } }).shot();
      },
    }).tap(ENERGY_LABEL.normal);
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
    // After "Let's start", "Change of plans" asks what is in the way.
    const changeOfPlans = (reason: DeclineReason) => (side: Reel) => {
      side.tap("Change of plans");
      side.act({ type: "decline" }).shot().tap(DECLINE_LABEL[reason]);
      side.act({ type: "reason", reason }).shot();
    };
    r.step("Accepted").options(
      { label: "Change of plans: no time", film: changeOfPlans("no-time") },
      { label: "Change of plans: something hurts", film: changeOfPlans("hurts") },
    );
    return r;
  },
};

const syncPlanned: FlowScript = {
  id: "today-sync-planned",
  page: "today",
  group: "sync",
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
  group: "sync",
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
      {
        label: "Not exercise",
        film: (side) => {
          side.tap("Not exercise");
          side.act({ type: "confirm", answer: "not-exercise" }).shot();
        },
      },
    ).tap("Yes");
    // The sync already counts the workout at a careful guess; confirming it counts it in full
    // (Kate, 2026-12-07: say the numbers update after confirming, briefly).
    r.act({ type: "confirm", answer: "yes" });
    r.step("Confirmed: it was cycling");
    r.step("After confirming, the week's numbers update", { focus: "top" });
    return r;
  },
};

const calendar: FlowScript = {
  id: "today-calendar",
  page: "today",
  group: "checkin",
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
  group: "checkin",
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
    // Day by day as on the first day, a little quicker (Kate, 2026-12-08); Sam takes Friday off.
    walkTheWeek(r.step("Set each day's time again"), { 5: "off" }, RHYTHM.markAgain);
    r.step("Today's check-in begins");
    return r;
  },
};

const dayOff: FlowScript = {
  id: "today-day-off",
  page: "today",
  group: "checkin",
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
