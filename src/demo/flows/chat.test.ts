/**
 * Chat's seven demo flows: fixed questions, fixed replies, and what the app's own Chat page
 * draws for them.
 */
import { describe, expect, it } from "vitest";
import { fmt } from "../../lib/met";
import { readConfirmChanges } from "../../services/chatChanges";
import { readSyncOffer } from "../../services/chatCharts";
import { buildAgentContext } from "../../services/context";
import { flowsFor } from "../flows";
import { buttons, flow as build, phone } from "../testkit";
import type { DemoFlow, DemoFrame } from "../types";
import {
  ANSWER, CHANGE_REQUEST, MONTH_QUESTION, NO_DATA_QUESTION, OFFER_SYNC, OFFER_SYNC_TEXT, QUESTION, SAVE_IT, SAVE_IT_TEXT,
  VO2_QUESTION, WEEK_QUESTION, WORKOUTS_ANSWER, WORKOUTS_QUESTION,
} from "./chat";

/** Each flow made once, so two images of one moment can be told to be the same one. */
const made = new Map<string, DemoFlow>();
function flow(id: string): DemoFlow {
  if (!made.has(id)) made.set(id, build(id));
  return made.get(id)!;
}

const labels = (id: string) => flow(id).steps.map((s) => s.label);
const first = (id: string, step: number) => flow(id).steps[step].frames[0];
const last = (id: string, step: number) => flow(id).steps[step].frames.at(-1)!;
/** What was said in Chat, in order: who and what. */
const chat = (frame: DemoFrame) => frame.state.chat.map((m) => `${m.role}: ${m.text}`);
const GREETING = "Hey Priya, how's your day going?";

