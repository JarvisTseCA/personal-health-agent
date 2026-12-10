/**
 * Motion for the whole frontend, one steady rhythm:
 * - a page comes in with a short fade while its cards rise one after another and its bars grow;
 * - a message that arrives while the page is open floats in;
 * - a number that really changes counts to its new value on a light green background;
 * - a chart that arrives draws itself in: its line from left to right, its points and bars one
 *   after another, its number following the line.
 * Nothing moves when the system asks for reduced motion, and nothing moves on a page's first
 * paint except the page coming in: numbers show their value right away, messages already there
 * stand still.
 */
import { createElement, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useDemoFrame } from "../demo/frame";

export const MOTION = {
  /** The page's own fade */
  pageFade: 200,
  /** Each card rises this long ... */
  rise: 350,
  /** ... this much after the one above it ... */
  stagger: 50,
  /** ... and no later than this, however many cards the page has */
  lastStart: 250,
  /** Bars grow from nothing */
  barGrow: 700,
  /** A number counts to its new value */
  count: 900,
  /** The light green behind a changed number stays this long after the count */
  ringHold: 1200,
  /** A chart's line draws from left to right, and its number follows it, this long ... */
  draw: 1400,
  /** ... once the chart has floated in */
  drawAfter: 300,
  /** A chart's bars, one after another */
  barStep: 80,
  /** A table's rows, one after another */
  rowStep: 120,
} as const;

const EASE = "cubic-bezier(.2,.8,.2,1)";

export function reducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Plays the page's way in each time `page` changes (`inside` is any element drawn next to the page): the page fades in, its top-level pieces rise
 * one after another, and the bars in it grow. Only on a change of page: switching a view inside a
 * page, or anything that comes later, doesn't replay it.
 */
export function usePageEntry(page: string, inside: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const screen = inside.current?.parentElement?.querySelector<HTMLElement>(".screen");
    if (screen) playEntry(screen);
    // Run once per page, on purpose: `inside` is the same element for the life of the phone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);
}

/**
 * The way in of a page, or of one part of a page: it fades in, its top-level pieces rise one after
 * another, and the bars in it grow. `barStep` starts each of Progress's day columns that much
 * after the one before (0: all at once).
 */
export function playEntry(el: HTMLElement, { barStep = 0 }: { barStep?: number } = {}) {
  if (reducedMotion() || typeof el.animate !== "function") return;
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MOTION.pageFade, easing: "ease-out" });
  const pieces = Array.from(el.children).filter((c): c is HTMLElement => c instanceof HTMLElement);
  pieces.forEach((piece, i) => {
    piece.animate(
      [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }],
      { duration: MOTION.rise, delay: Math.min(i * MOTION.stagger, MOTION.lastStart), easing: EASE, fill: "backwards" },
    );
  });
  // Bars: Progress's day columns grow up, Today's week and day bars grow out from the left.
  el.querySelectorAll<HTMLElement>(".day-stack").forEach((bar, i) => {
    bar.animate([{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { duration: MOTION.barGrow, delay: (i % 7) * barStep, easing: EASE, fill: "backwards" });
  });
  el.querySelectorAll<HTMLElement>(".week-bar").forEach((bar) => {
    bar.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: MOTION.barGrow, easing: EASE });
  });
}

/**
 * A chart drawing itself in (Kate, 2026-12-07): once the card has floated in, its line draws from
 * left to right, the points and their values come one after another as the line reaches them,
 * bars grow one after another, and a table's rows come one after another. What draws is marked in
 * the chart's markup with data-draw: "line", "shade", "point", "bar" (with its value as
 * "bar-value", both with their place as data-i), "row". Returns how to stop it, which leaves the
 * chart as it is drawn whole.
 */
export function drawIn(root: Element): () => void {
  if (reducedMotion() || typeof (root as HTMLElement).animate !== "function") return () => {};
  const running: Animation[] = [];
  const play = (el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
    running.push((el as HTMLElement).animate(keyframes, { fill: "backwards", ...options }));
  };
  const start = MOTION.drawAfter;
  root.querySelectorAll<SVGPathElement>('[data-draw="line"]').forEach((line) => {
    // Drawn with its own length, so the line is laid down at an even pace from its first point.
    const length = typeof line.getTotalLength === "function" ? line.getTotalLength() : 0;
    if (!length) return;
    play(line, [{ strokeDasharray: `${length}`, strokeDashoffset: `${length}` }, { strokeDasharray: `${length}`, strokeDashoffset: "0" }], { duration: MOTION.draw, delay: start, easing: "ease-in-out" });
  });
  root.querySelectorAll('[data-draw="shade"]').forEach((shade) => {
    play(shade, [{ opacity: 0 }, { opacity: 1 }], { duration: MOTION.draw, delay: start, easing: "ease-in" });
  });
  const points = root.querySelectorAll('[data-draw="point"]');
  points.forEach((point, i) => {
    const at = points.length > 1 ? (i / (points.length - 1)) * MOTION.draw : 0;
    play(point, [{ opacity: 0 }, { opacity: 1 }], { duration: 250, delay: start + at, easing: "ease-out" });
  });
  // A bar and its value go by their place in the chart (data-i), as a day with nothing done has no bar.
  const place = (el: Element, i: number) => Number(el.getAttribute("data-i") ?? i);
  root.querySelectorAll<SVGGraphicsElement>('[data-draw="bar"]').forEach((bar, i) => {
    bar.style.transformBox = "fill-box";
    bar.style.transformOrigin = "50% 100%";
    play(bar, [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { duration: MOTION.barGrow, delay: start + place(bar, i) * MOTION.barStep, easing: EASE });
  });
  root.querySelectorAll('[data-draw="bar-value"]').forEach((value, i) => {
    play(value, [{ opacity: 0 }, { opacity: 1 }], { duration: 250, delay: start + place(value, i) * MOTION.barStep + MOTION.barGrow * 0.6, easing: "ease-out" });
  });
  root.querySelectorAll('[data-draw="row"]').forEach((row, i) => {
    play(row, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: start + i * MOTION.rowStep, easing: "ease-out" });
  });
  return () => running.forEach((a) => a.cancel());
}

