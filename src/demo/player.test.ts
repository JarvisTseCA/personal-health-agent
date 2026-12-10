/**
 * Where a demo flow is on the phone, and how Play, Stop, a click on a step and a click on an
 * answer move it.
 */
import { describe, expect, it } from "vitest";
import { atEnd, frameOf, jump, pick, play, showExample, started, stop, tick, type Player } from "./player";
import type { DemoFlow, DemoFrame } from "./types";

/** An image that is only a name: the player never looks inside one. */
const image = (name: string) => ({ name, ms: 1000 }) as unknown as DemoFrame;
const named = (f: DemoFrame) => (f as unknown as { name: string }).name;

/** Three steps; the second has a choice, with a piece of two images for the other answer. */
const flow: DemoFlow = {
  id: "f", page: "today", title: "A flow", user: "alex", day: 3,
  steps: [
    { label: "one", frames: [image("1a"), image("1b")] },
    { label: "two", frames: [image("2a"), image("2b")], options: [{ label: "yes", main: true, frames: [] }, { label: "other", frames: [image("o1"), image("o2")] }] },
    { label: "three", frames: [image("3a")] },
  ],
};

/** The images shown from `p` on, while it plays, and where it stops. */
function run(p: Player): { seen: string[]; end: Player } {
  const seen = [named(frameOf(flow, p))];
  for (let i = 0; i < 20 && p.playing; i++) {
    p = tick(flow, p);
    seen.push(named(frameOf(flow, p)));
  }
  // The stop itself shows the image it stopped on once more.
  return { seen: seen.filter((name, i) => i === 0 || name !== seen[i - 1]), end: p };
}

describe("a demo flow on the phone", () => {
  it("plays from the first image to the last without stopping, also past a choice", () => {
    const { seen, end } = run(started());
    expect(seen).toEqual(["1a", "1b", "2a", "2b", "3a"]);
    expect(end).toEqual({ step: 2, frame: 0, option: null, playing: false });
    expect(atEnd(flow, end)).toBe(true);
  });

  it("stops where it is, and Play goes on from there", () => {
    const paused = stop(tick(flow, tick(flow, started())));
    expect(named(frameOf(flow, paused))).toBe("2a");
    expect(paused.playing).toBe(false);
    expect(tick(flow, paused)).toBe(paused);
    expect(run(play(flow, paused)).seen).toEqual(["2a", "2b", "3a"]);
  });

  it("shows a step that is clicked, and stops", () => {
    for (const [step, first] of [[0, "1a"], [1, "2a"], [2, "3a"]] as const) {
      const p = jump(flow, step);
      expect(named(frameOf(flow, p))).toBe(first);
      expect(p).toEqual({ step, frame: 0, option: null, playing: false });
    }
    // Play after going back to a step: along the flow's own way from there.
    expect(run(play(flow, jump(flow, 0))).seen).toEqual(["1a", "1b", "2a", "2b", "3a"]);
  });

  it("plays another answer's piece and stops at its end", () => {
    const { seen, end } = run(pick(flow, started(), 1, 1));
    expect(seen).toEqual(["o1", "o2"]);
    expect(end).toEqual({ step: 1, frame: 1, option: 1, playing: false });
    expect(atEnd(flow, end)).toBe(false);
  });

  it("goes back to the step and on along the flow's own way when Play follows another answer", () => {
    const side = run(pick(flow, jump(flow, 2), 1, 1)).end;
    const back = play(flow, side);
    expect(back).toEqual({ step: 1, frame: 0, option: null, playing: true });
    expect(run(back).seen).toEqual(["2a", "2b", "3a"]);
  });

  it("plays the flow's own answer through to the next step and stops there", () => {
    const { seen, end } = run(pick(flow, started(), 1, 0));
    expect(seen).toEqual(["2a", "2b", "3a"]);
    expect(end).toEqual({ step: 2, frame: 0, option: null, playing: false });
  });

  it("stops at the next step after the flow's own answer even when more steps follow", () => {
    const longer: DemoFlow = { ...flow, steps: [...flow.steps, { label: "four", frames: [image("4a")] }] };
    let p = pick(longer, started(), 1, 0);
    while (p.playing) p = tick(longer, p);
    expect(p).toEqual({ step: 2, frame: 0, option: null, playing: false });
    // Play then goes on to the end, with nothing left of the earlier stop.
    p = play(longer, p);
    while (p.playing) p = tick(longer, p);
    expect(named(frameOf(longer, p))).toBe("4a");
  });

  it("starts over when Play is pressed at the end", () => {
    const end = run(started()).end;
    expect(play(flow, end)).toEqual(started());
  });

  it("ignores an answer that isn't there, and keeps a clicked step inside the flow", () => {
    const p = jump(flow, 0);
    expect(pick(flow, p, 0, 0)).toBe(p);
    expect(pick(flow, p, 1, 5)).toBe(p);
    expect(jump(flow, 99).step).toBe(2);
    expect(jump(flow, -1).step).toBe(0);
  });

  it("a flow with several examples shows one at a time: picking another makes its steps the flow's own", () => {
    const urgent = [{ label: "ask one", frames: [image("u1")] }, { label: "stopped one", frames: [image("u2")] }];
    const medical = [{ label: "ask two", frames: [image("m1"), image("m2")] }, { label: "stopped two", frames: [image("m3")] }];
    const several: DemoFlow = { ...flow, steps: urgent, examples: [{ label: "Urgent", steps: urgent }, { label: "Medical advice", steps: medical }], example: 0 };
    const second = showExample(several, 1);
    expect(second.example).toBe(1);
    expect(second.steps).toBe(medical);
    expect(second.examples).toBe(several.examples);
    expect(named(frameOf(second, started()))).toBe("m1");
    // It plays through like any flow, and stops at its own end.
    let p = started();
    for (let i = 0; i < 10 && p.playing; i++) p = tick(second, p);
    expect(named(frameOf(second, p))).toBe("m3");
    expect(atEnd(second, p)).toBe(true);
    // Back to the first; an example that isn't there, or a flow without examples, changes nothing.
    expect(showExample(second, 0).steps).toBe(urgent);
    expect(showExample(several, 5)).toBe(several);
    expect(showExample(flow, 1)).toBe(flow);
  });
});
