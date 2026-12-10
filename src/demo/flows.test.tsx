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
import { arrivalsTime, beatsOf, paced, pacedTyping, RHYTHM, STEP_MS, TAP_MIN, TAP_TIME, tapTimes, typingTime } from "./rhythm";
import { buttons, framesOf, part, phone } from "./testkit";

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

  it("plays to one rhythm: a tap is the finger's glide and press, messages take their beats, a list one by one, a flash and its pause, anything else two seconds", () => {
    for (const f of built()) {
      for (const frame of framesOf(f)) {
        const { tap, point, arrive, chat, today, mark, progress, focus } = frame.view;
        const flashes = !!focus && focus !== "top" && !focus.startsWith("text:");
        const pace = frame.pace ?? 1;
        if (tap) expect(frame.ms, `${f.id}: tap ${tap}`).toBe(paced(TAP_TIME, pace, true));
        else if (point) expect(frame.ms).toBe(pacedTyping(TAP_TIME + typingTime(chat?.input ?? today?.input ?? "") + RHYTHM.typed, pace));
        else if (mark) expect(frame.ms, `${f.id}: ${mark}`).toBe(paced(f.id === "today-new-week" ? RHYTHM.markAgain : RHYTHM.mark, pace));
        else if (progress?.drawVo2 || progress?.reveal) expect(frame.ms, f.id).toBe(paced(RHYTHM.fill, pace));
        else expect(frame.ms, f.id).toBe(paced(Math.max(flashes ? RHYTHM.flash : STEP_MS, arrivalsTime(arrive ?? [])), pace));
      }
    }
  });

  it("plays quicker where a flow asks: a new week's days in 6 seconds or less", () => {
    const seconds = (frames: Array<{ ms: number }>) => frames.reduce((t, fr) => t + fr.ms, 0) / 1000;
    const week = built().find((f) => f.id === "today-new-week")!;
    expect(seconds(week.steps[2].frames)).toBeLessThanOrEqual(6);
    // The rest of the new week keeps the steady rhythm.
    for (const i of [0, 1, 3]) expect(week.steps[i].frames.every((fr) => fr.pace === undefined)).toBe(true);
    // A quicker tap can still be followed, and the finger glides and presses within it.
    for (const f of built()) {
      for (const fr of framesOf(f).filter((x) => x.view.tap)) {
        expect(fr.ms).toBeGreaterThanOrEqual(TAP_MIN);
        const { move, press } = tapTimes(fr.ms);
        expect(move + press).toBeCloseTo(Math.min(fr.ms, TAP_TIME));
      }
    }
  });

  it("plays an image's messages one beat after another, all in before the image moves on", () => {
    for (const f of built()) {
      for (const frame of framesOf(f)) {
        const beats = beatsOf(frame.view.arrive ?? [], frame.ms);
        for (const b of beats) expect(b.showAt + RHYTHM.float + RHYTHM.hold).toBeLessThanOrEqual(frame.ms + 1e-9);
        // In order: each message after the one before, the app's after its dots.
        beats.forEach((b, i) => {
          if (b.dotsAt !== null) expect(b.dotsAt).toBeLessThan(b.showAt);
          if (i) expect(b.showAt).toBeGreaterThan(beats[i - 1].showAt);
        });
      }
    }
  });

  it("plays in the messages that come in an image, in their order on screen, each once", () => {
    for (const f of built()) {
      const playedIn = new Set<string>();
      for (const frame of f.steps.flatMap((s) => s.frames)) {
        const ids = frame.screen === "today" ? frame.state.today.entries.map((e) => e.id) : ["greeting", ...frame.state.chat.map((m) => m.id)];
        const come = (frame.view.arrive ?? []).map((a) => a.id);
        const at = come.map((id) => ids.indexOf(id));
        expect(at.every((i) => i >= 0), f.id).toBe(true);
        expect([...at].sort((a, b) => a - b), f.id).toEqual(at);
        for (const id of come) {
          expect(playedIn.has(id), `${f.id}: ${id} again`).toBe(false);
          playedIn.add(id);
        }
      }
    }
  });

  it("taps only buttons that are on the page, and brings into view only what is there", () => {
    for (const f of built()) {
      for (const frame of framesOf(f)) {
        const { tap, within, focus, mark } = frame.view;
        if (!tap && !focus && !mark) continue;
        const html = phone(frame);
        if (tap) expect(buttons(within ? part(html, within) ?? "" : html), `${f.id}: "${tap}"${within ? ` in ${within}` : ""}`).toContain(tap);
        if (mark) expect(part(html, mark), `${f.id}: ${mark}`).toBeDefined();
        if (focus?.startsWith("text:")) expect(html, `${f.id}: ${focus}`).toContain(focus.slice(5));
        else if (focus && focus !== "top") expect(html, `${f.id}: ${focus}`).toMatch(new RegExp(`class="[^"]*\\b${focus.replace(/^\./, "")}\\b`));
      }
    }
  });

  it("has a choice with a piece to play for every answer but the flow's own, which comes first when the step lists it", () => {
    for (const f of built()) {
      for (const step of f.steps) {
        if (!step.options) continue;
        const own = step.options.filter((o) => o.main);
        const others = step.options.filter((o) => !o.main);
        // A step lists the flow's own answer only if it had one to list before; at most four buttons.
        expect(own.length).toBeLessThanOrEqual(1);
        expect(step.options.length).toBeLessThanOrEqual(4);
        if (own.length) {
          expect(step.options.length).toBeGreaterThanOrEqual(2);
          expect(step.options.map((o) => !!o.main)).toEqual([true, ...others.map(() => false)]);
          expect(step.options[0].frames).toEqual([]);
          // The flow's own answer is what the step's last image taps.
          expect(step.frames.at(-1)?.view.tap).toBe(step.options[0].label);
        }
        for (const other of others) expect(other.frames.length).toBeGreaterThanOrEqual(2);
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
