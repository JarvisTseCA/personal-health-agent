/**
 * fromMemory(): the app's state put back together from Memory and the numbers. The main check
 * is the round trip: a state laid out by toMemory(), read back by fromMemory(), lays out as the
 * same Memory again. The rest covers a new week, workouts the app has no record of, and how
 * equipment and accepted picks come back.
 */
import { describe, expect, it } from "vitest";
import { PERSONAS, type WeekRecord } from "../data/mockFitbit";
import { tableId } from "../lib/tableActivities";
import { initialState, personaProfile } from "../state/store";
import type { AppState, ConfirmChanges } from "../state/types";
import { fromMemory } from "./fromMemory";
import { addDays, type Memory, type MemoryWorkout, type OtherOfApp } from "./memoryTypes";
import { numbersLike } from "./numbers.testkit";
import { toMemory } from "./toMemory";

const SUNDAY = "2026-11-22";

function onboarded(id: string): AppState {
  const s = initialState(id);
  return { ...s, onboarded: true, profile: personaProfile(s) };
}

/** Memory and the numbers for a state, and the state read back from them. */
function through(s: AppState, edit: (m: Memory) => void = () => undefined, base: AppState = initialState("alex")) {
  const m = toMemory(s, SUNDAY);
  edit(m);
  const back = fromMemory(m, numbersLike(s, SUNDAY), base)!;
  return { m, back };
}

/** Memory with its lists in a fixed order, so two layouts of the same state compare equal. */
function ordered(m: Memory): Memory {
  const byId = <T extends { id: string }>(list: T[]) => [...list].sort((a, b) => a.id.localeCompare(b.id));
  return {
    ...m,
    goals: [...m.goals].sort((a, b) => a.week_start.localeCompare(b.week_start)),
    daily: { ...m.daily, workouts: byId(m.daily.workouts), suggestions: byId(m.daily.suggestions) },
    health: { ...m.health, heart_rates: [...m.health.heart_rates].sort((a, b) => a.workout_id.localeCompare(b.workout_id)) },
  };
}

const ids = (list: Array<{ id: string }>) => list.map((x) => x.id).sort();
const blankWorkout = (patch: Partial<MemoryWorkout>): MemoryWorkout => (
  { id: "x1", date: "2026-11-24", activity_code: null, activity_name: "Gardening", met: 3, duration_min: 30, source: "manual", confirmed: true, band: null, start_time: null, ...patch }
);

describe("fromMemory: a new user", () => {
  it("gives null when Memory holds nothing under other.app", () => {
    const m = toMemory(onboarded("alex"), SUNDAY);
    delete (m.other as OtherOfApp).app;
    expect(fromMemory(m, numbersLike(onboarded("alex"), SUNDAY), initialState("alex"))).toBeNull();
  });
});

describe("fromMemory: the round trip", () => {
  for (const persona of PERSONAS) {
    it(`lays out the same Memory again for ${persona.id}, in the same week`, () => {
      const s = onboarded(persona.id);
      const { m, back } = through(s);
      expect(back.newWeek).toBe(false);
      expect(ordered(toMemory(back.state, SUNDAY))).toEqual(ordered(m));
    });
  }

  it("brings back alex's own state", () => {
    const s = onboarded("alex");
    const { state } = through(s).back;
    expect(state.goal).toBe(s.goal);
    expect(state.plan).toEqual(s.plan);
    expect(state.todayIndex).toBe(s.todayIndex);
    expect(state.history).toHaveLength(s.history.length);
    state.history.forEach((w, i) => {
      expect(w.goal).toBe(s.history[i].goal);
      expect(w.plan).toEqual(s.history[i].plan);
      expect(w.signIns).toEqual(s.history[i].signIns);
      expect(ids(w.sessions)).toEqual(ids(s.history[i].sessions));
    });
    expect(ids(state.sessions)).toEqual(ids(s.sessions));
    expect(state.signIns).toEqual(s.signIns);
    expect(state.vo2).toEqual(s.vo2);
    expect(state.profile.name).toBe(s.profile.name);
    expect(state.profile.enjoyed).toEqual(s.profile.enjoyed);
    expect(state.profile.access).toEqual(s.profile.access);
    expect(state.profile.equipment).toEqual(s.profile.equipment);
    expect(state.declines.map((d) => [d.id, d.familyId, d.reason, d.day])).toEqual(s.declines.map((d) => [d.id, d.familyId, d.reason, d.day]));
  });

  it("keeps when the real Fitbit last synced", () => {
    const s = { ...onboarded("alex"), fitbitSyncedAt: "2026-11-18T14:41:00.000Z" };
    expect(through(s).back.state.fitbitSyncedAt).toBe("2026-11-18T14:41:00.000Z");
  });

  it("gives a history week with no opens in Memory seven days not opened", () => {
    const s = onboarded("alex");
    const history: WeekRecord[] = s.history.map((w, i) => (i === s.history.length - 1 ? { ...w, signIns: undefined } : w));
    const { state } = through({ ...s, history }).back;
    const last = state.history[state.history.length - 1];
    expect(last.signIns).toEqual([false, false, false, false, false, false, false]);
    expect(state.history[0].signIns).toEqual(s.history[0].signIns);
  });
});

