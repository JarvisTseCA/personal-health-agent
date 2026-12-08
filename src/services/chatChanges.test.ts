/**
 * Changing a setting from Chat, on the app's side: what the backend lists is checked, the
 * question is answered once, and "Yes, save" does what the setting's own page does. With two
 * changes or more, "Edit" lists them to pick from and "Save selected" saves only the picked ones.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { ChangePicker, ConfirmQuestion, ConfirmSentence } from "../components/ConfirmChanges";
import { CATEGORIES } from "../lib/categories";
import { initialState, personaProfile, reducer } from "../state/store";
import type { AppState, ChatMessage, ConfirmChanges } from "../state/types";
import { answerTyped, boldParts, changeActions, keptOf, openConfirmation, readConfirmChanges as readAttached, saidText, savedText, typedAnswer } from "./chatChanges";
import { memoryChanges, toMemory } from "./toMemory";

const SUNDAY = "2026-11-22";
const AT = Date.parse("2026-11-25T15:00:00Z");

const SAVED = "Done. I've updated your preferences. You can change them anytime in Settings.";
const NOT_SAVED = "OK. I haven't changed anything.";

/** What the backend sends with "I can save this for you: … Save it?" */
function attachedWith(changes: unknown[], extra: Record<string, unknown> = {}) {
  return { kind: "confirm_changes", changes, yes: "Yes, save", no: "No", saved: SAVED, not_saved: NOT_SAVED, ...extra };
}

const SAVED_IN_PREFERENCES = "Done. I've updated your preferences. You can change this anytime in Preferences (the settings icon on Today), under Health condition.";
const SAVED_IN_BOTH = "Done. I've updated your preferences. You can change them anytime in Settings, and Health condition in Preferences (the settings icon on Today).";

const RUNNING = { setting: "category", category: "Running", to: "dislike" };
const SWIMMING = { setting: "category", category: "Water Activities", to: "like" };
const GOAL = { setting: "weekly_goal", to: 10 };
const EASY = { setting: "no_vigorous", to: true };

/** Each change in words with its bold part, as backend/app/chat_settings.py sends them. */
const PHRASES = new Map<unknown, { text: string; bold: string }>([
  [RUNNING, { text: "stop suggesting Running", bold: "Running" }],
  [SWIMMING, { text: "suggest Water Activities more often", bold: "Water Activities" }],
  [GOAL, { text: "set your weekly goal to 10 MET-hours", bold: "10 MET-hours" }],
  [EASY, { text: "avoid vigorous exercise (this turns on Health condition in Preferences)", bold: "avoid vigorous exercise" }],
]);
const EDIT = {
  button: "Edit", save: "Save selected", cancel: "Cancel", said: "Save: {changes}",
  saved: { settings: SAVED, preferences: SAVED_IN_PREFERENCES, both: SAVED_IN_BOTH },
};

/** The same, with the words for showing the changes one by one, and for picking when there are two or more. */
function listed(changes: unknown[], extra: Record<string, unknown> = {}) {
  return attachedWith(changes, { phrases: changes.map((c) => PHRASES.get(c)), ...(changes.length > 1 ? { edit: EDIT } : {}), ...extra });
}

const sentenceOf = (changes: unknown[]) => `I can save this for you: ${changes.map((c) => PHRASES.get(c)!.text).join("; ")}. Save it?`;

/** A conversation that ends with the agent asking to confirm `changes`, which can be picked from. */
function askedListed(changes: unknown[], state = onboarded()): AppState {
  const attached = readAttached(listed(changes))!;
  const chat: ChatMessage[] = [
    { id: "u1", role: "user", text: "I hate running and love swimming, and raise my weekly goal to 10", at: AT - 1000 },
    { id: "a1", role: "agent", text: sentenceOf(changes), reply: "settings", attached },
  ];
  return { ...state, chat };
}

const saveSelected = (s: AppState, only: number[], text = saidText(openConfirmation(s.chat)!.attached, only)) =>
  reducer(s, { type: "answerChatChanges", id: "a1", answer: "yes", text, at: AT, only });

