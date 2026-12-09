/**
 * Running the app with the backend: Memory remembers the user, the backend works out the
 * numbers, and the app shows them. This is the other of the app's two ways to run; without
 * the backend (the online demo) the store works as it always has and none of this is used.
 *
 * Each demo user (Demo controls, "Scenario") is a user of their own in Memory, and which one the
 * app is showing is kept there too. So opening the app carries on with the same demo user.
 *
 * Opening a demo user's Memory:
 *    read Memory ─► it has this app's content ─► put the state back together (fromMemory.ts)
 *                └► it doesn't yet ─► put the app's content there once: the demo user's own,
 *                                     with its weeks laid out back from this one
 *
 * Picking another demo user opens theirs the same way: the five with a name carry on where they
 * were, Chat conversation included. "Fresh start" is a new user every time it is picked, so its
 * Memory starts over. Reset empties every demo user's Memory and starts again as Fresh start.
 *
 * Every step after that (a tap, an answer, a sync):
 *    1  run the step once, only to see what it changes
 *    2  tell the backend what changed (toMemory.ts); it stores it and works the numbers out again
 *    3  run the step for real, now with the new numbers, and show the result
 *
 * So what is on screen after a step, the sentences of the Today conversation included, is
 * built from the backend's numbers. A step that changes nothing the numbers come from (a
 * chat message, a decline) is shown at once and saved right after.
 *
 * Steps are taken one at a time, in the order they were asked for.
 *
 * A step that changes only what the screen holds (a toast closing, a sheet opening) is shown
 * and nothing is sent: Memory keeps neither.
 *
 * A chat reply arrives a few words at a time. Each piece is shown as it comes, and the reply is
 * saved once, by the step that finishes it. The Chat conversation has a group of its own in
 * Memory, one entry a message. A Memory from before that keeps it under "other": the first
 * open moves it over, once.
 *
 * When the backend doesn't answer:
 *  - a step that was already shown stays on screen, and what it changed goes out with the next
 *    step that tells the backend something and gets through;
 *  - a step that was waiting for numbers is not taken at all. The backend may have stored part
 *    of it before it stopped answering, so before the next step the app reads Memory again and
 *    takes back whatever is there that the screen doesn't show.
 */
import { sundayOf, type Memory, type Numbers, type OtherOfApp } from "../services/memoryTypes";
import { forgetDemoUsers, readDemoUser, readMemory, readNumbers, replaceMemory, saveMemory, sendChanges, showDemoUser, useDemoUser } from "../services/memoryClient";
import { PERSONAS } from "../data/mockFitbit";
import { fromMemory } from "../services/fromMemory";
import { numbersAhead, numbersFor, numbersKey, showNumbers } from "../services/numbers";
import { memoryChanges, todayOf, toMemory } from "../services/toMemory";
import { registerTable } from "../lib/tableActivities";
import type { Action } from "./store";
import * as Today from "./today";
import type { AppState } from "./types";

export interface MemorySession {
  /** Take one step: tell the backend, then show it. */
  dispatch(action: Action): void;
  /** Resolves once every step asked for so far has been told to the backend. */
  settled(): Promise<void>;
  /** The app's today as a date, "2026-11-25" */
  today(state: AppState): string;
}

interface Opening {
  /** The store's reducer */
  reduce(state: AppState, action: Action): AppState;
  /** Put a state on screen */
  show(state: AppState): void;
  /** A fresh state: the demo user a visitor starts as */
  initial(): AppState;
}

const NOT_SAVED = "The backend didn't answer, so that last step didn't go through. Is it still running?";

/** What only the screen holds. Memory keeps neither, so a change to them is nothing to tell the backend. */
const ON_SCREEN_ONLY: ReadonlyArray<keyof AppState> = ["toast", "overlay"];

/** True when a step changed nothing but what only the screen holds. */
function onlyTheScreenChanged(prev: AppState, next: AppState): boolean {
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]) as Set<keyof AppState>;
  return [...keys].every((key) => ON_SCREEN_ONLY.includes(key) || prev[key] === next[key]);
}