/**
 * A number that comes in with what it counts: a chart's line drawing in, a calendar filling in.
 * "before": it shows `from`, waiting; "count": it counts from `from` to `to`, starting `delay` ms
 * after it turns to "count" (or after the first paint, if it starts there), over `ms`; anything
 * else: it shows `to`. Drawn outside a browser, or with reduced motion, it shows `to`.
 */
export function useCountIn(to: number, from: number, phase: "before" | "count" | undefined, { delay = MOTION.drawAfter, ms = MOTION.draw }: { delay?: number; ms?: number } = {}): number {
  const [shown, setShown] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (phase !== "count" || reducedMotion()) {
      setShown(null);
      return;
    }
    setShown(from);
    let frame = 0;
    const t0 = performance.now() + delay;
    const step = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - t0) / ms));
      setShown(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) frame = requestAnimationFrame(step);
      else setShown(null);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // Only the turn to "count" starts a count; the numbers belong to that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  if (typeof window === "undefined" || reducedMotion()) return to;
  if (phase === "before") return from;
  return shown ?? to;
}

/** A number on its way to `to`, with as many decimals as `to` has; `to` itself, as it is, once there. */
export function onTheWay(n: number, to: number): string | number {
  return n === to ? to : n.toFixed(Number.isInteger(to) ? 0 : 1);
}

/**
 * Which of a list's items came after the list was first drawn. Those float in (class `arrive`);
 * the ones already there when the page opened stay still.
 */
export function useArrivals(ids: readonly string[]): (id: string) => boolean {
  const first = useRef<Set<string> | null>(null);
  if (first.current === null) first.current = new Set(ids);
  return (id) => !first.current!.has(id);
}

/**
 * A demo image points at a part of the page (DemoView.focus in demo/types.ts) that `node` is not
 * in. Only a part found by a selector counts: "top" and a message's text point nowhere in particular.
 */
function outsideFocus(node: Element | null, focus: string | undefined): boolean {
  if (!node || !focus || focus === "top" || focus.startsWith("text:")) return false;
  const part = node.closest(".phone-layer")?.querySelector(focus);
  return !!part && !part.contains(node);
}

/** A count of days or trophies: whole numbers, also on the way to a new value. */
const whole = (n: number) => String(Math.round(n));

/**
 * A number on screen that counts to its new value when it changes, on a light green background
 * that fades after. The first paint shows the value as it is. A number that changes out of sight (the
 * page scrolled away from it) keeps its old value until it comes into view, then counts, so the
 * change is seen. It draws the same element as before (`as`, `className`, the formatted number,
 * then `children`), with `num-lit` added while it changes.
 *
 * In a demo flow, an image that brings one part of the page into view shows the change there
 * first: a number outside that part keeps its old value until the image is over, then counts
 * (Kate, 2026-12-07: on Progress the week's bars count, then the trophy card).
 */
export function Counted({ value, format = whole, as = "span", className, children }: {
  value: number;
  format?: (n: number) => string;
  as?: "span" | "b";
  className?: string;
  children?: ReactNode;
}) {
  const [shown, setShown] = useState(value);
  const [lit, setLit] = useState(false);
  const from = useRef(value);
  const el = useRef<HTMLElement>(null);
  const demo = useDemoFrame();

  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (start === value || format(start) === format(value)) { setShown(value); return; }
    if (reducedMotion()) { setShown(value); return; }
    let frame = 0;
    let hold: ReturnType<typeof setTimeout> | undefined;
    let watch: IntersectionObserver | undefined;
    const count = () => {
      setLit(true);
      const t0 = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / MOTION.count);
        const eased = 1 - Math.pow(1 - p, 3);
        setShown(start + (value - start) * eased);
        if (p < 1) frame = requestAnimationFrame(step);
        else hold = setTimeout(() => setLit(false), MOTION.ringHold);
      };
      frame = requestAnimationFrame(step);
    };
    const node = el.current;
    const look = () => {
      if (node && typeof IntersectionObserver !== "undefined") {
        // Counts once most of it is in view: at once if it already is.
        watch = new IntersectionObserver((seen) => {
          if (!seen.some((s) => s.isIntersecting)) return;
          watch?.disconnect();
          count();
        }, { threshold: 0.6 });
        watch.observe(node);
      } else {
        count();
      }
    };
    // In a demo, a change outside the part its image points at waits until that image is over.
    const turn = demo && outsideFocus(node, demo.view.focus) ? setTimeout(look, demo.ms) : undefined;
    if (!turn) look();
    return () => { if (turn) clearTimeout(turn); watch?.disconnect(); cancelAnimationFrame(frame); if (hold) clearTimeout(hold); setShown(value); setLit(false); };
    // `format` is a plain formatter; a new function each render shouldn't restart the count. The
    // demo's image is the one the change came in: a later image doesn't restart it either.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const cls = [className, lit && "num-lit"].filter(Boolean).join(" ") || undefined;
  return createElement(as, { className: cls, ref: el }, format(shown), children);
}
