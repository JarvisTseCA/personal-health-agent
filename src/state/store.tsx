import { withPref, type CategoryPref } from "../lib/categories";
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { PERSONAS, personaUserName } from "../data/mockFitbit";
import { importFitbit, syncSince, type FitbitImport } from "../lib/fitbit";
import { syncDue } from "../lib/fitbitSync";
import { fmt, type Session } from "../lib/met";
import { ALL_FROM_PLAN, applyCalendarEdit, migratePlan, migrateSources, shorterSlot, SLOT_MINUTES, type DaySlot, type WeekPlan } from "../lib/plan";
import { migratePlace, type Access, type DeclineReason, type Energy, type Place, type Suggestion } from "../lib/suggest";
import { buildAgentContext, creditOf, type AgentContext } from "../services/context";
import { backendHealth, fetchMemorySuggestion, fetchSuggestion, fetchTableSuggestion, type BackendSuggestion } from "../services/backend";
import { registerTable } from "../lib/tableActivities";
import { suggestSourceOf, TABLE_WAIT_MS } from "./suggestSource";
import { fetchFitbitData, FitbitDisconnected } from "../services/fitbit";
import { repository } from "../services/store";
import { changeActions, keptOf, openConfirmation, savedText } from "../services/chatChanges";
import { openSyncOffer } from "../services/chatCharts";
import { applyClinicianTurn } from "../services/clinicianChat";
import { showNumbers } from "../services/numbers";
import { openMemorySession, type MemorySession } from "./memorySession";
import { jevLive, readTyped } from "../services/todayRead";
import * as Today from "./today";
import type { EquipmentProfile } from "../data/mockFitbit";
import type { AppState, ChatAttached, ChatMessage, ChatReply, ClinicianNotes, Overlay, SuggestSource, UserProfile } from "./types";
import { appDate, clampGoal } from "../lib/goalNote";
import { DemoFrameContext, DemoOnContext } from "../demo/frame";

export { newId } from "./today";

export const DEFAULT_PROFILE: UserProfile = {
  // Empty until the user types one in onboarding or Settings, or a demo persona brings its own.
  name: "",
  enjoyed: [],
  access: {},
  usualTime: "1to2",
  hasHealthCondition: false,
  fitbitConnected: false,
};

export const DEFAULT_CLINICIAN: ClinicianNotes = { entries: [] };

/** Saves from the hand-over Clinician tab had one note with a name; keep it as the first entry. */
function migrateClinician(c: unknown): ClinicianNotes {
  const old = (c ?? {}) as { entries?: ClinicianNotes["entries"]; note?: string; name?: string; updated?: string };
  if (Array.isArray(old.entries)) return { entries: old.entries };
  const text = old.note?.trim();
  if (!text) return DEFAULT_CLINICIAN;
  return { entries: [{ id: "cn-migrated", text: old.name?.trim() ? `${old.name.trim()} said: ${text}` : text, at: old.updated ?? new Date().toISOString() }] };
}

function personaState(personaId: string): Pick<AppState, "personaId" | "sessions" | "history" | "declines" | "notes" | "plan" | "planSource" | "goal" | "goalSource" | "goalSet" | "signIns" | "vo2"> {
  const p = PERSONAS.find((x) => x.id === personaId) ?? PERSONAS[0];
  return {
    personaId: p.id,
    sessions: p.thisWeek,
    history: p.history,
    declines: p.declines.map((d, i) => ({ id: `pd-${i}`, ...d })),
    notes: [],
    plan: p.plan,
    planSource: ALL_FROM_PLAN,
    goal: p.goal,
    // Demo: a goal the agent raised on Sunday of this week, with its reason, shown beside the goal.
    goalSource: p.goalRaise ? "recap" : "default",
    goalSet: p.goalRaise ? { by: "agent", on: appDate(0), from: p.goalRaise.from, reason: p.goalRaise.reason } : undefined,
    signIns: p.signInsThisWeek,
    vo2: p.vo2,
  };
}

