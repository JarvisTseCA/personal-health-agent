/**
 * The pages of the phone that the left side of the website says something about: a short
 * introduction of the page the phone is on (components/SidePanel.tsx).
 */
import type { Screen } from "../state/types";

export type DemoPage = "onboarding" | "today" | "progress" | "chat" | "settings";

/**
 * A page with many flows lists them in groups (Kate, 2026-12-07): Chat's questions and its
 * charts; Progress's flows that do something and the ones that only show something.
 */
export type FlowGroup = "questions" | "charts" | "actions" | "views";

export const GROUP_LABEL: Record<FlowGroup, string> = {
  questions: "Questions",
  charts: "Charts",
  actions: "Actions",
  views: "Views",
};

/** Two or three sentences on what each page is for. */
export const PAGE_INTRO: Record<DemoPage, string> = {
  onboarding:
    "Four short steps before the first day: your name, your Fitbit, anything about your health, and the activities you enjoy. " +
    "The agent uses all of this when it picks a workout.",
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

/** The page a screen of the phone belongs to. Summary and Showcase are hidden for now and have no page of their own: Today's stands in. */
export function pageOf(screen: Screen): DemoPage {
  return screen === "onboarding" || screen === "progress" || screen === "chat" || screen === "settings" ? screen : "today";
}
