/**
 * The agent's opening lines (lib/greetings.ts): the user's name in a line, a line without a
 * name, and how one of ten is picked.
 */
import { describe, expect, it } from "vitest";
import { addressed, CHAT_GREETINGS, DAY_OFF_OPENER, pickIndex, TODAY_OPENERS, TROPHY_OPENER } from "./greetings";

describe("the lines", () => {
  it("are ten for Today and ten for Chat, each with a place for the name", () => {
    expect(TODAY_OPENERS).toHaveLength(10);
    expect(CHAT_GREETINGS).toHaveLength(10);
    for (const line of [...TODAY_OPENERS, ...CHAT_GREETINGS, TROPHY_OPENER, DAY_OFF_OPENER]) expect(line).toContain("{name}");
  });

  it("don't mention the clinician, the week's numbers or VO2 max", () => {
    for (const line of [...TODAY_OPENERS, ...CHAT_GREETINGS]) expect(line).not.toMatch(/clinician|doctor|MET|VO2|\d/i);
  });
});

describe("a line with the user's name", () => {
  it("puts the name where it goes", () => {
    expect(addressed("Ready to move today, {name}?", "Alex")).toBe("Ready to move today, Alex?");
    expect(addressed("Hey {name}, how's your day going?", "Kate")).toBe("Hey Kate, how's your day going?");
    expect(addressed("Hey {name}! Where should we start?", "Kate")).toBe("Hey Kate! Where should we start?");
    expect(addressed(TROPHY_OPENER, "Alex")).toBe("You've earned this week's trophy, Alex, so anything today is a bonus.");
    expect(addressed(DAY_OFF_OPENER, "Alex")).toBe("Today is a day off, Alex. Rest up; see you tomorrow.");
  });

  it("keeps a name as it was typed, whatever is in it", () => {
    expect(addressed("Ready when you are, {name}.", "  Mary   Ann ")).toBe("Ready when you are, Mary Ann.");
    expect(addressed("Ready when you are, {name}.", "$& $1")).toBe("Ready when you are, $& $1.");
  });
});

describe("a line for a user who gave no name", () => {
  it("leaves the name out, with the comma before it", () => {
    expect(addressed("Ready to move today, {name}?", "")).toBe("Ready to move today?");
    expect(addressed("Let's get moving, {name}. What are we doing?", undefined)).toBe("Let's get moving. What are we doing?");
    expect(addressed("Hey {name}, how's your day going?", "")).toBe("Hey, how's your day going?");
    expect(addressed("Hey {name}! Where should we start?", "  ")).toBe("Hey! Where should we start?");
    expect(addressed("Ready when you are, {name}.", "")).toBe("Ready when you are.");
    expect(addressed(TROPHY_OPENER, "")).toBe("You've earned this week's trophy, so anything today is a bonus.");
    expect(addressed(DAY_OFF_OPENER, "")).toBe("Today is a day off. Rest up; see you tomorrow.");
  });

  it("leaves no line with a gap, a stray comma or the marker in it", () => {
    for (const line of [...TODAY_OPENERS, ...CHAT_GREETINGS, TROPHY_OPENER, DAY_OFF_OPENER]) {
      const said = addressed(line, "");
      expect(said).not.toMatch(/\{name\}|  | [,.?!]|,[.?!]/);
    }
  });
});

describe("picking one of the lines", () => {
  it("covers all of them as chance goes from 0 up to 1", () => {
    const picked = new Set(Array.from({ length: 100 }, (_, i) => pickIndex(10, i / 100)));
    expect([...picked].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(pickIndex(10, 0)).toBe(0);
    expect(pickIndex(10, 0.999999)).toBe(9);
  });

  it("never picks the one said last time", () => {
    for (let last = 0; last < 10; last++) {
      for (let i = 0; i < 100; i++) expect(pickIndex(10, i / 100, (x) => x === last)).not.toBe(last);
    }
  });

  it("still picks one when every line is ruled out", () => {
    expect(pickIndex(3, 0.5, () => true)).toBe(1);
  });
});