/** A new visitor starts as "Fresh start": a new user, at onboarding's welcome page. */
export function initialState(personaId = "fresh"): AppState {
  const base: AppState = {
    version: 2,
    onboarded: false,
    profile: DEFAULT_PROFILE,
    clinician: DEFAULT_CLINICIAN,
    ...personaState(personaId),
    todayIndex: 3, // Wednesday: a stable mid-week for demos
    today: { dayKey: "", step: "time", checkIn: {}, entries: [], exclude: [], boost: false, nudged: false },
    chat: [],
    syncCount: 0,
    painReports: 0,
    overlay: null,
    toast: null,
    recapHandled: false,
  };
  return Today.startDay(base);
}

/** The profile a persona has once past onboarding (picked in Scenario, or "Skip onboarding"), under the persona's own name. */
export function personaProfile(state: AppState): UserProfile {
  const p = PERSONAS.find((x) => x.id === state.personaId) ?? PERSONAS[0];
  return { ...state.profile, name: personaUserName(p), enjoyed: p.enjoyed, access: p.access, fitbitConnected: true, equipment: p.equipment, pickedCodes: undefined };
}

export type Action =
  | { type: "hydrate"; state: AppState }
  | { type: "completeOnboarding"; profile: UserProfile; plan: WeekPlan; setUpWeek?: boolean }
  /** Demo: a new user's first log-in. Today starts with the agent setting the week's goal and plan. */
  | { type: "firstLogin" }
  | { type: "setupGoal"; label: string; to: number }
  | { type: "setupPlanDone"; label: string }
  | { type: "updateProfile"; patch: Partial<UserProfile> }
  | { type: "setCategoryPref"; category: string; pref: CategoryPref | undefined }
  | { type: "setAccess"; familyId: string; access: Access }
  | { type: "toggleEnjoyed"; familyId: string }
  | { type: "moveEnjoyed"; familyId: string; dir: -1 | 1 }
  | { type: "forgetDecline"; id: string }
  | { type: "addSessionManual"; session: Session }
  | { type: "setSlot"; day: number; slot: DaySlot }
  | { type: "setToday"; index: number }
  | { type: "loadPersona"; personaId: string }
  | { type: "confirmTime"; keep: boolean }
  | { type: "time"; label: string; minutes: number; slot?: DaySlot }
  | { type: "calendarEdit" }
  | { type: "dayOff" }
  | { type: "place"; label: string; place: Place }
  | { type: "energy"; label: string; energy: Energy }
  | { type: "mood"; label: string; mood: string }
  | { type: "showBackups" }
  | { type: "accept"; suggestion: Suggestion }
  | { type: "decline" }
  | { type: "editAnswer"; entryId: string }
  | { type: "editChat"; id: string }
  | { type: "another" }
  | { type: "own"; answer: Today.OwnAnswer }
  | { type: "skipReason"; reason: DeclineReason }
  | { type: "remindLater" }
  | { type: "setReminder"; when: string }
  | { type: "reminderDue" }
  | { type: "reason"; reason: DeclineReason }
  | { type: "freeText"; text: string }
  // Jev on Today (src/services/todayRead.ts): a typed answer it read, a question Today answered,
  // and the recap of last week (recapText) at the week's first log-in.
  | { type: "typedRead"; text: string; read: Today.TypedRead }
  | { type: "todayQuestion"; text: string; read: Today.TypedRead }
  | { type: "weekRecap"; dayKey: string; text: string }
  | { type: "addNote"; text: string; where: string }
  | { type: "forgetNote"; id: string }
  | { type: "wantMore" }
  | { type: "sync" }
  | { type: "fitbitSync"; data: FitbitImport; syncedAt: string }
  | { type: "confirm"; answer: Today.ConfirmAnswer }
  | { type: "keepGoing"; yes: boolean }
  | { type: "restartDay" }
  | { type: "acceptGoal"; to: number; reason: string }
  | { type: "setGoal"; to: number }
  | { type: "keepGoal" }
  | { type: "clinicianChat"; text: string }
  | { type: "forgetClinicianNote"; id: string }
  | { type: "setEquipment"; equipment: EquipmentProfile }
  | { type: "showHow" }
  | { type: "videoExample" }
  | { type: "overlay"; overlay: Overlay }
  | { type: "toast"; text: string | null }
  // `unfinished`: the agent is still writing this message. It is shown as it grows; with the
  // backend it is saved once, by the update that finishes it (memorySession.ts).
  | { type: "addMessage"; message: ChatMessage; unfinished?: boolean }
  // `reply`: for a reply from the backend, what kind it was (ChatReply); `attached`: what came with it
  // for the app to act on. Both are kept with the message.
  | { type: "updateMessage"; id: string; text: string; suggestions?: string[]; reply?: ChatReply; attached?: ChatAttached; unfinished?: boolean }
  // The user's yes or no to the changes Chat listed in message `id` (services/chatChanges.ts);
  // `text` is what they tapped or typed, `at` when. `only`, with a yes: "Save selected", the
  // positions of the changes to save; the others are left as they are.
  | { type: "answerChatChanges"; id: string; answer: "yes" | "no"; text: string; at: number; only?: number[] }
  // The user's yes or no to the agent's offer, in message `id`, to get the latest from their Fitbit
  // (services/chatCharts.ts); `message` is what they tapped or typed. After a yes the Chat screen
  // syncs and asks the agent again.
  | { type: "answerSyncOffer"; id: string; answer: "yes" | "no"; message: ChatMessage }
  | { type: "backendSuggestion"; replaces: Suggestion; result: BackendSuggestion }
  | { type: "backendFailed"; replaces: Suggestion }
  | { type: "suggestionFailed"; replaces: Suggestion }
  | { type: "retrySuggestion" }
  | { type: "commit"; state: AppState }
  | { type: "setSuggestSource"; source: SuggestSource }
  | { type: "reset" };

