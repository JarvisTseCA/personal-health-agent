/**
 * The finger of a demo flow: a thick orange line hand (Tabler's hand-finger, MIT) with a white
 * outline, its fingertip on what it taps (Kate, 2026-12-07). In an image that taps, it glides to the
 * button (0.8 s, slowing as it gets close), then presses: finger and button give a little, the
 * finger toward its own fingertip so the tip stays on the button (2026-12-08: it used to jump up
 * toward the top of the phone), and an orange ripple spreads from the fingertip. In an image that taps nothing it fades where it is,
 * and after pressing a box to type in it fades too, so the typing can be read.
 *
 * Under reduced motion it stands on the button at once, with no glide and no ripple.
 */
import { useLayoutEffect, useRef } from "react";
import { reducedMotion } from "../components/Motion";
import { RHYTHM, tapTimes } from "./rhythm";

/** The hand drawn at this size; the fingertip is this far from its top left corner. */
const SIZE = 44;
const TIP = { x: (9.5 / 24) * SIZE, y: (3.2 / 24) * SIZE };

const HAND = [
  "M8 13v-8.5a1.5 1.5 0 0 1 3 0v7.5",
  "M11 11.5v-2a1.5 1.5 0 1 1 3 0v2.5",
  "M14 10.5a1.5 1.5 0 0 1 3 0v1.5",
  "M17 11.5a1.5 1.5 0 0 1 3 0v4.5a6 6 0 0 1 -6 6h-2h.208a6 6 0 0 1 -5.012 -2.7a69.74 69.74 0 0 1 -.196 -.3c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.5 1.5 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.28 .28l1.47 1.47",
];

const ease = (p: number) => 1 - Math.pow(1 - p, 3);

/**
 * `target` finds what this image taps, inside `layer`; null when it taps nothing. `pressed` is
 * called at the moment of the press, and returns how to undo what it did.
 */
export function DemoFinger({ layer, target, frameKey, ms, pressed }: {
  layer: React.RefObject<HTMLDivElement | null>;
  target: () => HTMLElement | null;
  frameKey: unknown;
  /** How long the image takes: in a quicker flow the glide and press are quicker too (demo/rhythm.ts) */
  ms: number;
  pressed: (el: HTMLElement) => () => void;
}) {
  const hand = useRef<HTMLDivElement>(null);
  const drawing = useRef<SVGSVGElement>(null);
  const ripple = useRef<HTMLSpanElement>(null);
  /** Where the fingertip is, in the layer's own coordinates; null before the first tap of a flow */
  const at = useRef<{ x: number; y: number } | null>(null);

  useLayoutEffect(() => {
    const root = layer.current;
    const finger = hand.current;
    if (!root || !finger) return;
    const el = target();
    if (!el) {
      finger.style.opacity = "0";
      return;
    }

    /** The middle of the button, where the fingertip goes, in the layer's coordinates; it follows the page as it scrolls. */
    const aim = () => {
      const box = root.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const inputLike = el.matches("input, textarea");
      return { x: r.left - box.left + (inputLike ? Math.min(r.width * 0.3, 90) : r.width / 2), y: r.top - box.top + r.height / 2 };
    };
    const place = (p: { x: number; y: number }) => {
      finger.style.transform = `translate(${p.x - TIP.x}px, ${p.y - TIP.y}px)`;
      at.current = p;
    };

    const { move, press: pressTime } = tapTimes(ms);
    let frame = 0;
    let undo: (() => void) | undefined;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const press = () => {
      undo = pressed(el);
      // A box to type in: once pressed, the finger steps aside so the letters can be read.
      if (el.matches("input, textarea")) timers.push(setTimeout(() => { finger.style.opacity = "0"; }, pressTime));
      if (reducedMotion()) return;
      // The drawing gives, not the box that carries it across the phone: scaling that box would scale
      // its way across too, and the finger would jump toward the phone's top left corner.
      drawing.current?.animate([{ transform: "scale(1)" }, { transform: "scale(.86)" }, { transform: "scale(1)" }], { duration: pressTime, easing: "ease-out" });
      const dot = ripple.current;
      const p = at.current;
      if (dot && p) {
        dot.style.left = `${p.x}px`;
        dot.style.top = `${p.y}px`;
        dot.animate([{ transform: "translate(-50%, -50%) scale(.2)", opacity: 0.55 }, { transform: "translate(-50%, -50%) scale(2.4)", opacity: 0 }], { duration: 550 * (pressTime / RHYTHM.press), easing: "ease-out" });
      }
    };

    finger.style.opacity = "1";
    if (reducedMotion()) {
      place(aim());
      press();
      return () => undo?.();
    }

    // From where it was, or from below the phone on its first tap.
    const box = root.getBoundingClientRect();
    const from = at.current ?? { x: box.width * 0.72, y: box.height + 30 };
    const t0 = performance.now();
    const glide = (now: number) => {
      const p = Math.min(1, (now - t0) / move);
      const to = aim();
      const k = ease(p);
      place({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
      if (p < 1) frame = requestAnimationFrame(glide);
    };
    frame = requestAnimationFrame(glide);
    timers.push(setTimeout(press, move));
    return () => {
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
      undo?.();
    };
    // A new image, and only that, moves the finger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frameKey]);

  return (
    <>
      <span ref={ripple} className="demo-ripple" aria-hidden="true" />
      <div ref={hand} className="demo-finger" aria-hidden="true" style={{ opacity: 0 }}>
        <svg ref={drawing} viewBox="0 0 24 24" width={SIZE} height={SIZE} fill="none" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block", transformOrigin: `${TIP.x}px ${TIP.y}px` }}>
          {HAND.map((d) => <path key={`o${d}`} d={d} stroke="#fff" strokeWidth={4.6} />)}
          {HAND.map((d) => <path key={d} d={d} stroke="var(--flame)" strokeWidth={2.4} />)}
        </svg>
      </div>
    </>
  );
}
