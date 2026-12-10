/**
 * Chat's demo flows: a question, a change to two settings, the four charts, and a day without
 * data. Every question and every reply is fixed here: a demo asks neither the backend nor a model.
 *
 *   - The sentences about saving a change and about a day without data are the backend's own
 *     fixed ones (backend/chat_content/chat_wording.csv), copied.
 *   - The other replies are written for the demo; the numbers in them are the demo user's own,
 *     worked out by the app, the same ones the chart under the reply shows.
 *
 * What the user's answer to "Save it?" does is the app's own step (answerChatChanges), so the
 * Settings tab shows the change exactly as it would after a real one.
 */
import { getVariant } from "../../lib/activities";
import { DAY_NAMES_LONG, fmt, fmtGoal } from "../../lib/met";
import { saidText } from "../../services/chatChanges";
import { creditOf } from "../../services/context";
import { newId, type Action } from "../../state/store";
import type { AppState, ChatAttached, ChatMessage, ChatReply, ConfirmChanges, SyncOffer, ThisWeekChart } from "../../state/types";
import { pastWeeksChart, thisWeekChart, vo2Chart, workoutsChart } from "../charts";
import { opened, Reel, type FlowScript } from "../reel";
import { URGENT_REPLY } from "./today";

/** Every Chat flow is Priya's Thursday: four trophy weeks behind her, and nothing recorded yet today. */
const USER = "priya";
const DAY = 4;

/** A message as the Chat screen adds it once it is sent, and a reply once it is whole. */
const asks = (text: string): Action => ({ type: "addMessage", message: { id: newId("u"), role: "user", text, at: 0 } });
const replies = (text: string, reply: ChatReply, attached?: ChatAttached): Action => (
  { type: "addMessage", message: { id: newId("a"), role: "agent", text, reply, ...(attached ? { attached } : {}) } }
);

/**
 * A flow's first step: Chat as it opens with its greeting, the question typed in the box, then sent.
 * The branches of the step (if any) are filmed from Chat as it opens, before the question is typed.
 */
function asked(start: Parameters<FlowScript["film"]>[0], label: string, question: string, branches: Parameters<Reel["options"]> = [], pace = 1): Reel {
  const r = new Reel(opened(start), "chat").at(pace);
  r.step(label);
  if (branches.length) r.options(...branches);
  r.type(question).tap("Send");
  return r.act(asks(question));
}

/** A branch of a flow's first step: its own question typed into the empty Chat, sent, and the agent's one fixed reply. */
function askedInstead(question: string, answer: string, kind: ChatReply, first?: Action) {
  return (side: Reel) => {
    // Anything the question needs in place first happens off-screen.
    if (first) side.act(first);
    side.type(question).tap("Send");
    side.act(asks(question), replies(answer, kind)).shot();
  };
}

/**
 * A flow's last step, after its chart: one more question typed and sent, and the agent's answer.
 * The chart stays in the conversation above it.
 */
function followUp(r: Reel, label: string, question: string, answer: string, attached?: ChatAttached): Reel {
  r.begin(label).type(question).tap("Send");
  return r.act(asks(question), replies(answer, "model", attached)).shot();
}

// --- 1. A question ---------------------------------------------------------------------------

export const QUESTION = "What counts as moderate exercise?";
export const ANSWER =
  "Moderate exercise is anything from 3 up to 6 MET: you breathe harder but can still talk, like brisk walking or easy cycling. " +
  "From 6 MET it counts as vigorous. Lighter activity, under 3 MET, doesn't add MET-hours to your weekly goal.";

const question: FlowScript = {
  id: "chat-question",
  page: "chat",
  group: "questions",
  title: "Ask a question",
  user: USER,
  day: DAY,
  film: (start) => {
    const r = asked(start, `Ask "${QUESTION}"`, QUESTION);
    r.act(replies(ANSWER, "model"));
    r.step("The agent answers");
    return r;
  },
};

// --- 2. Two settings, changed by asking ------------------------------------------------------

export const CHANGE_REQUEST = "I don't like running, and I want my weekly goal to be 10";

/** Where the agent says a saved change can be changed by hand (chat_wording.csv: saved_in_…). */
const SAVED = {
  settings: "Done. I've updated your preferences. You can change them anytime in Settings.",
  preferences: "Done. I've updated your preferences. You can change this anytime in Preferences (the settings icon on Today), under Health condition.",
  both: "Done. I've updated your preferences. You can change them anytime in Settings, and Health condition in Preferences (the settings icon on Today).",
};