export function reducer(state: AppState, action: Action): AppState {
  const next = reduce(state, action);
  // Loading a save (or undoing an edit) restores answers as they were; only new answers get a rewind point.
  // "commit" shows a state a step has already produced (memorySession.ts), rewind points and all.
  return next === state || action.type === "hydrate" || action.type === "commit" ? next : Today.withRewind(state, next);
}

function reduce(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "hydrate":
      // Activity-table rows saved with the state: known to getVariant again before anything renders.
      registerTable(Object.values(action.state.tableActivities ?? {}));
      return action.state;
    case "commit":
      return action.state;
    case "completeOnboarding":
      // After real onboarding, Today first sets the weekly goal and plan; Skip onboarding (demo) goes straight to the day.
      return Today.startDay({ ...state, onboarded: true, profile: action.profile, plan: action.plan, planSource: ALL_FROM_PLAN, weekSetup: action.setUpWeek || undefined, weekPlanned: !action.setUpWeek || undefined });
    case "setupGoal": return Today.setupGoal(state, action.label, action.to);
    case "setupPlanDone": return Today.setupPlanDone(state, action.label);
    case "updateProfile":
      return { ...state, profile: { ...state.profile, ...action.patch } };
    case "setCategoryPref":
      return { ...state, profile: { ...state.profile, categoryPrefs: withPref(state.profile.categoryPrefs, action.category, action.pref) } };
    case "setAccess":
      return { ...state, profile: { ...state.profile, access: { ...state.profile.access, [action.familyId]: action.access } } };
    case "toggleEnjoyed": {
      const e = state.profile.enjoyed;
      const on = e.includes(action.familyId);
      return {
        ...state,
        profile: {
          ...state.profile,
          enjoyed: on ? e.filter((x) => x !== action.familyId) : [...e, action.familyId],
          access: on ? state.profile.access : { ...state.profile.access, [action.familyId]: state.profile.access[action.familyId] ?? "have" },
        },
      };
    }
    case "moveEnjoyed": {
      const e = [...state.profile.enjoyed];
      const i = e.indexOf(action.familyId);
      const j = i + action.dir;
      if (i < 0 || j < 0 || j >= e.length) return state;
      [e[i], e[j]] = [e[j], e[i]];
      return { ...state, profile: { ...state.profile, enjoyed: e } };
    }
    case "addSessionManual": {
      const added = { ...state, sessions: [...state.sessions, action.session] };
      const credit = creditOf(added, action.session);
      return { ...added, toast: credit > 0 ? `Added: +${fmt(credit)} MET-hours.` : "Added. Light activity earns a medal, not goal credit." };
    }
    case "forgetDecline":
      return { ...state, declines: state.declines.filter((d) => d.id !== action.id) };
    case "setSlot": {
      // A change on Progress is a new weekly plan for that day; its calendar block follows.
      const plan = [...state.plan];
      plan[action.day] = action.slot;
      const planSource = state.planSource.map((x, i) => (i === action.day ? "plan" : x));
      return { ...state, plan, planSource };
    }
    case "calendarEdit": {
      // Demo control: the user shortens today's exercise block on their calendar.
      const slot = shorterSlot(state.plan[state.todayIndex]);
      if (!slot) return { ...state, toast: "Today has no exercise block to shorten." };
      const edited = applyCalendarEdit(state.plan, state.planSource, state.todayIndex, slot);
      const next = Today.startDay({ ...state, plan: edited.plan, planSource: edited.sources });
      return { ...next, toast: `Calendar: today's exercise block is now ${SLOT_MINUTES[slot]} min.` };
    }
    case "setToday": {
      // "Pretend today is …" (demo controls): the week as it stood when that day began. A workout
      // on that day or later hasn't happened yet, so it isn't counted; the persona's own come back
      // when the day is moved past them again. A real Fitbit week is left as it is.
      if (state.fitbitWeek) return Today.startDay({ ...state, todayIndex: action.index });
      const persona = PERSONAS.find((x) => x.id === state.personaId)?.thisWeek ?? [];
      const fromPersona = new Set(persona.map((x) => x.id));
      const sessions = [
        ...persona.filter((x) => x.dayIndex < action.index),
        ...state.sessions.filter((x) => !fromPersona.has(x.id) && x.dayIndex < action.index),
      ];
      return Today.startDay({ ...state, todayIndex: action.index, sessions });
    }
    case "firstLogin": {
      // A new user (the "Fresh start" persona: no history, nothing this week), past onboarding, whose
      // first Today conversation sets the week's goal and plan before the day's check-in.
      // A user of their own, like every demo user: nothing of the one on screen before comes along.
      const next = { ...initialState("fresh"), todayIndex: state.todayIndex, suggestSource: state.suggestSource };
      return Today.startDay({ ...next, onboarded: true, profile: personaProfile(next), weekSetup: true, weekPlanned: undefined });
    }
    case "loadPersona": {
      // "Fresh start" is a new user every time it is picked: back to onboarding's welcome page.
      if (action.personaId === "fresh") return { ...initialState("fresh"), suggestSource: state.suggestSource };
      // Every other demo user is past onboarding already, under their own name: straight to Today.
      // Each is a user of their own, so nothing of the one before comes along: not their settings, not
      // their Chat conversation. Only the demo's own choices stay (the pretend day, where suggestions come from).
      // With the backend this is what a demo user starts from; after that Memory keeps theirs (memorySession.ts).
      const next = { ...initialState(action.personaId), todayIndex: state.todayIndex, suggestSource: state.suggestSource };
      return Today.startDay({ ...next, onboarded: true, profile: personaProfile(next) });
    }
    case "confirmTime": return Today.confirmTime(state, action.keep);
    case "time": return Today.answerTime(state, action.label, action.minutes, action.slot);
    case "dayOff": return Today.takeDayOff(state);
    case "place": return Today.answerPlace(state, action.label, action.place);
    case "energy": return Today.answerEnergy(state, action.label, action.energy);
    case "mood": return Today.answerMood(state, action.label, action.mood);
    case "showBackups": return Today.showBackups(state);
    case "accept": return Today.accept(state, action.suggestion);
    case "decline": return Today.decline(state);
    case "editAnswer": return Today.editAnswer(state, action.entryId);
    case "editChat": {
      // Editing a Chat message drops it and everything after; the screen resends the new text.
      const i = state.chat.findIndex((m) => m.id === action.id);
      return i < 0 ? state : { ...state, chat: state.chat.slice(0, i) };
    }
    case "another": return Today.anotherOption(state);
    case "skipReason": return Today.skipReason(state, action.reason);
    case "remindLater": return Today.remindLater(state);
    case "setReminder": return Today.setReminder(state, action.when);
    case "reminderDue": return Today.reminderDue(state);
    case "reason": return Today.chooseReason(state, action.reason);
    case "freeText": return Today.freeText(state, action.text);
    case "typedRead": return Today.applyTyped(state, action.text, action.read);
    case "todayQuestion": return Today.answerQuestion(state, action.text, action.read);
    case "weekRecap": return Today.addRecap(state, action.dayKey, action.text);
    case "own": return Today.ownAnswer(state, action.answer);
    case "addNote": return { ...state, notes: [...state.notes, { id: Today.newId("n"), text: action.text, where: action.where, day: state.todayIndex }] };
    case "forgetNote": return { ...state, notes: state.notes.filter((n) => n.id !== action.id) };
    case "wantMore": return Today.wantMore(state);
    case "sync": return Today.sync(state);
    case "fitbitSync": return { ...Today.syncFitbit(state, action.data), fitbitSyncedAt: action.syncedAt };
    case "confirm": return Today.confirm(state, action.answer);
    case "keepGoing": return Today.keepGoing(state, action.yes);
    case "restartDay":
      // Demo control: replay today from the check-in, without today's workouts.
      return Today.startDay({ ...state, sessions: state.sessions.filter((x) => x.dayIndex !== state.todayIndex) });
    case "acceptGoal":
      // The agent's offer, accepted: who, when and why are shown beside the goal.
      return {
        ...state, goal: action.to, goalSource: "recap", recapHandled: true,
        goalSet: { by: "agent", on: appDate(state.todayIndex), reason: action.reason, from: state.goal },
      };
    case "setGoal": {
      // The user's own number (Settings, onboarding, or typed on Progress). It also answers this week's offer.
      const to = clampGoal(action.to);
      if (to === state.goal && state.goalSource === "user") return state;
      return { ...state, goal: to, goalSource: "user", recapHandled: true, goalSet: { by: "user", on: appDate(state.todayIndex), from: state.goal } };
    }
    case "keepGoal":
      return { ...state, recapHandled: true };
    case "clinicianChat":
      return applyClinicianTurn(state, action.text);
    case "forgetClinicianNote":
      return { ...state, clinician: { entries: state.clinician.entries.filter((n) => n.id !== action.id) } };
    case "setEquipment":
      return { ...state, profile: { ...state.profile, equipment: action.equipment } };
    case "showHow":
      return Today.showHow(state);
    case "videoExample":
      return Today.videoExample(state);
    case "overlay":
      return { ...state, overlay: action.overlay };
    case "toast":
      return { ...state, toast: action.text };
    case "addMessage":
      return { ...state, chat: [...state.chat, action.message] };
    case "updateMessage":
      return {
        ...state,
        chat: state.chat.map((m) => (m.id === action.id
          ? {
            ...m, text: action.text, suggestions: action.suggestions ?? m.suggestions,
            ...(action.reply ? { reply: action.reply } : {}), ...(action.attached ? { attached: action.attached } : {}),
          }
          : m)),
      };
    case "answerChatChanges": {
      // Only the question that is still open can be answered: the last thing the agent said.
      const open = openConfirmation(state.chat);
      if (!open || open.id !== action.id) return state;
      const { attached } = open;
      const yes = action.answer === "yes";
      // "Save selected": only the picked changes. A pick that can't be made changes nothing, and the question stays open.
      const kept = yes && action.only ? keptOf(attached, action.only) : undefined;
      if (kept === null) return state;
      const changes = kept ? kept.map((i) => attached.changes[i]) : attached.changes;
      // Yes: each change is the step its own page takes (Settings, Preferences), so it is saved and used the same way.
      const saved = yes ? changeActions(changes).reduce(reduce, state) : state;
      return {
        ...saved,
        chat: [
          ...saved.chat.map((m) => (m.id === open.id ? { ...m, attached: { ...attached, answer: action.answer, ...(kept ? { kept } : {}) } } : m)),
          { id: Today.newId("u"), role: "user", text: action.text, at: action.at },
          { id: Today.newId("a"), role: "agent", text: yes ? savedText(attached, kept) : attached.not_saved, reply: "settings" },
        ],
      };
    }
    case "answerSyncOffer": {
      const open = openSyncOffer(state.chat);
      if (!open || open.id !== action.id) return state;
      const chat = [...state.chat.map((m) => (m.id === open.id ? { ...m, attached: { ...open.attached, answer: action.answer } } : m)), action.message];
      // No: the agent's fixed sentence. Yes: only the user's answer; the sync and the agent's reply follow (ChatScreen.tsx).
      return {
        ...state,
        chat: action.answer === "no" ? [...chat, { id: Today.newId("a"), role: "agent", text: open.attached.declined, reply: "data" }] : chat,
      };
    }
    case "backendSuggestion":
      return Today.applyBackendSuggestion(state, action.replaces, action.result);
    case "backendFailed":
      return Today.backendFailed(state, action.replaces);
    case "suggestionFailed":
      return Today.suggestionFailed(state, action.replaces);
    case "retrySuggestion":
      return Today.retrySuggestion(state);
    case "setSuggestSource":
      return { ...state, suggestSource: action.source };
    case "reset":
      // The demo's choice of suggestion source stays; everything else starts over.
      return { ...initialState(), suggestSource: state.suggestSource };
  }
}

