/**
 * The demo flows of Progress (six, in two groups) and of Settings (one): what each shows, step by
 * step, in the app's own words and numbers.
 */
import { describe, expect, it } from "vitest";
import { getVariant } from "../../lib/activities";
import { fmt } from "../../lib/met";
import { buildAgentContext } from "../../services/context";
import { flowsFor } from "../flows";
import { monthsOf } from "../../screens/ProgressScreen";
import { buttons, flow as build, framesOf, phone, said } from "../testkit";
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

/** The text of a page with the markup taken out, as it reads. */
const read = (html: string) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");

describe("Progress's demo flows", () => {
  it("are these six, in two groups: four that do something, two that only show", () => {
    expect(flowsFor("progress").map((f) => [f.title, f.group])).toEqual([
      ["How a workout shows up here", "actions"],
      ["Log a workout Fitbit missed", "actions"],
      ["Last week and next week's goal", "actions"],
      ["Earn this week's trophy", "actions"],
      ["Month by month", "views"],
      ["VO2 max and your training", "views"],
    ]);
  });

  it("the two that only show have no taps", () => {
    for (const id of ["progress-months", "progress-vo2"]) {
      for (const frame of framesOf(flow(id))) {
        expect(frame.view.tap).toBeUndefined();
        expect(frame.view.point).toBeUndefined();
      }
    }
  });
});

describe("How a workout shows up here", () => {
  const id = "progress-workout";

  it("shows Progress, taps Today and syncs a workout, taps Progress and shows it again", () => {
    expect(labels(id)).toEqual(["Progress before the workout", "Sync a workout on Today", "Open Progress: the week's total and bars changed"]);
    expect(flow(id).steps.map((s) => s.frames.map((f) => f.screen))).toEqual([
      ["progress"],
      ["progress", "today", "today", "today"],
      ["today", "progress", "progress", "progress"],
    ]);
    expect(flow(id).steps.map((s) => s.frames.map((f) => f.view.tap))).toEqual([
      [undefined],
      ["Today", undefined, "Sync Fitbit (demo)", undefined],
      ["Progress", undefined, undefined, undefined],
    ]);
    // The workout is planned and accepted before the flow begins; the sync is what brings it in.
    expect(first(id, 0).state.today.step).toBe("accepted");
    expect(said(last(id, 1)).some((t) => t.startsWith("Fitbit synced: 25 min at 6:10 pm, matching your plan"))).toBe(true);
  });

  it("comes back to Progress with the numbers as they were, then they move: the week's bars first, then the trophy card", () => {
    const [back, was, bars, trophy] = flow(id).steps[2].frames;
    // As it was before the sync: the very state of the first step.
    expect(was.state).toBe(first(id, 0).state);
    expect(was.view.focus).toBeUndefined();
    expect([bars.state, trophy.state]).toEqual([back.state, back.state]);
    expect([bars.view.focus, trophy.view.focus]).toEqual([".pg-bars", ".pg-reward"]);
  });

  it("has the week's total, today's bar and the trophy card move by the workout", () => {
    const [before, after] = [first(id, 0), last(id, 2)].map((f) => buildAgentContext(f.state));
    expect(fmt(before.week.done)).toBe("4.8");
    expect(fmt(after.week.done)).toBe("6.5");
    expect(before.week.doneByDay[5]).toBe(0);
    expect(after.week.doneByDay[5]).toBeCloseTo(after.week.done - before.week.done, 6);
    const [was, is] = [phone(flow(id).steps[2].frames[1]), phone(last(id, 2))];
    expect(was).toContain('aria-label="4.8 of 7.5 MET-hours"');
    expect(is).toContain('aria-label="6.5 of 7.5 MET-hours"');
    // Both on Week's "This week", where Progress opens.
    for (const html of [was, is]) {
      expect(html).toContain('<button aria-pressed="true">Week</button>');
      expect(html).toContain("<h2>This week</h2>");
    }
    expect(read(was)).toContain("2.8 MET-hours to this week's trophy");
    expect(read(was)).toContain("63% done");
    expect(read(is)).toContain("1.0 MET-hours to this week's trophy");
    expect(read(is)).toContain("87% done");
    // Today's bar was all left to do (amber), and is all done (green).
    expect(was).toMatch(/aria-label="Today: 0\.0 MET-hours, [\d.]+ left"/);
    expect(is).toContain('aria-label="Today: 1.8 MET-hours"');
  });
});

