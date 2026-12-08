/**
 * The demo flows of every page, in the order the left side of the website lists them.
 */
import type { DemoPage } from "./pages";
import type { FlowScript } from "./reel";
import { TODAY_FLOWS } from "./flows/today";

export const FLOWS: FlowScript[] = [...TODAY_FLOWS];

/** The flows listed beside a page. */
export function flowsFor(page: DemoPage): FlowScript[] {
  return FLOWS.filter((f) => f.page === page);
}
