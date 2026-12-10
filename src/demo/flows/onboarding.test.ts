/**
 * Onboarding's demo flow: the pages of a first visit, with the disclaimer where the health
 * question used to be.
 */
import { describe, expect, it } from "vitest";
import { AGREE, BACK_TO_DISCLAIMER, DISAGREE, DISCLAIMER } from "../../screens/Onboarding";
import { PAGE_INTRO } from "../pages";
import { flowsFor } from "../flows";
import { buttons, flow as build, phone, said } from "../testkit";
import type { DemoFlow, DemoFrame } from "../types";

/** Each flow made once, so two images of one moment can be told to be the same one. */
const made = new Map<string, DemoFlow>();
function flow(id: string): DemoFlow {
  if (!made.has(id)) made.set(id, build(id));
  return made.get(id)!;
}

const labels = (id: string) => flow(id).steps.map((s) => s.label);
const first = (id: string, step: number) => flow(id).steps[step].frames[0];
const last = (id: string, step: number) => flow(id).steps[step].frames.at(-1)!;
/** The same image with another of onboarding's pages open: for the page the flow itself never shows. */
const onPage = (frame: DemoFrame, step: NonNullable<DemoFrame["view"]["onboarding"]>["step"]): DemoFrame => (
  { ...frame, view: { onboarding: { ...frame.view.onboarding, step } } }
);

describe("onboarding's demo flow", () => {
  it("is the one flow: what a health condition changes is gone with the health question", () => {
    expect(flowsFor("onboarding").map((f) => f.title)).toEqual(["A new user's first visit"]);
  });

  it("is introduced without the health question", () => {
    expect(PAGE_INTRO.onboarding).toBe("Four short steps before the first day: your name, your Fitbit, a short disclaimer, and the activities you enjoy.");
  });

  it("a first visit: the welcome page, a name, the Fitbit, the disclaimer, the activities, then Today", () => {
    const id = "onboarding-first-visit";
    expect(labels(id)).toEqual(["The welcome page", "Enter a name", "Connect Fitbit", "The disclaimer", "Activities you enjoy", "Today opens"]);
    expect(flow(id).steps.slice(0, 5).map((s) => s.frames[0].view.onboarding?.step)).toEqual(["welcome", "name", "fitbit", "disclaimer", "likes"]);
    // Until the last page nothing is saved: the user is still the new one, not yet through onboarding.
    for (const step of flow(id).steps.slice(0, 5)) {
      for (const frame of step.frames) {
        expect(frame.screen).toBe("onboarding");
        expect(frame.state.onboarded).toBe(false);
        expect(frame.state.profile.name).toBe("");
      }
    }
    const today = first(id, 5);
    expect(today.screen).toBe("today");
    expect(today.state.onboarded).toBe(true);
    expect(today.state.profile).toMatchObject({ name: "Taylor", fitbitConnected: true, hasHealthCondition: false, categoryPrefs: { Bicycling: "like", Dancing: "like" } });
    expect(said(today).at(-1)).toContain("What weekly goal do you want?");
    // Nothing about the user's health is asked or kept: Health condition is off and no note is saved.
    expect(today.state.notes).toEqual([]);
  });

  it("draws each page with what has been filled in so far", () => {
    const id = "onboarding-first-visit";
    expect(phone(first(id, 0))).toContain("Raise your VO2 max. Skip the planning.");
    // The name: an empty box, then the name in it.
    expect(phone(first(id, 1))).toContain('placeholder="Your first name or a nickname"');
    expect(buttons(phone(first(id, 1)))).toContain("Skip for now");
    expect(phone(last(id, 1))).toMatch(/<input id="user-name"[^>]*value="Taylor"/);
    expect(last(id, 1).view.tap).toBe("Continue");
    // The Fitbit: not connected, then connected. Simulated, and said so.
    const [before, after] = [phone(first(id, 2)), phone(last(id, 2))];
    expect(before).toContain("Not connected");
    expect(before).toContain("In this demo the data is simulated.");
    expect(buttons(before)).toContain("Connect");
    expect(after).toContain(">Connected<");
    expect(buttons(after)).not.toContain("Connect");
    // The disclaimer: Kate's words, the two answers, and the flow agrees.
    const disclaimer = phone(first(id, 3));
    expect(disclaimer).toContain("<h1>Before you start</h1>");
    expect(disclaimer).toContain(`<p class="lead">${DISCLAIMER}</p>`);
    expect(buttons(disclaimer).filter((b) => b !== "Back")).toEqual([AGREE, DISAGREE]);
    expect(flow(id).steps[3].frames).toHaveLength(2);
    expect(last(id, 3).view.tap).toBe(AGREE);
    // The activities: none marked, then two liked.
    expect(phone(first(id, 4))).not.toContain("chip-like");
    const liked = phone(last(id, 4));
    expect(liked.match(/chip-like/g)).toHaveLength(2);
    expect(liked).toContain('aria-label="Bicycling: liked. Tap to dislike."');
    expect(liked).toContain('aria-label="Dancing: liked. Tap to dislike."');
  });

  it("ends where \"A new user's first day\" begins", () => {
    const end = first("onboarding-first-visit", 5).state;
    const begin = flow("today-first-day").steps[0].frames[0].state;
    expect(end).toEqual(begin);
  });

  it("the disclaimer is word for word the one Kate gave, and nothing of the health question is left", () => {
    expect(DISCLAIMER).toBe(
      "Disclaimer: Consult your healthcare provider before engaging in vigorous exercise. Exercise at your own risk. Exercise recommendations provided here are not a substitute for individualized medical evaluation or exercise clearance.",
    );
    expect([AGREE, DISAGREE]).toEqual(["Agree and continue", "Disagree and exit"]);
    const page = phone(first("onboarding-first-visit", 3));
    for (const gone of ["Anything we should know", "No health conditions", "Prefer not to say", "<textarea"]) expect(page).not.toContain(gone);
    // It is the third of the four steps counted at the top, where the health question was.
    expect(page).toContain('aria-label="Step 3 of 4"');
  });

  it("disagreeing leads to a page that says why, with a way back to the disclaimer", () => {
    const exit = phone(onPage(first("onboarding-first-visit", 3), "exit"));
    expect(exit).toContain("<h1>You can't use the app without agreeing</h1>");
    expect(exit).toContain("You can close this page now. If you change your mind, go back and read the disclaimer again.");
    expect(buttons(exit)).toEqual([BACK_TO_DISCLAIMER]);
    expect(BACK_TO_DISCLAIMER).toBe("Back to the disclaimer");
    // Not one of the counted steps: no Back and no step count at the top.
    expect(exit).not.toContain("onb-top");
  });
});
