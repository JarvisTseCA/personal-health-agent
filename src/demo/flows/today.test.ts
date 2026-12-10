/**
 * Today's seven demo flows: what each shows, step by step, in the app's own words and numbers.
 */
import { describe, expect, it } from "vitest";
import fixedReplies from "../../../backend/chat_content/fixed_replies.csv?raw";
import { getVariant } from "../../lib/activities";
import { fmt, intensityOf } from "../../lib/met";
import { buildAgentContext } from "../../services/context";
import { flowsFor } from "../flows";
import { paced, pacedTyping, RHYTHM, TAP_TIME, TYPING_MIN_PACE, typingTime } from "../rhythm";
import { FULL_SEQUENCE_PACE, NEW_WEEK_DAYS_PACE, TOO_TIRED } from "./today";
import { buttons, flow as build, phone, said } from "../testkit";
import type { DemoFlow } from "../types";
import { URGENT_REPLY, URGENT_TEXT } from "./today";

/** Each flow made once, so two images of one moment can be told to be the same one. */
const made = new Map<string, DemoFlow>();
function flow(id: string): DemoFlow {
  if (!made.has(id)) made.set(id, build(id));
  return made.get(id)!;
}

const labels = (id: string) => flow(id).steps.map((s) => s.label);
/** The image a step opens with, and the one it ends on. */
const first = (id: string, step: number) => flow(id).steps[step].frames[0];
const last = (id: string, step: number) => flow(id).steps[step].frames.at(-1)!;

