/**
 * Where a demo flow is while it is on the phone, and how each button on the left side moves it.
 * Plain functions: the timer and the buttons are in DemoProvider.tsx.
 *
 * A flow plays along its own way from the first step to the last, one image after another. A
 * step of the chart can be clicked: the phone shows its first image and playing stops. At a step
 * with a choice, another answer can be clicked: its short piece plays and stops at its end.
 * Play then goes back to that step and on along the flow's own way.
 *
 * A flow with several examples shows one of them at a time: picking another makes its steps the
 * flow's own and plays it from its first image (showExample).
 */
import type { DemoFlow, DemoFrame } from "./types";

export interface Player {
  /** The step of the chart the phone is on */
  step: number;
  /** Which image is shown: of that step, or of the piece of `option` */
  frame: number;
  /** The other answer whose piece is shown, by its place among the step's options. null: on the flow's own way */
  option: number | null;
  playing: boolean;
  /** Playing stops on reaching this step: set when the flow's own answer was clicked at a choice */
  until?: number;
}

/**
 * Another example of a flow that has several: the same flow with that example's steps as its own.
 * The flow itself when it has no such example.
 */
export function showExample(flow: DemoFlow, example: number): DemoFlow {
  const chosen = flow.examples?.[example];
  return chosen ? { ...flow, steps: chosen.steps, example } : flow;
}

/** A flow just opened: playing from its first image. */
export const started = (): Player => ({ step: 0, frame: 0, option: null, playing: true });

function framesAt(flow: DemoFlow, p: Player): DemoFrame[] {
  const step = flow.steps[p.step];
  return p.option === null ? step.frames : step.options?.[p.option]?.frames ?? step.frames;
}

/** The image the phone shows. */
export function frameOf(flow: DemoFlow, p: Player): DemoFrame {
  const frames = framesAt(flow, p);
  return frames[Math.min(p.frame, frames.length - 1)];
}

/** On the last image of the last step, on the flow's own way: there is nothing left to play. */
export function atEnd(flow: DemoFlow, p: Player): boolean {
  return p.option === null && p.step === flow.steps.length - 1 && p.frame >= flow.steps[p.step].frames.length - 1;
}

/** The image on screen has been up for its time: the next one, or the stop. */
export function tick(flow: DemoFlow, p: Player): Player {
  if (!p.playing) return p;
  if (p.frame + 1 < framesAt(flow, p).length) return { ...p, frame: p.frame + 1 };
  // The end of an option's piece, or of the flow: it stays on its last image.
  if (p.option !== null || p.step + 1 >= flow.steps.length) return { step: p.step, frame: p.frame, option: p.option, playing: false };
  const next = p.step + 1;
  if (p.until === next) return { step: next, frame: 0, option: null, playing: false };
  return { ...p, step: next, frame: 0 };
}

/** A step of the chart was clicked: its first image, and playing stops. */
export function jump(flow: DemoFlow, step: number): Player {
  return { step: Math.max(0, Math.min(step, flow.steps.length - 1)), frame: 0, option: null, playing: false };
}

/**
 * An answer under a step with a choice was clicked. Another answer plays its own piece and stops
 * at its end. The flow's own answer plays that step through to the next and stops there.
 */
export function pick(flow: DemoFlow, p: Player, step: number, option: number): Player {
  const chosen = flow.steps[step]?.options?.[option];
  if (!chosen) return p;
  if (!chosen.main) return { step, frame: 0, option, playing: true };
  return step + 1 < flow.steps.length ? { step, frame: 0, option: null, playing: true, until: step + 1 } : { step, frame: 0, option: null, playing: true };
}

/**
 * Play. From an option's piece: back to its step, and on along the flow's own way. At the end
 * of the flow: again from the start. Otherwise: on from the image on screen.
 */
export function play(flow: DemoFlow, p: Player): Player {
  if (p.option !== null) return { step: p.step, frame: 0, option: null, playing: true };
  if (atEnd(flow, p)) return started();
  return { step: p.step, frame: p.frame, option: null, playing: true };
}

/** Stop: the phone stays on the image it shows. */
export function stop(p: Player): Player {
  return { step: p.step, frame: p.frame, option: p.option, playing: false };
}
