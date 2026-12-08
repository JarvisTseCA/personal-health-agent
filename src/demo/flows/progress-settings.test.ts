/**
 * The demo flows of Progress and of Settings: one each.
 */
import { describe, expect, it } from "vitest";
import { getVariant } from "../../lib/activities";
import { fmt } from "../../lib/met";
import { buildAgentContext } from "../../services/context";
import { flowsFor } from "../flows";
import { buttons, flow as build, phone, said } from "../testkit";
import type { DemoFlow } from "../types";

/** Each flow made once, so two images of one moment can be told to be the same one. */
const made = new Map<string, DemoFlow>();
function flow(id: string): DemoFlow {
  if (!made.has(id)) made.set(id, build(id));
  return made.get(id)!;
}

const labels = (id: string) => flow(id).steps.map((s) => s.label);
const first = (id: string, step: number) => flow(id).steps[step].frames[0];
const last = (id: string, step: number) => flow(id).steps[step].frames.at(-1)!;

describe("Progress's demo flow", () => {
  const id = "progress-workout";

  it("is the one flow listed beside Progress", () => {
    expect(flowsFor("progress").map((f) => f.title)).toEqual(["How a workout shows up here"]);
  });

  it("shows Progress, syncs a workout on Today, and shows Progress again", () => {
    expect(labels(id)).toEqual(["Progress before the workout", "Sync a workout on Today", "Open Progress: the week's total and bars changed"]);
    expect(flow(id).steps.map((s) => s.frames[0].screen)).toEqual(["progress", "today", "progress"]);
    const [before, sync, after] = [first(id, 0), flow(id).steps[1], first(id, 2)];
    // The workout is planned and accepted before the flow begins; the sync is what brings it in.
    expect(before.state.today.step).toBe("accepted");
    expect(sync.frames[0].state).toBe(before.state);
    expect(sync.frames.map((f) => f.view.tap)).toEqual([undefined, "Sync Fitbit (demo)", undefined, "Progress"]);
    expect(said(sync.frames.at(-1)!).some((t) => t.startsWith("Fitbit synced: 25 min at 6:10 pm, matching your plan"))).toBe(true);
    expect(after.state).toBe(sync.frames.at(-1)!.state);
  });

  it("has the week's total and today's bar grow by the workout", () => {
    const [before, after] = [first(id, 0), first(id, 2)].map((f) => buildAgentContext(f.state));
    expect(fmt(before.week.done)).toBe("4.8");
    expect(fmt(after.week.done)).toBe("6.5");
    expect(before.week.doneByDay[5]).toBe(0);
    expect(after.week.doneByDay[5]).toBeCloseTo(after.week.done - before.week.done, 6);
    const [was, is] = [phone(first(id, 0)), phone(first(id, 2))];
    expect(was).toContain('<span class="big num">4.8</span><span class="of">of 7.5 MET-hours</span>');
    expect(is).toContain('<span class="big num">6.5</span><span class="of">of 7.5 MET-hours</span>');
    // Both on Week's "This week", where Progress opens.
    for (const html of [was, is]) {
      expect(html).toContain('<button aria-pressed="true">Week</button>');
      expect(html).toContain("<h2>This week</h2>");
    }
    expect(was).toContain("2.8 MET-hours to this week's trophy");
    expect(is).toContain("1.0 MET-hours to this week's trophy");
  });
});

describe("Settings' demo flow", () => {
  const id = "settings-change";

  it("is the one flow listed beside Settings", () => {
    expect(flowsFor("settings").map((f) => f.title)).toEqual(["Change a setting, get a different suggestion"]);
  });

  it("shows a suggestion, likes dancing in Settings, starts the check-in over, and shows the new suggestion", () => {
    expect(labels(id)).toEqual([
      "Today's suggestion before the change", "Like dancing in Settings", "Back on Today, the check-in starts over", "The new suggestion is different",
    ]);
    expect(flow(id).steps.map((s) => s.frames[0].screen)).toEqual(["today", "settings", "today", "today"]);
    expect(flow(id).steps.map((s) => s.frames[0].state.today.step)).toEqual(["suggested", "suggested", "time-confirm", "suggested"]);
  });

  it("marks dancing as liked on the Settings page", () => {
    const [before, after] = [first(id, 1), last(id, 1)];
    expect(before.state.profile.categoryPrefs?.Dancing).toBeUndefined();
    expect(after.state.profile.categoryPrefs).toEqual({ Dancing: "like" });
    expect(buttons(phone(before))).toContain("Dancing: no preference. Tap to like.");
    expect(phone(after)).toContain('aria-label="Dancing: liked. Tap to dislike."');
    expect(flow(id).steps[1].frames[1].view.tap).toBe("Dancing: no preference. Tap to like.");
  });

  it("gets a different suggestion for the same answers: dancing, because the user likes it", () => {
    const pick = (step: number) => {
      const state = first(id, step).state;
      const lead = state.today.current!.lead;
      return { lead, ...getVariant(lead.variantId), checkIn: state.today.checkIn };
    };
    const [before, after] = [pick(0), pick(3)];
    expect(before.family.id).toBe("strength");
    expect(after.family.id).toBe("dancing");
    expect(after.lead.reasons).toContain("You like dancing");
    expect(before.lead.reasons).not.toContain("You like dancing");
    expect(after.checkIn).toEqual(before.checkIn);
    expect(phone(first(id, 0))).toContain("30 min, weights circuit");
    expect(phone(first(id, 3))).toContain("25 min, salsa with a partner");
    expect(phone(first(id, 3))).toContain("You like dancing");
  });
});
