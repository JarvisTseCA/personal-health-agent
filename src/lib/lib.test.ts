import { describe, expect, it } from "vitest";
import { PERSONAS } from "../data/mockFitbit";
import { getFamily, getVariant, settingOf } from "./activities";
import { customLabel, EQUIPMENT, equipmentName, parseEquipment, parseEquipmentFeedback, parseEquipmentWithCustom } from "./equipment";
import { SAMPLE_PHOTO_SIZE, SAMPLE_PHOTOS } from "../data/samplePhotos";
import { howTos, movesFor } from "./moves";
import { goalOffer } from "./goal";
import { runsOf, streakOf, trophyEarned } from "./rewards";
import { creditFor, intensityOf, metHours, minutesFor, totalsFor, withCredit } from "./met";
import { ALL_FROM_PLAN, applyCalendarEdit, dailyTargets, migratePlan, migrateSources, shorterSlot, SLOT_ROWS, unplannedLeft, type WeekPlan } from "./plan";
import { slotForMinutes } from "./freeText";
import { afterDecline, challengePlan, suggest, type SuggestInput } from "./suggest";
import { verifySuggestion } from "./verify";
import { CATEGORIES, categoryOf, nextPref, withPref } from "./categories";
import { PICKABLE } from "./activities";
import { buildAgentContext, ownContext } from "../services/context";
import { initialState, personaProfile } from "../state/store";
import { openedToday, startDay } from "../state/today";
import { isAddFeedbackRequest, isClinicianReport } from "./clinicianNotes";
import { applyClinicianTurn, clinicianTurnKind } from "../services/clinicianChat";
import { buildSummary, GUIDELINE_MIN } from "../services/summary";

const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 2);

describe("MET-hours", () => {
  it("matches the guideline: 150 min at 3 MET = 75 min at 6 MET = 7.5", () => {
    close(metHours(3, 150), 7.5);
    close(metHours(6, 75), 7.5);
  });

  it("classifies intensity and leaves light activity out of the goal", () => {
    expect(intensityOf(2.3)).toBe("light");
    expect(intensityOf(4.8)).toBe("moderate");
    expect(intensityOf(6)).toBe("vigorous");
    expect(creditFor(2.3, 30)).toBe(0);
    close(creditFor(6, 30), 3);
  });

  it("counts unconfirmed Fitbit bouts at the bottom of their band", () => {
    const s = withCredit({ id: "x", variantId: "cycling-commute", durationMin: 30, dayIndex: 0, source: "fitbit", confirmed: false, band: "very" });
    close(s.credit, 3); // 6.0 MET, not the guessed 6.8
  });

  it("rounds minutes up to 5", () => {
    expect(minutesFor(6, 1.5)).toBe(15);
    expect(minutesFor(4.3, 1.9)).toBe(30);
  });
});

