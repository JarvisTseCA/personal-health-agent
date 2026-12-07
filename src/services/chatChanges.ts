/**
 * Changing a setting from Chat: the app's side (the backend's is backend/app/chat_settings.py).
 *
 * The backend reads what the user asked for, lists the changes with its reply and saves
 * nothing. The Chat tab shows that sentence with two buttons. On "Yes, save" each change is
 * taken as the step its own page takes: a category's 👍 / 👎 and the weekly goal as on the
 * Settings tab, "avoid vigorous exercise" as the Health condition switch in Preferences. So a
 * change made from Chat is saved, shown and used exactly like one made on its page.
 *
 * Three settings can change this way and no others, and every value is checked again here:
 * a list with anything else in it is not offered at all.
 */
import { CATEGORIES } from "../lib/categories";
import { clampGoal } from "../lib/goalNote";
import type { Action } from "../state/store";
import type { ChatChange, ChatMessage, ConfirmChanges } from "../state/types";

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

/** Changes to confirm, checked: from the backend, or as Memory kept them. null when the app can't act on them. */
export function readConfirmChanges(raw: unknown): ConfirmChanges | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  if (a.kind !== "confirm_changes" || !Array.isArray(a.changes) || !a.changes.length) return null;
  const changes = a.changes.map(changeOf);
  if (!changes.every((c): c is ChatChange => c !== null)) return null;
  const { yes, no, saved, not_saved } = a;
  if (!isText(yes) || !isText(no) || !isText(saved) || !isText(not_saved)) return null;
  const answer = a.answer === "yes" || a.answer === "no" ? a.answer : undefined;
  return { kind: "confirm_changes", changes, yes, no, saved, not_saved, ...(answer ? { answer } : {}) };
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