function onboarded(): AppState {
  const s = initialState("alex");
  return { ...s, onboarded: true, profile: personaProfile(s) };
}

/** A conversation that ends with the agent asking to confirm `changes`. */
function asked(changes: unknown[], state = onboarded()): AppState {
  const attached = readAttached(attachedWith(changes))!;
  const chat: ChatMessage[] = [
    { id: "u1", role: "user", text: "I hate running", at: AT - 1000 },
    { id: "a1", role: "agent", text: "I can save this for you: … Save it?", reply: "settings", attached },
  ];
  return { ...state, chat };
}

const answer = (s: AppState, a: "yes" | "no", id = "a1", text = a === "yes" ? "Yes, save" : "No") =>
  reducer(s, { type: "answerChatChanges", id, answer: a, text, at: AT });

describe("what the backend lists", () => {
  it("is taken when every change is one of the three settings", () => {
    expect(readAttached(attachedWith([RUNNING, SWIMMING, EASY, GOAL]))).toEqual(attachedWith([RUNNING, SWIMMING, EASY, GOAL]));
    expect(readAttached(attachedWith([{ setting: "category", category: "Dancing", to: null }]))?.changes).toEqual([
      { setting: "category", category: "Dancing", to: null },
    ]);
  });

  it("knows the nine categories of the Settings tab", () => {
    for (const { id } of CATEGORIES) expect(readAttached(attachedWith([{ setting: "category", category: id, to: "like" }]))).not.toBeNull();
  });

  it.each([
    ["a setting Chat can't change", { setting: "streak", to: 100 }],
    ["a workout", { setting: "workout", minutes: 40 }],
    ["a category the app doesn't have", { setting: "category", category: "Fishing", to: "like" }],
    ["a mark that is neither like nor dislike", { setting: "category", category: "Running", to: "love" }],
    ["turning avoid vigorous off", { setting: "no_vigorous", to: false }],
    ["a goal over 30", { setting: "weekly_goal", to: 50 }],
    ["a goal under 1", { setting: "weekly_goal", to: 0.5 }],
    ["a goal between two steps", { setting: "weekly_goal", to: 10.2 }],
    ["a goal that is not a number", { setting: "weekly_goal", to: "10" }],
    ["nothing", null],
  ])("is not offered at all when it holds %s", (_what, change) => {
    expect(readAttached(attachedWith([change]))).toBeNull();
    // Not even the changes beside it: the sentence the user reads lists all of them.
    expect(readAttached(attachedWith([RUNNING, change]))).toBeNull();
  });

  it.each([
    ["no changes", attachedWith([])],
    ["another kind", attachedWith([RUNNING], { kind: "run_code" })],
    ["a button without words", attachedWith([RUNNING], { yes: " " })],
    ["no sentence for afterwards", attachedWith([RUNNING], { saved: undefined })],
    ["something that is not a list", "confirm_changes"],
    ["nothing", null],
  ])("is not taken with %s", (_what, raw) => {
    expect(readAttached(raw)).toBeNull();
  });

  it("drops what the app has no use for, and keeps the user's answer", () => {
    const read = readAttached(attachedWith([{ ...RUNNING, note: "x" }], { answer: "yes", run: "rm -rf" }))!;
    expect(read).toEqual(attachedWith([RUNNING], { answer: "yes" }));
    expect(readAttached(attachedWith([RUNNING], { answer: "maybe" }))!.answer).toBeUndefined();
  });
});

describe("the question that is open", () => {
  it("is the agent's last message while it has no answer", () => {
    expect(openConfirmation(asked([RUNNING]).chat)?.id).toBe("a1");
  });

  it("is over once the user has said something else", () => {
    const s = asked([RUNNING]);
    expect(openConfirmation([...s.chat, { id: "u2", role: "user", text: "Actually, how am I doing?" }])).toBeUndefined();
  });

  it("is over once it is answered", () => {
    expect(openConfirmation(answer(asked([RUNNING]), "no").chat)).toBeUndefined();
    expect(openConfirmation([])).toBeUndefined();
  });
});