describe("Log a workout Fitbit missed", () => {
  const id = "progress-log";

  it("taps a day with no workout, fills in the sheet, adds it, and the day and the week update", () => {
    expect(labels(id)).toEqual(["Wednesday has no workout", "Fill in the workout", "The day and the week update"]);
    expect(flow(id).steps.map((s) => s.frames.map((f) => f.view.tap))).toEqual([
      [undefined, "Wednesday: 0.0 MET-hours", undefined, "Log a workout Fitbit missed"],
      [undefined, "Dancing", "5 minutes more", "5 minutes more", "Wed", undefined, "Add workout"],
      [undefined],
    ]);
    expect(read(phone(flow(id).steps[0].frames[2]))).toContain("No workout this day.");
  });

  it("shows the sheet with what is picked so far, one tap at a time", () => {
    const sheet = flow(id).steps[1].frames.map((f) => read(phone(f)));
    expect(sheet[0]).toContain("Log a workout");
    expect(sheet[0]).toContain("30 min");
    expect(sheet.at(-1)).toContain("40 min");
    expect(sheet.at(-1)).toContain("4.8 × 40 min ÷ 60 = 3.2 MET-hours.");
    const html = phone(last(id, 1));
    expect(html).toMatch(/aria-pressed="true"><span class="dot"[^>]*><\/span>Dancing</);
    expect(html).toContain('aria-pressed="true">Wed</button>');
  });

  it("adds the workout the sheet sends, and Wednesday's bar, the day and the week show it", () => {
    const [before, after] = [first(id, 0), first(id, 2)].map((f) => buildAgentContext(f.state));
    const added = after.week.sessions.find((x) => x.source === "manual");
    expect(added).toMatchObject({ variantId: "dancing-salsa", durationMin: 40, dayIndex: 3 });
    expect(fmt(before.week.doneByDay[3])).toBe("0.0");
    expect(fmt(after.week.doneByDay[3])).toBe("3.2");
    expect(fmt(after.week.done)).toBe("3.8");
    const done = first(id, 2);
    expect(done.state.toast).toBe("Added: +3.2 MET-hours.");
    const html = phone(done);
    expect(html).not.toContain("Log a workout</h2>");
    expect(html).toContain('aria-label="Wednesday: 3.2 MET-hours"');
    expect(read(html)).toContain("Dancing 40 min");
  });
});

describe("Last week and next week's goal", () => {
  const id = "progress-last-week";

  it("steps back to last week: its recap, the goal suggestion, and the new goal", () => {
    expect(labels(id)).toEqual(["Step back to last week", "Last week's recap", "The goal suggestion", "The new goal is set"]);
    expect(flow(id).steps[0].frames.map((f) => f.view.tap)).toEqual([undefined, "Earlier week"]);
    for (const step of flow(id).steps.slice(1)) for (const frame of step.frames) expect(frame.view.progress?.back).toBe(1);
    const recap = phone(first(id, 1));
    expect(recap).toContain("<h2>Last week</h2>");
    expect(recap).toContain("pg-recap is-gold");
    expect(read(recap)).toMatch(/Trophy week: \d+% of your goal\./);
    expect([first(id, 1), last(id, 1)].map((f) => f.view.focus)).toEqual([".pg-bars", ".pg-recap"]);
  });

  it("offers a raise to 10 and takes it: this week's goal is 10", () => {
    const offer = read(phone(first(id, 2)));
    expect(offer).toContain("Ready for more?");
    expect(last(id, 2).view.tap).toBe("Change to 10");
    const after = first(id, 3);
    expect(after.state.goal).toBe(10);
    expect(after.state.recapHandled).toBe(true);
    expect(read(phone(after))).toContain("Your goal this week: 10 MET-hours");
  });
});

