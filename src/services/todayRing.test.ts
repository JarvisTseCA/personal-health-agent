/** The ring around the Today icon is always there once onboarded, on every persona and day. */
import { describe, expect, it } from "vitest";
import { fmt, type Session } from "../lib/met";
import { PERSONAS } from "../data/mockFitbit";
import { initialState, personaProfile, reducer } from "../state/store";
import type { AppState } from "../state/types";
import { todayRing, todayRingLabel } from "./context";

function persona(id: string, day: number): AppState {
  const s = initialState(id);
  return reducer({ ...s, onboarded: true, profile: personaProfile(s) }, { type: "setToday", index: day });
}

const ids = PERSONAS.map((p) => p.id);

describe("Today ring", () => {
  it("is shown for every persona on every day of the week", () => {
    for (const id of ids) {
      for (let d = 0; d < 7; d++) expect(todayRing(persona(id, d)), `${id}, day ${d}`).not.toBeNull();
    }
  });

  it("isn't shown before onboarding", () => {
    expect(todayRing(initialState("maya"))).toBeNull();
  });

  it("on a day off with nothing done: the faint track alone", () => {
    const s = persona("maya", 0); // Maya's Sunday is a day off
    expect(s.plan[0]).toBe("off");
    const ring = todayRing(s)!;
    expect(ring).toMatchObject({ share: 0, complete: false, rest: "off" });
    expect(todayRingLabel(ring, fmt)).toBe(", day off");
  });

  it("on a day off with a workout done anyway: closed with a check", () => {
    const s = persona("maya", 0);
    const week = persona("maya", 6).sessions;
    expect(week.length).toBeGreaterThan(0);
    const extra: Session = { ...week[0], id: "extra", dayIndex: 0 };
    const ring = todayRing({ ...s, sessions: [...s.sessions, extra] })!;
    expect(ring).toMatchObject({ share: 1, complete: true, rest: "off" });
    expect(todayRingLabel(ring, fmt)).toMatch(/^, day off, [\d.]+ MET-hours done$/);
  });

  it("on a planned day: the share of today's target", () => {
    const ring = todayRing(persona("sam", 4))!;
    expect(ring.rest).toBeNull();
    expect(ring.target).toBeGreaterThan(0);
    expect(ring.share).toBeCloseTo(Math.min(1, ring.done / ring.target));
    expect(todayRingLabel(ring, fmt)).toMatch(/ of [\d.]+ MET-hours today$/);
  });
});