describe("daily targets", () => {
  const plan: WeekPlan = ["30", "off", "30", "off", "off", "45", "off"];

  it("splits the goal by time on each available day; off days get nothing", () => {
    const p: WeekPlan = ["30", "off", "30", "off", "off", "45", "off"];
    const t = dailyTargets(7.5, p, Array(7).fill(0), 0);
    close(t[0], (7.5 * 30) / 105);
    expect(t[1]).toBe(0);
    close(t[5], (7.5 * 45) / 105);
    close(t.reduce((a, b) => a + b, 0), 7.5);
  });

  it("re-divides what's left after a mid-week change (doc example: 4.5 left → 1.5 Fri, 3.0 Sat)", () => {
    // 3.0 done by Wednesday night, Thursday marked off, Friday 30 min, Saturday 60 min.
    const SIXTY = ["off", "off", "off", "off", "30", "45", "off"] as WeekPlan;
    const done = [1, 1, 1, 0, 0, 0, 0];
    const t = dailyTargets(7.5, SIXTY, done, 2);
    // "Long" is 45 min in the app, so the split is 1.8 / 2.7 rather than the doc's 30/60 example.
    close(t[4] + t[5], 4.5);
    close(t[4] / t[5], 30 / 45);
    expect(t[3]).toBe(0);
  });

  it("extra effort today lowers later days but not today's own target", () => {
    const before = dailyTargets(7.5, plan, [0, 0, 0, 0, 0, 0, 0], 2);
    const after = dailyTargets(7.5, plan, [0, 0, 5, 0, 0, 0, 0], 2); // today's target is 3.0; 5 beats it
    close(after[2], before[2]);
    expect(after[5]).toBeLessThan(before[5]);
  });

  it("never lowers the weekly goal because of off days", () => {
    const allOffButSat: WeekPlan = ["off", "off", "off", "off", "off", "off", "45"];
    close(dailyTargets(7.5, allOffButSat, Array(7).fill(0), 0)[6], 7.5); // 45+ min has no limit
  });

  it("keeps each day's target within its planned time; the rest goes to days with room", () => {
    // 10 min holds at most 1.0 MET-hours (6 MET), 30 min 3.0; 45+ takes what's left.
    const t = dailyTargets(15, ["10", "30", "off", "10", "off", "45", "off"], Array(7).fill(0), 0);
    close(t[0], 1.0);
    close(t[1], 3.0);
    close(t[3], 1.0);
    close(t[5], 10);
    expect(unplannedLeft(15, ["10", "30", "off", "10", "off", "45", "off"], Array(7).fill(0), 0)).toBe(0);
  });

  it("a plan with too little time: every day full, and the rest unplanned", () => {
    const tens: WeekPlan = ["off", "10", "10", "10", "10", "10", "off"];
    const t = dailyTargets(7.5, tens, Array(7).fill(0), 1);
    for (const d of [1, 2, 3, 4, 5]) close(t[d], 1.0);
    close(unplannedLeft(7.5, tens, Array(7).fill(0), 1), 2.5);
  });

  it("reports what no remaining day can absorb", () => {
    const p: WeekPlan = ["30", "30", "off", "off", "off", "off", "off"];
    close(unplannedLeft(7.5, p, [1, 1, 0, 0, 0, 0, 0], 2), 5.5); // today and the rest of the week are off
    close(unplannedLeft(7.5, p, [1, 1, 0, 0, 0, 0, 0], 1), 3.5); // Monday's 30 min hold 3.0 of the 6.5 left
    expect(unplannedLeft(7.5, ["30", "45", "off", "off", "off", "off", "off"], [1, 0, 0, 0, 0, 0, 0], 1)).toBe(0);
  });
});

describe("streaks and trophies", () => {
  it("counts days in a row the app was opened, ending today", () => {
    expect(streakOf([true, true, true])).toEqual({ current: 3, best: 3 });
    expect(streakOf([true, true, false, true])).toEqual({ current: 1, best: 2 });
    expect(streakOf([false, false, true])).toEqual({ current: 1, best: 1 });
  });

  it("finds runs of days in a row for the calendar bands", () => {
    expect(runsOf([true, true, false, true, false, true, true])).toEqual([[0, 2], [3, 1], [5, 2]]);
    expect(runsOf([false, false, false, false, false, false, false])).toEqual([]);
  });

  it("earns a trophy when the week reaches its goal", () => {
    expect(trophyEarned(7.5, 7.5)).toBe(true);
    expect(trophyEarned(7.49, 7.5)).toBe(false);
  });

  it("each persona's streak matches its blurb on the demo's Wednesday", () => {
    const streak = (id: string) => {
      let st = initialState(id);
      st = { ...st, onboarded: true, profile: personaProfile(st) };
      return buildAgentContext(st).streak.current;
    };
    expect(streak("alex")).toBe(12);
    expect(streak("maya")).toBe(1);
    expect(streak("fresh")).toBe(1);
  });
});