describe("Today's demo flows", () => {
  it("are these eight, in this order", () => {
    expect(flowsFor("today").map((f) => f.title)).toEqual([
      "A new week, check-in and Fitbit sync",
      "A new user's first day",
      "Check-in and suggestion",
      "Sync Fitbit after a workout",
      "An unplanned workout from Fitbit",
      "The calendar block changed",
      "A new week begins",
      "A day off",
    ]);
  });

  it("a new user's first day: the weekly goal, the time for each day, then today's check-in", () => {
    const id = "today-first-day";
    expect(labels(id)).toEqual(["Set a weekly goal", "Set the time for each day", "Today's check-in begins"]);
    expect(said(first(id, 0)).at(-1)).toContain("What weekly goal do you want?");
    expect(first(id, 0).state.today.step).toBe("setup-goal");
    // Every day starts at 10 min; the user takes Friday off and gives Saturday more time.
    expect(first(id, 1).state.plan).toEqual(["10", "10", "10", "10", "10", "10", "10"]);
    expect(last(id, 1).state.plan).toEqual(["10", "10", "10", "10", "10", "off", "45"]);
    const done = first(id, 2);
    expect(said(done)).toContain("Your week is set: 7.5 MET-hours over 6 days. Now, today.");
    expect(done.state.today.step).toBe("time-confirm");
    expect(said(done).at(-1)).toContain("Taylor");
  });

  it("a new user's first day goes through the week one day at a time, taps Friday's Off and Saturday's 45+ min, then Looks good", () => {
    const id = "today-first-day";
    const [question, ...rest] = flow(id).steps[1].frames;
    // The question first, then each day marked in turn, Sunday to Saturday.
    expect(question.view.arrive?.length).toBeGreaterThan(0);
    const row = (day: string) => `.plan-grid [data-day="${day}"]`;
    expect(rest.map((f) => [f.view.mark, f.view.tap, f.view.within])).toEqual([
      [row("Sunday"), undefined, undefined],
      [row("Monday"), undefined, undefined],
      [row("Tuesday"), undefined, undefined],
      [row("Wednesday"), undefined, undefined],
      [row("Thursday"), undefined, undefined],
      [row("Friday"), undefined, undefined],
      [row("Friday"), "Off", row("Friday")],
      [row("Friday"), undefined, undefined],
      [row("Saturday"), undefined, undefined],
      [row("Saturday"), "45+ min", row("Saturday")],
      [row("Saturday"), undefined, undefined],
      [undefined, "Looks good", undefined],
    ]);
    // Each tap shows in the next image, which stays on that day a moment.
    expect(rest[7].state.plan[5]).toBe("off");
    expect(rest[10].state.plan[6]).toBe("45");
    expect(rest[5].state.plan[5]).toBe("10");
  });

  it("check-in and suggestion: time, place, energy, one suggestion, accepted", () => {
    const id = "today-check-in";
    expect(labels(id)).toEqual(["Confirm today's time", "Where you'll exercise", "How you feel", "A suggestion", "Accepted"]);
    expect(flow(id).steps.map((s) => s.frames[0].state.today.step)).toEqual(["time-confirm", "place", "energy", "suggested", "accepted"]);
    expect(said(first(id, 0))[0]).toContain("Priya? Your plan has 30 min for today.");
    const pick = first(id, 3).state.today.current!.lead;
    expect(pick.reasons).toContain("Your favorite");
    expect(said(first(id, 4)).at(-1)).toContain("I'll watch for it on your Fitbit");
    expect(first(id, 4).state.today.accepted).toEqual(pick);
  });

  it("the suggestion has three answers: start, remind me later, another option", () => {
    const step = flow("today-check-in").steps[3];
    expect(step.options?.map((o) => o.label)).toEqual(["Let's start", "Remind me later", "Give me another option"]);
    const [, later, another] = step.options!;
    expect(later.frames.map((f) => f.state.today.step)).toEqual(["suggested", "remind", "remind", "reminded"]);
    expect(said(later.frames.at(-1)!).at(-1)).toContain("I'll remind you in 1 hour about");
    expect(another.frames.at(-1)!.state.today.current!.lead.familyId).not.toBe(step.frames[0].state.today.current!.lead.familyId);
    expect(said(another.frames.at(-1)!).at(-1)).toBe("How about this instead?");
    // Each piece starts from the suggestion itself, with the answer's button tapped.
    for (const other of [later, another]) {
      expect(other.frames[0].state).toBe(step.frames[0].state);
      expect(other.frames[0].view.tap).toBe(other.label);
    }
  });

  it("sync after a workout: logged as planned, the week reaches its goal, a trophy", () => {
    const id = "today-sync-planned";
    expect(labels(id)).toEqual([
      "A suggestion was accepted", "Fitbit syncs: it matches the plan, so it's logged", "This week's numbers update", "Goal reached: a trophy",
    ]);
    const before = first(id, 0);
    const after = first(id, 1);
    expect(before.state.today.step).toBe("accepted");
    expect(buildAgentContext(before.state).trophy).toBe(false);
    expect(said(after).some((t) => /^Fitbit synced: \d+ min at 6:10 pm, matching your plan, so I logged it\.$/.test(t))).toBe(true);
    const ctx = buildAgentContext(after.state);
    expect(ctx.trophy).toBe(true);
    expect(ctx.week.done).toBeGreaterThanOrEqual(ctx.goal);
    expect(after.state.today.entries.some((e) => e.role === "trophy" && e.text.startsWith("Trophy earned!"))).toBe(true);
    // The three steps after the sync are the same moment, looked at in three places.
    expect(first(id, 2).state).toBe(after.state);
    expect(first(id, 3).state).toBe(after.state);
    expect([first(id, 1), first(id, 2), first(id, 3)].map((f) => f.view.focus)).toEqual(["text:Fitbit synced", "top", ".trophy-moment"]);
    expect(phone(first(id, 3))).toContain("this week's trophy");
  });

  it("an unplanned workout: the agent asks what it was, the user confirms, the numbers update after confirming", () => {
    const id = "today-sync-unplanned";
    expect(labels(id)).toEqual(["Nothing is planned yet", "Fitbit syncs: is this the workout?", "Confirmed: it was cycling", "After confirming, the week's numbers update"]);
    const asked = first(id, 1);
    expect(said(asked).at(-1)).toBe("Looks like 32 min of cycling at 6:10 pm, average heart rate 138. Right?");
    expect(asked.state.today.step).toBe("confirm");
    const before = buildAgentContext(first(id, 0).state).week.done;
    const counted = buildAgentContext(first(id, 2).state);
    expect(said(first(id, 2))).toContain(`+3.6 MET-hours from cycling. You're at ${fmt(counted.week.done)} of 7.5 this week.`);
    expect(counted.week.done - before).toBeCloseTo(3.63, 1);
    expect(first(id, 3).view.focus).toBe("top");
  });

  it("the unplanned workout has three answers: yes, it was something else, or not exercise", () => {
    const step = flow("today-sync-unplanned").steps[1];
    expect(step.options?.map((o) => o.label)).toEqual(["Yes", "It was something else", "Not exercise"]);
    const other = step.options![1];
    expect(other.frames.map((f) => f.state.today.step)).toEqual(["confirm", "confirm-other", "confirm-other", "wrap"]);
    expect(other.frames.map((f) => f.view.tap)).toEqual(["Other…", undefined, "Dancing", undefined]);
    expect(said(other.frames.at(-1)!).some((t) => t.includes("MET-hours from dancing."))).toBe(true);
  });

  it("an unplanned workout has a third answer, Not exercise: the workout is removed and the week's numbers leave it out", () => {
    const id = "today-sync-unplanned";
    const step = flow(id).steps[1];
    expect(step.options?.map((o) => o.label)).toEqual(["Yes", "It was something else", "Not exercise"]);
    const piece = step.options![2];
    expect(piece.frames.map((f) => f.view.tap)).toEqual(["Not exercise", undefined]);
    expect(piece.frames[0].state).toBe(step.frames[0].state);
    expect(buttons(phone(piece.frames[0]))).toContain("Not exercise");
    const done = piece.frames.at(-1)!;
    expect(said(done).slice(-2)).toEqual(["Not exercise", "Thanks, I've removed it."]);
    expect(done.state.today.step).toBe("wrap");
    // The synced workout is gone, and the week's total is what it was before the sync.
    expect(done.state.sessions).toEqual(first(id, 0).state.sessions);
    expect(step.frames[0].state.sessions).toHaveLength(done.state.sessions.length + 1);
    expect(buildAgentContext(done.state).week.done).toBe(buildAgentContext(first(id, 0).state).week.done);
    expect(buildAgentContext(done.state).week.done).toBeLessThan(buildAgentContext(step.frames[0].state).week.done);
    // The way the flow itself takes, and its other answer, are as they were.
    expect(labels(id)).toEqual(["Nothing is planned yet", "Fitbit syncs: is this the workout?", "Confirmed: it was cycling", "After confirming, the week's numbers update"]);
    expect(step.options![0].main).toBe(true);
    expect(step.options![1].frames.map((f) => f.state.today.step)).toEqual(["confirm", "confirm-other", "confirm-other", "wrap"]);
  });

  it("the calendar block changed: the check-in starts over and the suggestion fits the new time", () => {
    const id = "today-calendar";
    expect(labels(id)).toEqual([
      "Today's plan has 30 min", "The block is shortened on the calendar", "The check-in starts over", "A suggestion for the new time",
    ]);
    expect(said(first(id, 0))[0]).toContain("Your plan has 30 min for today.");
    const edited = first(id, 1);
    expect(edited.state.toast).toBe("Calendar: today's exercise block is now 10 min.");
    expect(edited.state.planSource[6]).toBe("calendar");
    expect(said(edited)).toHaveLength(1);
    expect(said(edited)[0]).toContain("You changed today's block on your calendar to 10 min.");
    expect(phone(edited)).toContain("Calendar: today's exercise block is now 10 min.");
    // The toast is gone once the user answers.
    expect(first(id, 2).state.toast).toBeNull();
    expect(first(id, 3).state.today.current!.lead.durationMin).toBe(10);
  });

  it("the full sequence: a new week, the check-in, a pick turned down as too tired, an easier one taken, then the workout synced, every button tapped, in under 25 seconds", () => {
    const id = "today-full-sequence";
    expect(flowsFor("today")[0].id).toBe(id);
    expect(flowsFor("today")[0].group).toBe("full");
    expect(labels(id)).toEqual([
      "A new week: last week's recap", "Friday off this week", "Today's check-in", "A suggestion: too tired for it",
      "An easier one, accepted", "Fitbit syncs: the workout is logged", "This week's numbers update",
    ]);
    const f = flow(id);
    const frames = f.steps.flatMap((s) => s.frames);
    expect(frames.map((x) => x.view.tap).filter(Boolean)).toEqual(["Keep 7.5", "Off", "Looks good", "Keep 30 min", "Outside", "Normal", "Send", "Let's start", "Sync Fitbit (demo)"]);
    expect(said(first(id, 0))[0]).toMatch(/^Last week you did /);
    expect(last(id, 1).state.plan[5]).toBe("off");
    expect(said(first(id, 2))).toContain("Your week is set: 7.5 MET-hours over 6 days. Now, today.");
    // The first pick, turned down: the finger presses Today's box, the reason is typed, then Send.
    const [pick, typing, send] = f.steps[3].frames;
    const firstPick = pick.state.today.current!.lead;
    expect(typing.view).toMatchObject({ point: ".other-input input", today: { input: TOO_TIRED } });
    expect(send.view).toMatchObject({ tap: "Send", today: { input: TOO_TIRED } });
    expect(phone(typing)).toContain("other-input");
    // The app hears a no, and why: "Let's take it easier", and an easier pick.
    const easier = first(id, 4);
    expect(said(easier).slice(-3)).toEqual([TOO_TIRED, "Let's take it easier.", "How about this instead?"]);
    expect(easier.state.declines.at(-1)).toMatchObject({ familyId: firstPick.familyId, reason: "tired", note: TOO_TIRED });
    const secondPick = easier.state.today.current!.lead;
    expect(secondPick.met).toBeLessThan(firstPick.met);
    // The easier one is the one started and synced.
    expect(f.steps[4].frames.at(-1)!.state.today.accepted?.variantId).toBe(secondPick.variantId);
    expect(said(first(id, 5))[said(first(id, 5)).length - 3]).toMatch(/^Fitbit synced: .*so I logged it\.$/);
    expect(last(id, 6).state.sessions).toHaveLength(first(id, 0).state.sessions.length + 1);
    expect(last(id, 6).state.sessions.at(-1)!.variantId).toBe(secondPick.variantId);
    // Everything at the quicker pace; the typing too, but its letters at most twice as fast.
    expect(frames.every((x) => x.pace === FULL_SEQUENCE_PACE)).toBe(true);
    expect(typing.ms).toBe(pacedTyping(TAP_TIME + typingTime(TOO_TIRED) + RHYTHM.typed, FULL_SEQUENCE_PACE));
    expect(typing.ms).toBe(TAP_TIME + RHYTHM.typed + Math.round(typingTime(TOO_TIRED) * TYPING_MIN_PACE));
    expect(frames.reduce((t, x) => t + x.ms, 0)).toBeLessThan(25_000);
  });

  it("a new week: last week's recap, the goal kept, the days set again", () => {
    const id = "today-new-week";
    expect(labels(id)).toEqual(["Last week's recap", "Keep this week's goal?", "Set each day's time again", "Today's check-in begins"]);
    const recap = first(id, 0);
    expect(said(recap)[0]).toMatch(/^Last week you did \d+\.\d MET-hours on 4 days and reached your 7\.5 goal\./);
    expect(said(recap)[1]).toContain("Your weekly goal is 7.5 MET-hours: keep it, or pick another?");
    expect(recap.state.today.recap).toBe("done");
    expect(buttons(phone(recap))).toContain("Keep 7.5");
    expect(last(id, 1).view.tap).toBe("Keep 7.5");
    // This week Friday becomes a day off.
    expect(first(id, 2).state.plan[5]).toBe("45");
    expect(last(id, 2).state.plan[5]).toBe("off");
    expect(said(first(id, 3))).toContain("Your week is set: 7.5 MET-hours over 6 days. Now, today.");
    expect(first(id, 3).state.today.step).toBe("time-confirm");
  });

  it("a new week goes straight to Friday, taps its Off, then Looks good, all in 6 seconds or less", () => {
    const frames = flow("today-new-week").steps[2].frames;
    const [question, ...rest] = frames;
    expect(question.view.mark).toBeUndefined();
    expect(question.view.arrive?.length).toBeGreaterThan(0);
    const row = (day: string) => `.plan-grid [data-day="${day}"]`;
    expect(rest.map((f) => [f.view.mark, f.view.tap, f.view.within])).toEqual([
      [row("Friday"), "Off", row("Friday")],
      [row("Friday"), undefined, undefined],
      [undefined, "Looks good", undefined],
    ]);
    expect(frames.every((f) => f.pace === NEW_WEEK_DAYS_PACE)).toBe(true);
    expect(rest[1].ms).toBe(paced(RHYTHM.markAgain, NEW_WEEK_DAYS_PACE));
    expect(rest[0].state.plan[5]).toBe("45");
    expect(rest[1].state.plan[5]).toBe("off");
    expect(frames.reduce((t, f) => t + f.ms, 0)).toBeLessThanOrEqual(6000);
  });

  it("a day off: the plan says so, and Today asks nothing and suggests nothing", () => {
    const id = "today-day-off";
    expect(labels(id)).toEqual(["The plan has today as a day off", "No questions and no suggestion"]);
    const [plan, today] = [first(id, 0), first(id, 1)];
    expect(plan.screen).toBe("settings");
    expect(plan.state.plan[plan.state.todayIndex]).toBe("off");
    expect(today.screen).toBe("today");
    expect(today.state).toBe(plan.state);
    expect(said(today)).toEqual(["Today is a day off, Priya. Rest up; see you tomorrow."]);
    const html = phone(today);
    expect(html).not.toContain('class="chip');
    expect(html).not.toContain("pick lead");
    expect(html).not.toContain("Type your own answer");
  });

  it("suggests in the app's own words, from the app's own list", () => {
    for (const [id, step] of [["today-check-in", 3], ["today-calendar", 3]] as const) {
      const frame = first(id, step);
      const pick = frame.state.today.current!.lead;
      const { variant } = getVariant(pick.variantId);
      const html = phone(frame);
      expect(html).toContain(`${pick.durationMin} min, ${variant.label.toLowerCase()}`);
      expect(html).toContain("Let's start");
      if (intensityOf(variant.met) === "vigorous") expect(html).toContain(`Vigorous: ${variant.met} MET`);
    }
  });
});

