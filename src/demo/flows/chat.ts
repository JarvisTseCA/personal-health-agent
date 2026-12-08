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
import { fmt, fmtGoal } from "../../lib/met";
import { saidText } from "../../services/chatChanges";
import { newId, type Action } from "../../state/store";
import type { ChatAttached, ChatReply, ConfirmChanges, SyncOffer } from "../../state/types";
import { pastWeeksChart, thisWeekChart, vo2Chart, workoutsChart } from "../charts";
import { opened, Reel, type FlowScript } from "../reel";

/** Every Chat flow is Priya's Thursday: four trophy weeks behind her, and nothing recorded yet today. */
const USER = "priya";
const DAY = 4;

/** A message as the Chat screen adds it once it is sent, and a reply once it is whole. */
const asks = (text: string): Action => ({ type: "addMessage", message: { id: newId("u"), role: "user", text, at: 0 } });
const replies = (text: string, reply: ChatReply, attached?: ChatAttached): Action => (
  { type: "addMessage", message: { id: newId("a"), role: "agent", text, reply, ...(attached ? { attached } : {}) } }
);

/** A flow's first step: Chat as it opens with its greeting, the question typed in the box, then sent. */
function asked(start: Parameters<FlowScript["film"]>[0], label: string, question: string): Reel {
  const r = new Reel(opened(start), "chat");
  r.step(label).type(question).tap("Send");
  return r.act(asks(question));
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

const changeSettings: FlowScript = {
  id: "chat-settings",
  page: "chat",
  group: "questions",
  title: "Change settings in Chat",
  user: USER,
  day: DAY,
  film: (start) => {
    const r = asked(start, "Ask for two changes", CHANGE_REQUEST);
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

const thisWeek: FlowScript = {
  id: "chat-this-week",
  page: "chat",
  group: "charts",
  title: "Chart: this week",
  user: USER,
  day: DAY,
  film: (start) => {
    const r = asked(start, "Ask about this week", WEEK_QUESTION);
    const chart = thisWeekChart(r.state);
    r.act(replies(`You're at ${fmt(chart.done_met_hours)} of ${fmtGoal(chart.goal_met_hours)} MET-hours this week. Here's each day, with a line at that day's target.`, "model", chart));
    r.step("A bar for each day, with the day's target");
    return r;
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
    return r;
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
    r.step("The agent offers to sync Fitbit");
    return r;
  },
};

export const CHAT_FLOWS: FlowScript[] = [question, changeSettings, thisWeek, pastWeeks, vo2Max, workouts, noData];
