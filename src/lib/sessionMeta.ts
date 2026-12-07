/**
 * The small line under a workout in the Progress list.
 *   confirmed Fitbit   → "Brisk, 4.8 MET, from Fitbit at 6:10 pm, average heart rate 140"
 *   unconfirmed Fitbit → "Unconfirmed, counted at 3 MET, from Fitbit at 6:10 pm"
 *   manual             → "Brisk, 4.8 MET, logged by you"
 */
import type { SessionWithCredit } from "./met";

export function sessionMeta(s: SessionWithCredit, variantLabel: string, variantMet: number): string {
  // An unconfirmed bout counts at its band's floor, so show that MET, not the variant's.
  const effort = s.confirmed ? `${variantLabel}, ${variantMet} MET` : `Unconfirmed, counted at ${s.met} MET`;
  if (s.source !== "fitbit") return `${effort}, logged by you`;
  // Only a real Fitbit sync carries these, so each is added only when present.
  const time = s.startTime ? ` at ${s.startTime}` : "";
  const hr = s.avgHeartRate != null ? `, average heart rate ${Math.round(s.avgHeartRate)}` : "";
  return `${effort}, from Fitbit${time}${hr}`;
}