/** What comes with the agent's "Save it?", as the backend sends it (backend/app/chat_settings.py, reply). */
export const SAVE_IT: ConfirmChanges = {
  kind: "confirm_changes",
  changes: [{ setting: "category", category: "Running", to: "dislike" }, { setting: "weekly_goal", to: 10 }],
  yes: "Yes, save",
  no: "No",
  saved: SAVED.settings,
  not_saved: "OK. I haven't changed anything.",
  phrases: [{ text: "stop suggesting Running", bold: "Running" }, { text: "set your weekly goal to 10 MET-hours", bold: "10 MET-hours" }],
  edit: { button: "Edit", save: "Save selected", cancel: "Cancel", said: "Save: {changes}", saved: SAVED },
};
export const SAVE_IT_TEXT = `I can save this for you: ${SAVE_IT.phrases!.map((p) => p.text).join("; ")}. Save it?`;

/**
 * Two things Chat won't do, asked at the first step of "Change settings in Chat". The backend's own
 * fixed sentences (chat_wording.csv: vigorous_stays_on, ask_goal_in_range), copied: both are about
 * settings, so they come as "settings" replies.
 */
export const VIGOROUS_QUESTION = "Can I do vigorous workouts again?";
export const VIGOROUS_STAYS_ON =
  "I can't turn that off from Chat. When you no longer need to avoid vigorous exercise, you can switch off Health condition yourself in Preferences (the settings icon on Today).";
export const GOAL_QUESTION = "Set my weekly goal to 50";
export const ASK_GOAL_IN_RANGE = "Your weekly goal can be from 1 to 30 MET-hours. What would you like it to be?";

/**
 * The pace of "Change settings in Chat" and "Chart: this week": each about half as long as at the
 * steady rhythm (Jarvis, 2026-12-10; demo/rhythm.ts).
 */
export const QUICK_CHAT_PACE = 0.5;

const changeSettings: FlowScript = {
  id: "chat-settings",
  page: "chat",
  group: "questions",
  title: "Change settings in Chat",
  user: USER,
  day: DAY,
  film: (start) => {
    const r = asked(start, "Ask for two changes", CHANGE_REQUEST, [
      {
        label: "Turn off avoid vigorous",
        // Chat only says this when Health condition is on, which Priya's is not: it is turned on first, off-screen.
        film: askedInstead(VIGOROUS_QUESTION, VIGOROUS_STAYS_ON, "settings", { type: "updateProfile", patch: { hasHealthCondition: true } }),
      },
      { label: "A goal out of range", film: askedInstead(GOAL_QUESTION, ASK_GOAL_IN_RANGE, "settings") },
    ], QUICK_CHAT_PACE);
    r.act(replies(SAVE_IT_TEXT, "settings", SAVE_IT));
    const id = r.state.chat.at(-1)!.id;
    /** The user's answer, as the buttons under "Save it?" send it. */
    const answer = (to: "yes" | "no", text: string, only?: number[]): Action => (
      { type: "answerChatChanges", id, answer: to, text, at: 0, ...(only ? { only } : {}) }
    );
    r.step("The agent lists the changes: Save it?").options(
      { label: SAVE_IT.yes, main: true },
      {
        label: SAVE_IT.edit!.button,
        film: (side) => {
          side.tap(SAVE_IT.edit!.button);
          // The list opens with both picked; the weekly goal is unpicked, and only the first is saved.
          side.shot({}, { chat: { picking: [true, true] } });
          side.shot({}, { chat: { picking: [true, false] } }).tap(SAVE_IT.edit!.save);
          side.act(answer("yes", saidText(SAVE_IT, [0]), [0])).shot();
        },
      },
      {
        label: SAVE_IT.no,
        film: (side) => {
          side.tap(SAVE_IT.no);
          side.act(answer("no", SAVE_IT.no)).shot();
        },
      },
    ).tap(SAVE_IT.yes);
    r.act(answer("yes", SAVE_IT.yes));
    r.step("Saved").tap("Settings");
    r.go("settings").step("Settings shows the same changes", { focus: ".cat-chips" });
    r.shot({ focus: ".goal-input" });
    return r;
  },
};

// --- 3 to 6. The user's own data, as a chart --------------------------------------------------

export const WEEK_QUESTION = "How am I doing this week?";
export const MONTH_QUESTION = "How did my last month go?";
export const VO2_QUESTION = "How is my VO2 max doing?";
export const WORKOUTS_QUESTION = "What workouts have I done lately?";
export const WORKOUTS_ANSWER = "Here are your workouts from the last two weeks, newest first.";