interface Store {
  state: AppState;
  dispatch: React.Dispatch<Action>;
  ctx: AgentContext;
  /** Set when the app runs with the backend (the one switch, decided when it opens); null without it */
  session: MemorySession | null;
}

const StoreContext = createContext<Store | null>(null);

/** A save from before Memory was in use, brought up to today's shape. null: there is none, or it is too old to use. */
function migrateSaved(saved: unknown): AppState | null {
  // Older saves (version 1, guideline minutes) don't fit the new model; start fresh.
  if (!saved || (saved as AppState).version !== 2) return null;
  const s = saved as AppState;
  // A save that never got past onboarding has nothing to keep: the visitor starts as "Fresh start".
  if (!s.onboarded) return null;
  // Plans saved as Short/Medium/Long become 10/30/45 min.
  const plans = { plan: migratePlan(s.plan), history: (s.history ?? []).map((w) => ({ ...w, plan: migratePlan(w.plan) })) };
  // Saves from before VO2 max and clinician notes: fill those in from the persona.
  const persona = personaState(s.personaId ?? "alex");
  const extra = {
    planSource: migrateSources(s.planSource),
    // A save from before streaks has no record of opens: no day of this week counts until today's open, below.
    signIns: s.signIns ?? [],
    vo2: s.vo2 ?? persona.vo2,
    clinician: migrateClinician(s.clinician),
    chat: s.chat ?? [],
  };
  // Saves from before the three places: Home → Indoors, private; Gym and Office → Indoors, with others.
  const checkIn = { ...s.today?.checkIn, place: migratePlace(s.today?.checkIn?.place) };
  const today = { ...s.today, checkIn, entries: (s.today?.entries ?? []).filter((e) => (e.role as string) !== "medal") };
  let loaded: AppState = { ...initialState(s.personaId ?? "alex"), ...s, ...plans, ...extra, today, overlay: null, toast: null };
  // Opening the app puts today on record as opened: the streak counts only the days on record.
  loaded = { ...loaded, signIns: Today.openedToday(loaded) };
  // A save still sitting on the old opener ("How much time do you have today?") on a planned day:
  // restart the check-in so it confirms the planned time instead.
  if (loaded.onboarded && today.step === "time" && today.entries.length === 1 && loaded.plan[loaded.todayIndex] !== "off") {
    loaded = Today.startDay(loaded);
  }
  return loaded;
}

