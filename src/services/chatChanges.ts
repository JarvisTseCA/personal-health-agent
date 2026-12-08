/**
 * Changing a setting from Chat: the app's side (the backend's is backend/app/chat_settings.py).
 *
 * The backend reads what the user asked for, lists the changes with its reply and saves
 * nothing. The Chat tab shows that sentence with two buttons. On "Yes, save" each change is
 * taken as the step its own page takes: a category's 👍 / 👎 and the weekly goal as on the
 * Settings tab, "avoid vigorous exercise" as the Health condition switch in Preferences. So a
 * change made from Chat is saved, shown and used exactly like one made on its page.
 *
 * With two changes or more there is a third button, "Edit": the changes as a list to pick
 * from, and "Save selected" saves only the picked ones, each the same way.
 *
 * Three settings can change this way and no others, and every value is checked again here:
 * a list with anything else in it is not offered at all.
 */
import { CATEGORIES } from "../lib/categories";
import { clampGoal } from "../lib/goalNote";
import type { Action } from "../state/store";
import type { ChangePhrase, ChatChange, ChatMessage, ConfirmChanges, SavedWhere } from "../state/types";

const CATEGORY_IDS = new Set(CATEGORIES.map((c) => c.id));
const isText = (x: unknown): x is string => typeof x === "string" && x.trim() !== "";

/** One change as the backend lists it, or null when it is not one the app makes. */
function changeOf(raw: unknown): ChatChange | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Record<string, unknown>;
  switch (c.setting) {
    case "category":
      return typeof c.category === "string" && CATEGORY_IDS.has(c.category) && (c.to === "like" || c.to === "dislike" || c.to === null)
        ? { setting: "category", category: c.category, to: c.to }
        : null;
    case "no_vigorous":
      // On only. Turning it off is the user's own step, in Preferences.
      return c.to === true ? { setting: "no_vigorous", to: true } : null;
    case "weekly_goal":
      // A goal the Settings tab would take as it is: 1 to 30, in steps of 0.5.
      return typeof c.to === "number" && Number.isFinite(c.to) && clampGoal(c.to) === c.to ? { setting: "weekly_goal", to: c.to } : null;
    default:
      return null;
  }
}

/** Where "{changes}" stands in `edit.said`, the picked changes go. */
const CHANGES_MARK = "{changes}";

/** Each change in words, one per change, with a bold part that is in its text. null: not that. */
function phrasesOf(raw: unknown, count: number): ChangePhrase[] | null {
  if (!Array.isArray(raw) || raw.length !== count) return null;
  const phrases: ChangePhrase[] = [];
  for (const p of raw as Record<string, unknown>[]) {
    if (!p || typeof p !== "object" || !isText(p.text) || typeof p.bold !== "string" || !p.text.includes(p.bold)) return null;
    phrases.push({ text: p.text, bold: p.bold });
  }
  return phrases;
}

/** The words for picking which changes to save. null: not that. */
function editOf(raw: unknown): ConfirmChanges["edit"] | null {
  if (!raw || typeof raw !== "object") return null;
  const e = raw as Record<string, unknown>;
  const by = (e.saved ?? {}) as Record<string, unknown>;
  const { button, save, cancel, said } = e;
  const { settings, preferences, both } = by;
  if (!isText(button) || !isText(save) || !isText(cancel) || !isText(said) || !said.includes(CHANGES_MARK)) return null;
  if (typeof by !== "object" || !isText(settings) || !isText(preferences) || !isText(both)) return null;
  return { button, save, cancel, said, saved: { settings, preferences, both } };
}

/** Positions in a list of `count`, each once and in order: [0, 2]. null: not that, or none. */
function positionsOf(raw: unknown, count: number): number[] | null {
  if (!Array.isArray(raw) || !raw.length) return null;
  if (!raw.every((i): i is number => Number.isInteger(i) && i >= 0 && i < count)) return null;
  const sorted = [...new Set(raw)].sort((a, b) => a - b);
  return sorted.length === raw.length ? sorted : null;
}