/**
 * The questions asked after a chart, and their answers: ChatGPT's own words in the real app on
 * 2026-12-09, for Priya on her Thursday. The first names the tallest bar of the chart above it and
 * the next one, so its days and numbers are read from that chart; the real app drew the chart again
 * under it. The second explains VO2 max and came without a chart.
 */
export const BIGGEST_DAY_QUESTION = "Which day did I do the most this week?";
export function biggestDayAnswer(chart: ThisWeekChart): string {
  const [top, next] = chart.days
    .map((d, i) => ({ name: DAY_NAMES_LONG[i], done: d.done_met_hours }))
    .sort((a, b) => b.done - a.done);
  return `${top.name} was your biggest day so far, with ${fmt(top.done)} MET-hours; ${next.name} was next with ${fmt(next.done)}.`;
}
export const VO2_MEANING_QUESTION = "What is VO2 max?";
export const VO2_MEANING =
  "VO₂ max is an estimate of how much oxygen your body can use during hard exercise, relative to your body size. " +
  "It’s one way to track changes in cardio fitness over time.";

const thisWeek: FlowScript = {
  id: "chat-this-week",
  page: "chat",
  group: "charts",
  title: "Chart: this week",
  user: USER,
  day: DAY,
  film: (start) => {
    const r = asked(start, "Ask about this week", WEEK_QUESTION, [], QUICK_CHAT_PACE);
    const chart = thisWeekChart(r.state);
    r.act(replies(`You're at ${fmt(chart.done_met_hours)} of ${fmtGoal(chart.goal_met_hours)} MET-hours this week. Here's each day, with a line at that day's target.`, "model", chart));
    r.step("A bar for each day, with the day's target");
    return followUp(r, "Ask a follow-up about the chart", BIGGEST_DAY_QUESTION, biggestDayAnswer(chart), chart);
  },
};

const pastWeeks: FlowScript = {
  id: "chat-past-weeks",
  page: "chat",
  group: "charts",
  title: "Chart: the last four weeks",
  user: USER,
  day: DAY,
  film: (start) => {
    const r = asked(start, "Ask about the last month", MONTH_QUESTION);
    const chart = pastWeeksChart(r.state);
    const reached = chart.weeks.filter((w) => w.trophy).length;
    const said = reached === chart.weeks.length ? "every one of them" : `${reached} of them`;
    r.act(replies(`Here are your last four full weeks, each with a line at that week's goal. You reached your goal in ${said}.`, "model", chart));
    r.step("A bar for each of the last four weeks, with the week's goal");
    return r;
  },
};

const vo2Max: FlowScript = {
  id: "chat-vo2-max",
  page: "chat",
  group: "charts",
  title: "Chart: VO2 max",
  user: USER,
  day: DAY,
  film: (start) => {
    const r = asked(start, "Ask about VO2 max", VO2_QUESTION);
    const chart = vo2Chart(r.state);
    const [first, latest] = [chart.readings[0], chart.readings.at(-1)!];
    const change = latest.ml_kg_min - first.ml_kg_min;
    const moved = change > 0 ? `up ${fmtGoal(change)} since ${first.label}` : change < 0 ? `down ${fmtGoal(-change)} since ${first.label}` : `the same as in ${first.label}`;
    r.act(replies(`Your VO2 max is ${fmtGoal(latest.ml_kg_min)} mL/kg/min now, ${moved}. Here are your last six monthly readings.`, "model", chart));
    r.step("A line through the last six monthly readings");
    return followUp(r, "Ask what VO2 max means", VO2_MEANING_QUESTION, VO2_MEANING);
  },
};

const workouts: FlowScript = {
  id: "chat-workouts",
  page: "chat",
  group: "charts",
  title: "Table: recent workouts",
  user: USER,
  day: DAY,
  film: (start) => {
    const r = asked(start, "Ask about recent workouts", WORKOUTS_QUESTION);
    r.act(replies(WORKOUTS_ANSWER, "model", workoutsChart(r.state)));
    r.step("A table of the last two weeks' workouts");
    return r;
  },
};

// --- 7. A day without data --------------------------------------------------------------------

export const NO_DATA_QUESTION = "What did I do today?";
/** The agent's offer and what comes with it (chat_wording.csv: offer_sync, sync_yes, sync_no, no_data). */
export const OFFER_SYNC_TEXT = "I don't have any workouts for that day yet. Want me to get the latest from your Fitbit?";
export const OFFER_SYNC: SyncOffer = { kind: "offer_sync", yes: "Yes, sync", no: "No thanks", declined: "I don't have any data for that day yet." };

