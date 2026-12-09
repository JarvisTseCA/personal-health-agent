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
  /**
   * The step of that box's pseudocode whose real code is on the left, counted from 0.
   * null: the diagram is on the left.
   */
  step: number | null;
}

/** As the page opens: no box chosen, the diagram on the left. */
export const START: View = { box: null, step: null };

/** A press on a box of the diagram: its card opens, with no step chosen yet. */
export const selectBox = (_view: View, box: BoxId): View => ({ box, step: null });

/** "See the real code": the code of the first step. Without an open card there is no step to show. */
export const seeCode = (view: View): View => (view.box ? { ...view, step: 0 } : view);

/** A press on a step of the pseudocode: its code, in place of the diagram or of another step's code. */
export const selectStep = (view: View, step: number): View => (view.box ? { ...view, step } : view);

/** "Back to the diagram": the diagram again, the card as it was, and no step chosen. */
export const backToDiagram = (view: View): View => ({ ...view, step: null });
