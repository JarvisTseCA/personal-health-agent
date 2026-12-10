/**
 * What the backend page is showing, and what each press changes it to.
 *
 * Kept apart from the page so each press can be checked on its own: the page only draws
 * the view it is given and reports presses.
 */
import { boxOf, type BoxId } from "./boxes";

export interface View {
  /** The box of the diagram whose card is open on the right; null: none yet, the hint card is there */
  box: BoxId | null;
  /**
   * The step of that box's pseudocode whose real code is on the left, counted from 0.
   * null: no step is chosen.
   */
  step: number | null;
  /**
   * The part of "One workout's journey" whose data is lit on the left, counted from 0.
   * null: no part is chosen. A step and a part are never chosen together: the left side
   * shows the code or the data, and with neither, the diagram.
   */
  part: number | null;
  /**
   * The example user's Memory is on the left (memoryExample.ts), in place of the diagram. Only
   * "See the data" on a card that has it sets it; every other press leaves it out.
   */
  memory?: true;
}

/** As the page opens: no box chosen, the diagram on the left. */
export const START: View = { box: null, step: null, part: null };

/** A press on a box of the diagram: its card opens, with nothing in it chosen yet. */
export const selectBox = (_view: View, box: BoxId): View => ({ box, step: null, part: null });

/** "See the real code": the code of the first step. Without an open card there is no step to show. */
export const seeCode = (view: View): View => selectStep(view, 0);

/** A press on a step of the pseudocode: its code on the left, in place of whatever was there. */
export const selectStep = (view: View, step: number): View => (view.box ? { box: view.box, step, part: null } : view);

/** "See the data": the first part of the journey. Only a card that shows the journey has it. */
export const seeData = (view: View): View => selectPart(view, 0);

/** A press on a part of the journey: the walk's data on the left, that part lit. */
export const selectPart = (view: View, part: number): View =>
  (view.box && boxOf(view.box).journey ? { box: view.box, step: null, part } : view);

/** "See the data" on the card of Save user data: the example user's Memory on the left. */
export const seeMemory = (view: View): View =>
  (view.box && boxOf(view.box).memory ? { box: view.box, step: null, part: null, memory: true } : view);

/** "Back to the diagram": the diagram again, the card as it was, and nothing in it chosen. */
export const backToDiagram = (view: View): View => ({ box: view.box, step: null, part: null });