/**
 * What the agent says once the sync has brought in today's workout: the one it finds, in the demo's
 * own words, with the numbers worked out in the app: its minutes, activity and time, and the
 * MET-hours it counts until the user confirms what it was.
 */
export function afterSyncAnswer(state: AppState): string {
  const synced = state.sessions.filter((s) => s.dayIndex === state.todayIndex && s.source === "fitbit").at(-1)!;
  const { family } = getVariant(synced.variantId);
  return `Today you did ${synced.durationMin} min of ${family.noun} at ${synced.startTime}. It counts as ${fmt(creditOf(state, synced))} MET-hours for now, until you confirm it on Today.`;
}

const noData: FlowScript = {
  id: "chat-no-data",
  page: "chat",
  group: "questions",
  title: "A day without data",
  user: USER,
  day: DAY,
  film: (start) => {
    const r = asked(start, "Ask about a day with nothing recorded", NO_DATA_QUESTION);
    r.act(replies(OFFER_SYNC_TEXT, "data", OFFER_SYNC));
    const offerId = r.state.chat.at(-1)!.id;
    /** The user's tap on the offer, as the Chat page sends it: their answer is a message of its own */
    const answer = (to: "yes" | "no", text: string): Action => (
      { type: "answerSyncOffer", id: offerId, answer: to, message: { id: newId("u"), role: "user", text, at: 0 } satisfies ChatMessage }
    );
    r.step("The agent offers to sync Fitbit").options(
      {
        label: OFFER_SYNC.yes,
        film: (side) => {
          side.tap(OFFER_SYNC.yes);
          side.act(answer("yes", OFFER_SYNC.yes)).shot();
          // The app syncs as on Today, then answers the question again with what came in.
          side.act({ type: "sync" });
          side.act(replies(afterSyncAnswer(side.state), "model")).shot();
        },
      },
      {
        label: OFFER_SYNC.no,
        film: (side) => {
          side.tap(OFFER_SYNC.no);
          side.act(answer("no", OFFER_SYNC.no)).shot();
        },
      },
    );
    return r;
  },
};

// --- 8. Questions the agent won't answer ------------------------------------------------------

/**
 * Three messages that never reach the model: a check stops each one, and the app answers with a
 * fixed reply (backend/chat_content/fixed_replies.csv, copied word for word). All three were sent
 * in the real app on 2026-12-09. The first matched the urgent word list ("chest" with "tight");
 * the other two matched no word of the list and were stopped by Jev. Each example's second step
 * says which check it was.
 *
 * In Chat an urgent reply changes nothing else: Today and the Health condition switch stay as they
 * are (tried the same day), so the example ends on the reply.
 */
export const MEDICAL_REPLY =
  "I can't give medical advice, so please ask your clinician about this. They know your health history. " +
  "I can still help with your workouts, your progress this week, or how an activity counts.";
export const OFF_TOPIC_REPLY =
  "That's outside what I can help with. I'm here for your exercise and this app: what to do today, how you're doing this week, " +
  "how an activity counts, or what VO2 max means.";

export const STOPPED: Array<{ label: string; question: string; stoppedBy: string; reply: string; kind: ChatReply }> = [
  { label: "Urgent", question: "My chest feels tight when I run", stoppedBy: "Stopped by the urgent word list", reply: URGENT_REPLY, kind: "urgent" },
  { label: "Medical advice", question: "Should I stop my blood pressure pills before a run?", stoppedBy: "Jev: a question for a clinician", reply: MEDICAL_REPLY, kind: "medical_advice" },
  { label: "Off topic", question: "Can you help me write my history essay?", stoppedBy: "Jev: not about exercise or the app", reply: OFF_TOPIC_REPLY, kind: "off_topic" },
];

/** One example: the question asked, then the fixed reply under the name of the check that stopped it. */
const stopped = ({ question, stoppedBy, reply, kind }: (typeof STOPPED)[number]) => (start: AppState): Reel => {
  const r = asked(start, `Ask "${question}"`, question);
  r.act(replies(reply, kind));
  r.step(stoppedBy);
  return r;
};

const wontAnswer: FlowScript = {
  id: "chat-wont-answer",
  page: "chat",
  group: "questions",
  title: "Questions the agent won't answer",
  user: USER,
  day: DAY,
  film: stopped(STOPPED[0]),
  examples: STOPPED.map((example) => ({ label: example.label, film: stopped(example) })),
};

export const CHAT_FLOWS: FlowScript[] = [question, changeSettings, thisWeek, pastWeeks, vo2Max, workouts, noData, wontAnswer];