describe("the streak follows the record of opens", () => {
  // Alex on the third day of the week (todayIndex 2), with the history and this week's opens set by hand
  const T = true, F = false;
  const alex = () => { const st = initialState("alex"); return { ...st, todayIndex: 2, onboarded: true, profile: personaProfile(st) }; };
  const withOpens = (history: Array<boolean[] | undefined>, thisWeek: boolean[]) => {
    const st = alex();
    return { ...st, history: history.map((signIns, i) => ({ ...st.history[i], signIns })), signIns: thisWeek };
  };
  const ALL = [T, T, T, T, T, T, T];

  it("counts today only once it is on record", () => {
    // Opened the first two days, not yet today (the third). Earlier: a full week, then a week with one missed day.
    const st = withOpens([ALL, [T, T, T, F, T, T, T]], [T, T, F, F, F, F, F]);
    const ctx = ownContext(st);
    expect(ctx.signIns[st.todayIndex]).toBe(false);
    expect(ctx.signIns).toEqual([T, T, F, F, F, F, F]);
    expect(ctx.streak.current).toBe(0);
    expect(ctx.streak.best).toBe(10); // the full week plus the first three days of the next
  });

  it("opening the app puts today on record, and it counts", () => {
    const st = withOpens([ALL, [T, T, T, F, T, T, T]], [T, T, F, F, F, F, F]);
    const opened = startDay(st);
    expect(opened.signIns).toEqual([T, T, T, F, F, F, F]);
    const ctx = ownContext(opened);
    expect(ctx.signIns[opened.todayIndex]).toBe(true);
    expect(ctx.streak).toEqual({ current: 6, best: 10 }); // 3 days before the miss, then the first three days
  });

  it("gives a history week with no record of opens no opened days, but its workouts still count", () => {
    const st = alex();
    const past = { ...st.history[st.history.length - 1], signIns: undefined };
    const ctx = ownContext({ ...st, history: [past], signIns: [T, T, T, F, F, F, F] });
    const totals = totalsFor(past.sessions);
    expect(totals.done).toBeGreaterThan(0);
    expect(ctx.past[0].signIns).toEqual([F, F, F, F, F, F, F]);
    expect(ctx.past[0].totals.done).toBe(totals.done);
    expect(ctx.past[0].totals.activeByDay).toEqual(totals.activeByDay);
    expect(ctx.past[0].totals.activeByDay.some(Boolean)).toBe(true);
    expect(ctx.streak).toEqual({ current: 3, best: 3 }); // the week of workouts adds no day
  });

  it("openedToday keeps the earlier days and sets today", () => {
    const st = { ...alex(), todayIndex: 2, signIns: [T, F, F, T, F, T, F] };
    expect(openedToday(st)).toEqual([T, F, T, T, F, T, F]);
    expect(st.signIns).toEqual([T, F, F, T, F, T, F]); // the state itself is not changed
    expect(openedToday({ todayIndex: 4, signIns: undefined as unknown as boolean[] })).toEqual([F, F, F, F, T, F, F]); // an older save with no field
  });

  it("ignores opens on days after today", () => {
    const st = withOpens([], ALL); // the third day is today; the rest of the week is on record too
    const ctx = ownContext(st);
    expect(ctx.signIns).toEqual([T, T, T, F, F, F, F]);
    expect(ctx.streak).toEqual({ current: 3, best: 3 });
  });
});

describe("clinician feedback in Chat", () => {
  const base = () => { const st = initialState("alex"); return { ...st, onboarded: true, profile: personaProfile(st) }; };

  it("tells reports apart from questions", () => {
    expect(isClinicianReport("My doctor said to keep it moderate")).toBe(true);
    expect(isClinicianReport("my physical therapist wants me to do more stretching")).toBe(true);
    expect(isClinicianReport("Dr. Lee's advice: walk every day")).toBe(true);
    expect(isClinicianReport("What did my clinician suggest?")).toBe(false);
    expect(isClinicianReport("Does my doctor see this?")).toBe(false);
    expect(isAddFeedbackRequest("Add feedback from my clinician")).toBe(true);
  });

  it("asks, then saves the next message; cancel saves nothing", () => {
    let s = applyClinicianTurn(base(), "Add feedback from my clinician");
    expect(s.chat.at(-1)!.kind).toBe("ask-clinician");
    s = applyClinicianTurn(s, "keep walking every day and go easy on the knees");
    expect(s.clinician.entries.map((n) => n.text)).toEqual(["Keep walking every day and go easy on the knees"]);
    expect(buildAgentContext(s).noVigorous).toBe(true);
    let c = applyClinicianTurn(base(), "Add feedback from my clinician");
    c = applyClinicianTurn(c, "never mind");
    expect(c.clinician.entries).toEqual([]);
  });

  it("offers to add strength when it isn't on the list, and a note can be removed", () => {
    let s = applyClinicianTurn(base(), "My doctor said I should add strength training twice a week");
    expect(s.chat.at(-1)!.kind).toBe("offer-strength");
    s = applyClinicianTurn(s, "Add strength training");
    expect(s.profile.enjoyed).toContain("strength");
    expect(buildAgentContext(s).guidance.strength).toBe(true);
    s = { ...s, clinician: { entries: [] } };
    expect(buildAgentContext(s).guidance.strength).toBe(false);
  });

  it("other messages go to the normal agent", () => {
    expect(clinicianTurnKind(base(), "How am I doing this week?")).toBeNull();
  });
});

