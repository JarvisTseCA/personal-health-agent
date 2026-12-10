/**
 * Chat's seven demo flows: fixed questions, fixed replies, and what the app's own Chat page
 * draws for them.
 */
import { describe, expect, it } from "vitest";
import chatWording from "../../../backend/chat_content/chat_wording.csv?raw";
import fixedReplies from "../../../backend/chat_content/fixed_replies.csv?raw";
import { fmt } from "../../lib/met";
import { readConfirmChanges } from "../../services/chatChanges";
import { readSyncOffer } from "../../services/chatCharts";
import { buildAgentContext, creditOf } from "../../services/context";
import { flowsFor } from "../flows";
import { RHYTHM, TAP_TIME, TYPING_MIN_PACE, typingTime } from "../rhythm";
import { showExample } from "../player";
import { buttons, flow as build, framesOf, phone } from "../testkit";
import type { DemoFlow, DemoFrame } from "../types";
import {
  afterSyncAnswer, ANSWER, ASK_GOAL_IN_RANGE, BIGGEST_DAY_QUESTION, biggestDayAnswer, CHANGE_REQUEST, MEDICAL_REPLY, MONTH_QUESTION, NO_DATA_QUESTION, OFF_TOPIC_REPLY, OFFER_SYNC,
  OFFER_SYNC_TEXT, QUESTION, QUICK_CHAT_PACE, SAVE_IT, SAVE_IT_TEXT, STOPPED, VIGOROUS_STAYS_ON, VO2_MEANING, VO2_MEANING_QUESTION, VO2_QUESTION, WEEK_QUESTION, WORKOUTS_ANSWER, WORKOUTS_QUESTION,
} from "./chat";
import { URGENT_REPLY } from "./today";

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

describe("the two quicker Chat flows", () => {
  it("play at half the usual length: Change settings in Chat in about 14 seconds, Chart: this week in about 12", () => {
    const seconds = (id: string) => build(id).steps.flatMap((st) => st.frames).reduce((t, x) => t + x.ms, 0) / 1000;
    expect(seconds("chat-settings")).toBeGreaterThan(13);
    expect(seconds("chat-settings")).toBeLessThan(15);
    expect(seconds("chat-this-week")).toBeGreaterThan(11);
    expect(seconds("chat-this-week")).toBeLessThan(13);
    for (const id of ["chat-settings", "chat-this-week"]) {
      const frames = build(id).steps.flatMap((st) => st.frames);
      expect(frames.every((x) => x.pace === QUICK_CHAT_PACE), id).toBe(true);
      // The questions are typed quicker too, but never more than twice as fast.
      for (const x of frames.filter((fr) => fr.view.point)) {
        expect(x.ms).toBe(TAP_TIME + RHYTHM.typed + Math.round(typingTime(x.view.chat!.input!) * TYPING_MIN_PACE));
      }
    }
    // The other Chat flows keep the usual pace.
    expect(build("chat-past-weeks").steps.flatMap((st) => st.frames).every((x) => x.pace === undefined)).toBe(true);
  });
});

