import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fmt, fmtGoal } from "../lib/met";
import { fromMemory } from "../services/fromMemory";
import { addDays, type Memory, type MemoryPart, type Numbers, type OtherOfApp } from "../services/memoryTypes";
import { numbersFor, showNumbers } from "../services/numbers";
import { numbersLike } from "../services/numbers.testkit";
import type { MemoryChanges } from "../services/toMemory";
import { ownContext } from "../services/context";
import { openMemorySession } from "./memorySession";
import { openConfirmation } from "../services/chatChanges";
import { initialState, personaProfile, reducer, type Action } from "./store";
import * as Today from "./today";
import type { AppState, ChatMessage } from "./types";

// =================================================================================================
// A fake backend
//
// memorySession.ts talks to the backend only through the functions of memoryClient.ts. They
// are replaced here by a small in-memory Memory that merges what it is sent the way the backend
// does (POST /api/memory upserts by key, DELETE takes one entry out, replace starts over).
// It keeps one Memory per demo user, and which demo user the app was showing, as the backend does.
//
// The numbers: when a call carries a `date`, the fake answers with "what the backend would work
// out" for the Memory it now holds. It does that in two moves, both with the app's own code:
//   1  put the app's state back together from Memory with fromMemory(), as the second open does.
//      fromMemory needs the weeks the backend sorted Memory into (this week, then each past week
//      with its goal and plan); the fake takes those straight from Memory's goal rows.
//   2  ask the app's own calculator for that state: numbersLike() (numbers.testkit.ts).
// Why this is faithful enough: the shared examples hold the app's calculator and the backend's to
// the same answers for a state laid out by toMemory(), and every state here goes through
// toMemory() -> Memory -> fromMemory(). So the numbers follow whatever the session actually sent,
// including the first seed, with no special case for it. A test can still doctor the answer
// (`backend.doctor`) to prove the screen shows the backend's numbers and not its own.
// =================================================================================================

const SUNDAY = "2026-11-22";
const TODAY = "2026-11-25"; // the demo's Wednesday, todayIndex 2

type Call =
  | { name: "readMemory"; date: string }
  | { name: "readNumbers"; date: string }
  | { name: "saveMemory"; part: MemoryPart; date?: string }
  | { name: "sendChanges"; changes: MemoryChanges; date?: string }
  | { name: "replaceMemory"; memory: Memory; date: string };

function emptyMemory(): Memory {
  return {
    who: { name: null, fitbit_connected: null },
    preferences: { categories: {}, equipment: { home: null, gym: null }, no_vigorous: null },
    goals: [],
    daily: { check_ins: [], suggestions: [], workouts: [], app_opens: [] },
    health: { vo2_max: [], heart_rates: [] },
    chat: [],
    other: {},
  };
}

/** What goes over the wire: a copy, never the session's own object. */
const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

function upsert<T>(list: T[], items: T[] | undefined, key: (x: T) => string): T[] {
  if (!items) return list;
  const out = [...list];
  for (const item of items) {
    const i = out.findIndex((x) => key(x) === key(item));
    if (i >= 0) out[i] = item;
    else out.push(item);
  }
  return out;
}

const backend = {
  /** One Memory per demo user, by persona id */
  users: {} as Record<string, Memory>,
  /** The demo user whose Memory is read and written now */
  current: "",
  /** The demo user Memory says the app was showing. null: none yet */
  shown: null as string | null,
  /** The next showDemoUser call fails */
  failNextShow: false,
  /** The next replaceMemory call fails, with nothing stored */
  failNextReplace: false,
  /** The Memory of the demo user on screen */
  get memory(): Memory {
    return (this.users[this.current] ??= emptyMemory());
  },
  set memory(m: Memory) {
    this.users[this.current] = m;
  },
  calls: [] as Call[],
  /** Every set of numbers the fake answered with, in order */
  returned: [] as Numbers[],
  /** Change the numbers before they are sent (identity unless a test says otherwise) */
  doctor: (n: Numbers): Numbers => n,
  /** The next sendChanges call fails, with nothing saved */
  failNextSend: false,
  /** The next sendChanges call stores everything it was sent, then fails, as if the reply was lost */
  loseNextReply: false,
  /** While set, sendChanges waits for it before doing anything */
  hold: null as Promise<void> | null,

  reset() {
    this.users = {};
    this.current = "";
    this.shown = null;
    this.failNextShow = false;
    this.failNextReplace = false;
    this.calls = [];
    this.returned = [];
    this.doctor = (n) => n;
    this.failNextSend = false;
    this.loseNextReply = false;
    this.hold = null;
  },

  save(part: MemoryPart) {
    const m = this.memory;
    if (part.who) m.who = part.who;
    if (part.preferences) m.preferences = part.preferences;
    m.goals = upsert(m.goals, part.goals, (g) => g.week_start).sort((a, b) => a.week_start.localeCompare(b.week_start));
    const d = part.daily;
    if (d) {
      m.daily.workouts = upsert(m.daily.workouts, d.workouts, (w) => w.id);
      m.daily.suggestions = upsert(m.daily.suggestions, d.suggestions, (s) => s.id);
      m.daily.check_ins = upsert(m.daily.check_ins, d.check_ins, (c) => c.date);
      if (d.app_opens) m.daily.app_opens = [...new Set([...m.daily.app_opens, ...d.app_opens])].sort();
    }
    const h = part.health;
    if (h) {
      m.health.vo2_max = upsert(m.health.vo2_max, h.vo2_max, (r) => r.month);
      m.health.heart_rates = upsert(m.health.heart_rates, h.heart_rates, (r) => r.workout_id);
    }
    m.chat = upsert(m.chat, part.chat, (c) => c.id);
    if (part.other) for (const [name, value] of Object.entries(part.other)) m.other[name] = value;
  },

  remove({ kind, key }: MemoryChanges["remove"][number]) {
    const d = this.memory.daily;
    if (kind === "workouts") d.workouts = d.workouts.filter((w) => w.id !== key);
    if (kind === "suggestions") d.suggestions = d.suggestions.filter((s) => s.id !== key);
    if (kind === "check_ins") d.check_ins = d.check_ins.filter((c) => c.date !== key);
    if (kind === "chat") this.memory.chat = this.memory.chat.filter((c) => c.id !== key);
    if (kind === "other") delete this.memory.other[key];
  },

  /** What the backend would work out for the Memory it holds now (see the comment at the top). */
  numbers(date: string): Numbers | null {
    const answer = workedOut(this.memory, date);
    if (!answer) return null;
    const sent = this.doctor(answer);
    this.returned.push(sent);
    return copy(sent);
  },
};