describe("summary tab", () => {
  it("averages the last 4 full weeks in plain and clinical units", () => {
    const st = initialState("alex");
    const sum = buildSummary(buildAgentContext({ ...st, onboarded: true, profile: personaProfile(st) }));
    expect(sum.weeks).toBe(4);
    expect(sum.avgBriskMin).toBe(Math.round((sum.avgMetHours / 3) * 60));
    expect(sum.chart.length).toBe(6);
    expect(sum.chart.at(-1)!.current).toBe(true);
    expect(sum.calendar.length).toBe(4);
    expect(GUIDELINE_MIN).toBe(150);
  });

  it("a new user gets no averages", () => {
    const st = initialState("fresh");
    expect(buildSummary(buildAgentContext({ ...st, onboarded: true, profile: personaProfile(st) })).weeks).toBe(0);
  });
});

describe("equipment", () => {
  it("reads equipment from typed text", () => {
    expect(parseEquipment("two dumbbells, a yoga mat and a spin bike").sort()).toEqual(["dumbbells", "stationary-bike", "yoga-mat"]);
    expect(parseEquipment("kettle bell + resistance bands").sort()).toEqual(["kettlebell", "resistance-bands"]);
    expect(parseEquipment("nothing really")).toEqual([]);
  });

  it("reads the user's feedback on the photo analysis", () => {
    expect(parseEquipmentFeedback("no kettlebell, but I also have a jump rope")).toEqual({ add: ["jump-rope"], remove: ["kettlebell"], confirmed: false });
    expect(parseEquipmentFeedback("you missed the pull-up bar")).toMatchObject({ add: ["pullup-bar"], remove: [] });
    expect(parseEquipmentFeedback("There's no bench and no rower").remove.sort()).toEqual(["bench", "rowing-machine"]);
    expect(parseEquipmentFeedback("I don't have a kettlebell and I have a treadmill")).toMatchObject({ add: ["treadmill"], remove: ["kettlebell"] });
    expect(parseEquipmentFeedback("that's not a resistance band, it's a jump rope")).toMatchObject({ add: ["jump-rope"], remove: ["resistance-bands"] });
    expect(parseEquipmentFeedback("Yes, that's right").confirmed).toBe(true);
    expect(parseEquipmentFeedback("thanks, that's all")).toEqual({ add: [], remove: [], confirmed: false });
  });

  it("reads misspellings, and keeps anything not in the list as the user's own tag", () => {
    expect(parseEquipmentFeedback("dumbell 5kg")).toMatchObject({ add: ["dumbbells"], remove: [] });
    expect(parseEquipmentFeedback("I also have a foam roller")).toMatchObject({ add: ["custom:Foam roller"] });
    expect(parseEquipmentFeedback("a step platform and a medicine ball too").add).toEqual(["custom:Step platform", "custom:Medicine ball"]);
    expect(parseEquipmentFeedback("no foam roller")).toMatchObject({ add: [], remove: ["custom:Foam roller"] });
    expect(parseEquipmentFeedback("that's not a resistance band, it's a slam ball")).toMatchObject({ add: ["custom:Slam ball"], remove: ["resistance-bands"] });
    expect(parseEquipmentWithCustom("two dumbbells and an ab wheel")).toEqual(["dumbbells", "custom:Ab wheel"]);
    expect(equipmentName("custom:Ab wheel")).toBe("Ab wheel");
    expect(customLabel("5 kg")).toBeNull();
    expect(parseEquipmentWithCustom("a foam roller and a battle rope")).toEqual(["custom:Foam roller", "custom:Battle rope"]);
    expect(parseEquipmentWithCustom("a weight bench and a cable machine").sort()).toEqual(["bench", "weight-machines"]);
    expect(parseEquipmentWithCustom("a jump rope and a mat").sort()).toEqual(["jump-rope", "yoga-mat"]);
  });

  it("the sample photos' analysis uses real equipment ids and stays inside the picture", () => {
    const ids = new Set(EQUIPMENT.map((e) => e.id));
    for (const photo of Object.values(SAMPLE_PHOTOS)) {
      expect(photo.detections.length).toBeGreaterThan(2);
      for (const d of photo.detections) {
        expect(ids.has(d.id)).toBe(true);
        const [x, y, w, h] = d.box;
        expect(x >= 0 && y >= 0 && x + w <= SAMPLE_PHOTO_SIZE.w && y + h <= SAMPLE_PHOTO_SIZE.h).toBe(true);
      }
    }
  });

  it("only suggests equipment that's where the user is", () => {
    const input: SuggestInput = {
      enjoyed: ["strength", "rowing"], access: { strength: "have", rowing: "have" }, noVigorous: false, maxSessionMin: null,
      minutes: 30, place: "indoors_private", energy: "normal", mood: "surprise", needed: 1.5, boost: false, recent: [], declines: [], exclude: [],
      equipmentHere: ["yoga-mat"],
    };
    const r = suggest(input);
    expect(r.lead!.variantId).toMatch(/^strength-(bodyweight|hard)$/);
    expect([r.lead!, ...r.backups].some((x) => x.familyId === "rowing")).toBe(false);
    const gym = suggest({ ...input, place: "indoors_with_others", equipmentHere: ["rowing-machine", "dumbbells"] });
    expect([gym.lead!, ...gym.backups].map((x) => x.familyId)).toContain("rowing");
  });

  it("at the gym, suggests indoor activities only", () => {
    const r = suggest({
      enjoyed: ["cycling", "walking"], access: { cycling: "have", walking: "have" }, noVigorous: false, maxSessionMin: null,
      minutes: 30, place: "indoors_with_others", energy: "normal", mood: "surprise", needed: 1.5, boost: false, recent: [], declines: [], exclude: [],
      equipmentHere: ["stationary-bike", "treadmill"],
    });
    for (const x of [r.lead!, ...r.backups]) {
      const { family, variant } = getVariant(x.variantId);
      expect(settingOf(family, variant)).toBe("indoor");
    }
  });

  it("builds the circuit from what's there, with how-to videos", () => {
    expect(movesFor("strength-weights", ["dumbbells"])[0].name).toBe("Dumbbell goblet squat");
    expect(movesFor("strength-weights", ["resistance-bands"])[1].name).toBe("Resistance band row");
    expect(movesFor("strength-bodyweight")[0].video?.id).toBe("8uoaYwS6iFM");
    expect(howTos("cycling-spin")[0].what).toBe("setting up the bike");
    expect(howTos("walking-brisk")).toEqual([]);
  });
});