describe("Last week and next week's goal: the branch", () => {
  const id = "progress-last-week";

  it("Keep the goal hangs on The goal suggestion, and is the only button there", () => {
    expect(flow(id).steps[2].options?.map((o) => o.label)).toEqual(["Keep the goal"]);
    expect(flow(id).steps[2].options?.[0].main).toBeUndefined();
    for (const i of [0, 1, 3]) expect(flow(id).steps[i].options).toBeUndefined();
  });

  it("taps the app's own Keep 7.5: the goal stays 7.5, the offer is put away, and the page stays on last week", () => {
    const piece = flow(id).steps[2].options![0];
    expect(piece.frames.map((f) => f.view.tap)).toEqual(["Keep 7.5", undefined]);
    for (const f of piece.frames) expect(f.view.progress?.back).toBe(1);
    const [before, after] = piece.frames;
    expect(before.state).toBe(first(id, 2).state);
    expect(buttons(phone(before))).toContain("Keep 7.5");
    expect(before.state.recapHandled).toBeFalsy();
    expect(after.state.goal).toBe(7.5);
    expect(after.state.goal).toBe(before.state.goal);
    expect(after.state.recapHandled).toBe(true);
    expect(after.state.goalSet).toEqual(before.state.goalSet);
    const html = phone(after);
    expect(read(html)).toContain("Your goal this week: 7.5 MET-hours");
    expect(buttons(html)).not.toContain("Keep 7.5");
    expect(buttons(html)).not.toContain("Change to 10");
    expect(after.view.focus).toBe(".goal-offer");
    // The flow's own way still takes the raise to 10.
    expect(first(id, 3).state.goal).toBe(10);
  });
});

describe("Earn this week's trophy", () => {
  const id = "progress-trophy";

  it("is close to the goal, syncs the last workout on Today, and the trophy is earned", () => {
    expect(labels(id)).toEqual(["Almost at this week's trophy", "Sync the last workout on Today", "The trophy is yours"]);
    const [before, after] = [first(id, 0), last(id, 2)].map((f) => buildAgentContext(f.state));
    expect(before.trophy).toBe(false);
    expect(fmt(before.left)).toBe("4.7");
    expect(after.trophy).toBe(true);
    expect(after.trophies).toBe(before.trophies + 1);
    expect(last(id, 1).state.today.entries.some((e) => e.role === "trophy" && e.text.startsWith("Trophy earned!"))).toBe(true);
    expect(read(phone(first(id, 0)))).toContain("4.7 MET-hours to this week's trophy");
  });

  it("comes back to Progress with the old numbers, then the week passes its goal and the trophy card turns gold", () => {
    const [, was, bars, card] = flow(id).steps[2].frames;
    expect(was.state).toBe(first(id, 0).state);
    expect([bars.view.focus, card.view.focus]).toEqual([".pg-bars", ".pg-reward"]);
    const html = phone(card);
    expect(html).toContain("pg-reward won");
    expect(read(html)).toContain("This week's trophy is yours");
    expect(read(html)).toContain(`${buildAgentContext(card.state).trophies} trophies so far`);
    expect(html).toContain('aria-label="10.3 of 10 MET-hours"');
  });
});

describe("Month by month", () => {
  const id = "progress-months";

  it("shows the latest month that is over, its flames and then its trophies coming in", () => {
    expect(labels(id)).toEqual(["Each day you opened the app", "Trophy weeks"]);
    const [flames, trophies] = [first(id, 0), first(id, 1)];
    expect([flames.view.progress?.reveal, trophies.view.progress?.reveal]).toEqual(["flames", "trophies"]);
    const months = monthsOf(buildAgentContext(flames.state));
    const back = flames.view.progress?.back ?? 0;
    expect(months[back].partial).toBe(false);
    expect(months.slice(0, back).every((m) => m.partial)).toBe(true);
    const html = phone(flames);
    expect(html).toContain('<button aria-pressed="true">Month</button>');
    expect(html).toContain(`<h2>${months[back].label}</h2>`);
    // Drawn outside a browser, the numbers show as they end.
    expect(read(html)).toContain(`Best streak ${months[back].bestStreak} days`);
    expect(read(phone(trophies))).toContain(`${months[back].trophies} trophies`);
  });
});

describe("VO2 max and your training", () => {
  const id = "progress-vo2";

  it("draws the VO2 max card in, then points at what raises it", () => {
    expect(labels(id)).toEqual(["Your VO2 max, month by month", "It rises with weeks of regular activity"]);
    expect(first(id, 0).view).toMatchObject({ focus: ".vo2-card", progress: { drawVo2: true } });
    expect(flow(id).steps[1].frames.map((f) => f.view.focus)).toEqual([".vo2-note", ".pg-bars"]);
    const html = read(phone(first(id, 0)));
    expect(html).toContain("Rises with weeks of regular activity.");
    expect(buildAgentContext(first(id, 0).state).vo2?.series.map((p) => p.value)).toEqual([41, 42, 43, 43, 45, 46]);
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