describe("Check-in and suggestion: the branches at the time, how you feel, and the accepted plan", () => {
  const id = "today-check-in";
  const branch = (step: number, label: string) => {
    const found = flow(id).steps[step].options?.find((o) => o.label === label);
    if (!found) throw new Error(`No branch "${label}" at step ${step}`);
    return found;
  };
  const end = (step: number, label: string) => branch(step, label).frames.at(-1)!;

  it("lists them on the right steps: only the branch buttons where the step had no answers of its own", () => {
    const names = (step: number) => flow(id).steps[step].options?.map((o) => o.label);
    expect(names(0)).toEqual(["Take today off"]);
    expect(names(1)).toBeUndefined();
    expect(names(2)).toEqual(["Type something urgent"]);
    expect(names(3)).toEqual(["Let's start", "Remind me later", "Give me another option"]);
    expect(names(4)).toEqual(["Change of plans: no time", "Change of plans: something hurts"]);
    // Each piece starts from the step's own image, and none is the flow's own way.
    for (const step of [0, 2, 4]) {
      for (const o of flow(id).steps[step].options!) {
        expect(o.main).toBeUndefined();
        expect(o.frames[0].state).toBe(first(id, step).state);
      }
    }
  });

  it("take today off: Pick a different time, then Off; the plan says off and the agent moves today's target", () => {
    const piece = branch(0, "Take today off");
    expect(piece.frames.map((f) => f.view.tap)).toEqual(["Pick a different time", undefined, "Off", undefined]);
    expect(piece.frames.map((f) => f.state.today.step)).toEqual(["time-confirm", "time", "time", "off"]);
    const done = piece.frames.at(-1)!;
    expect(done.state.plan[done.state.todayIndex]).toBe("off");
    expect(said(done).at(-1)).toBe("Got it, today's a day off. Rest up. I've moved today's target to the rest of the week.");
    expect(buttons(phone(piece.frames[1]))).toContain("Off");
    // Nothing is left to answer: no time choices on the page.
    expect(buttons(phone(done))).not.toContain("Keep 30 min");
  });

  it("type something urgent: My chest hurts typed into the check-in box and sent; the fixed urgent reply, the check-in ends, Health condition on", () => {
    const piece = branch(2, "Type something urgent");
    const [typed, sent, answered] = piece.frames;
    expect(typed.view).toMatchObject({ point: ".other-input input", today: { input: URGENT_TEXT } });
    expect(sent.view).toMatchObject({ tap: "Send", today: { input: URGENT_TEXT } });
    expect(URGENT_TEXT).toBe("My chest hurts");
    // The text is in the box, ready to send.
    expect(phone(typed)).toMatch(/<input [^>]*value="My chest hurts"/);
    expect(phone(typed)).toMatch(/<button type="submit" aria-label="Send">/);
    expect(phone(first(id, 2))).toMatch(/<input [^>]*placeholder="Other: tell me how you feel"/);
    expect(first(id, 2).state.profile.hasHealthCondition).toBe(false);
    expect(answered.state.today.entries.slice(-2).map((e) => [e.role, e.text])).toEqual([["user", "My chest hurts"], ["agent", URGENT_REPLY]]);
    expect(answered.state.today.step).toBe("wrap");
    expect(answered.state.today.current).toBeUndefined();
    expect(answered.state.today.accepted).toBeUndefined();
    expect(answered.state.profile.hasHealthCondition).toBe(true);
    expect(phone(answered)).not.toContain("Let's start");
    expect(answered.view.today).toBeUndefined();
  });

  it("the urgent reply is the backend's own row, word for word", () => {
    const row = fixedReplies.split("\n").find((line: string) => line.startsWith("urgent,"))!;
    expect(row.slice("urgent,".length).replace(/^"|"$/g, "")).toBe(URGENT_REPLY);
  });

  it("change of plans: no time asks what is in the way, then goes shorter with a 10 min suggestion", () => {
    const piece = branch(4, "Change of plans: no time");
    expect(piece.frames.map((f) => f.view.tap)).toEqual(["Change of plans", undefined, "No time", undefined]);
    expect(piece.frames.map((f) => f.state.today.step)).toEqual(["accepted", "reason", "reason", "suggested"]);
    expect(said(piece.frames[1]).at(-1)).toBe("No problem. What's getting in the way?");
    const done = end(4, "Change of plans: no time");
    expect(said(done).slice(-2)).toEqual(["Then let's go shorter: 10 min.", "How about this instead?"]);
    expect(done.state.today.current!.lead.durationMin).toBe(10);
    expect(done.state.today.accepted).toBeUndefined();
  });

  it("change of plans: something hurts keeps today gentle: a 10 min stretch, vigorous off, Health condition on", () => {
    const piece = branch(4, "Change of plans: something hurts");
    expect(piece.frames.map((f) => f.view.tap)).toEqual(["Change of plans", undefined, "Something hurts", undefined]);
    expect(said(piece.frames[1]).at(-1)).toBe("No problem. What's getting in the way?");
    const done = end(4, "Change of plans: something hurts");
    expect(said(done).find((t) => t.startsWith("Sorry to hear that."))).toBe(
      "Sorry to hear that. Let's keep today gentle, and please check with your clinician before anything vigorous. I've turned off vigorous suggestions for now.",
    );
    expect(first(id, 4).state.profile.hasHealthCondition).toBe(false);
    expect(done.state.profile.hasHealthCondition).toBe(true);
    const gentle = done.state.today.current!.lead;
    expect(gentle.durationMin).toBe(10);
    expect(gentle.pattern).toBe("A 10-minute gentle stretch");
  });

  it("leaves the flow's own way as it was: the same steps, and the suggestion's two branches", () => {
    expect(labels(id)).toEqual(["Confirm today's time", "Where you'll exercise", "How you feel", "A suggestion", "Accepted"]);
    expect(flow(id).steps[3].options!.map((o) => o.frames.length)).toEqual([0, 4, 2]);
  });
});