describe("goal adjustment", () => {
  it("raises to the lower of the last 2 weeks, rounded down to 2.5 (doc: 11.0 and 10.3 → 10)", () => {
    expect(goalOffer(7.5, [11.0, 10.3])).toMatchObject({ kind: "raise", to: 10 });
  });

  it("keeps the goal when the rounded value isn't higher (doc: 9.2 and 8.4 → 7.5)", () => {
    expect(goalOffer(7.5, [9.2, 8.4]).kind).toBe("keep");
  });

  it("halves after 3 weeks under 50% (doc: 3.0, 2.6, 3.4 → 3.75)", () => {
    expect(goalOffer(7.5, [3.0, 2.6, 3.4])).toMatchObject({ kind: "lower", to: 3.75 });
    expect(goalOffer(7.5, [3.0, 4.0, 3.4]).kind).toBe("keep");
  });

  it("applies the same rules below 7.5 (doc: 3.75 with 6.1 and 5.4 → 5)", () => {
    expect(goalOffer(3.75, [6.1, 5.4])).toMatchObject({ kind: "raise", to: 5 });
  });

  it("each demo persona triggers the offer its blurb promises", () => {
    const totals = (id: string) => PERSONAS.find((p) => p.id === id)!.history.map((w) => totalsFor(w.sessions).done);
    expect(goalOffer(7.5, totals("alex")).kind).toBe("keep");
    expect(goalOffer(7.5, totals("priya"))).toMatchObject({ kind: "raise", to: 10 });
    expect(goalOffer(7.5, totals("maya"))).toMatchObject({ kind: "lower", to: 3.75 });
  });
});

