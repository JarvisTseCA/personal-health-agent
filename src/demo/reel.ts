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
import type { DemoPage, FlowGroup } from "./pages";
import { arrivalsTime, paced, pacedTyping, RHYTHM, STEP_MS as STEP, TAP_TIME, typingTime, type Arrival } from "./rhythm";
import type { DemoFlow, DemoFrame, DemoOption, DemoStep, DemoView } from "./types";

/**
 * An image where nothing new comes stays two seconds. One where messages come stays as long as
 * they take to play in (demo/rhythm.ts). A tap is the finger's glide and press.
 */
export const STEP_MS = STEP;
export const TAP_MS = TAP_TIME;

/** Chat's greeting is drawn by the Chat page itself, not kept in the state (screens/ChatScreen.tsx). */
export const CHAT_GREETING_ID = "greeting";

/** Which of a conversation's messages have been on screen so far. */
interface Seen {
  today: Set<string> | null;
  chat: Set<string> | null;
}

/**
 * The messages that come in an image: the ones not on screen before. When a conversation is first
 * shown, only its latest beat plays in: what came after the user's last answer.
 */
function arrivals(list: Array<{ id: string; role: string }>, seen: Set<string> | null): Arrival[] {
  const fromRole = (role: string): Arrival["role"] => (role === "agent" ? "agent" : "user");
  if (seen) return list.filter((m) => !seen.has(m.id)).map((m) => ({ id: m.id, role: fromRole(m.role) }));
  const lastAnswer = list.map((m) => m.role).lastIndexOf("user");
  return list.slice(lastAnswer + 1).map((m) => ({ id: m.id, role: fromRole(m.role) }));
}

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
  /**
   * An earlier state of the flow, shown instead of the one now: a page as it was before the latest
   * steps, so that in the next image its numbers count to the new ones (Kate, 2026-12-07: back on
   * Progress after a sync, the numbers are the old ones first). Nothing arrives in such an image.
   */
  was?: AppState;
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
  /** The messages already on screen, so an image knows which ones come in it */
  private seen: Seen = { today: null, chat: null };
  /** The share of the usual time the next images take (demo/rhythm.ts, paced): 1 is the steady rhythm */
  private pace = 1;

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

  /** The images from here on play at this pace: 0.5 is twice as fast, 1 the steady rhythm again. */
  at(pace: number): this {
    this.pace = pace;
    return this;
  }

  /** Another page of the phone. */
  go(screen: Screen): this {
    this.screen = screen;
    return this;
  }

  /** A new step of the chart, with the phone as it is now as its first image. */
  step(label: string, shot: Shot = {}, view: DemoView = {}): this {
    return this.begin(label).shot(shot, view);
  }

  /**
   * A new step of the chart whose first image is the next one made: a tap, when the step opens
   * with the finger on its way to another page's tab.
   */
  begin(label: string): this {
    this.frames = [];
    this.steps.push({ label, frames: this.frames });
    return this;
  }

  /** The messages that come in an image of the page on screen now; they count as seen from then on. */
  private arriving(): Arrival[] {
    if (this.screen === "today") {
      const list = this.state.today.entries;
      const come = arrivals(list, this.seen.today);
      this.seen.today = new Set(list.map((e) => e.id));
      return come;
    }
    if (this.screen === "chat") {
      const list = [{ id: CHAT_GREETING_ID, role: "agent" }, ...this.state.chat];
      const come = arrivals(list, this.seen.chat);
      this.seen.chat = new Set(list.map((m) => m.id));
      return come;
    }
    return [];
  }

  /**
   * One more image of the phone as it is now. It stays for its messages' beats, or two seconds
   * (when a part of the page flashes, for the flash and a pause); an image that marks one of a
   * list, for its moment in the list; one where a part of the page fills in, for that and a pause.
   */
  shot({ focus, ms, was }: Shot = {}, view: DemoView = {}): this {
    if (!this.frames) throw new Error("An image belongs to a step: call step() first.");
    const { arrive: _unused, ...rest } = view;
    const arrive = was ? [] : this.arriving();
    const fills = !!(view.progress?.drawVo2 || view.progress?.reveal);
    const flashes = !!focus && focus !== "top" && !focus.startsWith("text:");
    const usual = ms ?? (view.mark && !view.tap ? RHYTHM.mark : fills ? RHYTHM.fill : Math.max(flashes ? RHYTHM.flash : STEP_MS, arrivalsTime(arrive)));
    // A typed question is quicker too, but its letters never more than twice as fast (rhythm.ts, pacedTyping).
    const pace = this.pace;
    const time = view.point ? pacedTyping(usual, pace) : paced(usual, pace, !!view.tap);
    this.frames.push({ screen: this.screen, state: pin(was ?? this.state), view: { ...(focus ? { focus } : {}), ...rest, ...(arrive.length ? { arrive } : {}) }, ms: time, ...(pace === 1 ? {} : { pace }) });
    return this;
  }

  /**
   * The button that leads on, tapped: the finger glides to it and presses. The image is the one
   * before as it was, with `also` added: where the button is (`within`), or what a page keeps of
   * its own by now (the Progress sheet's picks so far). The part of a list marked before stays
   * marked only when the button is in it.
   */
  tap(button: string, also: DemoView = {}): this {
    const { point: _point, within: _within, mark, ...before } = this.frames?.at(-1)?.view ?? {};
    const keep = mark && also.within === mark ? { mark } : {};
    return this.shot({ ms: TAP_MS }, { ...before, ...keep, ...also, tap: button });
  }

  /**
   * A question typed into Chat's message box: the finger presses the box, then the question is
   * typed letter by letter, with a moment after the last one.
   */
  type(question: string): this {
    const { tap: _tap, ...before } = this.frames?.at(-1)?.view ?? {};
    return this.shot({ ms: TAP_TIME + typingTime(question) + RHYTHM.typed }, { ...before, point: "#chat-input", chat: { input: question } });
  }

  /**
   * Something typed into Today's check-in box, the way `type` does in Chat: the finger presses
   * the box, then the text is typed letter by letter, with a moment after the last one.
   */
  typeToday(text: string): this {
    const { tap: _tap, ...before } = this.frames?.at(-1)?.view ?? {};
    return this.shot({ ms: TAP_TIME + typingTime(text) + RHYTHM.typed }, { ...before, point: ".other-input input", today: { input: text } });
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
      const side = new Reel(this.state, this.screen).at(this.pace);
      side.frames = [];
      side.seen = { today: this.seen.today && new Set(this.seen.today), chat: this.seen.chat && new Set(this.seen.chat) };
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
  /** The group it is listed in on its page (demo/pages.ts) */
  group: FlowGroup;
  title: string;
  user: string;
  day: number;
  film: (start: AppState) => Reel;
  /**
   * For a flow that shows several examples of one thing: the name on each one's button and the
   * steps that make its images, each from the same start. The first is the one shown when the
   * flow opens; `film` is not used then.
   */
  examples?: Array<{ label: string; film: (start: AppState) => Reel }>;
}

/** The flow's steps and images, made afresh. The same script gives the same flow every time. */
export function buildFlow(script: FlowScript): DemoFlow {
  const { id, page, title, user, day } = script;
  const start = startOf(user, day);
  // The app's own count of ids goes on afterwards from where it was.
  const before = Today.idsMark();
  try {
    // Every example counts its ids from the same mark, so each is the same whichever is made first.
    const film = (make: FlowScript["film"]) => Today.withIds(MARK, () => make(start).steps);
    if (script.examples?.length) {
      const examples = script.examples.map((e) => ({ label: e.label, steps: film(e.film) }));
      return { id, page, title, user, day, steps: examples[0].steps, examples, example: 0 };
    }
    return { id, page, title, user, day, steps: film(script.film) };
  } finally {
    Today.withIds(before, () => undefined);
  }
}