/**
 * Changes to confirm, checked: from the backend, or as Memory kept them. null when the app can't act on them.
 * The words for showing the changes one by one (`phrases`, `edit`) are missing on a message from before Chat
 * did that, and such a message is still good; present, they have to be right too.
 */
export function readConfirmChanges(raw: unknown): ConfirmChanges | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  if (a.kind !== "confirm_changes" || !Array.isArray(a.changes) || !a.changes.length) return null;
  const changes = a.changes.map(changeOf);
  if (!changes.every((c): c is ChatChange => c !== null)) return null;
  const { yes, no, saved, not_saved } = a;
  if (!isText(yes) || !isText(no) || !isText(saved) || !isText(not_saved)) return null;

  const phrases = a.phrases === undefined ? undefined : phrasesOf(a.phrases, changes.length);
  if (phrases === null) return null;
  // Picking needs a list to pick from: two changes or more, each with its words.
  const edit = a.edit === undefined ? undefined : phrases && changes.length > 1 ? editOf(a.edit) : null;
  if (edit === null) return null;

  const answer = a.answer === "yes" || a.answer === "no" ? a.answer : undefined;
  const kept = a.kept === undefined ? undefined : answer === "yes" && edit ? positionsOf(a.kept, changes.length) : null;
  if (kept === null) return null;
  return {
    kind: "confirm_changes", changes, yes, no, saved, not_saved,
    ...(phrases ? { phrases } : {}), ...(edit ? { edit } : {}), ...(answer ? { answer } : {}), ...(kept ? { kept } : {}),
  };
}

/**
 * Which changes "Save selected" saves: the picked positions, in the order of the list.
 * null when it can't be done: nothing picked, a position that isn't in the list, or a
 * question that can't be answered in part.
 */
export function keptOf(attached: ConfirmChanges, only: number[]): number[] | null {
  return attached.edit && attached.phrases ? positionsOf(only, attached.changes.length) : null;
}

/** Where a change is changed by hand: "avoid vigorous exercise" in Preferences, the others on the Settings tab. */
function savedWhere(changes: ChatChange[]): SavedWhere {
  const by = new Set(changes.map((c) => (c.setting === "no_vigorous" ? "preferences" : "settings")));
  return by.size === 2 ? "both" : by.has("preferences") ? "preferences" : "settings";
}

/** What the agent says once changes are saved: all of them, or only the ones at `kept`. */
export function savedText(attached: ConfirmChanges, kept?: number[]): string {
  return kept && attached.edit ? attached.edit.saved[savedWhere(kept.map((i) => attached.changes[i]))] : attached.saved;
}

/** What the user's side shows after "Save selected": "Save: stop suggesting Running; set your weekly goal to 10 MET-hours". */
export function saidText(attached: ConfirmChanges, kept: number[]): string {
  const picked = kept.map((i) => attached.phrases?.[i]?.text ?? "").filter(Boolean).join("; ");
  return (attached.edit?.said ?? CHANGES_MARK).replace(CHANGES_MARK, () => picked);
}

/** A piece of a sentence, plain or bold. */
export interface TextPart {
  text: string;
  bold: boolean;
}

/**
 * A sentence that lists changes, cut where the bold parts are: each phrase is looked up in
 * the sentence, in order, and its bold part marked. A phrase the sentence doesn't have is skipped.
 */
export function boldParts(text: string, phrases: ChangePhrase[]): TextPart[] {
  const parts: TextPart[] = [];
  let at = 0;
  for (const p of phrases) {
    const found = p.bold ? text.indexOf(p.text, at) : -1;
    if (found < 0) continue;
    const start = found + p.text.indexOf(p.bold);
    if (start > at) parts.push({ text: text.slice(at, start), bold: false });
    parts.push({ text: p.bold, bold: true });
    at = start + p.bold.length;
  }
  if (at < text.length) parts.push({ text: text.slice(at), bold: false });
  return parts;
}

