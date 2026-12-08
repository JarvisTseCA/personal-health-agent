/**
 * The user's name (lib/userName.ts): how a typed name is kept, how a greeting starts, and
 * where the name comes from in the store: nobody is "Alex" by default any more, a demo
 * persona brings its own name, and "Fresh start" has none.
 */
import { describe, expect, it } from "vitest";
import { PERSONAS, personaUserName } from "../data/mockFitbit";
import { initialState, personaProfile, reducer } from "../state/store";
import { cleanName, hi, NAME_MAX } from "./userName";

describe("a typed name", () => {
  it("is kept without the space around it, with one space between its words", () => {
    expect(cleanName("  Kate  ")).toBe("Kate");
    expect(cleanName("Mary   Ann")).toBe("Mary Ann");
    expect(cleanName("   ")).toBe("");
    expect(cleanName(undefined)).toBe("");
  });

  it("is cut at the longest name the app keeps", () => {
    expect(cleanName("x".repeat(NAME_MAX + 10))).toHaveLength(NAME_MAX);
  });
});

describe("a greeting", () => {
  it("uses the name when there is one, and none when there isn't", () => {
    expect(hi("Kate")).toBe("Hi Kate.");
    expect(hi("")).toBe("Hi.");
    expect(hi("  ")).toBe("Hi.");
    expect(hi(undefined)).toBe("Hi.");
  });
});

describe("where the name comes from", () => {
  it("is empty until the user gives one", () => {
    expect(initialState().profile.name).toBe("");
  });

  it("each demo persona has its own, and Fresh start has none", () => {
    const names = Object.fromEntries(PERSONAS.map((p) => [p.id, personaUserName(p)]));
    expect(names).toMatchObject({ maya: "Maya", alex: "Alex", fresh: "" });
  });

  it("Skip onboarding uses the persona's name", () => {
    expect(personaProfile(initialState("maya")).name).toBe("Maya");
  });

  it("switching persona switches the name, also away from a name the user typed", () => {
    let s = initialState("alex");
    s = reducer(s, { type: "completeOnboarding", profile: { ...s.profile, name: "Kate" }, plan: s.plan });
    expect(s.profile.name).toBe("Kate");
    s = reducer(s, { type: "loadPersona", personaId: "maya" });
    expect(s.profile.name).toBe("Maya");
    s = reducer(s, { type: "loadPersona", personaId: "fresh" });
    expect(s.profile.name).toBe("");
  });

  it("picking a persona from onboarding skips it, under the persona's name", () => {
    const s = reducer(initialState(), { type: "loadPersona", personaId: "maya" });
    expect(s.onboarded).toBe(true);
    expect(s.profile.name).toBe("Maya");
  });

  it("the name set in Settings is the one kept", () => {
    const s = reducer(initialState("alex"), { type: "updateProfile", patch: { name: "Kate" } });
    expect(s.profile.name).toBe("Kate");
  });

  it("a new user's first log-in (demo) has no name", () => {
    const named = reducer(initialState("maya"), { type: "updateProfile", patch: { name: "Maya" } });
    expect(reducer(named, { type: "firstLogin" }).profile.name).toBe("");
  });
});
