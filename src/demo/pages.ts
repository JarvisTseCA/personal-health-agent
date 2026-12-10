/**
 * The pages of the phone that the left side of the website says something about: the name of
 * the page the phone is on, a short introduction of it, and its demo flows under group titles
 * (components/SidePanel.tsx).
 */
import type { Screen } from "../state/types";

export type DemoPage = "onboarding" | "today" | "progress" | "chat" | "settings";

/**
 * Every page lists its flows under group titles (Kate, 2026-12-07 and 12-08): Today's full
 * sequence, the whole loop in one flow (Jarvis, 2026-12-09), above its check-ins,
 * before a workout, and its Fitbit syncs, after one; Chat's questions and its charts; Progress's
 * flows that do something and the ones that only show something; one group each on the first
 * steps and Settings.
 */
export type FlowGroup = "full" | "start" | "checkin" | "sync" | "questions" | "charts" | "actions" | "views" | "changes";

export const GROUP_LABEL: Record<FlowGroup, string> = {
  full: "Full sequence",
  start: "Getting started",
  checkin: "Check-in",
  sync: "Fitbit sync",
  questions: "Questions",
  charts: "Charts",
  actions: "Actions",
  views: "Views",
  changes: "Changes",
};

/**
 * A page's flows in their groups: each group once, in the order its first flow comes, with its
 * flows in their own order. Flows without a group are one more, untitled (all of a page's, on a
 * page without groups).
 */
export function inGroups<F extends { group?: FlowGroup }>(flows: F[]): Array<{ group: FlowGroup | null; flows: F[] }> {
  const groups: Array<{ group: FlowGroup | null; flows: F[] }> = [];
  for (const flow of flows) {
    const group = flow.group ?? null;
    const into = groups.find((g) => g.group === group);
    if (into) into.flows.push(flow);
    else groups.push({ group, flows: [flow] });
  }
  return groups;
}

/** The five pages, in the order the app's own steps and tabs come. */
export const PAGES: DemoPage[] = ["onboarding", "today", "progress", "chat", "settings"];

/**
 * What each page's button is called in the row of page buttons that the demo flows start with on
 * phones and tablets (components/SidePanel.tsx): the tabs' own names, and "Onboarding".
 */
export const PAGE_BUTTON: Record<DemoPage, string> = {
  onboarding: "Onboarding",
  today: "Today",
  progress: "Progress",
  chat: "Chat",
  settings: "Settings",
};

/** What the left side calls each page, at its top: the tab's own name, and "First steps" for onboarding (as the docs call it). */
export const PAGE_NAME: Record<DemoPage, string> = {
  onboarding: "First steps",
  today: "Today",
  progress: "Progress",
  chat: "Chat",
  settings: "Settings",
};

/** Two or three sentences on what each page is for. */
export const PAGE_INTRO: Record<DemoPage, string> = {
  onboarding:
    "Four short steps before the first day: your name, your Fitbit, a short disclaimer, and the activities you enjoy.",
  today:
    "Each day the agent asks a few quick questions and suggests one workout that fits your time, where you are and how you feel. " +
    "When your Fitbit syncs, the workout counts toward this week's goal.",
  progress:
    "How much you've done, in MET-hours: this week day by day, last week, and month by month. " +
    "Reaching the weekly goal earns a trophy.",
  chat:
    "Ask anything about your exercise. You can also change your preferences or weekly goal here, and see your own data as a chart.",
  settings:
    "Your name, the activities you enjoy, your weekly goal and how much time you have each day. " +
    "Changes here are used from the next suggestion on.",
};

/** The page a screen of the phone belongs to. Showcase is hidden for now and has no page of its own: Today's stands in. */
export function pageOf(screen: Screen): DemoPage {
  return screen === "onboarding" || screen === "progress" || screen === "chat" || screen === "settings" ? screen : "today";
}