describe("fromMemory: a history as long as the backend's", () => {
  it("builds exactly as many weeks as numbers.past_weeks lists, in the same order", () => {
    const s = onboarded("alex");
    const base = numbersLike(s, SUNDAY);
    // 26 past weeks (the most the backend lists), each with a goal of its own: 5.00, 5.01, ...
    const past_weeks = Array.from({ length: 26 }, (_, i) => ({
      ...base.past_weeks[i % base.past_weeks.length],
      week_start: addDays(SUNDAY, -7 * (26 - i)),
      goal_met_hours: 5 + i / 100,
      plan: base.past_weeks[i % base.past_weeks.length].plan,
    }));
    const numbers = { ...base, past_weeks, streak: { current: 3, best: 200 }, trophies: 40 };

    const back = fromMemory(toMemory(s, SUNDAY), numbers, initialState("alex"))!;

    expect(back.state.history).toHaveLength(26);
    expect(back.state.history.map((w) => w.goal)).toEqual(past_weeks.map((w) => w.goal_met_hours));
  });
});

describe("fromMemory: a new week", () => {
  const s = onboarded("alex");
  const saved: AppState = { ...s, recapHandled: true, today: { ...s.today, step: "wrap" } };

  it("starts today fresh and asks the recap again when Memory was saved the Monday before", () => {
    const base = initialState("alex");
    const { back } = through(saved, (m) => { (m.other as OtherOfApp).app!.week = "2026-11-16"; }, base);
    expect(back.newWeek).toBe(true);
    expect(back.state.today).toBe(base.today);
    expect(back.state.today.step).not.toBe("wrap");
    expect(back.state.recapHandled).toBe(false);
  });

  it("keeps the saved conversation and recap answer in the same week", () => {
    const { back } = through(saved);
    expect(back.state.today.step).toBe("wrap");
    expect(back.state.recapHandled).toBe(true);
  });
});

describe("fromMemory: the Chat conversation", () => {
  const at = Date.UTC(2026, 10, 25, 14, 3, 20);
  const chat: AppState["chat"] = [
    { id: "u1", role: "user", text: "Add feedback from my clinician", at },
    { id: "a1", role: "agent", text: "Sure. What did your clinician say?", kind: "ask-clinician" },
    { id: "u2", role: "user", text: "Is walking enough?", at: at + 60_000 },
    { id: "a2", role: "agent", text: "Ask your clinician.", reply: "medical_advice" },
    { id: "a3", role: "agent", text: "Want me to add it?", suggestions: ["Add strength training"], kind: "offer-strength" },
  ];

  it("comes back message by message as it was: the time, the quick replies, the answer it waits for, the kind of reply", () => {
    const { back } = through({ ...onboarded("alex"), chat });
    expect(back.state.chat).toEqual(chat);
  });

  const changes: ConfirmChanges = {
    kind: "confirm_changes", changes: [{ setting: "category", category: "Running", to: "dislike" }],
    yes: "Yes, save", no: "No", saved: "Done.", not_saved: "OK.",
  };
  const confirm: AppState["chat"][number] = {
    id: "a4", role: "agent", text: "I can save this for you: stop suggesting Running. Save it?", reply: "settings", attached: changes,
  };

  it("brings back the changes a reply asked the user to confirm, answered or still open", () => {
    const answered = { ...confirm, id: "a5", attached: { ...changes, answer: "no" as const } };
    const { back } = through({ ...onboarded("alex"), chat: [...chat, answered, confirm] });
    expect(back.state.chat.slice(-2)).toEqual([answered, confirm]);
  });

  it("brings back a chart with the numbers it had when it was shown", () => {
    const chart: AppState["chat"][number] = {
      id: "a6", role: "agent", text: "You did 4.8 MET-hours last week.", reply: "model",
      attached: {
        kind: "chart", chart: "past_weeks", day: null,
        weeks: [{ week_start: "2026-11-15", label: "Nov 15", done_met_hours: 4.8, goal_met_hours: 6, trophy: false }],
      },
    };
    const offer: AppState["chat"][number] = {
      id: "a7", role: "agent", text: "Want me to get the latest from your Fitbit?", reply: "data",
      attached: { kind: "offer_sync", yes: "Yes, sync", no: "No thanks", declined: "I don't have any data for that day yet.", answer: "no" },
    };
    const { m, back } = through({ ...onboarded("alex"), chat: [...chat, chart, offer] });
    expect(m.chat.at(-2)!.app).toEqual({ attached: chart.attached });
    expect(back.state.chat.slice(-2)).toEqual([chart, offer]);
  });

  it("doesn't show a reply that was saved without words", () => {
    const { back } = through({ ...onboarded("alex"), chat }, (m) => {
      m.chat.push({ id: "a9", role: "agent", text: "", at: null, reply: null, app: null });
    });
    expect(back.state.chat.map((x) => x.id)).toEqual(chat.map((x) => x.id));
  });

  it("drops changes kept with a message when they are not ones the app makes", () => {
    const { back } = through({ ...onboarded("alex"), chat: [...chat, confirm] }, (m) => {
      m.chat.at(-1)!.app = { attached: { ...changes, changes: [{ setting: "weekly_goal", to: 99 }] } };
    });
    expect(back.state.chat.at(-1)).toEqual({ id: "a4", role: "agent", text: confirm.text, reply: "settings" });
  });

  it("is read from under \"other\" when Memory is from before Chat had a group of its own", () => {
    const { back } = through({ ...onboarded("alex"), chat }, (m) => {
      (m.other as OtherOfApp).chat = chat; // where the conversation used to be kept, whole
      m.chat = [];
    });
    expect(back.state.chat).toEqual(chat);
  });

  it("is not doubled when the same messages are in its own group and still under \"other\"", () => {
    const { back } = through({ ...onboarded("alex"), chat }, (m) => {
      (m.other as OtherOfApp).chat = chat.slice(0, 3); // moved over, and not yet taken out of "other"
    });
    expect(back.state.chat).toEqual(chat);
  });

  it("keeps a message an older version of the app left under \"other\" after the move: it goes after the rest", () => {
    const { back } = through({ ...onboarded("alex"), chat }, (m) => {
      (m.other as OtherOfApp).chat = [{ id: "later", role: "user", text: "typed in the older version" }];
    });
    expect(back.state.chat.map((c) => c.id)).toEqual(["u1", "a1", "u2", "a2", "a3", "later"]);
  });
});

