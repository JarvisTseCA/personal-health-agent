/**
 * The image of a demo flow that the phone is showing now, for the screens inside it. Outside a
 * demo there is none, and the screens show the user's own state (useStore in state/store.tsx).
 */
import { createContext, useContext } from "react";
import type { DemoFrame, DemoView, ProgressView } from "./types";

export const DemoFrameContext = createContext<DemoFrame | null>(null);

/** The image on the phone; null outside a demo. */
export function useDemoFrame(): DemoFrame | null {
  return useContext(DemoFrameContext);
}

/** What the image shows beyond the app's state; null outside a demo. */
export function useDemoView(): DemoView | null {
  return useContext(DemoFrameContext)?.view ?? null;
}

/** What the image shows of Progress's own (its view, week, tapped day, sheet); null outside a demo, where Progress keeps its own. */
export function useProgressImage(): ProgressView | null {
  const view = useDemoView();
  return view ? view.progress ?? {} : null;
}

/** True while a demo flow is on the phone (demo/DemoProvider.tsx sets it), for everything around the phone too. */
export const DemoOnContext = createContext(false);

/**
 * True for the app's own screens while a demo flow covers them. They are out of sight then, and
 * "Back to the app" should find them as they were left: they don't answer the keyboard meanwhile.
 */
export function useCovered(): boolean {
  const on = useContext(DemoOnContext);
  const inside = useContext(DemoFrameContext) !== null;
  return on && !inside;
}
