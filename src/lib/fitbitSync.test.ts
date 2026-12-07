import { describe, expect, it } from "vitest";
import { importFitbit } from "./fitbit";
import { syncDue, syncedLine } from "./fitbitSync";
import { initialState, reducer } from "../state/store";

// Sunday, Dec 6, 2026 at 10:00 local time.
const NOW = new Date(2026, 11, 6, 10, 0);

/** An ISO time `min` minutes before NOW. */
function minutesAgo(min: number): string {
  return new Date(NOW.getTime() - min * 60_000).toISOString();
}

describe("syncDue", () => {
  it("is due when the Fitbit has never synced", () => {
    expect(syncDue(undefined, NOW)).toBe(true);
  });

  it("is due exactly 15 minutes after the last sync", () => {
    expect(syncDue(minutesAgo(15), NOW)).toBe(true);
  });

  it("is not due a second before 15 minutes", () => {
    expect(syncDue(new Date(NOW.getTime() - 15 * 60_000 + 1000).toISOString(), NOW)).toBe(false);
  });

  it("is not due right after a sync", () => {
    expect(syncDue(minutesAgo(0), NOW)).toBe(false);
  });

  it("uses the minutes it is given", () => {
    expect([syncDue(minutesAgo(4), NOW, 5), syncDue(minutesAgo(5), NOW, 5)]).toEqual([false, true]);
  });

  it("is due when the saved time can't be read", () => {
    expect(syncDue("not a time", NOW)).toBe(true);
  });
});

describe("syncedLine", () => {
  it("says the Fitbit has not synced before the first sync", () => {
    expect(syncedLine(undefined, NOW)).toBe("Fitbit not synced yet");
  });

  it("gives only the time for a sync earlier today", () => {
    expect(syncedLine(new Date(2026, 11, 6, 9, 41).toISOString(), NOW)).toBe("Fitbit synced at 9:41 am");
  });

  it("writes noon and midnight as 12", () => {
    const lines = [new Date(2026, 11, 6, 0, 5), new Date(2026, 11, 6, 12, 0)].map((d) => syncedLine(d.toISOString(), NOW));
    expect(lines).toEqual(["Fitbit synced at 12:05 am", "Fitbit synced at 12:00 pm"]);
  });

  it("says yesterday for a sync on the day before", () => {
    expect(syncedLine(new Date(2026, 11, 5, 18, 10).toISOString(), NOW)).toBe("Fitbit synced yesterday at 6:10 pm");
  });

  it("gives the date for a sync two or more days ago", () => {
    expect(syncedLine(new Date(2026, 11, 3, 7, 5).toISOString(), NOW)).toBe("Fitbit synced Dec 3 at 7:05 am");
  });

  it("says yesterday across a month boundary", () => {
    const morning = new Date(2026, 11, 1, 8, 0);
    expect(syncedLine(new Date(2026, 10, 30, 21, 30).toISOString(), morning)).toBe("Fitbit synced yesterday at 9:30 pm");
  });

  it("says the Fitbit has not synced when the saved time can't be read", () => {
    expect(syncedLine("not a time", NOW)).toBe("Fitbit not synced yet");
  });
});

describe("a real Fitbit sync", () => {
  it("remembers when it synced", () => {
    const syncedAt = minutesAgo(0);
    const s = reducer(initialState("alex"), { type: "fitbitSync", data: importFitbit({ workouts: [], vo2: [] }, NOW), syncedAt });
    expect(s.fitbitSyncedAt).toBe(syncedAt);
  });
});
