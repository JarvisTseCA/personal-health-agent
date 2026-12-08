/**
 * How a demo flow's images are made: by taking the same steps the app takes.
 *
 * A flow starts from one of the demo users on a set day and runs the app's own reducer, one
 * action per tap, exactly as the screens would send them. After the steps worth looking at, it
 * keeps the state as an image. So what the phone shows in a demo is what the app would show, in
 * the app's own words, and the app's own calculator works out every number.
 *
 * Everything that could differ from one build to the next is pinned:
 *   - ids and the opening line picked at random come from one fixed mark (withIds in state/today.ts);
 *   - the time a message was sent is one fixed moment;
 *   - suggestions come from the app's own list of activities, never from the backend.
 * The calendar dates on screen are the real week's, as everywhere in the app.
 */
import { PERSONAS } from "../data/mockFitbit";
import { ENERGY_OPTIONS, PLACE_OPTIONS } from "../state/today";
import * as Today from "../state/today";
import { initialState, personaProfile, reducer, type Action } from "../state/store";
import type { Energy, Place } from "../lib/suggest";
import type { AppState, Screen, TodayState } from "../state/types";
import type { DemoPage } from "./pages";
import type { DemoFlow, DemoFrame, DemoOption, DemoStep, DemoView } from "./types";

/** A step stays about two seconds: the image as it is, then the tap that leads on. */
export const STEP_MS = 2000;
export const TAP_MS = 600;

/** Every build makes its ids, and picks its opening lines, from here. */
const MARK: Today.IdsMark = { seq: 0, stamp: Date.UTC(2026, 0, 1) };
/** When every message of a demo was sent. It is never shown: a demo's messages can't be tapped. */
const SENT_AT = MARK.stamp;

const NO_CONVERSATION: TodayState = { dayKey: "", step: "time", checkIn: {}, entries: [], exclude: [], boost: false, nudged: false };

/**
 * A demo user as a flow starts from them: the week as it stood when `day` began, no conversation
 * yet, and suggestions from the app's own list. Call it before the fixed mark is set: it opens
 * a conversation of its own on the way, which is dropped here.
 */
export function startOf(user: string, day: number): AppState {
  const persona = PERSONAS.find((p) => p.id === user) ?? PERSONAS[0];
  return {
    ...initialState(persona.id),
    demo: true,
    suggestSource: "library",
    todayIndex: day,
    sessions: persona.thisWeek.filter((s) => s.dayIndex < day),
    today: NO_CONVERSATION,
  };
}

/** One of the named demo users opening Today: past onboarding, under their own name. */
export function opened(start: AppState): AppState {
  return Today.startDay({ ...start, onboarded: true, profile: personaProfile(start) });
}

const PLACE_LABEL = Object.fromEntries(PLACE_OPTIONS.map(([label, place]) => [place, label])) as Record<Place, string>;
const ENERGY_LABEL = Object.fromEntries(ENERGY_OPTIONS.map(([label, energy]) => [energy, label])) as Record<Energy, string>;

/** The check-in's answers as the app's own steps: what tapping each bubble sends. */
export const tapped = {
  keepTime: (): Action => ({ type: "confirmTime", keep: true }),
  place: (place: Place): Action => ({ type: "place", label: PLACE_LABEL[place], place }),
  energy: (energy: Energy): Action => ({ type: "energy", label: ENERGY_LABEL[energy], energy }),
  /** "Let's start" on the suggestion the state shows */
  start: (state: AppState): Action => ({ type: "accept", suggestion: state.today.current!.lead }),
};
export { ENERGY_LABEL, PLACE_LABEL };

/** What an image can ask for, beyond the state as it stands. */
export interface Shot {
  focus?: string;
  ms?: number;
}

/** The same state with every message sent at the one fixed moment. One copy per state, so images of one state share it. */
const pinned = new WeakMap<AppState, AppState>();
function pin(state: AppState): AppState {
  let fixed = pinned.get(state);
  if (!fixed) {
    fixed = {
      ...state,
      demo: true,
      today: { ...state.today, entries: state.today.entries.map((e) => (e.at === undefined ? e : { ...e, at: SENT_AT })) },
      chat: state.chat.map((m) => (m.at === undefined ? m : { ...m, at: SENT_AT })),
    };
    pinned.set(state, fixed);
  }
  return fixed;
}

/** A flow being made: the app's state as the steps so far left it, and the images kept on the way. */
export class Reel {
  readonly steps: DemoStep[] = [];
  /** Where the next image goes: the step under way, or the piece an option plays */
  private frames: DemoFrame[] | null = null;

  constructor(public state: AppState, private screen: Screen) {}

  /** Steps of the app, in order, as the screens send them. No image is kept. */
  act(...actions: Action[]): this {
    for (const action of actions) {
      // A toast is gone by the time the user taps again.
      if (this.state.toast) this.state = reducer(this.state, { type: "toast", text: null });
      this.state = reducer(this.state, action);
    }
    return this;
  }

  /** Another page of the phone. */
  go(screen: Screen): this {
    this.screen = screen;
    return this;
  }

  /** A new step of the chart, with the phone as it is now as its first image. */
  step(label: string, shot: Shot = {}, view: DemoView = {}): this {
    this.frames = [];
    this.steps.push({ label, frames: this.frames });
    return this.shot(shot, view);
  }

  /** One more image of the phone as it is now. */
  shot({ focus, ms = STEP_MS }: Shot = {}, view: DemoView = {}): this {
    if (!this.frames) throw new Error("An image belongs to a step: call step() first.");
    this.frames.push({ screen: this.screen, state: pin(this.state), view: { ...(focus ? { focus } : {}), ...view }, ms });
    return this;
  }

  /** The button that leads on, shown as tapped: a short image, taken from the time of the one before it. */
  tap(button: string): this {
    const before = this.frames?.at(-1);
    if (before && before.ms > TAP_MS) before.ms -= TAP_MS;
    return this.shot({ ms: TAP_MS }, { ...before?.view, tap: button });
  }

  /**
   * The step under way has more than one way on. `main` is the one the flow itself takes; each of
   * the others plays a short piece of its own, made by `film` from the phone as it is now.
   */
  options(...list: Array<{ label: string; main?: true; film?: (side: Reel) => void }>): this {
    const step = this.steps.at(-1);
    if (!step) throw new Error("Options belong to a step: call step() first.");
    step.options = list.map(({ label, main, film }): DemoOption => {
      if (main || !film) return { label, main: true, frames: [] };
      const side = new Reel(this.state, this.screen);
      side.frames = [];
      film(side);
      return { label, frames: side.frames };
    });
    return this;
  }
}

/** A flow as it is written down: who and when it starts from, and the steps that make its images. */
export interface FlowScript {
  id: string;
  page: DemoPage;
  title: string;
  user: string;
  day: number;
  film: (start: AppState) => Reel;
}

/** The flow's steps and images, made afresh. The same script gives the same flow every time. */
export function buildFlow(script: FlowScript): DemoFlow {
  const { id, page, title, user, day } = script;
  const start = startOf(user, day);
  // The app's own count of ids goes on afterwards from where it was.
  const before = Today.idsMark();
  try {
    const steps = Today.withIds(MARK, () => script.film(start).steps);
    return { id, page, title, user, day, steps };
  } finally {
    Today.withIds(before, () => undefined);
  }
}
