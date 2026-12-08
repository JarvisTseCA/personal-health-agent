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
 * Onboarding keeps what the user fills in on its own pages until the last one (screens/Onboarding.tsx),
 * so an image of onboarding says which page is open and what has been filled in so far.
 */
export interface OnboardingView {
  step: "welcome" | "name" | "fitbit" | "health" | "likes";
  name?: string;
  connected?: boolean;
  /** The text in "Anything we should know?" */
  about?: string;
  health?: "none" | "skip";
  prefs?: CategoryPrefs;
}

/** Chat keeps two things on its own page (screens/ChatScreen.tsx): an image of Chat can show them. */
export interface ChatView {
  /** What is typed in the message box, not sent yet */
  input?: string;
  /** The list "Edit" opens under "Save it?": which changes are picked, by position */
  picking?: boolean[];
}

/** What an image shows beyond the app's state. */
export interface DemoView {
  /** A button shown as being tapped: its text, or its accessible name */
  tap?: string;
  /** Something that isn't a button, pressed by the finger: a CSS selector inside the phone */
  point?: string;
  /** The messages that come in this image, in order: they play in one by one (demo/rhythm.ts) */
  arrive?: Arrival[];
  /**
   * What is brought into view: "top" for the top of the page, "text:…" for the last message with
   * that text in it, or a CSS selector inside the phone. Missing: the page scrolls as it does by itself.
   */
  focus?: string;
  onboarding?: OnboardingView;
  chat?: ChatView;
}

/** One image of the phone. */
export interface DemoFrame {
  screen: Screen;
  state: AppState;
  view: DemoView;
  /** How long it stays while the flow plays, in ms */
  ms: number;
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

export interface DemoFlow {
  id: string;
  /** The page whose list on the left side it is in */
  page: DemoPage;
  title: string;
  /** The demo user it starts from (data/mockFitbit.ts), and the day of the week it plays on (0 = Sunday) */
  user: string;
  day: number;
  steps: DemoStep[];
}
