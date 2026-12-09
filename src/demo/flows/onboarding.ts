/**
 * Onboarding's demo flows: a new user's first visit, page by page, and what writing a health
 * condition changes in Today's suggestion. The pages show what the flow has filled in so far
 * (OnboardingView in demo/types.ts); from the last page on, the steps are the app's own.
 */
import { START_PLAN } from "../../lib/plan";
import type { Action } from "../../state/store";
import { SETUP_PLAN_DONE, setupGoalOptions } from "../../state/today";
import type { UserProfile } from "../../state/types";
import { ENERGY_LABEL, Reel, tapped, type FlowScript } from "../reel";
import type { DemoView, OnboardingView } from "../types";
import { NEW_USER } from "./today";

/** What the user writes under "Anything we should know?" in the second flow. */
export const CONDITION = "High blood pressure";

/** The pace of the first visit: about 15 seconds in all (Jarvis, 2026-12-09; demo/rhythm.ts). */
export const FIRST_VISIT_PACE = 0.48;

/** The pages of onboarding as a flow fills them in: each image shows a page with everything filled in up to then. */
function pages() {
  let filled: OnboardingView = { step: "welcome" };
  return (step: OnboardingView["step"], more: Partial<OnboardingView> = {}): DemoView => {
    filled = { ...filled, ...more, step };
    return { onboarding: filled };
  };
}

/** What the last page sends (screens/Onboarding.tsx, finish): the week's goal and plan are set next, on Today. */
const finished = (profile: UserProfile): Action => ({ type: "completeOnboarding", profile, plan: START_PLAN, setUpWeek: true });

const firstVisit: FlowScript = {
  id: "onboarding-first-visit",
  page: "onboarding",
  group: "start",
  title: "A new user's first visit",
  user: "fresh",
  day: 3,
  film: (start) => {
    const r = new Reel(start, "onboarding").at(FIRST_VISIT_PACE);
    const on = pages();
    r.step("The welcome page", {}, on("welcome")).tap("Get started");
    r.step("Enter a name", {}, on("name"));
    r.shot({}, on("name", { name: NEW_USER.name })).tap("Continue");
    r.step("Connect Fitbit", {}, on("fitbit")).tap("Connect");
    r.shot({}, on("fitbit", { connected: true })).tap("Continue");
    r.step("Health conditions", {}, on("health")).tap("No health conditions");
    r.shot({}, on("health", { health: "none" })).tap("Continue");
    r.step("Activities you enjoy", {}, on("likes"));
    r.shot({}, on("likes", { prefs: NEW_USER.categoryPrefs })).tap("Continue");
    r.act(finished(NEW_USER)).go("today");
    r.step("Today opens");
    return r;
  },
};

const healthCondition: FlowScript = {
  id: "onboarding-health-condition",
  page: "onboarding",
  group: "start",
  title: "What a health condition changes",
  user: "fresh",
  day: 3,
  film: (start) => {
    const r = new Reel(start, "onboarding");
    // The name and the Fitbit are in already, as in the first flow.
    const on = pages();
    on("fitbit", { name: NEW_USER.name, connected: true });
    r.step(`Write "${CONDITION.toLowerCase()}"`, {}, on("health"));
    r.shot({}, on("health", { about: CONDITION })).tap("Continue");
    r.act({ type: "addNote", text: CONDITION, where: "Onboarding: anything we should know" });
    r.step("Finish the first steps", {}, on("likes", { prefs: NEW_USER.categoryPrefs })).tap("Continue");
    r.act(finished({ ...NEW_USER, hasHealthCondition: true })).go("today");
    // The week's goal and each day's time, as in "A new user's first day"; then today's check-in.
    const [goal, to] = setupGoalOptions(r.state)[0];
    r.act({ type: "setupGoal", label: goal, to }, { type: "setupPlanDone", label: SETUP_PLAN_DONE }, tapped.keepTime(), tapped.place("indoors_private"));
    r.step("Today's check-in").tap(ENERGY_LABEL.challenge);
    r.act(tapped.energy("challenge"));
    r.step("The suggestion has nothing vigorous");
    return r;
  },
};

export const ONBOARDING_FLOWS: FlowScript[] = [firstVisit, healthCondition];
