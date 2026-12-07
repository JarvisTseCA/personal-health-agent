/**
 * When a real Fitbit should sync again, and how Today words the last sync.
 * Times are the user's local time, so "yesterday" means the user's yesterday.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The saved ISO time as a Date, or null when there is none or it can't be read. */
function parsed(at: string | undefined): Date | null {
  if (!at) return null;
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * True when the last real sync was at least `minMinutes` ago, or never happened.
 * A time that can't be read counts as never, so a bad save doesn't stop syncing.
 */
export function syncDue(lastSyncedAt: string | undefined, now: Date, minMinutes = 15): boolean {
  const last = parsed(lastSyncedAt);
  return !last || now.getTime() - last.getTime() >= minMinutes * 60_000;
}

/** "6:10 pm", in the same style as Fitbit's workout times (clockTime in fitbit.ts). */
function clock(d: Date): string {
  const h = d.getHours();
  return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** Whole local days from `a` to `b`, counted by calendar date, not 24-hour spans. */
function daysBetween(a: Date, b: Date): number {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
  return day(b) - day(a);
}

/** Today's line about the last sync: "Fitbit synced at 9:41 am", with the day when it wasn't today. */
export function syncedLine(lastSyncedAt: string | undefined, now: Date): string {
  const last = parsed(lastSyncedAt);
  if (!last) return "Fitbit not synced yet";
  const days = daysBetween(last, now);
  const when = days <= 0 ? "" : days === 1 ? "yesterday " : `${MONTHS[last.getMonth()]} ${last.getDate()} `;
  return `Fitbit synced ${when}at ${clock(last)}`;
}