describe("fromMemory: workouts the app has no record for", () => {
  const unknown = (patch: Partial<MemoryWorkout>) => (m: Memory) => { m.daily.workouts.push(blankWorkout(patch)); };
  const sessionX = (edit: (m: Memory) => void) => through(onboarded("alex"), edit).back.state.sessions.find((x) => x.id === "x1")!;

  it("makes a table activity of one that has a code, with its name and MET", () => {
    const edit = unknown({ activity_code: "99999", activity_name: "Gardening, vigorous", met: 5.5 });
    const { state } = through(onboarded("alex"), edit).back;
    expect(sessionX(edit).variantId).toBe(tableId("99999"));
    expect(state.tableActivities?.["99999"]).toMatchObject({ code: "99999", label: "Gardening, vigorous", met: 5.5 });
  });

  it("counts one without a code as a moderate typed-in activity below 6 MET, under its name", () => {
    const x = sessionX(unknown({ met: 3.5 }));
    expect(x.variantId).toBe("other-fairly");
    expect(x.customName).toBe("Gardening");
  });

  it("counts one without a code as a vigorous typed-in activity from 6 MET", () => {
    const x = sessionX(unknown({ met: 6 }));
    expect(x.variantId).toBe("other-very");
    expect(x.customName).toBe("Gardening");
  });
});

describe("fromMemory: preferences and picks", () => {
  it("maps equipment names back to ids and keeps an unknown name as custom", () => {
    const { state } = through(onboarded("alex"), (m) => { m.preferences.equipment = { home: ["Yoga mat", "Foam roller"], gym: null }; }).back;
    expect(state.profile.equipment).toEqual({ home: ["yoga-mat", "custom:Foam roller"], gym: null });
  });

  it("keeps a goal the user set, with who set it and when, and the first-day setup", () => {
    const s = { ...onboarded("alex"), goal: 12, goalSource: "user" as const, goalSet: { by: "user" as const, on: "Nov 23", from: 10 }, weekSetup: true };
    const { m, back } = through(s);
    expect(m.goals.at(-1)!.goal_set_by).toBe("user");
    expect(back.state.goalSource).toBe("user");
    expect(back.state.goalSet).toEqual({ by: "user", on: "Nov 23", from: 10 });
    expect(back.state.weekSetup).toBe(true);
  });

  it("rebuilds pickedCodes by place from the accepted suggestions, each code once", () => {
    const entry = (id: string, place: string, code: string) => (
      { id, date: "2026-11-25", place, activity_code: code, activity_name: code, outcome: "accepted" as const, reason: null, note: null }
    );
    const { state } = through(onboarded("alex"), (m) => {
      m.daily.suggestions.push(entry("a1", "outside", "01216"), entry("a2", "outside", "01216"), entry("a3", "outside", "17358"), entry("a4", "indoors_private", "01216"));
    }).back;
    expect(state.profile.pickedCodes).toEqual({ outside: ["01216", "17358"], indoors_private: ["01216"] });
  });
});