export type OpenConfirmation = ChatMessage & { attached: ConfirmChanges };

/**
 * The agent message whose changes wait for the user's yes or no: the last thing said, not
 * answered yet. Once the user says something else, the question is over and nothing is saved.
 */
export function openConfirmation(chat: ChatMessage[]): OpenConfirmation | undefined {
  const last = chat[chat.length - 1];
  return last?.role === "agent" && last.attached?.kind === "confirm_changes" && !last.attached.answer ? (last as OpenConfirmation) : undefined;
}

const YES = new Set([
  "yes", "y", "yes please", "yes save", "yes save it", "save", "save it", "ok", "okay", "sure", "yep", "yeah",
  "confirm", "do it", "go ahead", "please do", "好", "好的", "是", "是的", "保存", "确认",
]);
const NO = new Set([
  "no", "n", "nope", "no thanks", "no thank you", "cancel", "dont", "dont save", "dont save it", "never mind", "nevermind",
  "not now", "不", "不用", "不要", "取消", "算了",
]);

/** A message without capitals, apostrophes or punctuation, for comparing. */
const plain = (s: string) => s.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9一-鿿]+/g, " ").trim();

/**
 * A typed answer to "Save it?", in place of a button: yes or no only when the message says
 * nothing else. "Yes, and also cycling" is a new message for the agent, and nothing is saved.
 * (The offer to sync has its own, looser rule: answerToOffer in chatCharts.ts.)
 */
export function typedAnswer(text: string, attached: { yes: string; no: string }): "yes" | "no" | null {
  const t = plain(text);
  if (!t) return null;
  if (t === plain(attached.yes) || YES.has(t)) return "yes";
  if (t === plain(attached.no) || NO.has(t)) return "no";
  return null;
}

/** The positions of the changes picked in the list "Edit" opens. */
export const pickedOf = (checked: boolean[]): number[] => checked.flatMap((on, i) => (on ? [i] : []));

/** A typed answer to "Save it?", as the Chat screen takes it. */
export interface TypedAnswer {
  answer: "yes" | "no";
  /** What the user's side of the conversation shows */
  text: string;
  /** "Save selected": the positions of the changes to save */
  only?: number[];
}

/**
 * A typed answer to "Save it?", with the list to pick from open or not (`checked`: what is picked
 * in the open list, null when the buttons are showing).
 *
 * With the buttons showing it is typedAnswer(): yes saves every change. With the list open, a typed
 * yes, or the words on its "Save selected" button, is that button: only the picked changes are
 * saved, and the user's side shows which. With nothing picked there is nothing to save, so it is a no.
 */
export function answerTyped(text: string, attached: ConfirmChanges, checked: boolean[] | null): TypedAnswer | null {
  const picking = checked && attached.edit ? checked : null;
  const answer = picking && plain(text) === plain(attached.edit!.save) ? "yes" : typedAnswer(text, attached);
  if (!answer) return null;
  if (answer === "no" || !picking) return { answer, text };
  const only = keptOf(attached, pickedOf(picking));
  return only ? { answer: "yes", text: saidText(attached, only), only } : { answer: "no", text };
}

/** The steps that save the changes: for each one, the step its own page takes. */
export function changeActions(changes: ChatChange[]): Action[] {
  return changes.map((c): Action => {
    switch (c.setting) {
      case "category": // a category's 👍 / 👎 on the Settings tab
        return { type: "setCategoryPref", category: c.category, pref: c.to ?? undefined };
      case "weekly_goal": // the weekly goal on the Settings tab
        return { type: "setGoal", to: c.to };
      case "no_vigorous": // the Health condition switch in Preferences, turned on
        return { type: "updateProfile", patch: { hasHealthCondition: true } };
    }
  });
}