function workedOut(memory: Memory, date: string): Numbers | null {
  const rows = [...memory.goals].sort((a, b) => a.week_start.localeCompare(b.week_start));
  const now = rows.find((r) => r.week_start === SUNDAY);
  if (!now || !(memory.other as OtherOfApp).app) return null;
  const template = numbersLike(initialState("alex"), SUNDAY);
  const weeks: Numbers = {
    ...template,
    today: date,
    this_week: { ...template.this_week, week_start: SUNDAY, goal_met_hours: now.goal_met_hours ?? 0, plan: now.plan ?? [] },
    past_weeks: rows
      .filter((r) => r.week_start < SUNDAY)
      .map((r) => ({ ...template.this_week, week_start: r.week_start, goal_met_hours: r.goal_met_hours ?? 0, plan: r.plan ?? [] })),
  };
  const rebuilt = fromMemory(memory, weeks, initialState("alex"));
  if (!rebuilt) return null;
  if (addDays(SUNDAY, rebuilt.state.todayIndex) !== date) throw new Error(`numbers asked for ${date}, but Memory's today is day ${rebuilt.state.todayIndex}`);
  return numbersLike(rebuilt.state, SUNDAY);
}

vi.mock("../services/memoryClient", () => ({
  readMemory: async (date: string): Promise<Memory> => {
    backend.calls.push({ name: "readMemory", date });
    return copy(backend.memory);
  },
  saveMemory: async (part: MemoryPart, date?: string): Promise<Numbers | null> => {
    backend.calls.push({ name: "saveMemory", part: copy(part), date });
    backend.save(copy(part));
    return date ? backend.numbers(date) : null;
  },
  sendChanges: async (changes: MemoryChanges, date?: string): Promise<Numbers | null> => {
    backend.calls.push({ name: "sendChanges", changes: copy(changes), date });
    if (backend.hold) await backend.hold;
    if (backend.failNextSend) {
      backend.failNextSend = false;
      throw new Error("POST /api/memory failed: 503");
    }
    if (changes.save) backend.save(copy(changes.save));
    for (const r of changes.remove) backend.remove(r);
    if (backend.loseNextReply) {
      backend.loseNextReply = false;
      throw new Error("GET /api/numbers failed: 503");
    }
    return date ? backend.numbers(date) : null;
  },
  readNumbers: async (date: string): Promise<Numbers | null> => {
    backend.calls.push({ name: "readNumbers", date });
    return backend.numbers(date);
  },
  replaceMemory: async (memory: Memory, date: string): Promise<Numbers | null> => {
    backend.calls.push({ name: "replaceMemory", memory: copy(memory), date });
    if (backend.failNextReplace) {
      backend.failNextReplace = false;
      throw new Error("PUT /api/memory failed: 503");
    }
    backend.memory = copy(memory);
    return backend.numbers(date);
  },
  readDemoUser: async (): Promise<string | null> => backend.shown,
  useDemoUser: (personaId: string): void => {
    backend.current = personaId;
  },
  showDemoUser: async (personaId: string): Promise<void> => {
    if (backend.failNextShow) {
      backend.failNextShow = false;
      throw new Error("POST /api/memory failed: 503");
    }
    backend.current = personaId;
    backend.shown = personaId;
  },
  forgetDemoUsers: async (personaIds: string[]): Promise<void> => {
    for (const id of personaIds) delete backend.users[id];
  },
}));

// =================================================================================================
// The reducer
//
// Most tests use this mirror of store.tsx's `reducer` for the actions under test: the same
// Today.* function for each, and the result wrapped in Today.withRewind() exactly as reducer() does.
// The tests about changing a setting from Chat open with the store's own reducer.
// =================================================================================================

function reduceOne(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "confirmTime": return Today.confirmTime(state, action.keep);
    case "place": return Today.answerPlace(state, action.label, action.place);
    case "energy": return Today.answerEnergy(state, action.label, action.energy);
    case "accept": return Today.accept(state, action.suggestion);
    case "sync": return Today.sync(state);
    case "addMessage": return { ...state, chat: [...state.chat, action.message] };
    case "updateMessage": return { ...state, chat: state.chat.map((m) => (m.id === action.id ? { ...m, text: action.text, suggestions: action.suggestions ?? m.suggestions, ...(action.reply ? { reply: action.reply } : {}) } : m)) };
    case "editChat": {
      const i = state.chat.findIndex((m) => m.id === action.id);
      return i < 0 ? state : { ...state, chat: state.chat.slice(0, i) };
    }
    case "toast": return { ...state, toast: action.text };
    case "overlay": return { ...state, overlay: action.overlay };
    case "moveEnjoyed": {
      const e = [...state.profile.enjoyed];
      const i = e.indexOf(action.familyId);
      const j = i + action.dir;
      if (i < 0 || j < 0 || j >= e.length) return state;
      [e[i], e[j]] = [e[j], e[i]];
      return { ...state, profile: { ...state.profile, enjoyed: e } };
    }
    default:
      throw new Error(`The test reducer doesn't handle "${action.type}"`);
  }
}

