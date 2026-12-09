/**
 * What the backend page says about each box: the words on its card, and its steps.
 * The names, the sentences and "Used in" are the ones the team agreed on.
 */
import { describe, expect, it } from "vitest";
import { BOXES, boxOf } from "./boxes";

const AGREED: [string, string, string][] = [
  ["Fitbit sync", "Brings the user's workouts and heart rate into Memory. In the demo the Fitbit data is simulated unless a real Fitbit is connected.", "Today"],
  ["Daily suggestion", "Picks today's workout and four backups. The code works out the numbers and narrows the activity table; Jev only chooses, in three calls: which kind of activity, which activity, and how long.", "Today"],
  ["Chat", "Checks each message first: urgent words get a fixed safety reply, some questions a fixed answer. The rest go to ChatGPT.", "Chat"],
  ["Save user data", "Remembers each user: profile, goal and weekly plan, workouts. Works out every number on the screens: MET-hours, streak, goal.", "Today, Progress, Chat"],
  ["Fitbit", "The user's watch. Sends workouts and heart rate.", "Today"],
  ["Jev", "A model that picks one workout from the activities the code already checked. In Chat it also answers the code's questions about each message: is it urgent, does it ask for medical advice, is it on topic, does it change a setting.", "Today, Chat"],
  ["ChatGPT", "Writes the Chat reply once the checks pass, using this user's numbers from Memory.", "Chat"],
  ["Database", "Where Memory keeps everything (SQLite).", "Today, Progress, Chat"],
];

describe("the boxes of the backend page", () => {
  it("are the eight of the diagram, with the agreed words", () => {
    expect(BOXES.map((b) => [b.name, b.blurb, b.usedIn])).toEqual(AGREED);
    expect(new Set(BOXES.map((b) => b.id)).size).toBe(8);
    for (const box of BOXES) expect(boxOf(box.id)).toBe(box);
  });

  it("each say how they work in a few steps, and each step in a few lines", () => {
    for (const box of BOXES) {
      expect(box.head).toMatch(/:$/);
      expect(box.steps.length).toBeGreaterThanOrEqual(3);
      expect(box.steps.length).toBeLessThanOrEqual(6);
      expect(new Set(box.steps.map((s) => s.title)).size).toBe(box.steps.length);
      for (const step of box.steps) {
        expect(step.title).not.toMatch(/^[#\d]/);  // the page writes "# 1" in front itself
        expect(step.lines.length).toBeGreaterThan(0);
      }
    }
  });

  it("keep every line short enough for the card, and free of tabs and trailing spaces", () => {
    for (const box of BOXES) {
      for (const line of [box.head, ...box.steps.flatMap((s) => [`# 9 ${s.title}`, ...s.lines])]) {
        expect([...line].length, line).toBeLessThanOrEqual(50);
        expect(line, line).not.toMatch(/\t|\s$/);
      }
    }
  });

  it("Daily suggestion spells out what each decline reason rules out, and Jev's three questions", () => {
    const text = boxOf("daily").steps.flatMap((s) => s.lines).join("\n");
    for (const reason of ["Did this recently", "Not in the mood for this", "Other", "Too tired", "Something hurts", "Weather", "Can't access it"]) {
      expect(text).toContain(`"${reason}"`);
    }
    for (const call of ["call 1: which kind of activity?", "call 2: which activity, in each category?", "call 3: how long, for each pick?"]) {
      expect(text).toContain(call);
    }
  });

  it("Fitbit sync says which step the frontend does", () => {
    const last = boxOf("fitbitsync").steps.at(-1)!;
    expect(last.title).toBe("the frontend names the activity and saves it");
    expect(last.lines[0]).toBe("(this step runs in the frontend, not the backend)");
  });
});
