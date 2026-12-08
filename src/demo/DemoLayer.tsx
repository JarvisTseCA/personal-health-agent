/**
 * The phone while a demo flow is on it: the flow's image, drawn by the app's own screens, to
 * look at only. Taps, typing and the keyboard do nothing here, and the Tab key passes the phone
 * by; scrolling still works.
 *
 * Two things an image can ask for are done here, once the screens have drawn it: a button
 * tapped by the demo's finger (demo/DemoFinger.tsx), and a part of the page brought into view,
 * with a light green background that flashes twice when it is a part of the page (DemoView in demo/types.ts).
 */
import { useEffect, useLayoutEffect, useRef, type ReactNode, type SyntheticEvent } from "react";
import { DemoFinger } from "./DemoFinger";
import { DemoFrameContext } from "./frame";
import type { DemoFrame } from "./types";

/** The button an image shows as tapped: the last one on the page with that text or that accessible name. */
function buttonNamed(root: HTMLElement, name: string): HTMLElement | undefined {
  return Array.from(root.querySelectorAll<HTMLElement>("button")).reverse()
    .find((b) => b.textContent?.trim() === name || b.getAttribute("aria-label") === name);
}

/** What an image wants in view: the last message with a text in it, or what a selector finds. */
function inFocus(root: HTMLElement, focus: string): Element | null | undefined {
  if (!focus.startsWith("text:")) return root.querySelector(focus);
  const text = focus.slice("text:".length);
  return Array.from(root.querySelectorAll(".msg, .trophy-moment")).reverse().find((el) => el.textContent?.includes(text));
}

const ignore = (e: SyntheticEvent) => {
  e.preventDefault();
  e.stopPropagation();
};

/** What a visitor could otherwise use, or reach with the Tab key. */
const CONTROLS = "button, input, textarea, select, a[href], summary";

/** Moves the page inside the phone, never the website around it, so that `target` is in the middle of it. */
function bringIntoView(page: Element, target: Element) {
  const from = page.getBoundingClientRect();
  const at = target.getBoundingClientRect();
  page.scrollBy({ top: at.top - from.top - Math.max(0, (from.height - at.height) / 2), behavior: "smooth" });
}

export function DemoLayer({ frame, children }: { frame: DemoFrame; children: ReactNode }) {
  const layer = useRef<HTMLDivElement>(null);
  const { tap, point, focus } = frame.view;

  /** What the finger taps in this image: a button by its name, or what `point` finds. */
  const target = () => {
    const root = layer.current;
    if (!root) return null;
    if (tap) return buttonNamed(root, tap) ?? null;
    if (point) return root.querySelector<HTMLElement>(point);
    return null;
  };
  /** At the press, the button gives a little and keeps an outline while the image lasts. */
  const pressed = (el: HTMLElement) => {
    if (!el.matches("button")) return () => {};
    el.classList.add("demo-tap");
    return () => el.classList.remove("demo-tap");
  };

  // A part of the page brought into view flashes a light green background, twice, then fades.
  useLayoutEffect(() => {
    const root = layer.current;
    if (!root || !focus || focus === "top" || focus.startsWith("text:")) return;
    const el = root.querySelector(focus);
    if (!el) return;
    const square = getComputedStyle(el).borderTopLeftRadius === "0px";
    el.classList.add("demo-focus");
    if (square) el.classList.add("demo-focus-round");
    return () => el.classList.remove("demo-focus", "demo-focus-round");
  }, [frame, focus]);

  // Nothing in the image can be used, so the Tab key doesn't stop on it and it isn't announced as usable.
  useLayoutEffect(() => {
    layer.current?.querySelectorAll<HTMLElement>(`${CONTROLS}, [tabindex]`).forEach((el) => {
      el.tabIndex = -1;
      if (el.matches(CONTROLS)) el.setAttribute("aria-disabled", "true");
    });
  }, [frame]);

  // After the screen's own scrolling (Today and Chat go to their latest message), so this one has the last word.
  useEffect(() => {
    const root = layer.current;
    if (!root) return;
    const page = root.querySelector(".screen");
    if (focus === "top") {
      page?.scrollTo({ top: 0, behavior: "smooth" });
    } else if (focus) {
      const target = inFocus(root, focus);
      const within = target?.closest(".screen");
      if (target && within) bringIntoView(within, target);
    } else if (frame.screen === "today") {
      // Today keeps its latest message in view by itself, but only when a message comes. An image
      // that asks for nothing, after one of the same conversation that moved the page, goes back there.
      page?.scrollTo({ top: page.scrollHeight, behavior: "smooth" });
    }
    // A button shown as tapped is never left out of view.
    const button = tap ? buttonNamed(root, tap) : undefined;
    const around = button?.closest(".screen");
    if (!button || !around) return;
    const from = around.getBoundingClientRect();
    const at = button.getBoundingClientRect();
    if (at.top < from.top || at.bottom > from.bottom) bringIntoView(around, button);
  }, [frame, focus, tap]);

  return (
    <DemoFrameContext.Provider value={frame}>
      <div
        ref={layer}
        className="phone-layer is-demo"
        role="group"
        aria-label="Demo: for viewing only"
        onClickCapture={ignore}
        onMouseDownCapture={ignore}
        onKeyDownCapture={ignore}
        onSubmitCapture={ignore}
        onFocusCapture={(e) => (e.target as HTMLElement).blur()}
      >
        {children}
        <DemoFinger layer={layer} target={target} frameKey={frame} pressed={pressed} />
      </div>
    </DemoFrameContext.Provider>
  );
}
