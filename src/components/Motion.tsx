/**
 * Motion for the whole frontend, one steady rhythm:
 * - a page comes in with a short fade while its cards rise one after another and its bars grow;
 * - a message that arrives while the page is open floats in;
 * - a number that really changes counts to its new value inside a green ring.
 * Nothing moves when the system asks for reduced motion, and nothing moves on a page's first
 * paint except the page coming in: numbers show their value right away, messages already there
 * stand still.
 */
import { createElement, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";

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
  /** The ring around a changed number stays this long after the count */
  ringHold: 1200,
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
    const el = inside.current?.parentElement;
    if (!el || reducedMotion() || typeof el.animate !== "function") return;
    const screen = el.querySelector<HTMLElement>(".screen");
    if (!screen) return;
    screen.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MOTION.pageFade, easing: "ease-out" });
    const pieces = Array.from(screen.children).filter((c): c is HTMLElement => c instanceof HTMLElement);
    pieces.forEach((piece, i) => {
      piece.animate(
        [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }],
        { duration: MOTION.rise, delay: Math.min(i * MOTION.stagger, MOTION.lastStart), easing: EASE, fill: "backwards" },
      );
    });
    // Bars: Progress's day columns grow up, Today's week and day bars grow out from the left.
    screen.querySelectorAll<HTMLElement>(".day-stack").forEach((bar) => {
      bar.animate([{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { duration: MOTION.barGrow, easing: EASE });
    });
    screen.querySelectorAll<HTMLElement>(".week-bar").forEach((bar) => {
      bar.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: MOTION.barGrow, easing: EASE });
    });
    // Run once per page, on purpose: `inside` is the same element for the life of the phone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);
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

/** A count of days or trophies: whole numbers, also on the way to a new value. */
const whole = (n: number) => String(Math.round(n));

/**
 * A number on screen that counts to its new value when it changes, inside a green ring that
 * fades after. The first paint shows the value as it is. A number that changes out of sight (the
 * page scrolled away from it) keeps its old value until it comes into view, then counts, so the
 * change is seen. It draws the same element as before (`as`, `className`, the formatted number,
 * then `children`), with `num-lit` added while it changes.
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
    return () => { watch?.disconnect(); cancelAnimationFrame(frame); if (hold) clearTimeout(hold); setShown(value); setLit(false); };
    // `format` is a plain formatter; a new function each render shouldn't restart the count.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const cls = [className, lit && "num-lit"].filter(Boolean).join(" ") || undefined;
  return createElement(as, { className: cls, ref: el }, format(shown), children);
}