describe("Chat's demo flows", () => {
  it("are these eight, in this order, all on Priya's Thursday", () => {
    expect(flowsFor("chat").map((f) => f.title)).toEqual([
      "Ask a question", "Change settings in Chat", "Chart: this week", "Chart: the last four weeks", "Chart: VO2 max", "Table: recent workouts", "A day without data",
      "Questions the agent won't answer",
    ]);
    for (const f of flowsFor("chat")) expect([f.user, f.day]).toEqual(["priya", 4]);
  });

  it("open on the same greeting every time, typed in by the agent, then the question typed in the box and Send tapped", () => {
    // The last flow opens on its first example, the urgent one.
    const questions = [QUESTION, CHANGE_REQUEST, WEEK_QUESTION, MONTH_QUESTION, VO2_QUESTION, WORKOUTS_QUESTION, NO_DATA_QUESTION, STOPPED[0].question];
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
    expect(labels(id)).toEqual(["Ask about this week", "A bar for each day, with the day's target", "Ask a follow-up about the chart"]);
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

  it("this week's follow-up: the biggest day and the next, with the numbers of the bars above, and the chart once more", () => {
    const id = "chat-this-week";
    const [typed, sent, answered] = flow(id).steps[2].frames;
    expect(flow(id).steps[2].frames).toHaveLength(3);
    expect(BIGGEST_DAY_QUESTION).toBe("Which day did I do the most this week?");
    // The chart is still in the conversation while the question is typed and sent.
    expect(typed.view).toEqual({ point: "#chat-input", chat: { input: BIGGEST_DAY_QUESTION } });
    expect(sent.view).toEqual({ chat: { input: BIGGEST_DAY_QUESTION }, tap: "Send" });
    for (const f of [typed, sent]) {
      expect(f.state).toBe(first(id, 1).state);
      expect(phone(f).match(/cc-svg/g)).toHaveLength(1);
    }
    expect(phone(typed)).toContain(`>${BIGGEST_DAY_QUESTION}</textarea>`);

    const [, shown, question, answer] = answered.state.chat;
    expect(chat(answered).slice(2)).toEqual([
      `user: ${BIGGEST_DAY_QUESTION}`,
      "agent: Monday was your biggest day so far, with 3.4 MET-hours; Tuesday was next with 2.3.",
    ]);
    expect(question.role).toBe("user");
    expect(answer.reply).toBe("model");
    // The day and the number are the tallest bar's, and the next day's the second tallest's.
    const chart = shown.attached;
    if (chart?.kind !== "chart" || chart.chart !== "this_week") throw new Error("not the chart");
    const bars = chart.days.map((d) => d.done_met_hours);
    const tallest = Math.max(...bars);
    expect([chart.days[bars.indexOf(tallest)].day, tallest]).toEqual(["Mon", 3.4]);
    expect(chart.days.find((d) => d.day === "Tue")!.done_met_hours).toBe(2.3);
    expect(bars.filter((b) => b > 2.3)).toEqual([3.4]);
    expect(answer.text).toBe(biggestDayAnswer(chart));
    // Under the answer the same chart again: two charts in the conversation now.
    expect(answer.attached).toEqual(chart);
    expect(phone(answered).match(/cc-svg/g)).toHaveLength(2);
    expect(answered.view.arrive?.map((a) => a.role)).toEqual(["user", "agent"]);
  });

  it("the answer about the biggest day follows the chart it is given", () => {
    const chart = first("chat-this-week", 1).state.chat[1].attached;
    if (chart?.kind !== "chart" || chart.chart !== "this_week") throw new Error("not the chart");
    const other = { ...chart, days: chart.days.map((d) => (d.day === "Wed" ? { ...d, done_met_hours: 4.1 } : d)) };
    expect(biggestDayAnswer(other)).toBe("Wednesday was your biggest day so far, with 4.1 MET-hours; Monday was next with 3.4.");
  });

  it("VO2 max's follow-up: what VO2 max means, in ChatGPT's own words, with no chart under it", () => {
    const id = "chat-vo2-max";
    const [typed, sent, answered] = flow(id).steps[2].frames;
    expect(flow(id).steps[2].frames).toHaveLength(3);
    expect(VO2_MEANING_QUESTION).toBe("What is VO2 max?");
    expect(typed.view).toEqual({ point: "#chat-input", chat: { input: VO2_MEANING_QUESTION } });
    expect(sent.view).toEqual({ chat: { input: VO2_MEANING_QUESTION }, tap: "Send" });
    expect(VO2_MEANING).toBe(
      "VO₂ max is an estimate of how much oxygen your body can use during hard exercise, relative to your body size. It’s one way to track changes in cardio fitness over time.",
    );
    expect(chat(answered).slice(2)).toEqual([`user: ${VO2_MEANING_QUESTION}`, `agent: ${VO2_MEANING}`]);
    const answer = answered.state.chat.at(-1)!;
    expect(answer.reply).toBe("model");
    expect(answer.attached).toBeUndefined();
    // The line of readings from before is still there, and it is the only chart.
    for (const f of [typed, sent, answered]) expect(phone(f).match(/cc-svg/g)).toHaveLength(1);
    expect(phone(answered)).toContain(VO2_MEANING);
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
    expect(labels(id)).toEqual(["Ask about VO2 max", "A line through the last six monthly readings", "Ask what VO2 max means"]);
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

describe("Questions the agent won't answer", () => {
  const id = "chat-wont-answer";
  /** The flow showing one of its three examples. */
  const example = (k: number) => showExample(flow(id), k);
  /** A row of the backend's fixed replies: `key,"the sentence"`. */
  const fixed = (key: string): string => {
    const row = fixedReplies.split("\n").find((line: string) => line.startsWith(`${key},`))!;
    return row.slice(key.length + 1).trim().replace(/^"|"$/g, "");
  };

  it("is the last of Chat's Questions, after the three that were there", () => {
    const questions = flowsFor("chat").filter((f) => f.group === "questions").map((f) => f.title);
    expect(questions).toEqual(["Ask a question", "Change settings in Chat", "A day without data", "Questions the agent won't answer"]);
  });

  it("has three examples, Urgent, Medical advice and Off topic, and opens on Urgent", () => {
    const made = flow(id);
    expect(made.examples!.map((e) => e.label)).toEqual(["Urgent", "Medical advice", "Off topic"]);
    expect(made.example).toBe(0);
    expect(made.steps).toBe(made.examples![0].steps);
    // No other flow is made of examples.
    for (const f of flowsFor("chat").filter((x) => x.id !== id)) expect(flow(f.id).examples).toBeUndefined();
  });

  it("each example has two steps: the question asked, then the check that stopped it", () => {
    expect([0, 1, 2].map((k) => example(k).steps.map((s) => s.label))).toEqual([
      ['Ask "My chest feels tight when I run"', "Stopped by the urgent word list"],
      ['Ask "Should I stop my blood pressure pills before a run?"', "Jev: a question for a clinician"],
      ['Ask "Can you help me write my history essay?"', "Jev: not about exercise or the app"],
    ]);
    for (const k of [0, 1, 2]) for (const step of example(k).steps) expect(step.options).toBeUndefined();
  });

  it("the three fixed replies are the backend's own rows, word for word", () => {
    expect(URGENT_REPLY).toBe(fixed("urgent"));
    expect(MEDICAL_REPLY).toBe(fixed("medical_advice"));
    expect(OFF_TOPIC_REPLY).toBe(fixed("off_topic"));
    expect(STOPPED.map((s) => [s.reply, s.kind])).toEqual([[URGENT_REPLY, "urgent"], [MEDICAL_REPLY, "medical_advice"], [OFF_TOPIC_REPLY, "off_topic"]]);
    // The medical reply no longer points to the Summary page.
    expect(MEDICAL_REPLY).not.toMatch(/Summary/);
  });

  it.each([0, 1, 2])("example %i: the question is typed and sent, and the one reply is the fixed one of its kind", (k) => {
    const { question, reply, kind } = STOPPED[k];
    const [ask, stoppedAt] = example(k).steps;
    const [opens, typed, sent] = ask.frames;
    expect(ask.frames).toHaveLength(3);
    expect(opens.view).toEqual({ arrive: [{ id: "greeting", role: "agent" }] });
    expect(typed.view).toEqual({ point: "#chat-input", chat: { input: question } });
    expect(sent.view).toEqual({ chat: { input: question }, tap: "Send" });
    expect(phone(typed)).toContain(`>${question}</textarea>`);
    // The flow ends on the reply: one image, nothing tapped, still on Chat.
    expect(stoppedAt.frames).toHaveLength(1);
    const answered = stoppedAt.frames[0];
    expect(answered.screen).toBe("chat");
    expect(answered.view.tap).toBeUndefined();
    expect(chat(answered)).toEqual([`user: ${question}`, `agent: ${reply}`]);
    expect(answered.state.chat[1].reply).toBe(kind);
    expect(answered.state.chat[1].attached).toBeUndefined();
    expect(phone(answered)).toContain(reply);
  });

  it("changes nothing but the conversation, the urgent one too: Today and Health condition stay as they are", () => {
    for (const k of [0, 1, 2]) {
      const steps = example(k).steps;
      const [begin, end] = [steps[0].frames[0].state, steps.at(-1)!.frames.at(-1)!.state];
      expect({ ...end, chat: [] }).toEqual({ ...begin, chat: [] });
      expect(end.profile.hasHealthCondition).toBe(false);
      expect(end.today).toEqual(begin.today);
    }
  });

  it("the three examples start from the same Chat, and each is the same whichever is shown first", () => {
    const made = flow(id);
    const starts = made.examples!.map((e) => e.steps[0].frames[0]);
    expect(starts[1].state).toEqual(starts[0].state);
    expect(starts[2].state).toEqual(starts[0].state);
    expect(build(id).examples).toEqual(made.examples);
    // Every image of every example is counted among the flow's images.
    expect(framesOf(made)).toHaveLength(12);
  });
});

/** A row of the backend's wording file: `key,"the sentence"`. */
const wording = (key: string): string => {
  const row = chatWording.split("\n").find((line: string) => line.startsWith(`${key},`))!;
  return row.slice(key.length + 1).replace(/^"|"$/g, "");
};

describe("Chat's branches", () => {
  const branch = (id: string, step: number, label: string) => {
    const found = flow(id).steps[step].options?.find((o) => o.label === label);
    if (!found) throw new Error(`No branch "${label}" at step ${step} of ${id}`);
    return found;
  };

  it("change settings: the first step has the two new branches, the last-but-one step keeps its three", () => {
    const steps = flow("chat-settings").steps;
    expect(steps[0].options?.map((o) => o.label)).toEqual(["Turn off avoid vigorous", "A goal out of range"]);
    expect(steps[0].options?.some((o) => o.main)).toBe(false);
    expect(steps[1].options?.map((o) => o.label)).toEqual(["Yes, save", "Edit", "No"]);
    expect(labels("chat-settings")).toEqual(["Ask for two changes", "The agent lists the changes: Save it?", "Saved", "Settings shows the same changes"]);
  });

  it("the two sentences are the backend's own, word for word", () => {
    expect(VIGOROUS_STAYS_ON).toBe(wording("vigorous_stays_on"));
    expect(ASK_GOAL_IN_RANGE).toBe(wording("ask_goal_in_range"));
  });

  it.each([
    ["Turn off avoid vigorous", "Can I do vigorous workouts again?", VIGOROUS_STAYS_ON],
    ["A goal out of range", "Set my weekly goal to 50", ASK_GOAL_IN_RANGE],
  ])("%s: starts from Chat as it opens, types its own question, sends it, and the fixed reply arrives", (label, question, answer) => {
    const piece = branch("chat-settings", 0, label);
    const [typed, sent, replied] = piece.frames;
    expect(piece.frames).toHaveLength(3);
    // The greeting is already there; the box is empty before the question is typed.
    expect(typed.state.chat).toEqual([]);
    expect(typed.view).toEqual({ point: "#chat-input", chat: { input: question } });
    expect(phone(typed)).toContain(`>${question}</textarea>`);
    expect(sent.view).toEqual({ chat: { input: question }, tap: "Send" });
    expect(chat(replied)).toEqual([`user: ${question}`, `agent: ${answer}`]);
    expect(replied.state.chat[1].reply).toBe("settings");
    expect(replied.view.arrive?.map((a) => a.role)).toEqual(["user", "agent"]);
    expect(phone(replied)).toContain(answer.replace(/'/g, "'"));
    // Nothing was asked to be saved.
    expect(replied.state.chat[1].attached).toBeUndefined();
    expect(replied.state.goal).toBe(first("chat-settings", 0).state.goal);
  });

  it("Turn off avoid vigorous turns Health condition on first, off-screen, and keeps Priya; the other leaves it off", () => {
    const [vigorous, goal] = flow("chat-settings").steps[0].options!;
    expect(first("chat-settings", 0).state.profile.hasHealthCondition).toBe(false);
    for (const f of vigorous.frames) expect(f.state.profile.hasHealthCondition).toBe(true);
    for (const f of goal.frames) expect(f.state.profile.hasHealthCondition).toBe(false);
    expect(vigorous.frames[0].state.profile.name).toBe("Priya");
    // The flow's own way keeps Health condition off.
    expect(last("chat-settings", 2).state.profile.hasHealthCondition).toBe(false);
  });

  it("a day without data: the step offers Yes, sync and No thanks, and the flow's own way still ends at the offer", () => {
    const id = "chat-no-data";
    expect(flow(id).steps[1].options?.map((o) => o.label)).toEqual(["Yes, sync", "No thanks"]);
    expect(flow(id).steps[1].options?.some((o) => o.main)).toBe(false);
    expect(flow(id).steps).toHaveLength(2);
    expect(chat(first(id, 1))).toEqual([`user: ${NO_DATA_QUESTION}`, `agent: ${OFFER_SYNC_TEXT}`]);
  });

  it("Yes, sync: the user answers, the app syncs, and the agent answers the question again with the synced workout's own numbers", () => {
    const id = "chat-no-data";
    const piece = branch(id, 1, "Yes, sync");
    const offered = first(id, 1);
    expect(piece.frames.map((f) => f.view.tap)).toEqual(["Yes, sync", undefined, undefined]);
    expect(piece.frames[0].state).toBe(offered.state);
    expect(buttons(phone(piece.frames[0]))).toContain("Yes, sync");
    const answered = piece.frames[1];
    expect(chat(answered).slice(2)).toEqual(["user: Yes, sync"]);
    expect(answered.state.sessions).toEqual(offered.state.sessions);
    expect(answered.state.syncCount).toBe(offered.state.syncCount);
    expect((answered.state.chat[1].attached as { answer?: string }).answer).toBe("yes");

    const done = piece.frames[2];
    // The sync brought in Fitbit's 32 min of cycling at 6:10 pm, counted at the careful guess until it is confirmed.
    expect(done.state.syncCount).toBe(offered.state.syncCount + 1);
    const synced = done.state.sessions.at(-1)!;
    expect([synced.source, synced.dayIndex, synced.confirmed, synced.durationMin, synced.startTime]).toEqual(["fitbit", 4, false, 32, "6:10 pm"]);
    const credit = fmt(creditOf(done.state, synced));
    expect(credit).toBe("3.2");
    expect(afterSyncAnswer(done.state)).toBe(`Today you did 32 min of cycling at 6:10 pm. It counts as ${credit} MET-hours for now, until you confirm it on Today.`);
    expect(chat(done).slice(3)).toEqual([`agent: ${afterSyncAnswer(done.state)}`]);
    expect(done.state.chat.at(-1)!.reply).toBe("model");
    expect(done.state.chat.at(-1)!.attached).toBeUndefined();
    expect(phone(done)).not.toContain("cc-svg");
  });

  it("the sentence after the sync takes its numbers from the state, not from the text", () => {
    const id = "chat-no-data";
    const piece = branch(id, 1, "Yes, sync");
    const state = piece.frames[2].state;
    const synced = state.sessions.at(-1)!;
    const longer = { ...state, sessions: [...state.sessions.slice(0, -1), { ...synced, durationMin: 60 }] };
    expect(afterSyncAnswer(longer)).toContain("60 min of cycling");
    expect(afterSyncAnswer(longer)).not.toBe(afterSyncAnswer(state));
  });

  it("No thanks: the user answers, and the agent says it has no data for that day", () => {
    const id = "chat-no-data";
    const piece = branch(id, 1, "No thanks");
    expect(piece.frames.map((f) => f.view.tap)).toEqual(["No thanks", undefined]);
    const done = piece.frames.at(-1)!;
    expect(chat(done).slice(2)).toEqual(["user: No thanks", "agent: I don't have any data for that day yet."]);
    expect(done.state.chat.at(-1)!.reply).toBe("data");
    expect(done.state.sessions).toEqual(first(id, 1).state.sessions);
    expect(done.state.syncCount).toBe(first(id, 1).state.syncCount);
    // The offer is answered, so its buttons are gone.
    expect(buttons(phone(done))).not.toContain("Yes, sync");
  });
});