/** Opening from Memory happens once per page load, also when React runs the effect below twice in development. */
let opening: ReturnType<typeof openMemorySession> | null = null;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, apply] = useReducer(reducer, undefined, () => initialState());
  const hydrated = useRef(false);
  /** Like `hydrated`, but as state, so effects that wait for the saved state run once it's in. */
  const [loaded, setLoaded] = useState(false);
  /** Set when the app runs with the backend: Memory remembers the user and the backend works out the numbers. */
  const memory = useRef<MemorySession | null>(null);
  /** With the backend a step is told to the backend first (memorySession.ts); without it, it goes straight to the reducer. */
  const dispatch = useCallback((action: Action) => (memory.current ? memory.current.dispatch(action) : apply(action)), []);

  useEffect(() => {
    (async () => {
      // The one switch, decided when the app opens: does the backend answer?
      if (await backendHealth()) {
        try {
          opening ??= openMemorySession({
            reduce: reducer,
            show: (s) => apply({ type: "commit", state: s }),
            initial: () => initialState(),
          });
          const opened = await opening;
          memory.current = opened.session;
          apply({ type: "hydrate", state: opened.state });
          hydrated.current = true;
          setLoaded(true);
          return;
        } catch (e) {
          console.warn("The backend answers, but Memory couldn't be opened. Running without it.", e);
          showNumbers(null, null);
        }
      }
      // Without the backend: the app remembers, works the numbers out and suggests, as it always has.
      const saved = migrateSaved(await repository.load());
      if (saved) apply({ type: "hydrate", state: saved });
      hydrated.current = true;
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    // With the backend, Memory is the only record: nothing is saved in one piece any more.
    if (hydrated.current && !memory.current) repository.save(state);
  }, [state]);

  // When the ranker has just shown a suggestion, ask the backend (Jev) for its
  // pick and swap it in. If the backend is down, the ranker's pick stays.
  const asked = useRef(new WeakSet<object>());
  useEffect(() => {
    const c = state.today.current;
    if (state.today.step !== "suggested" || !c || c.source !== "rules" || c.desk || c.failed || asked.current.has(c.lead)) return;
    const replaces = c.lead;
    asked.current.add(replaces);
    const session = memory.current;
    if (session) {
      // With the backend: only the check-in is sent, once every step before it has been saved,
      // so the backend suggests from what Memory holds right now.
      session.settled()
        .then(() => fetchMemorySuggestion(state, session.today(state), TABLE_WAIT_MS))
        .then((r) => dispatch(r ? { type: "backendSuggestion", replaces, result: r } : { type: "suggestionFailed", replaces }));
      return;
    }
    const table = suggestSourceOf(state) === "table";
    backendHealth().then((h) => {
      if (!h) {
        if (table) dispatch({ type: "backendFailed", replaces });
        return;
      }
      const ask = table ? fetchTableSuggestion(state, TABLE_WAIT_MS) : fetchSuggestion(state);
      ask.then((r) => dispatch(r ? { type: "backendSuggestion", replaces, result: r } : { type: "backendFailed", replaces }));
    });
  }, [state, dispatch]);

  // The week's first log-in: two sentences about last week, in a fixed format, at the top of the conversation.
  // No "already added" memo here: addRecap only adds it while it's still due, so a second dispatch
  // does nothing, and a memo keyed by day hid the recap after switching persona or day in the demo.
  useEffect(() => {
    const t = state.today;
    if (t.recap !== "due") return;
    const text = Today.recapText(state);
    if (text) dispatch({ type: "weekRecap", dayKey: t.dayKey, text });
  }, [state, dispatch]);

  // A real Fitbit syncs when the app opens and when its tab comes back into view, at most every
  // 15 minutes. The demo's simulated sync never runs on its own: it would add made-up workouts.
  // While a demo flow covers the app (src/demo) the sync waits for the next time the tab comes
  // back: "Back to the app" should find the app as it was left.
  const live = loaded && !!state.profile.fitbitLive;
  const syncedAt = useRef(state.fitbitSyncedAt);
  syncedAt.current = state.fitbitSyncedAt;
  const covered = useRef(false);
  covered.current = useContext(DemoOnContext);
  useEffect(() => {
    if (!live) return;
    const pullIfDue = () => {
      if (!covered.current && syncDue(syncedAt.current, new Date())) void pullFitbit(dispatch);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") pullIfDue();
    };
    pullIfDue();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [live, dispatch]);

  const ctx = useMemo(() => buildAgentContext(state), [state]);
  // `memory.current` is set just before the state read from Memory is shown, so it is in step with `state`.
  const value = useMemo(() => ({ state, dispatch, ctx, session: memory.current }), [state, dispatch, ctx]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

/** The sync under way, if any, so opening the app and tapping "Sync" at once pull only once. */
let pulling: Promise<void> | null = null;

/**
 * Pulls the user's real Fitbit data and hands it to the reducer. When the
 * backend's sign-in has expired, the connection is turned off so the app
 * offers to connect again. A call while a pull is under way joins that pull.
 */
export function pullFitbit(dispatch: React.Dispatch<Action>): Promise<void> {
  pulling ??= pullOnce(dispatch).finally(() => {
    pulling = null;
  });
  return pulling;
}

async function pullOnce(dispatch: React.Dispatch<Action>): Promise<void> {
  const now = new Date();
  try {
    const data = await fetchFitbitData(syncSince(now));
    dispatch({ type: "fitbitSync", data: importFitbit(data, now), syncedAt: now.toISOString() });
  } catch (e) {
    console.warn("Fitbit sync failed.", e);
    // The backend's reply stays in the console; the user gets a plain sentence.
    if (e instanceof FitbitDisconnected) dispatch({ type: "updateProfile", patch: { fitbitConnected: false, fitbitLive: false } });
    dispatch({ type: "toast", text: e instanceof FitbitDisconnected ? e.message : "Fitbit didn't sync. Try again in a minute." });
  }
}

/**
 * What "Sync Fitbit" does: pull the real Fitbit when it's connected, otherwise the demo's simulated sync.
 * The promise is done once what came in has been handed to the reducer (Chat waits for it; Today doesn't need to).
 */
export function useFitbitSync(): () => Promise<void> {
  const { state, dispatch } = useStore();
  const live = !!state.profile.fitbitLive;
  // The simulated Fitbit brings one workout to ask about at a time: while Today still waits for
  // the user to say what the last one was, it has nothing newer.
  const waiting = state.today.step === "confirm";
  return useCallback(async () => {
    if (live) return pullFitbit(dispatch);
    if (!waiting) dispatch({ type: "sync" });
  }, [live, waiting, dispatch]);
}

/** Steps whose typed answer Jev reads. The own-exercise steps keep the table search; Fitbit's "Right?" keeps its own. */
const READ_STEPS = new Set(["setup-goal", "setup-plan", "time-confirm", "time", "place", "energy", "suggested", "reason", "reminded", "accepted", "nudge", "wrap"]);

/**
 * The "Other" box on Today. With Jev connected, the typed answer is read by it first (readTyped):
 * its fields fill in the check-in, and a question is answered by Today from its own numbers and the
 * activity table, or sent to the Chat tab (Today.answerQuestion). Without Jev, or when it's slow or
 * unsure, the app reads the answer itself, as before. `pending` is the typed text while it waits,
 * shown with the typing dots.
 */
export function useTypedAnswer(): { submit: (text: string) => Promise<void>; pending: string | null } {
  const { state, dispatch } = useStore();
  const [pending, setPending] = useState<string | null>(null);
  const submit = useCallback(async (text: string) => {
    const step = state.today.step;
    if (!READ_STEPS.has(step) || !(await jevLive())) {
      dispatch({ type: "freeText", text });
      return;
    }
    setPending(text);
    try {
      const question = [...state.today.entries].reverse().find((e) => e.role === "agent")?.text ?? "";
      const read = await readTyped(step, question, text);
      if (read?.intent === "question") dispatch({ type: "todayQuestion", text, read });
      else dispatch(read ? { type: "typedRead", text, read } : { type: "freeText", text });
    } finally {
      setPending(null);
    }
  }, [state, dispatch]);
  return { submit, pending };
}

/** What a tap does inside a demo flow: nothing. The flow's images are fixed. */
const NO_DISPATCH: React.Dispatch<Action> = () => {};

/**
 * The app's state and how to change it. Inside the phone while a demo flow is shown (src/demo),
 * it is the flow's image instead: its own state, with numbers worked out in the app, and nothing
 * can change it. The user's own state stays as it is underneath, and no step reaches the backend.
 */
export function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error("useStore must be used inside <StoreProvider>");
  const frame = useContext(DemoFrameContext);
  const shown = useMemo<Store | null>(
    () => frame && { state: frame.state, dispatch: NO_DISPATCH, ctx: buildAgentContext(frame.state), session: null },
    [frame],
  );
  return shown ?? s;
}
