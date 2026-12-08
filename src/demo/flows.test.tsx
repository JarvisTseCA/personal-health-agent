/**
 * What holds for every demo flow: it is made from the app's own steps without asking anyone,
 * comes out the same every time, and every image can be drawn by the app's own screens.
 *
 * These tests draw a page to text. What a screen does once it is on the page (its effects), and
 * what the phone does with an image there (demo/DemoLayer.tsx: taps ignored, the tapped button
 * marked, the page moved), needs a browser and is checked there by hand.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { numbersLike } from "../services/numbers.testkit";
import { showNumbers } from "../services/numbers";
import { initialState, StoreProvider, useStore } from "../state/store";
import { DemoFrameContext } from "./frame";
import { FLOWS, flowsFor } from "./flows";
import { buildFlow } from "./reel";
import { buttons, framesOf, phone } from "./testkit";

afterEach(() => {
  vi.unstubAllGlobals();
  showNumbers(null, null);
});

const built = () => FLOWS.map(buildFlow);

describe("every demo flow", () => {
  it("has an id of its own, a title, and at least two steps, each with an image", () => {
    expect(new Set(FLOWS.map((f) => f.id)).size).toBe(FLOWS.length);
    for (const f of built()) {
      expect(f.title).not.toBe("");
      expect(f.steps.length).toBeGreaterThanOrEqual(2);
      for (const step of f.steps) {
        expect(step.label).not.toBe("");
        expect(step.frames.length).toBeGreaterThanOrEqual(1);
      }
      expect(flowsFor(f.page).map((x) => x.id)).toContain(f.id);
    }
  });

  it("comes out the same every time it is made", () => {
    expect(built()).toEqual(built());
  });

  it("sends no request while it is made and while its images are drawn", () => {
    const asked = vi.fn(() => { throw new Error("A demo flow asked the network for something."); });
    vi.stubGlobal("fetch", asked);
    for (const f of built()) for (const frame of framesOf(f)) expect(phone(frame)).toContain("<");
    expect(asked).not.toHaveBeenCalled();
  });

  it("is the same when the app runs with the backend and holds its numbers", () => {
    const without = built();
    // The numbers of the user on screen, as the backend would send them, with a trophy that no demo user has yet.
    const user = initialState("jordan");
    const numbers = numbersLike(user, "2026-11-29");
    showNumbers(user, { ...numbers, trophy: true, trophies: 99, day: { ...numbers.day, done_met_hours: 50 } });
    expect(built()).toEqual(without);
  });

  it("shows states of its own, marked as a demo's, with suggestions from the app's own list", () => {
    for (const f of built()) {
      for (const { state } of framesOf(f)) {
        expect(state.demo).toBe(true);
        expect(state.suggestSource).toBe("library");
        // Never a pick the backend made, and never one being waited for.
        expect(state.today.current?.source ?? "rules").toBe("rules");
        expect(state.today.current?.pending ?? false).toBe(false);
      }
    }
  });

  it("gives every image about two seconds, and a tap a short moment taken from the image before it", () => {
    for (const f of built()) {
      for (const step of f.steps) {
        const total = step.frames.reduce((sum, frame) => sum + frame.ms, 0);
        expect(total % 2000).toBe(0);
        expect(total).toBeGreaterThanOrEqual(2000);
      }
      // An answer's piece too: no image shorter than a tap, none longer than a step.
      for (const frame of framesOf(f)) {
        expect(frame.ms).toBeGreaterThanOrEqual(600);
        expect(frame.ms).toBeLessThanOrEqual(2000);
      }
    }
  });

  it("taps only buttons that are on the page, and brings into view only what is there", () => {
    for (const f of built()) {
      for (const frame of framesOf(f)) {
        const { tap, focus } = frame.view;
        if (!tap && !focus) continue;
        const html = phone(frame);
        if (tap) expect(buttons(html), `${f.id}: "${tap}"`).toContain(tap);
        if (focus?.startsWith("text:")) expect(html, `${f.id}: ${focus}`).toContain(focus.slice(5));
        else if (focus && focus !== "top") expect(html, `${f.id}: ${focus}`).toMatch(new RegExp(`class="[^"]*\\b${focus.replace(/^\./, "")}\\b`));
      }
    }
  });

  it("has a choice with the flow's own answer first, and a piece to play for every other answer", () => {
    for (const f of built()) {
      for (const step of f.steps) {
        if (!step.options) continue;
        expect(step.options.length).toBeGreaterThanOrEqual(2);
        expect(step.options.map((o) => !!o.main)).toEqual([true, ...step.options.slice(1).map(() => false)]);
        expect(step.options[0].frames).toEqual([]);
        for (const other of step.options.slice(1)) expect(other.frames.length).toBeGreaterThanOrEqual(2);
        // The flow's own answer is what the step's last image taps.
        expect(step.frames.at(-1)?.view.tap).toBe(step.options[0].label);
      }
    }
  });
});

describe("the app's screens inside a demo flow", () => {
  it("get the image's state, with numbers worked out in the app, and no way to reach the user's own", () => {
    const [frame] = buildFlow(FLOWS[0]).steps[0].frames;
    let own: ReturnType<typeof useStore> | undefined;
    let seen: ReturnType<typeof useStore> | undefined;
    const Outside = () => {
      own = useStore();
      return null;
    };
    const Inside = () => {
      seen = useStore();
      return null;
    };
    renderToStaticMarkup(
      <StoreProvider>
        <Outside />
        <DemoFrameContext.Provider value={frame}><Inside /></DemoFrameContext.Provider>
      </StoreProvider>,
    );
    expect(seen?.state).toBe(frame.state);
    expect(seen?.ctx.state).toBe(frame.state);
    // Not the store's Memory, and not the store's way of changing things: a tap in a demo goes nowhere.
    expect(seen?.session).toBeNull();
    expect(own?.dispatch).toBeTypeOf("function");
    expect(seen?.dispatch).not.toBe(own?.dispatch);
    expect(seen?.dispatch({ type: "reset" })).toBeUndefined();
    expect(own?.state.demo).toBeUndefined();
  });

  it("get the user's own state outside a demo", () => {
    let seen: ReturnType<typeof useStore> | undefined;
    const Probe = () => {
      seen = useStore();
      return null;
    };
    renderToStaticMarkup(<StoreProvider><Probe /></StoreProvider>);
    expect(seen?.state.demo).toBeUndefined();
    expect(seen?.state.personaId).toBe("fresh");
  });
});