/** Open the app from Memory. Throws when the backend can't be used; the store then runs without it. */
export async function openMemorySession(o: Opening): Promise<{ state: AppState; session: MemorySession }> {
  const sunday = sundayOf(new Date());

  /**
   * Open the Memory of the demo user on screen. `resume`: carry on with what it holds, if it holds
   * this app's content. Otherwise, or when it holds none, it starts over with `seed`.
   */
  const openUser = async (seed: () => Promise<AppState> | AppState, resume: boolean): Promise<{ state: AppState; mem: Memory }> => {
    let state: AppState | null = null;
    let numbers: Numbers | null = null;
    /** The Chat conversation is still under "other", from before it had a group of its own in Memory. */
    let chatUnderOther = false;
    if (resume) {
      const memory = await readMemory(sunday); // this week and the 26 before it; Memory keeps the rest
      const own = (memory.other as OtherOfApp).app;
      chatUnderOther = (memory.other as OtherOfApp).chat !== undefined;
      if (own?.version === 1) {
        // Opening the app today counts toward the streak: tell the backend, and get today's numbers back.
        const date = todayOf(own, sunday);
        numbers = await saveMemory({ daily: { app_opens: [date] } }, date);
        if (numbers) {
          if (!memory.daily.app_opens.includes(date)) memory.daily.app_opens = [...memory.daily.app_opens, date].sort();
          const opened = fromMemory(memory, numbers, o.initial());
          if (opened) {
            showNumbers(opened.state, numbers);
            // A new week since the last visit: the Today conversation in Memory is last week's, so today starts fresh.
            state = opened.newWeek ? Today.startDay(opened.state) : opened.state;
          }
        }
      }
    }
    if (!state || !numbers) {
      // The first time with this Memory, or a start over: put there what the app has.
      state = await seed();
      numbers = await replaceMemory(toMemory(state, sunday), todayOf(state, sunday));
      if (!numbers) throw new Error("The backend has no weekly goal and plan to work the numbers out from.");
      showNumbers(state, numbers);
      // The greeting was written before the backend's numbers were in: write it again with them.
      if (state.today.entries.length <= 1) state = Today.startDay(state);
      chatUnderOther = false;
    }
    registerTable(Object.values(state.tableActivities ?? {})); // picks from the activity table, known again before anything renders
    // With the backend, suggestions come from the activity table, through Memory.
    state = { ...state, suggestSource: "table" };
    showNumbers(state, numbers);

    const mem = toMemory(state, sunday);
    // The app's own part as it is now (a fresh greeting, this week's Sunday). A conversation still under
    // "other" moves to Memory's chat group here: saved there first, then taken out of "other".
    await saveMemory(chatUnderOther ? { chat: mem.chat, other: mem.other } : { other: mem.other });
    if (chatUnderOther) await sendChanges({ save: null, remove: [{ kind: "other", key: "chat" }] });
    return { state, mem };
  };

  /** What a demo user starts from when Memory holds nothing of theirs yet. */
  const startOf = (personaId: string): AppState => {
    const fresh = o.initial();
    return personaId === fresh.personaId ? fresh : o.reduce(fresh, { type: "loadPersona", personaId });
  };

  // Which demo user the app was showing. None yet: the one a visitor starts as. (What was saved
  // before each demo user had a Memory of their own is left where it is, and not brought over.)
  const known = new Set(PERSONAS.map((p) => p.id));
  const kept = await readDemoUser();
  const shown = kept && known.has(kept) ? kept : null;
  const first = shown ? null : o.initial();
  if (first) await showDemoUser(first.personaId);
  else useDemoUser(shown!);
  const opened = await openUser(() => first ?? startOf(shown!), true);

  let current = opened.state;
  /** What Memory holds, as far as the app knows. null: a step failed part-way, so it has to be read again. */
  let mem: Memory | null = opened.mem;

  /** What Memory holds, read again from the backend when the app can't be sure any more. */
  const held = async (): Promise<Memory> => {
    if (mem) return mem;
    const numbers = await readNumbers(todayOf(current, sunday));
    const there = numbers && fromMemory(await readMemory(sunday), numbers, o.initial());
    if (!there) throw new Error("Memory can't be read back.");
    // Laid out the way the app lays its own state out, so the two can be compared entry by entry.
    return toMemory(there.state, sunday);
  };

  const step = async (action: Action) => {
    const prev = current;
    const mark = Today.idsMark();
    const draft = Today.withIds(mark, () => o.reduce(prev, action));
    if (draft === prev) return;
    if (onlyTheScreenChanged(prev, draft)) {
      // Closing the toast after a step that didn't go through is one of these: it closes, and stays closed.
      current = draft;
      o.show(draft);
      return;
    }
    // Another demo user, Reset, or Fresh start once more ("Back to onboarding": a new user, also when
    // Fresh start is the one on screen): on to that user's own Memory.
    const freshAgain = action.type === "loadPersona" && action.personaId === "fresh";
    if (prev.personaId !== draft.personaId || action.type === "reset" || freshAgain) {
      const before = numbersFor(prev);
      try {
        useDemoUser(draft.personaId);
        // A demo user with a name carries on where they were. Fresh start is a new user every time,
        // and so is what Reset leads to: their Memory starts over.
        const next = await openUser(() => draft, action.type === "loadPersona" && draft.personaId !== "fresh");
        // Which demo user is on screen is saved last, once their Memory is open: if any of this
        // fails, what a reload would open is still the demo user from before.
        await showDemoUser(draft.personaId);
        current = next.state;
        mem = next.mem;
        o.show(current);
      } catch (e) {
        // The screen still shows the demo user from before: Memory and the numbers are theirs again,
        // and Memory is read anew before the next step.
        useDemoUser(prev.personaId);
        showNumbers(prev, before);
        mem = null;
        throw e;
      }
      // Reset: every other demo user's Memory is emptied too; each starts from their own content when
      // next picked. It comes last, so the screen is never left on a demo user whose Memory is gone.
      if (action.type === "reset") await forgetDemoUsers([...known].filter((id) => id !== draft.personaId));
      return;
    }

    const target = toMemory(draft, sunday);
    // The first sync of a real Fitbit: Memory starts over with the user's own weeks.
    const startOver = !prev.fitbitWeek && !!draft.fitbitWeek;

    if (!startOver && numbersKey(prev) === numbersKey(draft)) {
      current = draft;
      o.show(draft);
      // A reply the agent is still writing: on screen now, saved by the step that finishes it.
      if ((action.type === "addMessage" || action.type === "updateMessage") && action.unfinished) return;
      // If this doesn't get through, `mem` stays as it was and the next step sends this change too.
      const changes = memoryChanges(await held(), target, sunday);
      if (changes.save || changes.remove.length) await sendChanges(changes);
      mem = target;
      return;
    }

    const date = todayOf(draft, sunday);
    let after: Numbers | null;
    try {
      after = startOver ? await replaceMemory(target, date) : await sendChanges(memoryChanges(await held(), target, sunday), date);
      if (!after) throw new Error("The backend has no weekly goal and plan to work the numbers out from.");
    } catch (e) {
      mem = null; // part of it may have been stored: read Memory again before the next step
      throw e;
    }
    mem = target;
    numbersAhead(draft, after);
    const done = Today.withIds(mark, () => o.reduce(prev, action));
    showNumbers(done, after);
    current = done;
    o.show(done);
    // What the step says differently now that it had the new numbers (a sentence, a trophy line).
    const said = toMemory(done, sunday);
    const rest = memoryChanges(target, said, sunday);
    if (rest.save || rest.remove.length) await sendChanges(rest);
    mem = said;
  };

  let queue: Promise<void> = Promise.resolve();
  const session: MemorySession = {
    dispatch(action) {
      queue = queue.then(() => step(action)).catch((e) => {
        console.warn("A step wasn't saved to the backend.", e);
        current = { ...current, toast: NOT_SAVED };
        o.show(current);
      });
    },
    settled: () => queue,
    today: (s) => todayOf(s, sunday),
  };
  return { state: opened.state, session };
}