describe("a typed answer", () => {
  const attached = readAttached(attachedWith([RUNNING])) as ConfirmChanges;

  it.each(["Yes, save", "yes", "Yes.", "YES!", "ok", "Sure", "save it", "好的"])("takes \"%s\" as yes", (text) => {
    expect(typedAnswer(text, attached)).toBe("yes");
  });

  it.each(["No", "no thanks", "Nope.", "cancel", "Don't save", "never mind", "不用"])("takes \"%s\" as no", (text) => {
    expect(typedAnswer(text, attached)).toBe("no");
  });

  it.each(["Yes, and also cycling", "no, I meant cycling", "What does that change?", "yes but make it 12", "save 12", "sync", "同步", ""])(
    "leaves \"%s\" to the agent",
    (text) => {
      expect(typedAnswer(text, attached)).toBeNull();
    },
  );
});

describe("Yes, save", () => {
  it("does what the Settings tab does for a category and the weekly goal", () => {
    const before = asked([RUNNING, SWIMMING, GOAL]);

    const after = answer(before, "yes");

    let onThePage = reducer(before, { type: "setCategoryPref", category: "Running", pref: "dislike" });
    onThePage = reducer(onThePage, { type: "setCategoryPref", category: "Water Activities", pref: "like" });
    onThePage = reducer(onThePage, { type: "setGoal", to: 10 });
    expect(after.profile).toEqual(onThePage.profile);
    expect([after.goal, after.goalSource, after.goalSet, after.recapHandled]).toEqual([10, "user", onThePage.goalSet, true]);
    expect(after.profile.categoryPrefs).toMatchObject({ Running: "dislike", "Water Activities": "like" });
  });

  it("does what the Health condition switch in Preferences does", () => {
    const before = asked([EASY]);
    expect(before.profile.hasHealthCondition).toBe(false);

    const after = answer(before, "yes");

    expect(after.profile).toEqual(reducer(before, { type: "updateProfile", patch: { hasHealthCondition: true } }).profile);
    expect(after.profile.hasHealthCondition).toBe(true);
  });

  it("clears a like or dislike", () => {
    const liked = reducer(onboarded(), { type: "setCategoryPref", category: "Dancing", pref: "dislike" });
    const after = answer(asked([{ setting: "category", category: "Dancing", to: null }], liked), "yes");
    expect(after.profile.categoryPrefs?.Dancing).toBeUndefined();
  });

  it("tells Memory exactly what the pages would, plus the conversation", () => {
    const before = asked([RUNNING, GOAL, EASY]);
    const after = answer(before, "yes");
    let onThePages = reducer(before, { type: "setCategoryPref", category: "Running", pref: "dislike" });
    onThePages = reducer(onThePages, { type: "setGoal", to: 10 });
    onThePages = reducer(onThePages, { type: "updateProfile", patch: { hasHealthCondition: true } });

    const fromChat = memoryChanges(toMemory(before, SUNDAY), toMemory(after, SUNDAY), SUNDAY);
    const fromPages = memoryChanges(toMemory(before, SUNDAY), toMemory(onThePages, SUNDAY), SUNDAY);

    expect(fromChat.save?.preferences).toEqual(fromPages.save?.preferences);
    expect(fromChat.save?.preferences).toMatchObject({ categories: { Running: "dislike" }, no_vigorous: true });
    expect(fromChat.save?.goals).toEqual(fromPages.save?.goals);
    expect(fromChat.save?.goals?.at(-1)).toMatchObject({ goal_met_hours: 10, goal_set_by: "user" });
    // Beyond that, only the conversation: the answered question, the user's yes and the agent's "Done."
    expect(Object.keys(fromChat.save ?? {}).filter((k) => !["preferences", "goals", "other"].includes(k))).toEqual(["chat"]);
    expect(fromChat.save?.chat?.map((m) => m.role)).toEqual(["agent", "user", "agent"]);
    expect(fromChat.remove).toEqual(fromPages.remove);
  });

  it("adds the user's answer and the agent's fixed reply, and closes the question", () => {
    const after = answer(asked([RUNNING]), "yes");

    expect(after.chat.slice(-2)).toMatchObject([
      { role: "user", text: "Yes, save", at: AT },
      { role: "agent", text: SAVED, reply: "settings" },
    ]);
    expect((after.chat[1].attached as ConfirmChanges).answer).toBe("yes");
    expect(after.chat.at(-1)!.attached).toBeUndefined();
  });

  it("keeps the words the user typed", () => {
    expect(answer(asked([RUNNING]), "yes", "a1", "ok").chat.at(-2)!.text).toBe("ok");
  });
});