describe("suggestions", () => {
  const base: SuggestInput = {
    enjoyed: ["cycling", "dancing", "walking"],
    access: { cycling: "have", dancing: "have", walking: "have" },
    noVigorous: false, maxSessionMin: null, minutes: 30, place: "indoors_private", energy: "normal", mood: "surprise",
    needed: 1.9, boost: false, recent: [], declines: [], exclude: [],
  };

  it("suggests accessible activities that fit the time, liked ones first", () => {
    const r = suggest({ ...base, access: { ...base.access, cycling: "no" } });
    expect(["dancing", "walking"]).toContain(r.lead!.familyId);
    for (const s of [r.lead!, ...r.backups]) {
      expect(s.familyId).not.toBe("cycling");
      expect(s.durationMin).toBeLessThanOrEqual(30);
    }
  });

  it("suggests from every activity when nothing is liked yet", () => {
    const r = suggest({ ...base, enjoyed: [], access: {} });
    expect(r.desk).toBeFalsy();
    expect(r.lead).toBeTruthy();
    expect(r.backups.length).toBe(4);
    // No liked list, so no "favorite" reason can be claimed.
    expect(r.lead!.reasons.join(" ")).not.toMatch(/favorite/i);
  });

  it("never suggests a disliked category, and the verifier agrees", () => {
    const input: SuggestInput = { ...base, enjoyed: [], access: {}, categoryPrefs: { Bicycling: "dislike", "Conditioning Exercise": "dislike" } };
    const r = suggest(input);
    for (const s of [r.lead!, ...r.backups]) {
      expect(["Bicycling", "Conditioning Exercise"]).not.toContain(categoryOf(getVariant(s.variantId).variant));
      expect(verifySuggestion(s, input).find((c) => c.name === "Category")!.ok).toBe(true);
    }
    const cycling = suggest({ ...base, mood: "cycling" }).lead!;
    expect(verifySuggestion(cycling, input).find((c) => c.name === "Category")!.ok).toBe(false);
  });

  it("ranks a liked category higher and says so", () => {
    const r = suggest({ ...base, enjoyed: [], access: {}, categoryPrefs: { Dancing: "like" } });
    expect(categoryOf(getVariant(r.lead!.variantId).variant)).toBe("Dancing");
    expect(r.lead!.reasons).toContain("You like dancing");
  });

  it("gives four backups, each of a kind not yet in the set while one is left", () => {
    const r = suggest({ ...base, enjoyed: [], access: {} });
    expect(r.backups.length).toBe(4);
    const all = [r.lead!, ...r.backups];
    expect(new Set(all.map((s) => s.familyId)).size).toBe(5);
    const kinds = all.map((s) => getFamily(s.familyId).kind);
    // Kinds repeat only once every kind on the list is used.
    const firstRepeat = kinds.findIndex((k, i) => kinds.indexOf(k) < i);
    if (firstRepeat >= 0) expect(new Set(kinds.slice(0, firstRepeat)).size).toBe(firstRepeat);
  });

  it("avoids yesterday's activity", () => {
    const r = suggest({ ...base, recent: [{ familyId: "cycling", daysAgo: 1, dayName: "Tue" }] });
    expect(r.lead!.familyId).not.toBe("cycling");
  });

  it("offers desk moves when there's no time", () => {
    const r = suggest({ ...base, minutes: 0, place: "indoors_with_others" });
    expect(r.desk).toBe(true);
    expect(r.lead!.familyId).toBe("desk");
  });

  it("aims for today's target when normal, and 1.5× it when up for a challenge", () => {
    const target = 1.3;
    const normal = suggest({ ...base, minutes: 60, needed: target, target }).lead!;
    const hard = suggest({ ...base, minutes: 60, needed: target, target, energy: "challenge" }).lead!;
    expect(normal.credit + 1e-9).toBeGreaterThanOrEqual(target);
    expect(normal.credit).toBeLessThan(target * 1.5);
    expect(hard.credit + 1e-9).toBeGreaterThanOrEqual(target * 1.5);
  });

  it("counts what's already done today toward the 1.5× challenge", () => {
    // Target 1.3, 0.8 done: a challenge aims for 1.95 total, so 1.15 more.
    const hard = suggest({ ...base, minutes: 60, needed: 0.5, target: 1.3, energy: "challenge" }).lead!;
    expect(hard.credit + 1e-9).toBeGreaterThanOrEqual(1.15);
    expect(hard.reasons).toContain("Goes past today's target");
  });

  it("reaches a challenge with a harder pace, not a longer session", () => {
    for (const enjoyed of [["cycling"], ["dancing"], ["walking"], ["running"], ["strength"]]) {
      const input = { ...base, place: "outside" as const, enjoyed, access: { [enjoyed[0]]: "have" as const }, needed: 1.3, target: 1.3 };
      const normal = suggest(input).lead!;
      const hard = suggest({ ...input, energy: "challenge" }).lead!;
      expect(hard.familyId).toBe(normal.familyId);
      expect(hard.met).toBeGreaterThan(normal.met);
      expect(hard.durationMin).toBeLessThanOrEqual(normal.durationMin);
      expect(hard.credit + 1e-9).toBeGreaterThanOrEqual(1.3 * 1.5);
    }
  });

  it("keeps the usual length and picks the gentlest pace that reaches 1.5×", () => {
    const dancing = getFamily("dancing").variants;
    const plan = challengePlan(dancing, [10, 15, 20, 25, 30], 1.3, 1.95)!;
    expect(plan.usualMin).toBe(20); // salsa (4.8 MET) needs 20 min for 1.3
    expect(plan.variant.id).toBe("dancing-ballroom"); // 6.0 MET × 20 min = 2.0, not nightclub (9.8)
    expect(plan.durationMin).toBe(20);
    expect(plan.longer).toBe(false);
  });

  it("only goes longer when no harder pace gets there", () => {
    const yoga = getFamily("yoga").variants; // power yoga (4.0) is the only pace that counts
    const plan = challengePlan(yoga, [10, 15, 20, 25, 30], 1.3, 1.95)!;
    expect(plan.variant.id).toBe("yoga-power");
    expect(plan.longer).toBe(true);
    expect(plan.durationMin).toBe(30);
  });

  it("never suggests vigorous activity with a health flag", () => {
    const r = suggest({ ...base, noVigorous: true, energy: "challenge", minutes: 60, needed: 4 });
    for (const s of [r.lead!, ...r.backups]) expect(s.met).toBeLessThan(6);
  });

  it("goes indoors after a weather decline and lighter after 'too tired'", () => {
    const first = suggest(base).lead!;
    const indoor = suggest({ ...base, constraint: afterDecline("weather", first).constraint });
    const { family, variant } = getVariant(indoor.lead!.variantId);
    expect(settingOf(family, variant)).toBe("indoor");
    const lighter = suggest({ ...base, constraint: afterDecline("tired", first).constraint });
    expect(lighter.lead!.met).toBeLessThan(first.met);
  });

  it("passes every verifier check", () => {
    const r = suggest(base);
    expect(verifySuggestion(r.lead!, base).every((c) => c.ok)).toBe(true);
  });
});

