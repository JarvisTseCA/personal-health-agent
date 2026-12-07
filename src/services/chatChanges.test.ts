/**
 * Changing a setting from Chat, on the app's side: what the backend lists is checked, the
 * question is answered once, and "Yes, save" does what the setting's own page does.
 */
import { describe, expect, it } from "vitest";
import { CATEGORIES } from "../lib/categories";
import { initialState, personaProfile, reducer } from "../state/store";
import type { AppState, ChatMessage, ConfirmChanges } from "../state/types";
import { changeActions, openConfirmation, readConfirmChanges as readAttached, typedAnswer } from "./chatChanges";
import { memoryChanges, toMemory } from "./toMemory";

const SUNDAY = "2026-11-22";
const AT = Date.parse("2026-11-25T15:00:00Z");

const SAVED = "Done. I've updated your preferences. You can change them anytime in Settings.";
const NOT_SAVED = "OK. I haven't changed anything.";

/** What the backend sends with "I can save this for you: … Save it?" */
function attachedWith(changes: unknown[], extra: Record<string, unknown> = {}) {
  return { kind: "confirm_changes", changes, yes: "Yes, save", no: "No", saved: SAVED, not_saved: NOT_SAVED, ...extra };
}

const RUNNING = { setting: "category", category: "Running", to: "dislike" };
const SWIMMING = { setting: "category", category: "Water Activities", to: "like" };
const GOAL = { setting: "weekly_goal", to: 10 };
const EASY = { setting: "no_vigorous", to: true };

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