describe("No", () => {
  it("changes no setting", () => {
    const before = asked([RUNNING, GOAL, EASY]);

    const after = answer(before, "no");

    expect(after.profile).toBe(before.profile);
    expect([after.goal, after.goalSource, after.goalSet]).toEqual([before.goal, before.goalSource, before.goalSet]);
    expect(after.chat.slice(-2)).toMatchObject([{ role: "user", text: "No" }, { role: "agent", text: NOT_SAVED, reply: "settings" }]);
    expect((after.chat[1].attached as ConfirmChanges).answer).toBe("no");
  });
});

describe("a question that is no longer open", () => {
  it("can't be answered twice", () => {
    const once = answer(asked([GOAL]), "no");
    expect(answer(once, "yes")).toBe(once);
    expect(once.goal).not.toBe(10);
  });

  it("can't be answered after the user moved on", () => {
    const s = asked([GOAL]);
    const movedOn = { ...s, chat: [...s.chat, { id: "u2", role: "user" as const, text: "How am I doing?" }, { id: "a2", role: "agent" as const, text: "Fine." }] };
    expect(answer(movedOn, "yes")).toBe(movedOn);
  });

  it("can't be answered for another message", () => {
    const s = asked([GOAL]);
    expect(answer(s, "yes", "a0")).toBe(s);
  });
});

describe("the steps that save", () => {
  it("are the pages' own, one per change", () => {
    const { changes } = readAttached(attachedWith([RUNNING, { setting: "category", category: "Dancing", to: null }, GOAL, EASY])) as ConfirmChanges;
    expect(changeActions(changes)).toEqual([
      { type: "setCategoryPref", category: "Running", pref: "dislike" },
      { type: "setCategoryPref", category: "Dancing", pref: undefined },
      { type: "setGoal", to: 10 },
      { type: "updateProfile", patch: { hasHealthCondition: true } },
    ]);
  });
});

describe("the changes in words", () => {
  it("come with the list: one per change, each with its bold part, and the words for picking", () => {
    const all = [RUNNING, SWIMMING, GOAL];
    expect(readAttached(listed(all))).toEqual(listed(all));
    expect(readAttached(listed([RUNNING]))).toEqual(listed([RUNNING]));
    expect(readAttached(listed([RUNNING]))!.edit).toBeUndefined();
  });

  it("are not needed: a message from before has none, and is all or nothing", () => {
    const old = readAttached(attachedWith([RUNNING, GOAL]))!;
    expect(old.phrases).toBeUndefined();
    expect(old.edit).toBeUndefined();
  });

  it.each([
    ["a phrase too few", { phrases: [PHRASES.get(RUNNING)] }],
    ["a phrase without text", { phrases: [{ text: "", bold: "" }, PHRASES.get(GOAL)] }],
    ["a bold part that is not in its phrase", { phrases: [{ text: "stop suggesting Running", bold: "Cycling" }, PHRASES.get(GOAL)] }],
    ["phrases that are not a list", { phrases: "stop suggesting Running" }],
    ["picking without a button", { edit: { ...EDIT, button: "" } }],
    ["picking without a place for the picked changes", { edit: { ...EDIT, said: "Saved some." } }],
    ["picking without what to say afterwards", { edit: { ...EDIT, saved: { settings: SAVED, both: SAVED_IN_BOTH } } }],
    ["picking that is not words at all", { edit: "Edit" }],
  ])("are not offered at all with %s", (_what, wrong) => {
    expect(readAttached(listed([RUNNING, GOAL], wrong))).toBeNull();
  });

  it("can't be picked from when there is one change, or no words for each", () => {
    expect(readAttached(listed([RUNNING], { edit: EDIT }))).toBeNull();
    expect(readAttached(attachedWith([RUNNING, GOAL], { edit: EDIT }))).toBeNull();
  });

  it("keep, once answered, which ones were saved", () => {
    expect(readAttached(listed([RUNNING, SWIMMING, GOAL], { answer: "yes", kept: [0, 2] }))!.kept).toEqual([0, 2]);
    expect(readAttached(listed([RUNNING, GOAL], { answer: "yes" }))!.kept).toBeUndefined();
    expect(readAttached(listed([RUNNING, GOAL], { answer: "yes", kept: [1, 0] }))!.kept).toEqual([0, 1]);
    for (const kept of [[], [2], [0, 0], [0.5], "0"]) expect(readAttached(listed([RUNNING, GOAL], { answer: "yes", kept }))).toBeNull();
    expect(readAttached(listed([RUNNING, GOAL], { answer: "no", kept: [0] }))).toBeNull();
    expect(readAttached(listed([RUNNING, GOAL], { kept: [0] }))).toBeNull();
  });
});

