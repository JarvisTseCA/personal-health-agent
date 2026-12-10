/**
 * The one steady rhythm of every demo flow (Kate, 2026-12-07): each of the app's messages is
 * typed for about a second and floats in; each answer floats in; every beat is followed by a
 * pause; the finger glides to what it taps, then presses; a question is typed letter by letter.
 *
 * An image stays as long as its beats take, and two seconds when nothing comes in it; a tap is
 * the finger's glide and press; going through a list one by one, each one a second and a half; a
 * part of the page filling in, long enough for it and a pause. (On 2026-12-08 a fixed two
 * seconds a step was tried and dropped: it squeezed the rhythm.) The flow's images take their
 * times from here (demo/reel.ts), and the screens play to the same clock (demo/reveal.ts,
 * demo/DemoFinger.tsx). Should an image ever be shorter than its beats, they play faster in the
 * same proportions.
 */
export const STEP_MS = 2000;

export const RHYTHM = {
  /** The app's typing dots before each of its messages */
  typing: 1000,
  /** A message, an answer or a row of choices floats in */
  float: 300,
  /** The pause after each beat */
  pause: 1200,
  /** The finger glides to what it taps ... */
  move: 800,
  /** ... and presses it */
  press: 400,
  /** A number counts to its new value (components/Motion.tsx) */
  count: 900,
  /** One letter of a typed question, and a space, a little slower */
  letter: 50,
  space: 90,
  /** After the last letter, before the finger moves to Send */
  typed: 500,
  /** The last message of an image is in at least this long before the image moves on */
  hold: 300,
  /**
   * A list gone through one by one (the days of the week): the page moves to the next one and it
   * stays marked about a second (Kate, 2026-12-07)
   */
  mark: 1500,
  /** A day of the week kept marked when a week is set again at its start (Kate, 2026-12-08); that step also plays quicker (flows/today.ts) */
  markAgain: 1000,
  /**
   * A part of the page filling in, in a flow that only shows (the VO2 max line drawing, a month's
   * calendar): about a second and a half for it, and the pause after
   */
  fill: 3200,
  /**
   * A part of the page the image points at flashes twice (a moment's wait, then 1.6 s), and the
   * pause after (styles.css, .demo-focus)
   */
  flash: 3100,
} as const;

/** A tap: the finger's glide and its press. */
export const TAP_TIME = RHYTHM.move + RHYTHM.press;

/**
 * A flow, or part of one, can play quicker than the steady rhythm (Jarvis, 2026-12-09: the first
 * visit in about 15 seconds, a new week's days in 6 or less). Its pace is the share of the usual
 * time each image takes: 0.5 is twice as fast. Messages, the finger and everything else in an
 * image play faster in the same proportions; a tap never takes less than TAP_MIN, so the finger
 * can still be followed.
 */
export const TAP_MIN = 750;

/** How long an image that takes `ms` at the steady rhythm takes at `pace`. */
export function paced(ms: number, pace: number, tap = false): number {
  if (pace === 1) return ms;
  const t = Math.round(ms * pace);
  return tap ? Math.max(TAP_MIN, Math.min(ms, t)) : t;
}

/** A typed question never goes more than twice as fast as usual, so its words can still be read as they come. */
export const TYPING_MIN_PACE = 0.5;

/**
 * How long an image that types a question takes at `pace`, when it takes `ms` at the steady rhythm:
 * the finger's glide and press, and the moment after the last letter, as usual; the letters quicker,
 * at most twice as fast (Jarvis, 2026-12-10).
 */
export function pacedTyping(ms: number, pace: number): number {
  if (pace === 1) return ms;
  const letters = ms - TAP_TIME - RHYTHM.typed;
  return TAP_TIME + RHYTHM.typed + Math.round(letters * Math.max(pace, TYPING_MIN_PACE));
}

/** The finger's glide and press in a tap that takes `ms`: as usual, or quicker in the same proportions. */
export function tapTimes(ms: number): { move: number; press: number } {
  const k = Math.min(1, ms / TAP_TIME);
  return { move: RHYTHM.move * k, press: RHYTHM.press * k };
}

/** Who a message that arrives is from: only the app types before it speaks. */
export type Arrival = { id: string; role: "agent" | "user" };

export interface Beat {
  /** When the typing dots show; null for an answer, which has none */
  dotsAt: number | null;
  /** When the message floats in */
  showAt: number;
}

/**
 * When each message that comes in an image shows, from the moment the image comes up, each one
 * beat after the one before; all in `hold` before the image's `ms` are over.
 */
export function beatsOf(arrivals: readonly Arrival[], ms: number): Beat[] {
  let t = 0;
  const beats = arrivals.map(({ role }) => {
    const dotsAt = role === "agent" ? t : null;
    const showAt = role === "agent" ? t + RHYTHM.typing : t;
    t = showAt + RHYTHM.float + RHYTHM.pause;
    return { dotsAt, showAt };
  });
  const last = beats.at(-1)?.showAt ?? 0;
  const room = Math.max(0, ms - RHYTHM.hold - RHYTHM.float);
  if (last <= room) return beats;
  const k = room / last;
  return beats.map(({ dotsAt, showAt }) => ({ dotsAt: dotsAt === null ? null : dotsAt * k, showAt: showAt * k }));
}

/** How long the messages that come in an image take, with the pause after the last one. */
export function arrivalsTime(arrivals: readonly Arrival[]): number {
  const beats = beatsOf(arrivals, Infinity);
  const last = beats.at(-1);
  return last ? last.showAt + RHYTHM.float + RHYTHM.pause : 0;
}

/** How long a question takes to type, letter by letter. */
export function typingTime(text: string): number {
  return lettersOf(text, Infinity).at(-1) ?? 0;
}

/** When each letter of a typed question is in, from the moment typing starts, all within `room` ms. */
export function lettersOf(text: string, room: number): number[] {
  let t = 0;
  const at = [...text].map((ch) => (t += ch === " " ? RHYTHM.space : RHYTHM.letter));
  const total = at.at(-1) ?? 0;
  if (total <= room || total === 0) return at;
  const k = Math.max(0, room) / total;
  return at.map((x) => x * k);
}
