/**
 * A demo flow, as the left side of the website plays it (components/SidePanel.tsx): a list of
 * steps, shown as a chart, and for each step the images the phone shows for it.
 *
 * An image is a whole state of the app plus which page is open, made up ahead of time
 * (demo/reel.ts). Nothing in a flow is asked of the backend, Jev, ChatGPT or a Fitbit, so the
 * same flow shows the same images every time.
 */
import type { CategoryPrefs } from "../lib/categories";
import type { AppState, Screen } from "../state/types";
import type { DemoPage } from "./pages";
import type { Arrival } from "./rhythm";

/**
 * Onboarding's pages (screens/Onboarding.tsx). "exit" is where "Disagree and exit" on the
 * disclaimer leads; it is not one of the steps counted at the top of the page.
 */
export type OnboardingStep = "welcome" | "name" | "fitbit" | "disclaimer" | "exit" | "likes";

/**
 * Onboarding keeps what the user fills in on its own pages until the last one (screens/Onboarding.tsx),
 * so an image of onboarding says which page is open and what has been filled in so far.
 */
export interface OnboardingView {
  step: OnboardingStep;
  name?: string;
  connected?: boolean;
  prefs?: CategoryPrefs;
}

/** Chat keeps two things on its own page (screens/ChatScreen.tsx): an image of Chat can show them. */
export interface ChatView {
  /** What is typed in the message box, not sent yet */
  input?: string;
  /** The list "Edit" opens under "Save it?": which changes are picked, by position */
  picking?: boolean[];
}

/** Today keeps one thing on its own page (screens/TodayScreen.tsx): what is typed in its check-in box, not sent yet. */
export interface TodayView {
  input?: string;
}

/**
 * Progress keeps what it shows on its own page (screens/ProgressScreen.tsx): which view, which
 * week or month, the day whose bar is tapped, and the sheet to log a workout. An image of Progress
 * can show them, and two of the demo's own ways of showing a part of the page.
 */
export interface ProgressView {
  /** Week or Month. Missing: Week, which the demo flows are about (Progress itself opens on Month). */
  view?: "week" | "month";
  /** How many weeks (in Week) or months (in Month) back from the latest. Missing: the latest. */
  back?: number;
  /** The day whose bar is tapped, 0 = Sunday */
  picked?: number;
  /** "Log a workout Fitbit missed", open, with what is picked in it so far. Missing values: as the sheet opens. */
  log?: { family?: string; minutes?: number; day?: number };
  /** The VO2 max card draws its line in, the way a chart in Chat does when it arrives (Kate, 2026-12-07) */
  drawVo2?: boolean;
  /** Month's calendar fills in: its flames one after another, then its trophies, each with its number counting up */
  reveal?: "flames" | "trophies";
}

/** What an image shows beyond the app's state. */
export interface DemoView {
  /** A button shown as being tapped: its text, or its accessible name */
  tap?: string;
  /**
   * Where the tapped button is: a CSS selector inside the phone, for a button whose name is also
   * on others (each day of the week has an "Off"). Missing: anywhere on the page.
   */
  within?: string;
  /** Something that isn't a button, pressed by the finger: a CSS selector inside the phone */
  point?: string;
  /** The messages that come in this image, in order: they play in one by one (demo/rhythm.ts) */
  arrive?: Arrival[];
  /**
   * What is brought into view: "top" for the top of the page, "text:…" for the last message with
   * that text in it, or a CSS selector inside the phone. Missing: the page scrolls as it does by itself.
   */
  focus?: string;
  /**
   * The one part of a list the image is on, as a flow goes through the list one by one: a CSS
   * selector inside the phone. It is brought into view and keeps a light green background while
   * the image lasts (Kate, 2026-12-07), the look of `focus` held steady.
   */
  mark?: string;
  onboarding?: OnboardingView;
  chat?: ChatView;
  today?: TodayView;
  progress?: ProgressView;
}

/** One image of the phone. */
export interface DemoFrame {
  screen: Screen;
  state: AppState;
  view: DemoView;
  /** How long it stays while the flow plays, in ms */
  ms: number;
  /** The pace it was made at, when quicker than the steady rhythm (demo/rhythm.ts, paced) */
  pace?: number;
}

/** One of the answers a step with a choice can take. */
export interface DemoOption {
  label: string;
  /** The answer the flow itself goes on with. It has no images of its own: they are the next step's. */
  main?: true;
  /** The short piece that plays when this answer is picked, from the step's own image on */
  frames: DemoFrame[];
}

/** A step of the chart. Its first image is what the phone shows when the step is clicked. */
export interface DemoStep {
  label: string;
  frames: DemoFrame[];
  /** A step with more than one way on lists them, the flow's own first */
  options?: DemoOption[];
}

/** One example of a flow that shows several: the name on its button, and its own steps. */
export interface DemoExample {
  label: string;
  steps: DemoStep[];
}

export interface DemoFlow {
  id: string;
  /** The page whose list on the left side it is in */
  page: DemoPage;
  title: string;
  /** The demo user it starts from (data/mockFitbit.ts), and the day of the week it plays on (0 = Sunday) */
  user: string;
  day: number;
  steps: DemoStep[];
  /**
   * A flow that shows several examples of one thing has them here: each is a short run of its own
   * from the same start. One is shown at a time, picked from a row of buttons above the steps;
   * `steps` are that example's, and `example` says which it is (demo/player.ts, showExample).
   */
  examples?: DemoExample[];
  example?: number;
}