describe("what would change is in bold", () => {
  const all = [RUNNING, SWIMMING, GOAL];
  const attached = readAttached(listed(all))!;

  it("in the sentence: the category's name, and the goal with its unit", () => {
    expect(boldParts(sentenceOf(all), attached.phrases!)).toEqual([
      { text: "I can save this for you: stop suggesting ", bold: false },
      { text: "Running", bold: true },
      { text: "; suggest ", bold: false },
      { text: "Water Activities", bold: true },
      { text: " more often; set your weekly goal to ", bold: false },
      { text: "10 MET-hours", bold: true },
      { text: ". Save it?", bold: false },
    ]);
    expect(renderToStaticMarkup(createElement(ConfirmSentence, { text: sentenceOf(all), attached }))).toBe(
      "I can save this for you: stop suggesting <b>Running</b>; suggest <b>Water Activities</b> more often; set your weekly goal to <b>10 MET-hours</b>. Save it?",
    );
  });

  it("and avoid vigorous exercise", () => {
    const easy = readAttached(listed([EASY]))!;
    expect(renderToStaticMarkup(createElement(ConfirmSentence, { text: sentenceOf([EASY]), attached: easy }))).toBe(
      "I can save this for you: <b>avoid vigorous exercise</b> (this turns on Health condition in Preferences). Save it?",
    );
  });

  it("keeps every word of the sentence, whatever the phrases are", () => {
    const text = sentenceOf(all);
    const join = (phrases: { text: string; bold: string }[]) => boldParts(text, phrases).map((p) => p.text).join("");
    expect(join(attached.phrases!)).toBe(text);
    expect(join([{ text: "something else", bold: "else" }, ...attached.phrases!])).toBe(text);
    expect(join([{ text: "stop suggesting Running", bold: "" }])).toBe(text);
    expect(boldParts(text, [])).toEqual([{ text, bold: false }]);
  });

  it("leaves a sentence from before as it is", () => {
    const old = readAttached(attachedWith([RUNNING]))!;
    expect(renderToStaticMarkup(createElement(ConfirmSentence, { text: sentenceOf([RUNNING]), attached: old }))).toBe(sentenceOf([RUNNING]));
  });
});

describe("the buttons under the sentence", () => {
  const nothing = () => undefined;
  const question = (attached: ConfirmChanges, checked: boolean[] | null = null) =>
    renderToStaticMarkup(createElement(ConfirmQuestion, { attached, checked, onPick: nothing, onYes: nothing, onNo: nothing, onSaveSelected: nothing }));
  const buttons = (attached: ConfirmChanges, checked: boolean[] | null = null) =>
    [...question(attached, checked).matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);

  it("have Edit between yes and no with two changes or more", () => {
    expect(buttons(readAttached(listed([RUNNING, GOAL]))!)).toEqual(["Yes, save", "Edit", "No"]);
    expect(buttons(readAttached(listed([RUNNING, SWIMMING, GOAL]))!)).toEqual(["Yes, save", "Edit", "No"]);
  });

  it("are yes and no with one change, and on a message from before", () => {
    expect(buttons(readAttached(listed([RUNNING]))!)).toEqual(["Yes, save", "No"]);
    expect(buttons(readAttached(attachedWith([RUNNING, GOAL]))!)).toEqual(["Yes, save", "No"]);
  });

  it("give way to the list once Edit has opened it, with what is picked there", () => {
    const attached = readAttached(listed([RUNNING, GOAL]))!;
    expect(buttons(attached, [true, false])).toEqual(["Save selected", "Cancel"]);
    expect(question(attached, [true, false]).match(/<input type="checkbox" checked=""/g)).toHaveLength(1);
    // A question that is all or nothing has no list to show.
    expect(buttons(readAttached(listed([RUNNING]))!, [true])).toEqual(["Yes, save", "No"]);
  });
});