describe("Chat's demo flows", () => {
  it("are these seven, in this order, all on Priya's Thursday", () => {
    expect(flowsFor("chat").map((f) => f.title)).toEqual([
      "Ask a question", "Change settings in Chat", "Chart: this week", "Chart: the last four weeks", "Chart: VO2 max", "Table: recent workouts", "A day without data",
    ]);
    for (const f of flowsFor("chat")) expect([f.user, f.day]).toEqual(["priya", 4]);
  });

  it("open on the same greeting every time, typed in by the agent, then the question typed in the box and Send tapped", () => {
    const questions = [QUESTION, CHANGE_REQUEST, WEEK_QUESTION, MONTH_QUESTION, VO2_QUESTION, WORKOUTS_QUESTION, NO_DATA_QUESTION];
    flowsFor("chat").forEach((f, i) => {
      const [opens, typed, sent] = flow(f.id).steps[0].frames;
      expect(opens.view).toEqual({ arrive: [{ id: "greeting", role: "agent" }] });
      expect(typed.screen).toBe("chat");
      expect(typed.state.chat).toEqual([]);
      // The finger presses the box, then the question is typed in.
      expect(typed.view).toEqual({ point: "#chat-input", chat: { input: questions[i] } });
      expect(sent.view).toEqual({ chat: { input: questions[i] }, tap: "Send" });
      const html = phone(typed);
      expect(html).toContain(GREETING);
      expect(html).toMatch(/<textarea id="chat-input"[^>]*>[^<]+<\/textarea>/);
      expect(html).toContain(`>${questions[i]}</textarea>`);
      // With something typed the Send button can be pressed.
      expect(html).toMatch(/<button type="submit" aria-label="Send">/);
      // Once sent, the question is the user's message and the box is empty again.
      const answered = first(f.id, 1);
      expect(chat(answered)[0]).toBe(`user: ${questions[i]}`);
      expect(answered.view.chat?.input).toBeUndefined();
      expect(phone(answered)).toMatch(/<textarea id="chat-input"[^>]*><\/textarea>/);
    });
  });

  it("a question: one fixed answer, in the app's own terms", () => {
    const id = "chat-question";
    expect(labels(id)).toEqual(['Ask "What counts as moderate exercise?"', "The agent answers"]);
    expect(chat(first(id, 1))).toEqual([`user: ${QUESTION}`, `agent: ${ANSWER}`]);
    expect(ANSWER).toContain("from 3 up to 6 MET");
    expect(phone(first(id, 1))).toContain(ANSWER);
  });

  it("changing settings: the agent lists two changes and asks, the user says yes, and Settings shows both", () => {
    const id = "chat-settings";
    expect(labels(id)).toEqual(["Ask for two changes", "The agent lists the changes: Save it?", "Saved", "Settings shows the same changes"]);
    // What comes with "Save it?" is something the app's own check takes as it is.
    expect(readConfirmChanges(JSON.parse(JSON.stringify(SAVE_IT)))).toEqual(SAVE_IT);
    expect(SAVE_IT_TEXT).toBe("I can save this for you: stop suggesting Running; set your weekly goal to 10 MET-hours. Save it?");

    const asked = first(id, 1);
    expect(chat(asked)).toEqual([`user: ${CHANGE_REQUEST}`, `agent: ${SAVE_IT_TEXT}`]);
    // Nothing is saved while the question is open.
    expect(asked.state.goal).toBe(7.5);
    expect(asked.state.profile.categoryPrefs?.Running).toBeUndefined();
    const question = phone(asked);
    expect(question).toContain("stop suggesting <b>Running</b>; set your weekly goal to <b>10 MET-hours</b>. Save it?");
    expect(buttons(question)).toEqual(expect.arrayContaining(["Yes, save", "Edit", "No"]));

    const saved = first(id, 2);
    expect(chat(saved).slice(2)).toEqual(["user: Yes, save", "agent: Done. I've updated your preferences. You can change them anytime in Settings."]);
    expect(saved.state.goal).toBe(10);
    expect(saved.state.goalSource).toBe("user");
    expect(saved.state.profile.categoryPrefs).toEqual({ Running: "dislike" });
    expect(last(id, 2).view.tap).toBe("Settings");
    // The answered question has no buttons any more ("Yes, save" is now what the user said).
    expect(phone(asked)).toContain('aria-label="Save these changes?"');
    expect(phone(saved)).not.toContain('aria-label="Save these changes?"');

    const [chips, goal] = flow(id).steps[3].frames;
    expect(chips.screen).toBe("settings");
    expect(chips.state).toBe(saved.state);
    expect([chips.view.focus, goal.view.focus]).toEqual([".cat-chips", ".goal-input"]);
    const settings = phone(chips);
    expect(settings).toContain('aria-label="Running: disliked. Tap to clear."');
    expect(settings).toMatch(/class="goal-number num"[^>]*value="10"/);
  });

  it("\"Save it?\" has three answers: yes, Edit and then only one of the two, or no", () => {
    const step = flow("chat-settings").steps[1];
    expect(step.options?.map((o) => o.label)).toEqual(["Yes, save", "Edit", "No"]);
    const [, edit, no] = step.options!;

    // Edit: the list opens with both picked, the goal is unpicked, and "Save selected" saves the first only.
    expect(edit.frames.map((f) => f.view.tap)).toEqual(["Edit", undefined, undefined, "Save selected", undefined]);
    expect(edit.frames.map((f) => f.view.chat?.picking)).toEqual([undefined, [true, true], [true, false], [true, false], undefined]);
    const list = phone(edit.frames[2]);
    expect(list).toContain('aria-label="Pick the changes to save"');
    expect(list.match(/<input type="checkbox"[^>]*>/g)!.map((box) => /\bchecked\b/.test(box))).toEqual([true, false]);
    expect(buttons(list)).toEqual(expect.arrayContaining(["Save selected", "Cancel"]));
    expect(buttons(list)).not.toContain("Yes, save");
    const one = edit.frames.at(-1)!;
    expect(chat(one).slice(2)).toEqual(["user: Save: stop suggesting Running", "agent: Done. I've updated your preferences. You can change them anytime in Settings."]);
    expect(one.state.profile.categoryPrefs).toEqual({ Running: "dislike" });
    expect(one.state.goal).toBe(7.5);

    // No: nothing changes.
    const declined = no.frames.at(-1)!;
    expect(chat(declined).slice(2)).toEqual(["user: No", "agent: OK. I haven't changed anything."]);
    expect(declined.state.goal).toBe(7.5);
    expect(declined.state.profile.categoryPrefs?.Running).toBeUndefined();
  });

  it("this week: the reply's numbers are the chart's, and the chart is drawn under it", () => {
    const id = "chat-this-week";
    expect(labels(id)).toEqual(["Ask about this week", "A bar for each day, with the day's target"]);
    const frame = first(id, 1);
    const reply = frame.state.chat[1];
    const ctx = buildAgentContext(frame.state);
    expect(reply.text).toBe(`You're at ${fmt(ctx.week.done)} of 7.5 MET-hours this week. Here's each day, with a line at that day's target.`);
    expect(reply.text).toContain("5.7 of 7.5");
    expect(reply.attached).toMatchObject({ kind: "chart", chart: "this_week", today_index: 4, done_met_hours: 5.7 });
    const html = phone(frame);
    expect(html).toContain("cc-svg");
    for (const day of ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]) expect(html).toContain(`>${day}<`);
  });

  it("the last four weeks: four bars, and the reply says how many reached the goal", () => {
    const id = "chat-past-weeks";
    expect(labels(id)).toEqual(["Ask about the last month", "A bar for each of the last four weeks, with the week's goal"]);
    const reply = first(id, 1).state.chat[1];
    expect(reply.text).toBe("Here are your last four full weeks, each with a line at that week's goal. You reached your goal in every one of them.");
    const chart = reply.attached;
    expect(chart).toMatchObject({ kind: "chart", chart: "past_weeks" });
    if (chart?.kind !== "chart" || chart.chart !== "past_weeks") throw new Error("not the chart");
    expect(chart.weeks.map((w) => w.done_met_hours)).toEqual([14.1, 14.2, 12.1, 11.3]);
    expect(chart.weeks.every((w) => w.trophy && w.goal_met_hours === 7.5)).toBe(true);
    const html = phone(first(id, 1));
    for (const w of chart.weeks) expect(html).toContain(`>${w.label}<`);
  });

  it("VO2 max: six monthly readings, and the reply says where it stands and how far it moved", () => {
    const id = "chat-vo2-max";
    expect(labels(id)).toEqual(["Ask about VO2 max", "A line through the last six monthly readings"]);
    const reply = first(id, 1).state.chat[1];
    const chart = reply.attached;
    if (chart?.kind !== "chart" || chart.chart !== "vo2_max") throw new Error("not the chart");
    expect(chart.readings.map((r) => r.ml_kg_min)).toEqual([41, 42, 43, 43, 45, 46]);
    expect(reply.text).toBe(`Your VO2 max is 46 mL/kg/min now, up 5 since ${chart.readings[0].label}. Here are your last six monthly readings.`);
    expect(phone(first(id, 1))).toContain("cc-svg");
  });

  it("recent workouts: a table of the last two weeks, newest first", () => {
    const id = "chat-workouts";
    expect(labels(id)).toEqual(["Ask about recent workouts", "A table of the last two weeks' workouts"]);
    const reply = first(id, 1).state.chat[1];
    expect(reply.text).toBe(WORKOUTS_ANSWER);
    const chart = reply.attached;
    if (chart?.kind !== "chart" || chart.chart !== "workouts") throw new Error("not the chart");
    expect(chart.rows.slice(0, 2)).toMatchObject([{ day: "Tue", activity: "HIIT", minutes: 20, met_hours: 2.3 }, { day: "Mon", activity: "Cycling", minutes: 30, met_hours: 3.4 }]);
    const html = phone(first(id, 1));
    expect(html).toContain("<table");
    expect(html.match(/<tr/g)!.length).toBe(chart.rows.length + 1);
  });

  it("a day without data: the agent offers to get the latest from Fitbit, and the flow ends there", () => {
    const id = "chat-no-data";
    expect(labels(id)).toEqual(["Ask about a day with nothing recorded", "The agent offers to sync Fitbit"]);
    expect(readSyncOffer(JSON.parse(JSON.stringify(OFFER_SYNC)))).toEqual(OFFER_SYNC);
    const offered = first(id, 1);
    // Today has no workout on record, which is why the agent offers.
    expect(offered.state.sessions.some((s) => s.dayIndex === 4)).toBe(false);
    expect(chat(offered)).toEqual([`user: ${NO_DATA_QUESTION}`, `agent: ${OFFER_SYNC_TEXT}`]);
    expect(buttons(phone(offered))).toEqual(expect.arrayContaining(["Yes, sync", "No thanks"]));
    // Nothing is synced in the flow: the week is as it was.
    expect(offered.state.sessions).toEqual(first(id, 0).state.sessions);
    expect(offered.state.syncCount).toBe(first(id, 0).state.syncCount);
  });

  it("leave Today as it was: Chat's flows change nothing but the conversation, and the two settings once saved", () => {
    for (const f of flowsFor("chat")) {
      const [begin, end] = [first(f.id, 0).state, last(f.id, flow(f.id).steps.length - 1).state];
      expect(end.today).toEqual(begin.today);
      expect(end.sessions).toEqual(begin.sessions);
      if (f.id !== "chat-settings") expect({ ...end, chat: [] }).toEqual({ ...begin, chat: [] });
    }
  });
});
