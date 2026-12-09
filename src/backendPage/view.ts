/**
 * What the backend page is showing, and what each press changes it to.
 *
 * Kept apart from the page so each press can be checked on its own: the page only draws
 * the view it is given and reports presses.
 */
import type { BoxId } from "./boxes";

export interface View {
  /** The box of the diagram whose card is open on the right; null: none yet, the hint card is there */
  box: BoxId | null;
}

/** As the page opens: no box chosen. */
export const START: View = { box: null };

/** A press on a box of the diagram: its card opens. */
export const selectBox = (_view: View, box: BoxId): View => ({ box });