describe("the list to pick from", () => {
  const phrases = [RUNNING, SWIMMING, GOAL].map((c) => PHRASES.get(c)!);
  const nothing = () => undefined;
  const picker = (checked: boolean[]) =>
    renderToStaticMarkup(createElement(ChangePicker, { phrases, checked, onToggle: nothing, save: "Save selected", cancel: "Cancel", onSave: nothing, onCancel: nothing }));

  it("has a row per change with a checkbox, and what would change in bold", () => {
    const html = picker([true, true, true]);
    expect(html.match(/<input type="checkbox"/g)).toHaveLength(3);
    expect(html.match(/<input type="checkbox" checked=""/g)).toHaveLength(3);
    expect(html).toContain("<span>stop suggesting <b>Running</b></span>");
    expect(html).toContain("<span>suggest <b>Water Activities</b> more often</span>");
    expect(html).toContain("<span>set your weekly goal to <b>10 MET-hours</b></span>");
    expect(html).toMatch(/<button class="chip chip-strong">Save selected<\/button><button class="chip">Cancel<\/button>/);
  });

  it("can't be saved with nothing picked", () => {
    expect(picker([false, true, false])).toContain('<button class="chip chip-strong">Save selected</button>');
    expect(picker([false, false, false])).toContain('<button class="chip chip-strong" disabled="">Save selected</button>');
  });
});

describe("Save selected", () => {
  it("saves the picked changes, as their pages do, and leaves the others", () => {
    const before = askedListed([RUNNING, SWIMMING, GOAL]);

    const after = saveSelected(before, [0, 2]);

    let onThePage = reducer(before, { type: "setCategoryPref", category: "Running", pref: "dislike" });
    onThePage = reducer(onThePage, { type: "setGoal", to: 10 });
    expect(after.profile).toEqual(onThePage.profile);
    expect(after.profile.categoryPrefs?.Running).toBe("dislike");
    expect(after.profile.categoryPrefs?.["Water Activities"]).toBe(before.profile.categoryPrefs?.["Water Activities"]);
    expect([after.goal, after.goalSource]).toEqual([10, "user"]);
  });

  it("leaves in the conversation which ones were saved", () => {
    const after = saveSelected(askedListed([RUNNING, SWIMMING, GOAL]), [0, 2]);

    expect(after.chat.slice(-2)).toMatchObject([
      { role: "user", text: "Save: stop suggesting Running; set your weekly goal to 10 MET-hours", at: AT },
      { role: "agent", text: SAVED, reply: "settings" },
    ]);
    expect(after.chat[1].attached).toMatchObject({ answer: "yes", kept: [0, 2] });
    expect(openConfirmation(after.chat)).toBeUndefined();
  });

  it.each([
    ["only a category and the goal", [1, 2], SAVED],
    ["only avoid vigorous exercise", [0], SAVED_IN_PREFERENCES],
    ["one of each", [0, 1], SAVED_IN_BOTH],
  ])("points to where the saved ones are: %s", (_what, only, text) => {
    const before = askedListed([EASY, RUNNING, GOAL]);
    expect(openConfirmation(before.chat)!.attached.saved).toBe(SAVED);  // the fixture's text for all three

    const after = saveSelected(before, only);

    expect(after.chat.at(-1)!.text).toBe(text);
    expect(after.profile.hasHealthCondition).toBe(only.includes(0));
  });

  it("with every change picked saves what Yes, save does", () => {
    const before = askedListed([RUNNING, SWIMMING, GOAL]);
    const picked = saveSelected(before, [0, 1, 2]);
    const yes = answer(before, "yes");
    expect(picked.profile).toEqual(yes.profile);
    expect(picked.goal).toBe(yes.goal);
    expect(picked.chat.at(-1)!.text).toBe(yes.chat.at(-1)!.text);
  });

  it("puts the picked ones in the list's order, whatever order they were picked in", () => {
    const before = askedListed([RUNNING, SWIMMING, GOAL]);
    const attached = openConfirmation(before.chat)!.attached;
    expect(keptOf(attached, [2, 0])).toEqual([0, 2]);
    expect(saidText(attached, [0, 2])).toBe("Save: stop suggesting Running; set your weekly goal to 10 MET-hours");
    expect(savedText(attached)).toBe(SAVED);
  });

  it.each([
    ["nothing picked", []],
    ["a change that isn't in the list", [0, 3]],
    ["the same change twice", [0, 0]],
  ])("does nothing with %s, and the question stays open", (_what, only) => {
    const before = askedListed([RUNNING, SWIMMING, GOAL]);
    expect(saveSelected(before, only, "Save: …")).toBe(before);
  });

  it("does nothing when the question is all or nothing", () => {
    const one = askedListed([RUNNING]);
    expect(saveSelected(one, [0], "Save: …")).toBe(one);
    const old = asked([RUNNING, GOAL]);
    expect(saveSelected(old, [0], "Save: …")).toBe(old);
  });
});

