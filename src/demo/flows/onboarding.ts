/**
 * Onboarding's demo flow: a new user's first visit, page by page. The pages show what the flow
 * has filled in so far (OnboardingView in demo/types.ts); from the last page on, the steps are
 * the app's own.
 */
import { START_PLAN } from "../../lib/plan";
import { AGREE } from "../../screens/Onboarding";
import type { Action } from "../../state/store";
import type { UserProfile } from "../../state/types";
import { Reel, type FlowScript } from "../reel";
import type { DemoView, OnboardingView } from "../types";
import { NEW_USER } from "./today";

/**
 * The pace of the first visit (Jarvis, 2026-12-09; demo/rhythm.ts): about 13 seconds in all, now that the
 * disclaimer has taken the place of the health question's page (about 15 with that page).
 */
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
    // The disclaimer as the app shows it; the flow agrees and goes on.
    r.step("The disclaimer", {}, on("disclaimer")).tap(AGREE);
    r.step("Activities you enjoy", {}, on("likes"));
    r.shot({}, on("likes", { prefs: NEW_USER.categoryPrefs })).tap("Continue");
    r.act(finished(NEW_USER)).go("today");
    r.step("Today opens");
    return r;
  },
};

export const ONBOARDING_FLOWS: FlowScript[] = [firstVisit];
