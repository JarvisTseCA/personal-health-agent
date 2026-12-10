import type { Screen } from "./types";

/**
 * Screens hidden for now because they aren't polished yet (Nov 21, 2026). Their code stays; links to
 * them (#showcase) open Today, and nothing else in the app points to them. Remove a screen from
 * this set to bring it back (Showcase would need a tab added to TABS). The Summary page was hidden
 * the same way until it was removed for good (2026-12-09).
 * The Settings tab is a separate screen (#settings): likes and the weekly plan.
 */
export const HIDDEN_SCREENS: ReadonlySet<Screen> = new Set<Screen>(["showcase"]);

export const isHidden = (s: Screen) => HIDDEN_SCREENS.has(s);
