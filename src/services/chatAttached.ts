/**
 * What the backend sends along with a Chat reply (X-Chat-Attached), checked before the app
 * uses it: when it arrives, and again when it comes back from Memory. Three kinds:
 *
 *   confirm_changes   changes to a setting, for the user to confirm (chatChanges.ts)
 *   chart             the user's own data as one of four fixed charts (chatCharts.ts)
 *   offer_sync        the offer to get the latest from the user's Fitbit (chatCharts.ts)
 *
 * Anything else, or one of these with something in it the app doesn't know, is null.
 */
import type { ChatAttached, ChatMessage } from "../state/types";
import { readConfirmChanges } from "./chatChanges";
import { readChart, readSyncOffer } from "./chatCharts";

export function readAttached(raw: unknown): ChatAttached | null {
  return readConfirmChanges(raw) ?? readChart(raw) ?? readSyncOffer(raw);
}

/**
 * The conversation with no question left waiting for a yes or no: one that was still open counts
 * as answered no. For when the demo switches to another persona, so a "Save it?" asked about one
 * person's settings can't be answered for another's.
 */
export function closeOpenQuestions(chat: ChatMessage[]): ChatMessage[] {
  return chat.map((m) => {
    const a = m.attached;
    return a && (a.kind === "confirm_changes" || a.kind === "offer_sync") && !a.answer ? { ...m, attached: { ...a, answer: "no" as const } } : m;
  });
}
