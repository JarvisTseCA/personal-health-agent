import { describe, expect, it } from "vitest";
import type { SessionWithCredit } from "./met";
import { sessionMeta } from "./sessionMeta";

const session = (over: Partial<SessionWithCredit>): SessionWithCredit => ({
  id: "s1", variantId: "walk-brisk", durationMin: 30, dayIndex: 2,
  source: "fitbit", confirmed: true,
  familyId: "walk", met: 4.8, intensity: "moderate", credit: 2.4,
  ...over,
});

describe("workout meta line", () => {
  it("adds start time and rounded heart rate to a confirmed Fitbit workout", () => {
    const s = session({ startTime: "6:10 pm", avgHeartRate: 139.6 });
    expect(sessionMeta(s, "Brisk", 4.8)).toBe("Brisk, 4.8 MET, from Fitbit at 6:10 pm, average heart rate 140");
  });

  it("leaves out heart rate when Fitbit did not record one", () => {
    const s = session({ startTime: "7:05 am" });
    expect(sessionMeta(s, "Brisk", 4.8)).toBe("Brisk, 4.8 MET, from Fitbit at 7:05 am");
  });

  it("shows the conservative MET and details on an unconfirmed Fitbit workout", () => {
    const s = session({ confirmed: false, band: "fairly", met: 3, startTime: "6:10 pm", avgHeartRate: 121 });
    expect(sessionMeta(s, "Brisk", 4.8)).toBe("Unconfirmed, counted at 3 MET, from Fitbit at 6:10 pm, average heart rate 121");
  });

  it("keeps a manual workout's wording unchanged", () => {
    const s = session({ source: "manual" });
    expect(sessionMeta(s, "Brisk", 4.8)).toBe("Brisk, 4.8 MET, logged by you");
  });
});
