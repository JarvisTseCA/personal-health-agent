/**
 * The demo users (Demo controls, "Scenario"): a visitor starts as "Fresh start" and goes through
 * onboarding; every other demo user is past it, under their own name.
 */
import { describe, expect, it } from "vitest";
import { PERSONAS } from "../data/mockFitbit";
import { initialState, reducer } from "./store";

describe("the demo user a visitor starts as", () => {
  it("is Fresh start, at onboarding, with no name", () => {
    const s = initialState();
    expect(s.personaId).toBe("fresh");
    expect(s.onboarded).toBe(false);
    expect(s.profile.name).toBe("");
  });

  it("Reset demo goes back to Fresh start at onboarding, keeping only where suggestions come from", () => {
    const alex = reducer({ ...initialState(), suggestSource: "table" }, { type: "loadPersona", personaId: "alex" });
    const s = reducer(alex, { type: "reset" });
    expect(s.personaId).toBe("fresh");
    expect(s.onboarded).toBe(false);
    expect(s.chat).toEqual([]);
    expect(s.suggestSource).toBe("table");
  });
});

describe("picking a demo user in Scenario", () => {
  const named = PERSONAS.filter((p) => p.id !== "fresh");

  it.each(named.map((p) => [p.name, p.id]))("%s skips onboarding and is called by that name", (name, id) => {
    const s = reducer(initialState(), { type: "loadPersona", personaId: id });
    expect(s.personaId).toBe(id);
    expect(s.onboarded).toBe(true);
    expect(s.profile.name).toBe(name);
    // Today's own conversation, not onboarding's first set-up of a week.
    expect(s.today.entries.length).toBeGreaterThan(0);
  });

  it("Alex lands on today's check-in: the planned time to confirm", () => {
    const s = reducer(initialState(), { type: "loadPersona", personaId: "alex" });
    expect(s.today.step).toBe("time-confirm");
  });

  it("going back to Fresh start is a new user at onboarding again", () => {
    let s = reducer(initialState(), { type: "loadPersona", personaId: "alex" });
    s = reducer(s, { type: "addMessage", message: { id: "u1", role: "user", text: "hello" } });
    s = reducer(s, { type: "loadPersona", personaId: "fresh" });
    expect(s.personaId).toBe("fresh");
    expect(s.onboarded).toBe(false);
    expect(s.profile.name).toBe("");
    expect(s.sessions).toEqual([]);
    expect(s.chat).toEqual([]);
  });

  it("Fresh start picked again after Skip onboarding (Back to onboarding) is a new user at onboarding too", () => {
    const fresh = initialState();
    let s = reducer(fresh, { type: "completeOnboarding", profile: { ...fresh.profile, name: "Kate" }, plan: fresh.plan });
    expect(s.onboarded).toBe(true);
    s = reducer(s, { type: "addMessage", message: { id: "u1", role: "user", text: "hello" } });
    s = reducer(s, { type: "setToday", index: 5 });
    s = reducer(s, { type: "loadPersona", personaId: "fresh" });
    expect(s.personaId).toBe("fresh");
    expect(s.onboarded).toBe(false);
    expect(s.profile.name).toBe("");
    expect(s.sessions).toEqual([]);
    expect(s.chat).toEqual([]);
    // Everything starts over, the pretend day too, as when Fresh start is picked from another demo user.
    expect(s.todayIndex).toBe(initialState().todayIndex);
  });

  it("Fresh start finishes onboarding under the name typed there, then sets up the week", () => {
    const fresh = initialState();
    const s = reducer(fresh, { type: "completeOnboarding", profile: { ...fresh.profile, name: "Kate" }, plan: fresh.plan, setUpWeek: true });
    expect(s.onboarded).toBe(true);
    expect(s.profile.name).toBe("Kate");
    expect(s.today.step).toBe("setup-goal");
  });
});
