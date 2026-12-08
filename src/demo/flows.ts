/**
 * The demo flows of every page, in the order the left side of the website lists them.
 */
import type { DemoPage } from "./pages";
import type { FlowScript } from "./reel";
import { CHAT_FLOWS } from "./flows/chat";
import { ONBOARDING_FLOWS } from "./flows/onboarding";
import { PROGRESS_FLOWS } from "./flows/progress";
import { SETTINGS_FLOWS } from "./flows/settings";
import { TODAY_FLOWS } from "./flows/today";

export const FLOWS: FlowScript[] = [...ONBOARDING_FLOWS, ...TODAY_FLOWS, ...PROGRESS_FLOWS, ...CHAT_FLOWS, ...SETTINGS_FLOWS];

/** The flows listed beside a page. */
export function flowsFor(page: DemoPage): FlowScript[] {
  return FLOWS.filter((f) => f.page === page);
}
