/**
 * The user's own data in Chat, on the app's side: what the backend sends is checked field by
 * field, each of the four contents is drawn its one fixed way, and the offer to sync is
 * answered once.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChatChartView } from "../components/ChatChart";
import { sessionMeta } from "../lib/sessionMeta";
import { initialState, personaProfile, reducer } from "../state/store";
import type { AppState, ChatChart, ChatMessage, PastWeeksChart, SyncOffer, ThisWeekChart, Vo2MaxChart, WorkoutsChart } from "../state/types";
import { readAttached } from "./chatAttached";
import { openConfirmation, typedAnswer } from "./chatChanges";
import { answerToOffer, openSyncOffer, readChart, readSyncOffer, shortDay, sourceLabel, unconfirmedLabel } from "./chatCharts";

// The four contents as backend/app/chat_data.py sends them.
const THIS_WEEK: ThisWeekChart = {
  kind: "chart", chart: "this_week", day: null, week_start: "2026-11-22", today_index: 2, goal_met_hours: 7.5, done_met_hours: 6.7,
  days: [
    { day: "Sun", date: "2026-11-22", done_met_hours: 2.5, target_met_hours: 2.1 },
    { day: "Mon", date: "2026-11-23", done_met_hours: 4.2, target_met_hours: 0 },
    { day: "Tue", date: "2026-11-24", done_met_hours: 0, target_met_hours: 0.4 },
    { day: "Wed", date: "2026-11-25", done_met_hours: 0, target_met_hours: 0 },
    { day: "Thu", date: "2026-11-26", done_met_hours: 0, target_met_hours: 0 },
    { day: "Fri", date: "2026-11-27", done_met_hours: 0, target_met_hours: 0.4 },
    { day: "Sat", date: "2026-11-28", done_met_hours: 0, target_met_hours: 0 },
  ],
};
const PAST_WEEKS: PastWeeksChart = {
  kind: "chart", chart: "past_weeks", day: null,
  weeks: [
    { week_start: "2026-10-25", label: "Oct 25", done_met_hours: 7.2, goal_met_hours: 6, trophy: true },
    { week_start: "2026-11-01", label: "Nov 1", done_met_hours: 8.4, goal_met_hours: 6, trophy: true },
    { week_start: "2026-11-08", label: "Nov 8", done_met_hours: 3.1, goal_met_hours: 7.5, trophy: false },
    { week_start: "2026-11-15", label: "Nov 15", done_met_hours: 10.8, goal_met_hours: 7.5, trophy: true },
  ],
};
const VO2_MAX: Vo2MaxChart = {
  kind: "chart", chart: "vo2_max", day: null,
  readings: [
    { month: "2026-06", label: "Jun", ml_kg_min: 36.6 }, { month: "2026-07", label: "Jul", ml_kg_min: 36.7 },
    { month: "2026-08", label: "Aug", ml_kg_min: 36.8 }, { month: "2026-09", label: "Sep", ml_kg_min: 36.9 },
    { month: "2026-10", label: "Oct", ml_kg_min: 37 }, { month: "2026-11", label: "Nov", ml_kg_min: 37.1 },
  ],
};
const WORKOUTS: WorkoutsChart = {
  kind: "chart", chart: "workouts", day: null, from: "2026-11-11", to: "2026-11-24",
  rows: [
    { date: "2026-11-23", day: "Mon", activity: "Walking, brisk", minutes: 40, met_hours: 3.2, avg_heart_rate: 132, source: "fitbit", unconfirmed: false, counted_met: null },
    { date: "2026-11-23", day: "Mon", activity: "Workout", minutes: 20, met_hours: 1, avg_heart_rate: 118, source: "fitbit", unconfirmed: true, counted_met: 3 },
    { date: "2026-11-22", day: "Sun", activity: "Bicycling, stationary", minutes: 30, met_hours: 2.5, avg_heart_rate: null, source: "manual", unconfirmed: false, counted_met: null },
  ],
};
const ALL: ChatChart[] = [THIS_WEEK, PAST_WEEKS, VO2_MAX, WORKOUTS];

const OFFER = { kind: "offer_sync", yes: "Yes, sync", no: "No thanks", declined: "I don't have any data for that day yet." };

const html = (chart: ChatChart) => renderToStaticMarkup(<ChatChartView chart={chart} />);

describe("a chart from the backend", () => {
  it.each(ALL)("is taken as it is when it is one of the four ($chart)", (chart) => {
    expect(readChart(chart)).toEqual(chart);
    expect(readAttached(chart)).toEqual(chart);
  });

  it("keeps the one day the user asked about", () => {
    const day = { ...WORKOUTS, day: "2026-11-23", from: "2026-11-23", to: "2026-11-23", rows: WORKOUTS.rows.slice(0, 2) };
    expect(readChart(day)).toEqual(day);
  });

  it("drops what the app has no use for", () => {
    const more = { ...PAST_WEEKS, script: "<script>", weeks: PAST_WEEKS.weeks.map((w) => ({ ...w, note: "x" })) };
    expect(readChart(more)).toEqual(PAST_WEEKS);
  });

  it.each([
    ["another kind of chart", { kind: "chart", chart: "streak", days: [] }],
    ["no kind", { chart: "past_weeks", weeks: PAST_WEEKS.weeks }],
    ["nothing on it", { ...PAST_WEEKS, weeks: [] }],
    ["a week without its goal", { ...PAST_WEEKS, weeks: [{ ...PAST_WEEKS.weeks[0], goal_met_hours: undefined }] }],
    ["a number that is a text", { ...PAST_WEEKS, weeks: [{ ...PAST_WEEKS.weeks[0], done_met_hours: "7.2" }] }],
    ["a negative number", { ...VO2_MAX, readings: [{ ...VO2_MAX.readings[0], ml_kg_min: -1 }] }],
    ["six days in a week", { ...THIS_WEEK, days: THIS_WEEK.days.slice(0, 6) }],
    ["a today that is no day of the week", { ...THIS_WEEK, today_index: 9 }],
    ["a source the app doesn't know", { ...WORKOUTS, rows: [{ ...WORKOUTS.rows[0], source: "scale" }] }],
    ["a date that is no date", { ...WORKOUTS, rows: [{ ...WORKOUTS.rows[0], date: "Monday" }] }],
    ["more rows than a table of two weeks has", { ...WORKOUTS, rows: Array(101).fill(WORKOUTS.rows[0]) }],
    ["a list that is no list", { ...VO2_MAX, readings: "36.6" }],
    ["nothing", null],
  ])("is not shown with %s", (_what, raw) => {
    expect(readChart(raw)).toBeNull();
    expect(readAttached(raw)).toBeNull();
  });
});

describe("the four contents, each drawn one fixed way", () => {
  it("this week: a bar a day with the day's target, and the week's total", () => {
    const out = html(THIS_WEEK);
    expect(out).toContain("This week");
    expect(out).toContain("6.7<small> of 7.5 MET-hours</small>");
    for (const day of ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]) expect(out).toContain(`>${day}</text>`);
    expect(out).toContain("Sun: 2.5 done, target 2.1; Mon: 4.2 done, target 0.0; Tue: 0.0 done, target 0.4; Wed: target 0.0");
    expect(out).toContain("Day&#x27;s target");
    expect(out.match(/<rect /g)).toHaveLength(2); // a bar for each day with something done
  });

  it("past weeks: a bar a week with the week's goal", () => {
    const out = html(PAST_WEEKS);
    expect(out).toContain("Last 4 weeks");
    expect(out).toContain("Goal reached in 3");
    expect(out).toContain("week of Nov 8: 3.1 of 7.5; week of Nov 15: 10.8 of 7.5, goal reached");
    expect(out).toContain("Weekly goal");
    expect(out.match(/<rect /g)).toHaveLength(4);
  });

  it("VO2 max: a line through the monthly readings", () => {
    const out = html(VO2_MAX);
    expect(out).toContain("VO2 max");
    expect(out).toContain("37.1<small> mL/kg/min in Nov</small>");
    expect(out).toContain("VO2 max by month, in mL/kg/min: Jun 36.6, Jul 36.7, Aug 36.8, Sep 36.9, Oct 37, Nov 37.1.");
    expect(out.match(/<circle /g)).toHaveLength(6);
  });

  it("workouts: a table with the date, activity, minutes, MET-hours, average heart rate and source", () => {
    const out = html(WORKOUTS);
    expect(out).toContain("Your workouts");
    expect(out).toContain("Nov 11 to Nov 24");
    for (const head of ["Date", "Activity", "Min", "MET-h", "Avg HR", "Source"]) expect(out).toContain(head);
    expect(out).toContain("Walking, brisk");
    expect(out).toContain('<td class="n num">40</td><td class="n num">3.2</td><td class="n num">132</td><td>Fitbit</td>');
    expect(out).toContain("Logged by you");
    expect(out.match(/<tr/g)).toHaveLength(4); // the heading and three workouts
  });

  it("marks a workout that isn't confirmed yet, in the Progress list's words", () => {
    const out = html(WORKOUTS);
    expect(out).toContain("Unconfirmed, counted at 3 MET");
    expect(out.match(/Unconfirmed, counted at/g)).toHaveLength(1);
    expect(out).toContain("until you confirm what it was on Today");
    // The same words as the line under a workout on Progress (lib/sessionMeta.ts).
    const onProgress = sessionMeta(
      { id: "s", variantId: "v", familyId: "walking", durationMin: 20, dayIndex: 1, source: "fitbit", confirmed: false, met: 3, intensity: "moderate", credit: 1 },
      "Brisk", 4.8,
    );
    expect(onProgress.startsWith(unconfirmedLabel(WORKOUTS.rows[1])!)).toBe(true);
    expect(unconfirmedLabel(WORKOUTS.rows[0])).toBeNull();
    expect(html({ ...WORKOUTS, rows: [WORKOUTS.rows[0]] })).not.toContain("Unconfirmed");
  });

  it("titles a table of one day with that day", () => {
    const out = html({ ...WORKOUTS, day: "2026-11-23", from: "2026-11-23", to: "2026-11-23", rows: WORKOUTS.rows.slice(0, 2) });
    expect(out).toContain("Workouts on Nov 23");
  });

  it("writes dates and sources its own way", () => {
    expect(shortDay("2026-11-03")).toBe("Nov 3");
    expect([sourceLabel("fitbit"), sourceLabel("manual")]).toEqual(["Fitbit", "Logged by you"]);
  });
});

describe("a chart drawing itself in when it arrives", () => {
  // The drawing itself happens in a browser (components/Motion.tsx, drawIn); here, what it draws.
  const count = (markup: string, what: string) => markup.split(`data-draw="${what}"`).length - 1;

  it("marks its line and each reading's point, the bars that have something done and their values, and each row", () => {
    expect(count(html(VO2_MAX), "line")).toBe(1);
    expect(count(html(VO2_MAX), "point")).toBe(VO2_MAX.readings.length);
    expect(count(html(THIS_WEEK), "bar")).toBe(THIS_WEEK.days.filter((d) => d.done_met_hours > 0).length);
    expect(count(html(THIS_WEEK), "bar-value")).toBe(THIS_WEEK.today_index + 1);
    expect(count(html(PAST_WEEKS), "bar")).toBe(PAST_WEEKS.weeks.length);
    expect(count(html(WORKOUTS), "row")).toBe(WORKOUTS.rows.length);
  });

  it("shows the latest reading as it is, whether it draws in or not", () => {
    for (const drawIn of [false, true]) {
      expect(renderToStaticMarkup(<ChatChartView chart={VO2_MAX} drawIn={drawIn} />)).toContain("37.1<small> mL/kg/min in Nov</small>");
    }
  });
});

describe("the offer to get the latest from the user's Fitbit", () => {
  it("is taken with its two buttons and the sentence for a no", () => {
    expect(readSyncOffer(OFFER)).toEqual(OFFER);
    expect(readAttached({ ...OFFER, answer: "yes", url: "http://x" })).toEqual({ ...OFFER, answer: "yes" });
  });

  it.each([
    ["a button without words", { ...OFFER, yes: "" }],
    ["no sentence for a no", { ...OFFER, declined: undefined }],
    ["another kind", { ...OFFER, kind: "offer_delete" }],
  ])("is not taken with %s", (_what, raw) => {
    expect(readSyncOffer(raw)).toBeNull();
  });

  // The same messages as in backend/tests/test_chat_show.py: the backend takes them as the answer to its offer too.
  it.each(["Yes, sync", "yes", "yes please sync", "ok", "Sure, go ahead", "sync it", "好的"])("takes a typed \"%s\" as yes", (text) => {
    expect(answerToOffer(text, readSyncOffer(OFFER)!)).toBe("yes");
  });

  it.each(["No thanks", "no", "no, it's fine", "not now", "Don’t", "不用"])("takes a typed \"%s\" as no", (text) => {
    expect(answerToOffer(text, readSyncOffer(OFFER)!)).toBe("no");
  });

  it.each(["What about Sunday?", "And on Monday?", "you decide", "nothing on Tuesday either?", "save", "confirm", ""])(
    "leaves \"%s\" to the agent",
    (text) => {
      expect(answerToOffer(text, readSyncOffer(OFFER)!)).toBeNull();
    },
  );

  it("is not answered by the words that answer \"Save it?\"", () => {
    const offer = readSyncOffer(OFFER)!;
    // "sync" says yes to the offer only; "save" says yes to "Save it?" only.
    expect(typedAnswer("sync", { yes: "Yes, save", no: "No" })).toBeNull();
    expect(answerToOffer("save it", offer)).toBeNull();
  });
});

describe("answering the offer", () => {
  const AT = Date.parse("2026-11-25T15:00:00Z");
  const said = (text: string): ChatMessage => ({ id: `u-${text}`, role: "user", text, at: AT });

  function offered(): AppState {
    const s = initialState("alex");
    return {
      ...s, onboarded: true, profile: personaProfile(s),
      chat: [
        { id: "u1", role: "user", text: "What did I do on Monday?", at: AT - 1000 },
        { id: "a1", role: "agent", text: "I don't have any workouts for that day yet. Want me to get the latest from your Fitbit?", reply: "data", attached: readSyncOffer(OFFER)! },
      ],
    };
  }

  it("is open while it is the last thing said", () => {
    expect(openSyncOffer(offered().chat)?.id).toBe("a1");
    expect(openSyncOffer([...offered().chat, said("And Sunday?")])).toBeUndefined();
  });

  it("No thanks: the agent's fixed sentence, and nothing is synced", () => {
    const before = offered();

    const after = reducer(before, { type: "answerSyncOffer", id: "a1", answer: "no", message: said("No thanks") });

    expect(after.chat.slice(-2)).toMatchObject([{ role: "user", text: "No thanks" }, { role: "agent", text: OFFER.declined, reply: "data" }]);
    expect((after.chat[1].attached as SyncOffer).answer).toBe("no");
    expect(after.sessions).toBe(before.sessions);
    expect(after.syncCount).toBe(before.syncCount);
    expect(openSyncOffer(after.chat)).toBeUndefined();
  });

  it("Yes, sync: the user's answer is added, and the sync and the agent's reply follow from the screen", () => {
    const after = reducer(offered(), { type: "answerSyncOffer", id: "a1", answer: "yes", message: said("Yes, sync") });

    expect(after.chat).toHaveLength(3);
    expect(after.chat[2]).toEqual(said("Yes, sync"));
    expect((after.chat[1].attached as SyncOffer).answer).toBe("yes");
  });

  it("can't be answered twice, or after the user moved on", () => {
    const once = reducer(offered(), { type: "answerSyncOffer", id: "a1", answer: "no", message: said("No thanks") });
    expect(reducer(once, { type: "answerSyncOffer", id: "a1", answer: "yes", message: said("Yes, sync") })).toBe(once);

    const movedOn = { ...offered(), chat: [...offered().chat, said("And Sunday?")] };
    expect(reducer(movedOn, { type: "answerSyncOffer", id: "a1", answer: "yes", message: said("Yes, sync") })).toBe(movedOn);
  });
});

describe("switching the demo to another persona", () => {
  const save = {
    kind: "confirm_changes" as const, changes: [{ setting: "weekly_goal" as const, to: 10 }],
    yes: "Yes, save", no: "No", saved: "Done.", not_saved: "OK.",
  };

  it("leaves a question that was still waiting with the person it was asked, so it can't be answered for another", () => {
    const s = initialState("alex");
    const asked: AppState = {
      ...s, onboarded: true, profile: personaProfile(s),
      chat: [{ id: "a1", role: "agent", text: "I can save this for you: set your weekly goal to 10 MET-hours. Save it?", reply: "settings", attached: save }],
    };
    expect(openConfirmation(asked.chat)?.id).toBe("a1");

    const maya = reducer(asked, { type: "loadPersona", personaId: "maya" });

    expect(maya.chat).toEqual([]);
    const after = reducer(maya, { type: "answerChatChanges", id: "a1", answer: "yes", text: "Yes, save", at: 1 });
    expect(after).toBe(maya);
    expect(after.goal).toBe(maya.goal);
  });
});