function testReduce(state: AppState, action: Action): AppState {
  const next = reduceOne(state, action);
  return next === state ? next : Today.withRewind(state, next);
}

// =================================================================================================
// Helpers
// =================================================================================================

/** A user who finished onboarding, as "Skip onboarding" leaves them. */
function onboarded(): AppState {
  const s = initialState("alex");
  return Today.startDay({ ...s, onboarded: true, profile: personaProfile(s) });
}

/** Open the app. `start`: the state a visitor starts with, when a test wants one of its own. */
async function open(
  start: AppState | null = null,
  reduce: (state: AppState, action: Action) => AppState = testReduce,
  initial: () => AppState = () => initialState("alex"),
) {
  const shown: AppState[] = [];
  const show = vi.fn((s: AppState) => {
    shown.push(s);
  });
  const opened = await openMemorySession({ reduce, show, initial: () => start ?? initial() });
  const last = () => shown.at(-1) ?? opened.state;
  const step = async (action: Action) => {
    opened.session.dispatch(action);
    await opened.session.settled();
  };
  return { ...opened, show, shown, last, step };
}

type Opened = Awaited<ReturnType<typeof open>>;

/** Check in (keep today's time, a place, normal energy) and accept the pick. */
async function acceptThePick(o: Opened) {
  await o.step({ type: "confirmTime", keep: true });
  expect(o.last().today.step).toBe("place");
  await o.step({ type: "place", label: "Outside", place: "outside" });
  await o.step({ type: "energy", label: "Normal", energy: "normal" });
  const lead = o.last().today.current?.lead;
  if (!lead) throw new Error("No pick after the check-in");
  await o.step({ type: "accept", suggestion: lead });
  expect(o.last().today.step).toBe("accepted");
  return lead;
}

const creditLine = (s: AppState) => s.today.entries.find((e) => e.role === "agent" && /^\+[\d.]+ MET-hours from /.test(e.text));
const sessionsOf = (s: AppState) => s.sessions.map((x) => x.id);
const memoryChat = () => backend.memory.chat.map((m) => m.text);
const message = (text: string): ChatMessage => ({ id: `m-${text}`, role: "user", text });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 25, 12)); // a Wednesday; this week's Sunday is 2026-11-22
  showNumbers(null, null);
  backend.reset();
});

afterEach(() => {
  vi.useRealTimers();
  showNumbers(null, null);
  backend.reset();
});

// =================================================================================================
// Tests
// =================================================================================================