describe("a typed answer while the list to pick from is open", () => {
  const attached = openConfirmation(askedListed([RUNNING, SWIMMING, GOAL]).chat)!.attached;
  const SAID = "Save: stop suggesting Running; set your weekly goal to 10 MET-hours";

  it.each(["yes", "Yes, save", "ok", "Save selected", "save selected."])("takes \"%s\" as Save selected: only the picked changes", (text) => {
    expect(answerTyped(text, attached, [true, false, true])).toEqual({ answer: "yes", text: SAID, only: [0, 2] });
  });

  it("saves what the button would: the unpicked change stays as it was", () => {
    const before = askedListed([RUNNING, SWIMMING, GOAL]);
    const typed = answerTyped("yes", attached, [true, false, true])!;

    const after = saveSelected(before, typed.only!, typed.text);

    expect(after.profile.categoryPrefs?.Running).toBe("dislike");
    expect(after.profile.categoryPrefs?.["Water Activities"]).toBe(before.profile.categoryPrefs?.["Water Activities"]);
    expect(after.goal).toBe(10);
    expect(after.chat.slice(-2)).toMatchObject([{ role: "user", text: SAID }, { role: "agent", text: SAVED }]);
  });

  it("with nothing picked a yes saves nothing: it is a no", () => {
    expect(answerTyped("yes", attached, [false, false, false])).toEqual({ answer: "no", text: "yes" });
    expect(answerTyped("Save selected", attached, [false, false, false])).toEqual({ answer: "no", text: "Save selected" });
  });

  it.each(["no", "Cancel", "never mind"])("takes \"%s\" as no", (text) => {
    expect(answerTyped(text, attached, [true, true, true])).toEqual({ answer: "no", text });
  });

  it("leaves anything else to the agent", () => {
    expect(answerTyped("yes but make it 12", attached, [true, true, true])).toBeNull();
    expect(answerTyped("only the first one", attached, [true, false, false])).toBeNull();
  });

  it("with the buttons showing, yes is every change and \"Save selected\" is a message for the agent", () => {
    expect(answerTyped("yes", attached, null)).toEqual({ answer: "yes", text: "yes" });
    expect(answerTyped("no", attached, null)).toEqual({ answer: "no", text: "no" });
    expect(answerTyped("Save selected", attached, null)).toBeNull();
  });

  it("a question that is all or nothing takes yes as every change, whatever is passed as picked", () => {
    const one = openConfirmation(askedListed([RUNNING]).chat)!.attached;
    expect(answerTyped("yes", one, [false])).toEqual({ answer: "yes", text: "yes" });
  });
});
