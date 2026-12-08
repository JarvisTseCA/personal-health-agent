/**
 * Typed answers on the Today tab, read by Jev, and the fixed formats that replaced ChatGPT there:
 * the "Based on" line and the recap. Jev itself is never called here; each test hands the app what
 * the backend would return (src/services/todayRead.ts).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { initialState, personaProfile } from "./store";
import * as T from "./today";
import type { AppState } from "./types";

function onboarded(persona = "alex"): AppState {
  const s = initialState(persona);
  return T.startDay({ ...s, onboarded: true, profile: personaProfile(s) });
}

const texts = (s: AppState) => s.today.entries.map((e) => e.text);

describe("a typed answer Jev has read", () => {
  it("one answer fills time, place and energy, with one user bubble and no questions it already answers", () => {
    let s = onboarded();
    const before = s.today.entries.length;
    s = T.applyTyped(s, "maybe 20 min at home, pretty tired", { intent: "answer", minutes: 20, place: "indoors_private", energy: "low" });
    expect(s.today.checkIn).toMatchObject({ minutes: 20, place: "indoors_private", energy: "low" });
    expect(s.today.step).toBe("suggested");
    const added = s.today.entries.slice(before);
    expect(added.filter((e) => e.role === "user").map((e) => e.text)).toEqual(["maybe 20 min at home, pretty tired"]);
    expect(texts(s)).not.toContain("Where will you be exercising?");
    expect(texts(s)).not.toContain("How do you feel?");
  });

  it("a part answer moves on to the next question still open", () => {
    let s = onboarded();
    s = T.applyTyped(s, "40 minutes outside", { minutes: 40, place: "outside" });
    expect(s.today.step).toBe("energy");
    expect(s.today.checkIn).toMatchObject({ minutes: 40, place: "outside" });
    expect(texts(s).at(-1)).toBe("How do you feel?");
  });

  it("'sure' keeps the planned time", () => {
    const s = T.applyTyped(onboarded(), "sure, that works", { keep_time: true });
    expect(s.today.step).toBe("place");
    expect(s.today.checkIn.minutes).toBe(T.plannedMinutes(onboarded()));
  });

  it("a day off at the time question", () => {
    const s = T.applyTyped(onboarded(), "not today, I'm sick", { day_off: true });
    expect(s.plan[s.todayIndex]).toBe("off");
    expect(s.today.step).toBe("off");
  });

  it("a reason typed under a pick works as the chip does", () => {
    let s = T.applyTyped(onboarded(), "30 min inside, normal", { minutes: 30, place: "indoors_with_others", energy: "normal" });
    const lead = s.today.current!.lead;
    s = T.applyTyped(s, "it's pouring outside", { reason: "weather" });
    expect(s.declines.at(-1)).toMatchObject({ familyId: lead.familyId, reason: "weather" });
    expect(s.today.constraint?.indoorOnly).toBe(true);
  });

  it("fields that don't answer the question on screen fall back to the app's own reading", () => {
    const s0 = onboarded();
    const s = T.applyTyped(s0, "45", { goal: 45 });
    expect(s.today.checkIn.minutes).toBe(45); // the app's own reading of "45" at the time question
  });

  it("goal and plan in the first-time setup", () => {
    let s = initialState("fresh");
    s = T.startDay({ ...s, onboarded: true, profile: personaProfile(s), weekSetup: true });
    s = T.applyTyped(s, "let's do 10", { goal: 10 });
    expect(s.goal).toBe(10);
    s = T.applyTyped(s, "Thursday off and 45 on Saturday", { plan: { 4: "off", 6: "45" } });
    expect(s.plan[4]).toBe("off");
    expect(s.plan[6]).toBe("45");
    s = T.applyTyped(s, "that's it", { done: true });
    expect(s.weekSetup).toBeUndefined();
  });
});

describe("a question typed on Today", () => {
  const ask = (s: AppState, text: string, topic: T.QuestionTopic) => T.answerQuestion(s, text, { intent: "question", topic });

  it("'does it count' is answered from the activity table, and the step stays where it was", () => {
    const s0 = onboarded();
    const s = ask(s0, "Does 40 min of yard work count?", "counts");
    expect(s.today.step).toBe(s0.today.step);
    expect(texts(s).at(-2)).toBe("Does 40 min of yard work count?");
    // Yard work is listed at several paces: the range, then the middle one counted.
    expect(texts(s).at(-1)).toMatch(/^Yes\. Yardwork is [\d.]+ to [\d.]+ MET in the Compendium, depending on how it's done\. At a middle pace \([\d.]+ MET\), 40 minutes counts [\d.]+ MET-hours\.$/);
  });

  it("one listed pace is answered on its own, and push ups are calisthenics", () => {
    expect(texts(ask(onboarded(), "does walking the dog count?", "counts")).at(-1)).toBe("Yes. Walking the dog is 3.0 MET in the Compendium, so 30 minutes counts 1.5 MET-hours.");
    expect(texts(ask(onboarded(), "do push ups count?", "counts")).at(-1)).toMatch(/Calisthenics/);
  });

  it("MET-hours and the week are answered with the user's own numbers", () => {
    const s = ask(onboarded(), "what's a MET-hour?", "numbers");
    expect(texts(s).at(-1)).toMatch(/^A MET-hour is .+ This week you've done [\d.]+ of your 7\.5 MET-hours/);
  });

  it("anything Today can't answer goes to the Chat tab", () => {
    expect(texts(ask(onboarded(), "what should I eat after?", "other")).at(-1)).toBe(T.ASK_IN_CHAT);
    expect(texts(ask(onboarded(), "does zxqv count?", "counts")).at(-1)).toBe(T.ASK_IN_CHAT); // nothing in the table
  });

  it("an urgent message or a medical question gets the Chat tab's fixed reply", () => {
    const s = T.answerQuestion(onboarded(), "my chest hurts", { intent: "question", topic: "urgent", reply: "Please call 911." });
    expect(texts(s).at(-1)).toBe("Please call 911.");
  });

  it("after an urgent message no workout is left to start, and vigorous suggestions are off", () => {
    const picked = T.applyTyped(onboarded(), "30 min outside, good", { minutes: 30, place: "outside", energy: "normal" });
    expect(picked.today.current).toBeDefined();
    const s = T.answerQuestion(picked, "I get chest pain when I run", { intent: "question", topic: "urgent", reply: "Please call 911." });
    expect(s.today.current).toBeUndefined();
    expect(s.today.step).toBe("wrap");
    expect(s.profile.hasHealthCondition).toBe(true);
  });

  it("a medical question isn't urgent: the pick stays", () => {
    const picked = T.applyTyped(onboarded(), "30 min outside, good", { minutes: 30, place: "outside", energy: "normal" });
    const s = T.answerQuestion(picked, "should I take ibuprofen first?", { intent: "question", topic: "medical_advice", reply: "Ask your clinician." });
    expect(s.today.current).toBeDefined();
  });

  it("'how long today?' says how long the pick on screen would take", () => {
    const picked = T.applyTyped(onboarded(), "30 min outside, good", { minutes: 30, place: "outside", energy: "normal" });
    const s = ask(picked, "how many minutes do I need today?", "numbers");
    expect(texts(s).at(-1)).toMatch(/today's target is [\d.]+\. That's about \d+ min of .+ \([\d.]+ MET\)\.$/);
  });

  it("'keep it' at the week's goal keeps the goal", () => {
    let s = initialState("fresh");
    s = T.startDay({ ...s, onboarded: true, profile: personaProfile(s), weekSetup: true });
    s = T.applyTyped(s, "keep it", { keep_goal: true });
    expect(s.goal).toBe(7.5);
    expect(s.today.step).toBe("setup-plan");
  });
});

describe("the 'Based on' line", () => {
  function picked(): AppState {
    const s = T.applyTyped(onboarded(), "30 min inside, low", { minutes: 30, place: "indoors_with_others", energy: "low" });
    // As if the backend's pick had come in, with its reasons.
    const c = s.today.current!;
    return { ...s, today: { ...s.today, current: { ...c, source: "jev", lead: { ...c.lead, reasons: ["You like Bicycling", "Easy on a low-energy day", "Fits in 30 min"] } } } };
  }

  it("is a fixed format filled in by code: the free time, the pick's reasons and what its minutes earn", () => {
    expect(T.basedOnLine(picked())).toBe(
      "Based on your 30 free minutes, your liking for Bicycling and a low-energy day, 15 min earns 1.2 MET-hours, covering today's 1.0.",
    );
  });

  it("gives the pick's share of today's target when it doesn't cover it", () => {
    const s = picked();
    const c = s.today.current!;
    const part = { ...s, today: { ...s.today, current: { ...c, lead: { ...c.lead, credit: 0.6 } } } };
    expect(T.basedOnLine(part)).toBe(
      "Based on your 30 free minutes, your liking for Bicycling and a low-energy day, 15 min earns 0.6 of today's 1.0 MET-hours.",
    );
  });

  it("counts toward the week when today's target is already 0", () => {
    const s = { ...picked(), goal: 0.01 };
    expect(T.basedOnLine(s)).toMatch(/, 15 min earns 1\.2 MET-hours toward this week's goal\.$/);
  });

  it("leads with a change from the week or something new when the pick says so", () => {
    const s = picked();
    const c = s.today.current!;
    const moved = { ...s, today: { ...s.today, current: { ...c, lead: { ...c.lead, reasons: ["A change from this week's Running", ...c.lead.reasons] } } } };
    expect(T.basedOnLine(moved)).toBe(
      "Based on your 30 free minutes, a change from this week's Running and your liking for Bicycling, 15 min earns 1.2 MET-hours, covering today's 1.0.",
    );
  });

  it("isn't shown for the app's own pick", () => {
    const s = T.applyTyped(onboarded(), "30 min inside, normal", { minutes: 30, place: "indoors_with_others", energy: "normal" });
    expect(s.today.current!.source).toBe("rules");
    expect(T.basedOnLine(s)).toBeNull();
  });
});

describe("the recap at the week's first log-in", () => {
  function opening(todayIndex: number, signIns: boolean[]): AppState {
    const s = initialState("alex");
    return T.startDay({ ...s, onboarded: true, profile: personaProfile(s), todayIndex, signIns });
  }
  const none = [false, false, false, false, false, false, false];

  it("is due at the week's first log-in, and goes at the top of the conversation once", () => {
    const s = opening(0, none);
    expect(s.today.recap).toBe("due");
    const text = T.recapText(s)!;
    expect(text).toMatch(/^Last week you did [\d.]+ MET-hours on \d+ days?( and reached your [\d.]+ goal)?\. .+\.$/);
    const after = T.addRecap(s, s.today.dayKey, text);
    expect(after.today.entries[0].text).toBe(text);
    expect(after.today.recap).toBe("done");
    expect(T.addRecap(after, s.today.dayKey, "Again.").today.entries.length).toBe(after.today.entries.length);
  });

  it("comes on whichever day the week's first log-in is, since the user may skip days", () => {
    expect(opening(3, none).today.recap).toBe("due"); // Monday to Wednesday skipped
    expect(opening(1, [true, ...none.slice(1)]).today.recap).toBeUndefined(); // opened Monday already
  });

  it("stays at the top, asked for once, after the week's plan is set", () => {
    let s = T.addRecap(opening(0, none), "alex:0", "Last week, well done.");
    s = T.setupGoal(s, "Keep 10", 10);
    s = T.setupPlanDone(s, T.SETUP_PLAN_DONE);
    expect(s.today.entries[0].text).toBe("Last week, well done.");
    expect(s.today.recap).toBe("done");
  });
});

describe("the client for the backend's route", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("gives back null when the backend refuses, so the app reads the text itself", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no Jev", { status: 503 })));
    const { readTyped } = await import("../services/todayRead");
    expect(await readTyped("time", "How much time?", "20 min")).toBeNull();
  });
});
