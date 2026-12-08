/**
 * Onboarding's two demo flows: the pages of a first visit, and what a health condition changes.
 */
import { describe, expect, it } from "vitest";
import { getVariant } from "../../lib/activities";
import { intensityOf } from "../../lib/met";
import { reducer } from "../../state/store";
import { flowsFor } from "../flows";
import { tapped } from "../reel";
import { buttons, flow as build, phone, said } from "../testkit";
import type { DemoFlow } from "../types";
import { CONDITION } from "./onboarding";

/** Each flow made once, so two images of one moment can be told to be the same one. */
const made = new Map<string, DemoFlow>();
function flow(id: string): DemoFlow {
  if (!made.has(id)) made.set(id, build(id));
  return made.get(id)!;
}

const labels = (id: string) => flow(id).steps.map((s) => s.label);
const first = (id: string, step: number) => flow(id).steps[step].frames[0];
const last = (id: string, step: number) => flow(id).steps[step].frames.at(-1)!;
/** The suggestion an image shows: how hard it is, and what it is. */
function suggested(state: ReturnType<typeof first>["state"]) {
  const { family, variant } = getVariant(state.today.current!.lead.variantId);
  return { activity: `${family.name}: ${variant.label}`, met: variant.met, intensity: intensityOf(variant.met) };
}

describe("onboarding's demo flows", () => {
  it("are these two, in this order", () => {
    expect(flowsFor("onboarding").map((f) => f.title)).toEqual(["A new user's first visit", "What a health condition changes"]);
  });

  it("a first visit: the welcome page, a name, the Fitbit, health, the activities, then Today", () => {
    const id = "onboarding-first-visit";
    expect(labels(id)).toEqual(["The welcome page", "Enter a name", "Connect Fitbit", "Health conditions", "Activities you enjoy", "Today opens"]);
    expect(flow(id).steps.slice(0, 5).map((s) => s.frames[0].view.onboarding?.step)).toEqual(["welcome", "name", "fitbit", "health", "likes"]);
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
    // Health: "No health conditions" picked.
    expect(phone(first(id, 3))).toContain('<button aria-pressed="false"><b>No health conditions</b></button>');
    expect(phone(last(id, 3))).toContain('<button aria-pressed="true"><b>No health conditions</b></button>');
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

  it("a health condition: written on the health page, and Today's suggestion has nothing vigorous", () => {
    const id = "onboarding-health-condition";
    expect(labels(id)).toEqual(['Write "high blood pressure"', "Finish the first steps", "Today's check-in", "The suggestion has nothing vigorous"]);
    expect(first(id, 0).view.onboarding).toMatchObject({ step: "health", name: "Taylor", connected: true });
    expect(phone(first(id, 0))).not.toContain("I'll keep to moderate activity for now");
    const written = phone(last(id, 0));
    expect(written).toMatch(new RegExp(`<textarea id="about"[^>]*>${CONDITION}</textarea>`));
    expect(written).toContain("Thanks. I'll keep to moderate activity for now and suggest checking with a clinician before anything vigorous.");
    expect(first(id, 1).view.onboarding?.step).toBe("likes");
    // From Today on, the app holds it: the condition, and the note with the user's own words.
    const asked = first(id, 2);
    expect(asked.screen).toBe("today");
    expect(asked.state.profile.hasHealthCondition).toBe(true);
    expect(asked.state.notes.map((n) => n.text)).toEqual([CONDITION]);
    expect(asked.state.today.step).toBe("energy");
    expect(last(id, 2).view.tap).toBe("Up for a challenge");
    const pick = suggested(first(id, 3).state);
    expect(pick.intensity).toBe("moderate");
    expect(phone(first(id, 3))).not.toContain("Vigorous:");
  });

  it("makes the difference: the same answers without the condition get a vigorous suggestion", () => {
    const asked = first("onboarding-health-condition", 2).state;
    const without = reducer({ ...asked, profile: { ...asked.profile, hasHealthCondition: false } }, tapped.energy("challenge"));
    expect(suggested(without).intensity).toBe("vigorous");
    expect(suggested(first("onboarding-health-condition", 3).state).met).toBeLessThan(suggested(without).met);
  });
});
