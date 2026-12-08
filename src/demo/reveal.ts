/**
 * The messages of a demo image play in one by one, to the flow's rhythm (demo/rhythm.ts): the
 * app's typing dots for a second, then its message floats in; an answer floats in at once; and a
 * pause after each. What comes after the messages (a row of choices, the message box's options)
 * waits until the last one is in.
 *
 * The beats fit in the image's own time: with less time they all come faster (demo/rhythm.ts).
 *
 * Only in a demo. In real use messages come when they come, and the dots show only while the
 * app really waits for a reply.
 */
import { useContext, useLayoutEffect, useState } from "react";
import { reducedMotion } from "../components/Motion";
import { DemoFrameContext } from "./frame";
import { beatsOf, lettersOf, RHYTHM } from "./rhythm";
import type { DemoFrame } from "./types";

export interface Reveal {
  /** Messages that come in this image (they float in when drawn) */
  coming: ReadonlySet<string>;
  /** Of those, the ones still to come: not drawn yet */
  hidden: ReadonlySet<string>;
  /** The app's typing dots are showing, after the messages drawn so far */
  dots: boolean;
  /** Some of this image's messages are still to come: what follows them waits */
  busy: boolean;
  /** This image has messages that come in it (they, and what follows them, float in) */
  arriving: boolean;
  /** A message, or the dots, just came in: the page keeps the latest in view. Changes with each beat. */
  beat: number;
}

const NOTHING: Reveal = { coming: new Set(), hidden: new Set(), dots: false, busy: false, arriving: false, beat: 0 };

export function useDemoReveal(): Reveal {
  const frame = useContext(DemoFrameContext);
  const arrive = frame?.view.arrive;
  const [at, setAt] = useState<{ frame: DemoFrame | null; shown: number; dots: boolean; beat: number }>({ frame: null, shown: 0, dots: false, beat: 0 });

  useLayoutEffect(() => {
    if (!frame || !arrive?.length || reducedMotion()) return;
    setAt({ frame, shown: 0, dots: false, beat: 0 });
    let beat = 0;
    const timers = beatsOf(arrive, frame.ms).flatMap(({ dotsAt, showAt }, k) => [
      ...(dotsAt === null ? [] : [setTimeout(() => setAt({ frame, shown: k, dots: true, beat: ++beat }), dotsAt)]),
      setTimeout(() => setAt({ frame, shown: k + 1, dots: false, beat: ++beat }), showAt),
    ]);
    return () => timers.forEach(clearTimeout);
  }, [frame, arrive]);

  // Drawn outside a browser (the tests), an image shows as it ends, with everything in.
  if (!frame || !arrive?.length || typeof window === "undefined" || reducedMotion()) return NOTHING;
  // Before the first beat of a new image, none of its messages is drawn yet.
  const now = at.frame === frame ? at : { shown: 0, dots: false, beat: 0 };
  return {
    coming: new Set(arrive.map((a) => a.id)),
    hidden: new Set(arrive.slice(now.shown).map((a) => a.id)),
    dots: now.dots,
    busy: now.shown < arrive.length,
    arriving: true,
    beat: now.beat,
  };
}

/**
 * A question typed into a demo's message box, letter by letter (demo/rhythm.ts), after `wait` ms
 * (the finger pressing the box first), with every letter in by `by` ms. Returns what is typed so far, and whether typing is under
 * way or done (the box looks focused then, until it is sent). The same text again, in the next
 * image, stays as it is.
 */
export function useTypedOut(text: string | undefined, wait: number, by: number): { typed: string; typing: boolean } {
  /** `n` letters typed; -1 while the finger is still on its way to the box */
  const [at, setAt] = useState<{ text: string | undefined; n: number }>({ text: undefined, n: -1 });

  useLayoutEffect(() => {
    if (!text || reducedMotion()) return;
    setAt({ text, n: -1 });
    const timers: ReturnType<typeof setTimeout>[] = [setTimeout(() => setAt({ text, n: 0 }), wait)];
    lettersOf(text, by - wait - RHYTHM.typed).forEach((t, i) => {
      timers.push(setTimeout(() => setAt({ text, n: i + 1 }), wait + t));
    });
    return () => timers.forEach(clearTimeout);
    // Only a new text starts the typing over: `wait` and `by` belong to the image it came in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  if (!text) return { typed: "", typing: false };
  if (typeof window === "undefined" || reducedMotion()) return { typed: text, typing: false };
  const n = at.text === text ? at.n : -1;
  return { typed: [...text].slice(0, Math.max(0, n)).join(""), typing: n >= 0 };
}
