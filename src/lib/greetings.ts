/**
 * The agent's opening lines: short, by name, and not the same one every time.
 *
 * Today's check-in opens with one of ten lines, picked at random, and then says the time planned
 * for today (today.ts, startDay). Chat opens with one of ten of its own (ChatScreen.tsx). Two
 * kinds of day have a fixed line instead: a day off, and a day in a week whose trophy is earned.
 *
 * "{name}" is where the user's name goes. Without a name the line leaves it out, with the comma
 * before it: "Hey Kate, how's your day going?" becomes "Hey, how's your day going?".
 */
import { cleanName } from "./userName";

export const TODAY_OPENERS: readonly string[] = [
  "Ready to move today, {name}?",
  "What's the workout plan today, {name}?",
  "Ready for today's session, {name}?",
  "How's your energy for a workout today, {name}?",
  "Up for a quick session today, {name}?",
  "Ready to kick off today's training, {name}?",
  "What kind of movement feels good today, {name}?",
  "Ready to hit today's activity goal, {name}?",
  "Let's get moving, {name}. What are we doing?",
  "Feeling ready to train today, {name}?",
];

/** The week's trophy is earned already. The time planned for today still follows. */
export const TROPHY_OPENER = "You've earned this week's trophy, {name}, so anything today is a bonus.";

/** A day off: nothing follows. */
export const DAY_OFF_OPENER = "Today is a day off, {name}. Rest up; see you tomorrow.";

export const CHAT_GREETINGS: readonly string[] = [
  "Hey {name}, how's your day going?",
  "What's on your mind today, {name}?",
  "Anything you want to check in on, {name}?",
  "Hey {name}, how are you feeling today?",
  "Want to check your stats or goals, {name}?",
  "What can I help you with today, {name}?",
  "Ready when you are, {name}.",
  "Want a quick look at your progress, {name}?",
  "Need to tweak your plan or goals, {name}?",
  "Hey {name}! Where should we start?",
];

/** A line with the user's name in it, or without the name and the comma before it when they gave none. */
export function addressed(line: string, name: string | undefined): string {
  const n = cleanName(name);
  return n ? line.replace("{name}", () => n) : line.replace(/,? \{name\}/, "");
}

/**
 * Which of `count` lines to say: `chance` (0 up to 1) picks among the ones `not` doesn't rule out,
 * so the line said last time doesn't come twice running. With all of them ruled out, among all.
 */
export function pickIndex(count: number, chance: number, not: (index: number) => boolean = () => false): number {
  const all = Array.from({ length: count }, (_, i) => i);
  const open = all.filter((i) => !not(i));
  const from = open.length ? open : all;
  return from[Math.min(from.length - 1, Math.floor(chance * from.length))];
}