describe("running the app with the backend (memorySession)", () => {
  it("first open with nothing in Memory puts the demo persona into Memory once", async () => {
    const o = await open(null);

    const replaced = backend.calls.filter((c): c is Extract<Call, { name: "replaceMemory" }> => c.name === "replaceMemory");
    expect(replaced).toHaveLength(1);
    const seeded = replaced[0].memory;
    expect(replaced[0].date).toBe(TODAY);
    expect(seeded.goals).toHaveLength(initialState("alex").history.length + 1);
    expect(seeded.goals.at(-1)?.week_start).toBe(SUNDAY);
    expect((seeded.other as OtherOfApp).app?.personaId).toBe("alex");

    expect(o.state.suggestSource).toBe("table");
    expect(numbersFor(o.state)).not.toBeNull();
    // Memory now holds the app's own part, so the next open reads it back.
    expect((backend.memory.other as OtherOfApp).app?.suggestSource).toBe("table");
  });

  it("opening reads Memory with this week's Monday as the date", async () => {
    await open(onboarded());
    const reads = backend.calls.filter((c): c is Extract<Call, { name: "readMemory" }> => c.name === "readMemory");
    expect(reads.length).toBeGreaterThan(0);
    expect(reads.map((r) => r.date)).toEqual(reads.map(() => SUNDAY));
  });

  it("first open puts what the app starts with into Memory, the Chat conversation in its own group", async () => {
    const start: AppState = { ...onboarded(), chat: [message("Hello from before Memory")] };
    const o = await open(start);

    const replaced = backend.calls.find((c): c is Extract<Call, { name: "replaceMemory" }> => c.name === "replaceMemory");
    expect(replaced).toBeDefined();
    const other = replaced!.memory.other as OtherOfApp;
    expect(replaced!.memory.chat.map((m) => m.text)).toEqual(["Hello from before Memory"]);
    expect(other.chat).toBeUndefined(); // the conversation has a group of its own
    expect(other.app?.onboarded).toBe(true);
    expect(o.state.onboarded).toBe(true);
    expect(o.state.chat.map((m) => m.text)).toEqual(["Hello from before Memory"]);
  });

  it("a second open reads the state back from Memory and only records that the app was opened today", async () => {
    const first = await open(onboarded());
    await acceptThePick(first);
    await first.step({ type: "sync" });
    await first.step({ type: "addMessage", message: message("Still here") });
    const left = first.last();

    showNumbers(null, null);
    backend.calls = [];
    const second = await open(onboarded());

    expect(backend.calls.some((c) => c.name === "replaceMemory")).toBe(false);
    const opens = backend.calls.filter((c): c is Extract<Call, { name: "saveMemory" }> => c.name === "saveMemory" && !!c.part.daily);
    expect(opens).toHaveLength(1);
    expect(opens[0].part).toEqual({ daily: { app_opens: [TODAY] } });
    expect(opens[0].date).toBe(TODAY);

    const back = second.state;
    expect(sessionsOf(back)).toEqual(sessionsOf(left));
    expect(back.goal).toBe(left.goal);
    expect(back.plan).toEqual(left.plan);
    expect(back.today.entries.map((e) => [e.id, e.role, e.text])).toEqual(left.today.entries.map((e) => [e.id, e.role, e.text]));
    expect(back.chat.map((m) => m.text)).toEqual(left.chat.map((m) => m.text));
  });

  it("a sync that adds a workout tells the backend first and says the backend's numbers", async () => {
    const o = await open(onboarded());
    await acceptThePick(o);
    const before = o.last();
    backend.returned = [];

    await o.step({ type: "sync" });

    const after = o.last();
    const added = after.sessions.filter((s) => !sessionsOf(before).includes(s.id));
    expect(added).toHaveLength(1);
    const id = added[0].id;
    expect(backend.memory.daily.workouts.map((w) => w.id)).toContain(id);

    // The numbers were asked for once, for the state after the sync.
    expect(backend.returned).toHaveLength(1);
    const n = backend.returned[0];
    const counted = n.this_week.workouts.find((w) => w.id === id);
    expect(counted).toBeDefined();
    const line = creditLine(after);
    expect(line?.text).toContain(`+${fmt(counted!.met_hours)} MET-hours`);
    expect(line?.text).toContain(`You're at ${fmt(n.this_week.done_met_hours)} of ${fmtGoal(n.this_week.goal_met_hours)} this week.`);
    // What the step said with those numbers is in Memory too.
    expect((backend.memory.other as OtherOfApp).today?.entries.some((e) => e.text === line?.text)).toBe(true);
  });

  it("the sentence after a sync uses the backend's numbers, not the app's own calculator", async () => {
    const o = await open(onboarded());
    await acceptThePick(o);
    backend.returned = [];
    backend.doctor = (n) => ({ ...n, this_week: { ...n.this_week, done_met_hours: n.this_week.done_met_hours + 50 } });

    await o.step({ type: "sync" });

    const after = o.last();
    const sent = backend.returned[0];
    const own = ownContext(after).week.done;
    expect(sent.this_week.done_met_hours).toBeCloseTo(own + 50, 6);
    const line = creditLine(after);
    expect(line?.text).toContain(`You're at ${fmt(own + 50)} of`);
    expect(line?.text).not.toContain(`You're at ${fmt(own)} of`);
  });

  it("a chat message is shown at once and saved right after, with no numbers asked for", async () => {
    const o = await open(onboarded());
    backend.calls = [];
    let release = () => {};
    backend.hold = new Promise<void>((r) => {
      release = r;
    });

    o.session.dispatch({ type: "addMessage", message: message("Hi coach") });
    await vi.waitFor(() => expect(backend.calls.some((c) => c.name === "sendChanges")).toBe(true));
    // The backend hasn't answered yet, and the message is already on screen.
    expect(o.show).toHaveBeenCalledTimes(1);
    expect(o.shown[0].chat.at(-1)?.text).toBe("Hi coach");
    expect(memoryChat()).not.toContain("Hi coach");

    release();
    await o.session.settled();
    const sends = backend.calls.filter((c): c is Extract<Call, { name: "sendChanges" }> => c.name === "sendChanges");
    expect(sends).toHaveLength(1);
    expect(sends[0].date).toBeUndefined();
    expect(sends[0].changes.save).toEqual({ chat: [{ id: "m-Hi coach", role: "user", text: "Hi coach", at: null, reply: null, app: null }] });
    expect(sends[0].changes.remove).toEqual([]);
    expect(backend.calls.some((c) => c.name !== "sendChanges")).toBe(false);
    expect(memoryChat()).toContain("Hi coach");
  });

  it("a step that changes nothing is neither shown nor sent", async () => {
    const o = await open(onboarded());
    backend.calls = [];

    await o.step({ type: "moveEnjoyed", familyId: "not-a-liked-activity", dir: 1 });

    expect(o.show).not.toHaveBeenCalled();
    expect(backend.calls).toEqual([]);
  });

  it("steps are taken one at a time, in the order they were asked for", async () => {
    const o = await open(onboarded());
    const start = o.state.chat.length;

    o.session.dispatch({ type: "addMessage", message: message("one") });
    o.session.dispatch({ type: "addMessage", message: message("two") });
    o.session.dispatch({ type: "addMessage", message: message("three") });
    await o.session.settled();

    expect(memoryChat()).toEqual(["one", "two", "three"]);
    expect(o.show).toHaveBeenCalledTimes(3);
    expect(o.shown.map((s) => s.chat.length)).toEqual([start + 1, start + 2, start + 3]);
    expect(o.last().chat.map((m) => m.text)).toEqual(["one", "two", "three"]);
  });

  it("when the backend fails during a sync, the workout isn't shown, a toast says why, and the next step works", async () => {
    const o = await open(onboarded());
    await acceptThePick(o);
    const before = o.last();
    const inMemoryBefore = backend.memory.daily.workouts.map((w) => w.id);
    backend.failNextSend = true;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await o.step({ type: "sync" });

    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
    const failed = o.last();
    expect(sessionsOf(failed)).toEqual(sessionsOf(before));
    expect(failed.today.entries.length).toBe(before.today.entries.length);
    expect(failed.toast).toMatch(/backend didn't answer.*didn't go through/i);
    expect(backend.memory.daily.workouts.map((w) => w.id)).toEqual(inMemoryBefore);

    // The same step again, now that the backend answers: the workout is shown and saved.
    await o.step({ type: "sync" });
    const after = o.last();
    const added = after.sessions.filter((s) => !sessionsOf(before).includes(s.id));
    expect(added).toHaveLength(1);
    expect(backend.memory.daily.workouts.map((w) => w.id)).toContain(added[0].id);
    expect(creditLine(after)).toBeDefined();
  });

  it("when the backend stores a sync but its reply is lost, the next sync takes the stray workout back out", async () => {
    const o = await open(onboarded());
    await acceptThePick(o);
    const before = o.last();
    const inMemoryBefore = backend.memory.daily.workouts.map((w) => w.id);
    backend.loseNextReply = true;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await o.step({ type: "sync" });

    warn.mockRestore();
    const failed = o.last();
    expect(sessionsOf(failed)).toEqual(sessionsOf(before));
    expect(failed.toast).toMatch(/didn't go through/);
    // The backend kept the workout the screen doesn't show.
    const stray = backend.memory.daily.workouts.map((w) => w.id).filter((id) => !inMemoryBefore.includes(id));
    expect(stray).toHaveLength(1);

    backend.returned = [];
    backend.calls = [];
    await o.step({ type: "sync" });

    // Memory was read again before the step sent anything.
    expect(backend.calls.slice(0, 2).map((c) => c.name)).toEqual(["readNumbers", "readMemory"]);
    // ... and it asked for this week's Monday, so the reply is the recent part.
    expect(backend.calls[1]).toEqual({ name: "readMemory", date: SUNDAY });
    const after = o.last();
    const added = after.sessions.filter((s) => !sessionsOf(before).includes(s.id));
    expect(added).toHaveLength(1);
    expect(added[0].id).not.toBe(stray[0]);
    const thisWeek = backend.memory.daily.workouts.filter((w) => w.date >= SUNDAY).map((w) => w.id);
    expect([...thisWeek].sort()).toEqual([...sessionsOf(after)].sort());
    expect(thisWeek).not.toContain(stray[0]);

    // The numbers count one synced workout: they match what the app's own sessions add up to.
    const n = backend.returned.at(-1)!;
    expect(n.this_week.done_met_hours).toBeCloseTo(ownContext(after).week.done, 6);
    expect(creditLine(after)?.text).toContain(`You're at ${fmt(n.this_week.done_met_hours)} of ${fmtGoal(n.this_week.goal_met_hours)} this week.`);
  });

  it("a chat message whose save fails goes out with the next step", async () => {
    const o = await open(onboarded());
    backend.failNextSend = true;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await o.step({ type: "addMessage", message: message("lost on the way") });

    warn.mockRestore();
    expect(o.last().chat.map((m) => m.text)).toEqual(["lost on the way"]);
    expect(memoryChat()).toEqual([]);

    await o.step({ type: "addMessage", message: message("this one gets through") });

    expect(memoryChat()).toEqual(["lost on the way", "this one gets through"]);
    expect(o.last().chat.map((m) => m.text)).toEqual(["lost on the way", "this one gets through"]);
  });

  it("a reply that arrives a few words at a time is shown as it grows and saved once, when it is whole", async () => {
    const o = await open(onboarded());
    backend.calls = [];
    const sends = () => backend.calls.filter((c): c is Extract<Call, { name: "sendChanges" }> => c.name === "sendChanges");

    // What the Chat screen does: the user's message, an empty reply, the reply growing, the reply finished.
    await o.step({ type: "addMessage", message: message("Is walking enough?") });
    expect(sends()).toHaveLength(1);
    await o.step({ type: "addMessage", message: { id: "reply", role: "agent", text: "" }, unfinished: true });
    const pieces = ["Walking", "Walking counts", "Walking counts when", "Walking counts when it's", "Walking counts when it's brisk."];
    for (const text of pieces) {
      await o.step({ type: "updateMessage", id: "reply", text, unfinished: true });
      expect(o.last().chat.at(-1)?.text).toBe(text); // on screen as it grows
    }
    expect(sends()).toHaveLength(1); // nothing more was sent while it was being written
    expect(memoryChat()).toEqual(["Is walking enough?"]);

    await o.step({ type: "updateMessage", id: "reply", text: "Walking counts when it's brisk.", suggestions: ["What counts as brisk?"] });

    expect(sends()).toHaveLength(2); // the user's message, then the whole reply
    expect(memoryChat()).toEqual(["Is walking enough?", "Walking counts when it's brisk."]);
    expect(backend.calls.some((c) => c.name !== "sendChanges")).toBe(false);
  });

  it("a reply from the backend is saved with what kind of reply it was", async () => {
    const o = await open(onboarded());

    // The Chat screen with the backend's agent: the kind arrives with the reply and is told by the step that finishes it.
    await o.step({ type: "addMessage", message: message("My knee hurts when I run") });
    await o.step({ type: "addMessage", message: { id: "reply", role: "agent", text: "" }, unfinished: true });
    await o.step({ type: "updateMessage", id: "reply", text: "I can't give medical advice.", reply: "medical_advice" });

    expect(backend.memory.chat.map((m) => [m.role, m.reply])).toEqual([["user", null], ["agent", "medical_advice"]]);

    // It is still there at the next open.
    showNumbers(null, null);
    const second = await open(onboarded());
    expect(second.state.chat.at(-1)).toEqual({ id: "reply", role: "agent", text: "I can't give medical advice.", reply: "medical_advice" });
  });

  // What the Chat screen does when the backend's reply lists changes for the user to confirm.
  async function askedToConfirm(o: Opened) {
    const attached = {
      kind: "confirm_changes" as const,
      changes: [{ setting: "category" as const, category: "Running", to: "dislike" as const }, { setting: "weekly_goal" as const, to: 10 }],
      yes: "Yes, save", no: "No", saved: "Done.", not_saved: "OK. I haven't changed anything.",
    };
    await o.step({ type: "addMessage", message: message("I hate running, set my goal to 10") });
    await o.step({ type: "addMessage", message: { id: "ask", role: "agent", text: "" }, unfinished: true });
    await o.step({ type: "updateMessage", id: "ask", text: "I can save this for you: … Save it?", reply: "settings", attached });
  }
  const thisWeeksGoal = () => backend.memory.goals.find((g) => g.week_start === SUNDAY)!;

  it("changes the user confirms in Chat reach Memory as the Settings tab's do, and the screen shows the backend's numbers", async () => {
    const o = await open(onboarded(), reducer);
    await askedToConfirm(o);
    // Nothing is saved before the user says yes.
    expect(backend.memory.preferences.categories.Running).toBeUndefined();
    expect(thisWeeksGoal().goal_met_hours).not.toBe(10);
    backend.returned = [];

    await o.step({ type: "answerChatChanges", id: "ask", answer: "yes", text: "Yes, save", at: Date.now() });

    expect(backend.memory.preferences.categories.Running).toBe("dislike");
    expect(thisWeeksGoal()).toMatchObject({ goal_met_hours: 10, goal_set_by: "user" });
    // A new goal changes the numbers: the backend was asked once, and the screen has its answer.
    expect(backend.returned).toHaveLength(1);
    expect(backend.returned[0].this_week.goal_met_hours).toBe(10);
    expect(o.last().goal).toBe(10);
    // The conversation, with the question answered, is in Memory under the ids the screen has.
    expect(memoryChat().slice(-3)).toEqual(["I can save this for you: … Save it?", "Yes, save", "Done."]);
    expect(backend.memory.chat.find((m) => m.id === "ask")?.app).toMatchObject({ attached: { answer: "yes" } });
    expect(backend.memory.chat.map((m) => m.id)).toEqual(o.last().chat.map((m) => m.id));

    // At the next open the settings are as saved, and the question stays answered.
    showNumbers(null, null);
    const second = await open(onboarded(), reducer);
    expect(second.state.goal).toBe(10);
    expect(second.state.profile.categoryPrefs?.Running).toBe("dislike");
    expect(openConfirmation(second.state.chat)).toBeUndefined();
  });

  it("a No in Chat saves the conversation and no setting", async () => {
    const o = await open(onboarded(), reducer);
    await askedToConfirm(o);
    const goal = thisWeeksGoal().goal_met_hours;
    backend.returned = [];

    await o.step({ type: "answerChatChanges", id: "ask", answer: "no", text: "No", at: Date.now() });

    expect(backend.memory.preferences.categories.Running).toBeUndefined();
    expect(thisWeeksGoal().goal_met_hours).toBe(goal);
    expect(backend.returned).toHaveLength(0); // no numbers asked for: none changed
    expect(memoryChat().slice(-2)).toEqual(["No", "OK. I haven't changed anything."]);
  });

  it("a question left open comes back open at the next open", async () => {
    const o = await open(onboarded(), reducer);
    await askedToConfirm(o);

    showNumbers(null, null);
    const second = await open(onboarded(), reducer);

    expect(openConfirmation(second.state.chat)?.id).toBe("ask");
  });

  it("editing an earlier chat message takes it, and what came after it, out of Memory", async () => {
    const o = await open(onboarded());
    for (const text of ["Is walking enough?", "And cycling?", "And swimming?"]) await o.step({ type: "addMessage", message: message(text) });
    expect(memoryChat()).toEqual(["Is walking enough?", "And cycling?", "And swimming?"]);
    backend.calls = [];

    await o.step({ type: "editChat", id: "m-And cycling?" }); // what the Chat screen does first when an edited message is saved
    await o.step({ type: "addMessage", message: message("And rowing?") });

    expect(memoryChat()).toEqual(["Is walking enough?", "And rowing?"]);
    expect(o.last().chat.map((m) => m.text)).toEqual(["Is walking enough?", "And rowing?"]);
    const sends = backend.calls.filter((c): c is Extract<Call, { name: "sendChanges" }> => c.name === "sendChanges");
    expect(sends[0].changes).toEqual({ save: null, remove: [{ kind: "chat", key: "m-And cycling?" }, { kind: "chat", key: "m-And swimming?" }] });
  });

  it("a conversation Memory still keeps under \"other\" moves to the chat group at the next open, once", async () => {
    // Memory as an earlier version of the app left it: the app's own part, with the conversation inside it.
    const first = await open(onboarded());
    await first.step({ type: "addMessage", message: message("From before") });
    (backend.memory.other as OtherOfApp).chat = [{ id: "m-From before", role: "user", text: "From before" }];
    backend.memory.chat = [];

    showNumbers(null, null);
    backend.calls = [];
    const second = await open(onboarded());

    expect(second.state.chat.map((m) => m.text)).toEqual(["From before"]);
    expect(memoryChat()).toEqual(["From before"]);
    expect("chat" in backend.memory.other).toBe(false);
    const moved = backend.calls.filter((c): c is Extract<Call, { name: "sendChanges" }> => c.name === "sendChanges");
    expect(moved.map((c) => c.changes)).toEqual([{ save: null, remove: [{ kind: "other", key: "chat" }] }]);

    // The open after that finds nothing left to move.
    showNumbers(null, null);
    backend.calls = [];
    const third = await open(onboarded());
    expect(third.state.chat.map((m) => m.text)).toEqual(["From before"]);
    expect(backend.calls.some((c) => c.name === "sendChanges")).toBe(false);
    expect(backend.calls.some((c) => c.name === "saveMemory" && !!c.part.chat)).toBe(false);
  });

  it("closing the toast after a step that didn't go through sends nothing, and the toast stays closed", async () => {
    const o = await open(onboarded());
    backend.failNextSend = true;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await o.step({ type: "addMessage", message: message("lost on the way") });
    expect(o.last().toast).toMatch(/backend didn't answer/i);
    backend.calls = [];
    backend.failNextSend = true; // still down: anything sent now would fail and bring the toast back

    await o.step({ type: "toast", text: null }); // what "Dismiss" and the six-second timer both do

    warn.mockRestore();
    expect(o.last().toast).toBeNull();
    expect(backend.calls).toEqual([]);

    // The backend is back. What wasn't saved goes out with the next step that tells the backend something.
    backend.failNextSend = false;
    await o.step({ type: "addMessage", message: message("this one gets through") });
    expect(memoryChat()).toEqual(["lost on the way", "this one gets through"]);
    expect(o.last().toast).toBeNull();
  });

  it("opening a sheet changes only the screen: it is shown and nothing is sent", async () => {
    const o = await open(onboarded());
    backend.calls = [];

    await o.step({ type: "overlay", overlay: "prefs" });

    expect(o.last().overlay).toBe("prefs");
    expect(backend.calls).toEqual([]);
  });

  it("a sync that reaches the week's goal says 'Trophy earned!' exactly once", async () => {
    const start = onboarded();
    const done = ownContext(start).week.done;
    // The goal just above what this week already has: the next counted workout reaches it.
    const withGoal: AppState = { ...start, goal: Math.round((done + 0.2) * 100) / 100 };
    const o = await open(withGoal);
    expect(numbersFor(o.state)?.this_week.trophy).toBe(false);
    const lead = await acceptThePick(o);
    expect(lead.credit).toBeGreaterThan(0.2);

    await o.step({ type: "sync" });

    const after = o.last();
    const trophies = after.today.entries.filter((e) => e.role === "trophy");
    expect(trophies).toHaveLength(1);
    expect(trophies[0].text).toMatch(/^Trophy earned!/);
    expect(backend.returned.at(-1)?.trophy).toBe(true);
    const inMemory = ((backend.memory.other as OtherOfApp).today?.entries ?? []).filter((e) => e.role === "trophy");
    expect(inMemory).toHaveLength(1);
  });
});

// =================================================================================================
// Each demo user has a Memory of their own
// =================================================================================================

describe("each demo user has a Memory of their own", () => {
  /** The app as a visitor opens it, with the store's own reducer: Fresh start, at onboarding. */
  const visit = () => open(null, reducer, () => initialState());
  const say = (text: string): Action => ({ type: "addMessage", message: message(text) });
  const pick = (personaId: string): Action => ({ type: "loadPersona", personaId });
  const chatOf = (personaId: string) => (backend.users[personaId]?.chat ?? []).map((m) => m.text);

  it("a visitor starts as Fresh start, in Fresh start's own Memory", async () => {
    const o = await visit();

    expect(o.state.personaId).toBe("fresh");
    expect(o.state.onboarded).toBe(false);
    expect(backend.shown).toBe("fresh");
    expect(Object.keys(backend.users)).toEqual(["fresh"]);
    expect((backend.users.fresh.other as OtherOfApp).app?.personaId).toBe("fresh");
  });

  it("picking Maya opens Maya's Memory, past onboarding and under her name", async () => {
    const o = await visit();
    await o.step(pick("maya"));

    expect(o.last().personaId).toBe("maya");
    expect(o.last().onboarded).toBe(true);
    expect(o.last().profile.name).toBe("Maya");
    expect(backend.shown).toBe("maya");
    expect(backend.users.maya.who.name).toBe("Maya");
    expect(numbersFor(o.last())).not.toBeNull();
  });

  it("what Maya said in Chat stays with Maya: Alex doesn't see it, and it is there when she is picked again", async () => {
    const o = await visit();
    await o.step(pick("maya"));
    await o.step(say("How am I doing this week?"));
    await o.step(say("Does salsa count?"));

    await o.step(pick("alex"));
    expect(o.last().personaId).toBe("alex");
    expect(o.last().chat).toEqual([]);
    expect(chatOf("alex")).toEqual([]);
    expect(chatOf("maya")).toEqual(["How am I doing this week?", "Does salsa count?"]);

    await o.step(say("What's a MET?"));
    await o.step(pick("maya"));
    expect(o.last().chat.map((m) => m.text)).toEqual(["How am I doing this week?", "Does salsa count?"]);
    expect(chatOf("alex")).toEqual(["What's a MET?"]);
  });

  it("a demo user's settings and numbers are their own too, and still there when they are picked again", async () => {
    const o = await visit();
    await o.step(pick("maya"));
    await o.step({ type: "setGoal", to: 12 });
    await o.step({ type: "setCategoryPref", category: "Running", pref: "dislike" });
    const mayaWeek = ownContext(o.last()).week.done;

    await o.step(pick("alex"));
    expect(o.last().goal).toBe(initialState("alex").goal);
    expect(o.last().profile.categoryPrefs ?? {}).toEqual({});
    expect(ownContext(o.last()).week.done).toBe(ownContext(reducer(initialState(), pick("alex"))).week.done);

    await o.step(pick("maya"));
    expect(o.last().goal).toBe(12);
    expect(o.last().profile.categoryPrefs).toEqual({ Running: "dislike" });
    expect(ownContext(o.last()).week.done).toBe(mayaWeek);
    expect(numbersFor(o.last())!.this_week.goal_met_hours).toBe(12);
  });

  it("Fresh start is a new user every time it is picked: back at onboarding, with nothing kept", async () => {
    const o = await visit();
    const fresh = o.last();
    await o.step({ type: "completeOnboarding", profile: { ...fresh.profile, name: "Kate" }, plan: fresh.plan, setUpWeek: true });
    await o.step(say("Hello"));
    expect(backend.users.fresh.who.name).toBe("Kate");
    expect(chatOf("fresh")).toEqual(["Hello"]);

    await o.step(pick("alex"));
    await o.step(pick("fresh"));

    expect(o.last().personaId).toBe("fresh");
    expect(o.last().onboarded).toBe(false);
    expect(o.last().profile.name).toBe("");
    expect(o.last().chat).toEqual([]);
    expect(backend.users.fresh.who.name).toBe("");
    expect(chatOf("fresh")).toEqual([]);
  });

  it("opening the app again carries on with the demo user it was showing, Fresh start included", async () => {
    const o = await visit();
    const fresh = o.last();
    await o.step({ type: "completeOnboarding", profile: { ...fresh.profile, name: "Kate" }, plan: fresh.plan, setUpWeek: true });
    await o.step(say("Hello"));

    const again = await visit();
    expect(again.state.personaId).toBe("fresh");
    expect(again.state.onboarded).toBe(true);
    expect(again.state.profile.name).toBe("Kate");
    expect(again.state.chat.map((m) => m.text)).toEqual(["Hello"]);

    await again.step(pick("maya"));
    await again.step(say("Hi from Maya"));
    const third = await visit();
    expect(third.state.personaId).toBe("maya");
    expect(third.state.chat.map((m) => m.text)).toEqual(["Hi from Maya"]);
  });

  it("Reset empties every demo user's Memory and starts again as Fresh start", async () => {
    const o = await visit();
    await o.step(pick("maya"));
    await o.step(say("Maya's question"));
    await o.step(pick("alex"));
    await o.step(say("Alex's question"));

    await o.step({ type: "reset" });

    expect(o.last().personaId).toBe("fresh");
    expect(o.last().onboarded).toBe(false);
    expect(backend.shown).toBe("fresh");
    expect(Object.keys(backend.users)).toEqual(["fresh"]);
    expect(chatOf("fresh")).toEqual([]);

    await o.step(pick("maya"));
    expect(o.last().chat).toEqual([]);
    expect(o.last().goal).toBe(initialState("maya").goal);
  });

  it("Fresh start picked again while it is on screen (Back to onboarding) is a new user too: its Memory starts over", async () => {
    const o = await visit();
    await o.step(pick("maya"));
    await o.step(say("Maya's question"));
    // Fresh start as a new user, the way it is when picked from another demo user.
    await o.step(pick("fresh"));
    const { other: _, ...asNew } = copy(backend.users.fresh);

    // Skip onboarding, then use the app a little.
    await o.step({ type: "completeOnboarding", profile: { ...o.last().profile, name: "Kate" }, plan: o.last().plan });
    await o.step(say("Hello"));
    await acceptThePick(o);
    expect(backend.users.fresh.who.name).toBe("Kate");
    expect(chatOf("fresh")).toEqual(["Hello"]);
    expect(backend.users.fresh.daily.check_ins).toHaveLength(1);
    expect((backend.users.fresh.other as OtherOfApp).app?.onboarded).toBe(true);

    await o.step(pick("fresh"));

    expect(o.last().personaId).toBe("fresh");
    expect(o.last().onboarded).toBe(false);
    expect(o.last().profile.name).toBe("");
    expect(o.last().chat).toEqual([]);
    expect(backend.shown).toBe("fresh");
    expect((backend.users.fresh.other as OtherOfApp).app?.onboarded).toBe(false);
    // Nothing of the user before is left: the name, the conversation, the day's check-in.
    const { other: __, ...now } = copy(backend.users.fresh);
    expect(now).toEqual(asNew);
    // The other demo users keep theirs.
    expect(chatOf("maya")).toEqual(["Maya's question"]);
  });

  it("Reset while Fresh start is on screen starts Fresh start over too", async () => {
    const o = await visit();
    const fresh = o.last();
    await o.step({ type: "completeOnboarding", profile: { ...fresh.profile, name: "Kate" }, plan: fresh.plan, setUpWeek: true });
    await o.step(say("Hello"));

    await o.step({ type: "reset" });

    expect(o.last().onboarded).toBe(false);
    expect(backend.users.fresh.who.name).toBe("");
    expect(chatOf("fresh")).toEqual([]);
  });

  it("changing the name in Settings is still the same user: the conversation and the Memory stay", async () => {
    const o = await visit();
    await o.step(pick("maya"));
    await o.step(say("Before the new name"));

    await o.step({ type: "updateProfile", patch: { name: "May" } });

    expect(backend.current).toBe("maya");
    expect(backend.users.maya.who.name).toBe("May");
    expect(o.last().chat.map((m) => m.text)).toEqual(["Before the new name"]);
    expect(Object.keys(backend.users).sort()).toEqual(["fresh", "maya"]);
  });

  it("when the backend doesn't answer while switching, the demo user on screen stays, and their Memory is still theirs", async () => {
    const o = await visit();
    await o.step(pick("maya"));
    await o.step(say("Still Maya"));

    backend.failNextShow = true;
    await o.step(pick("alex"));

    expect(o.last().personaId).toBe("maya");
    expect(o.last().toast).toMatch(/didn't go through/);
    expect(backend.current).toBe("maya");
    await o.step(say("Maya again"));
    expect(chatOf("maya")).toEqual(["Still Maya", "Maya again"]);
    // Which demo user the app shows is saved last, so opening the app again is still Maya.
    expect(backend.shown).toBe("maya");
    const again = await visit();
    expect(again.state.personaId).toBe("maya");
    expect(again.state.chat.map((m) => m.text)).toEqual(["Still Maya", "Maya again"]);
  });

  it("when the other demo user's Memory can't be opened, the one on screen keeps their own numbers and Memory", async () => {
    const o = await visit();
    await o.step(pick("maya"));
    await o.step(say("Still Maya"));
    const before = numbersFor(o.last());

    backend.failNextReplace = true; // Alex has nothing in Memory yet, so opening his puts his content there
    await o.step(pick("alex"));

    expect(o.last().personaId).toBe("maya");
    expect(o.last().toast).toMatch(/didn't go through/);
    expect(backend.current).toBe("maya");
    expect(backend.shown).toBe("maya");
    expect(numbersFor(o.last())).toEqual(before);
    await o.step(say("Maya again"));
    expect(chatOf("maya")).toEqual(["Still Maya", "Maya again"]);

    // The next try goes through.
    await o.step(pick("alex"));
    expect(o.last().personaId).toBe("alex");
    expect(backend.shown).toBe("alex");
  });

  it("a Reset that doesn't go through empties nobody's Memory", async () => {
    const o = await visit();
    await o.step(pick("maya"));
    await o.step(say("Maya's question"));
    await o.step(pick("alex"));
    await o.step(say("Alex's question"));

    backend.failNextReplace = true;
    await o.step({ type: "reset" });

    expect(o.last().personaId).toBe("alex");
    expect(o.last().toast).toMatch(/didn't go through/);
    expect(backend.shown).toBe("alex");
    expect(chatOf("maya")).toEqual(["Maya's question"]);
    expect(chatOf("alex")).toEqual(["Alex's question"]);
  });
});