describe("day options", () => {
  it("match Today's list, laid out as Off / 0, 5, 10, 30 / 45+", () => {
    expect(SLOT_ROWS).toEqual([["off"], ["0", "5", "10", "30"], ["45"]]);
  });

  it("convert plans saved as Short/Medium/Long", () => {
    expect(migratePlan(["short", "off", "medium", "long", "10", "0", "45"])).toEqual(["10", "off", "30", "45", "10", "0", "45"]);
  });

  it("round typed minutes down to an option", () => {
    expect([0, 3, 5, 15, 20, 30, 40, 60].map(slotForMinutes)).toEqual(["0", "0", "5", "10", "10", "30", "30", "45"]);
  });

  it("give 0-min days no target and split the goal by minutes", () => {
    const t = dailyTargets(7.5, ["0", "10", "30", "off", "5", "45", "0"], Array(7).fill(0), 0);
    expect(t[0]).toBe(0);
    expect(t[3]).toBe(0);
    expect(t[5] / t[1]).toBeCloseTo(4.5);
  });
});

describe("calendar exercise blocks", () => {
  it("shortening a block steps down the time list and stops at 5 min", () => {
    expect(shorterSlot("45")).toBe("30");
    expect(shorterSlot("30")).toBe("10");
    expect(shorterSlot("10")).toBe("5");
    expect(shorterSlot("5")).toBeNull();
    expect(shorterSlot("off")).toBeNull();
    expect(shorterSlot("0")).toBeNull();
  });

  it("an edited block changes only that day and marks it as from the calendar", () => {
    const plan: WeekPlan = ["30", "off", "30", "10", "off", "45", "10"];
    const r = applyCalendarEdit(plan, ALL_FROM_PLAN, 5, "30");
    expect(r.plan).toEqual(["30", "off", "30", "10", "off", "30", "10"]);
    expect(r.sources[5]).toBe("calendar");
    expect(r.sources.filter((x) => x === "calendar")).toHaveLength(1);
  });

  it("a shorter block re-splits the rest of the goal over the other days", () => {
    const plan: WeekPlan = ["30", "30", "30", "30", "30", "30", "30"];
    const done = [0, 0, 0, 0, 0, 0, 0];
    const before = dailyTargets(7.5, plan, done, 2);
    const after = dailyTargets(7.5, applyCalendarEdit(plan, ALL_FROM_PLAN, 4, "10").plan, done, 2);
    expect(after[4]).toBeLessThan(before[4]);
    expect(after[5]).toBeGreaterThan(before[5]);
  });

  it("old saves without sources read as all from the plan", () => {
    expect(migrateSources(undefined)).toEqual(ALL_FROM_PLAN);
    expect(migrateSources(["plan", "calendar"])[1]).toBe("calendar");
  });
});

describe("activity categories", () => {
  it("are the table's nine exercise categories, and every activity belongs to one", () => {
    expect(CATEGORIES.map((c) => c.id)).toEqual([
      "Bicycling", "Conditioning Exercise", "Dancing", "Running", "Sports", "Walking", "Water Activities", "Winter Activities", "Video Games",
    ]);
    for (const f of PICKABLE) for (const v of f.variants) {
      if (v.code !== "none") expect(CATEGORIES.map((c) => c.id)).toContain(categoryOf(v));
    }
    expect(categoryOf(getVariant("zumba-class").variant)).toBe("Conditioning Exercise");
  });

  it("cycle like, dislike, no preference with each tap", () => {
    expect(nextPref(undefined)).toBe("like");
    expect(nextPref("like")).toBe("dislike");
    expect(nextPref("dislike")).toBeUndefined();
    let prefs = withPref({}, "Running", nextPref(undefined));
    expect(prefs).toEqual({ Running: "like" });
    prefs = withPref(prefs, "Running", nextPref(prefs.Running));
    expect(prefs).toEqual({ Running: "dislike" });
    prefs = withPref(prefs, "Running", nextPref(prefs.Running));
    expect(prefs).toEqual({});
  });
});
