/**
 * The calls the app makes when it runs with the backend: read Memory, tell it what changed,
 * and get the numbers back (backend/app/main.py: /api/memory and /api/numbers). Memory is the
 * one of the demo user on screen; the last part of this file switches between them.
 *
 * Every call that changes Memory can say which day it is in the app (`date`); the reply then
 * carries the numbers as they are after the change, so the app never has to work one out.
 * Each function throws when the backend can't be reached or refuses the request.
 */
import { BASE } from "./backend";
import type { Memory, MemoryPart, Numbers } from "./memoryTypes";
import type { MemoryChanges } from "./toMemory";
import { memoryUser, memoryUserOf, setDemoUser, USER_ID } from "./userId";

/** Memory is the demo user's on screen (userId.ts), unless a call names another `user`. */
function url(path: string, date?: string, user: string = memoryUser()): string {
  const day = date ? `&date=${date}` : "";
  return `${BASE}${path}?user_id=${encodeURIComponent(user)}${day}`;
}

async function call(path: string, method: string, date?: string, body?: unknown): Promise<{ memory?: Memory; numbers?: Numbers | null }> {
  const res = await fetch(url(path, date), {
    method,
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  if (!res.ok) throw new Error(`${method} /api${path} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

/**
 * What Memory holds about this user, as the backend gives it to the app: this week and the
 * 26 weeks before it. Memory itself keeps everything, however far back it goes; the totals in
 * the numbers (the streak, the trophies) count all of it. `date` is any day of this week.
 * The reply also carries the numbers for `date`; they are left alone here. The app asks for
 * the numbers of its own today, after it has saved today's open (memorySession.ts).
 */
export async function readMemory(date: string): Promise<Memory> {
  return (await call("/memory", "GET", date)).memory!;
}

/** The numbers for one day. null: Memory has no weekly goal and plan yet, so there is nothing to work out. */
export async function readNumbers(date: string): Promise<Numbers | null> {
  return (await call("/numbers", "GET", date)).numbers ?? null;
}

/** Save any part of Memory. With `date`, the numbers after the save come back. */
export async function saveMemory(part: MemoryPart, date?: string): Promise<Numbers | null> {
  return (await call("/memory", "POST", date, part)).numbers ?? null;
}

/**
 * Tell the backend what a step changed: first the parts to save, then the entries to take out
 * (one that is already gone is fine). With `date`, the numbers after all of it come back, in
 * the reply to the last change, so a step is usually one request.
 */
export async function sendChanges(changes: MemoryChanges, date?: string): Promise<Numbers | null> {
  let numbers: Numbers | null | undefined; // undefined: not asked for yet
  const removals = changes.remove.length;
  if (changes.save) {
    const after = await saveMemory(changes.save, removals ? undefined : date);
    if (date && !removals) numbers = after;
  }
  for (const [i, { kind, key }] of changes.remove.entries()) {
    const last = date && i === removals - 1 ? date : undefined;
    const res = await fetch(url(`/memory/${kind}/${encodeURIComponent(key)}`, last), { method: "DELETE" });
    if (!res.ok && res.status !== 404) throw new Error(`DELETE /api/memory/${kind}/${key} failed: ${res.status}`);
    if (last && res.ok) numbers = ((await res.json()) as { numbers?: Numbers | null }).numbers ?? null;
  }
  if (!date) return null;
  return numbers === undefined ? readNumbers(date) : numbers;
}

/** Start this user over in Memory with exactly this: forget everything, then save it all. */
export async function replaceMemory(memory: Memory, date: string): Promise<Numbers | null> {
  await call("/memory", "DELETE");
  return saveMemory(memory, date);
}

// --- The demo users ------------------------------------------------------------------------------
// Each demo user has a Memory of their own (memoryUserOf in userId.ts). Which one the app is
// showing is kept in Memory too, under the browser's own id, so opening the app again carries on
// with the same demo user.

/** The name, in Memory's "other" group, that keeps which demo user the app is showing. */
const DEMO_USER = "demo_user";

/** Memory is this demo user's from now on, without a word to the backend: the app already knows it showed them last. */
export function useDemoUser(personaId: string): void {
  setDemoUser(personaId);
}

/** The demo user the app was showing when it was last open. null: it hasn't shown one yet. */
export async function readDemoUser(): Promise<string | null> {
  const res = await fetch(`${url("/memory", undefined, USER_ID)}&group=other`);
  if (!res.ok) throw new Error(`GET /api/memory failed: ${res.status} ${await res.text()}`);
  const kept = ((await res.json()) as { memory?: { other?: Record<string, unknown> } }).memory?.other?.[DEMO_USER];
  const id = (kept as { personaId?: unknown } | undefined)?.personaId;
  return typeof id === "string" && id ? id : null;
}

/** From now on Memory is this demo user's, and the next time the app opens it shows them again. */
export async function showDemoUser(personaId: string): Promise<void> {
  setDemoUser(personaId);
  const res = await fetch(url("/memory", undefined, USER_ID), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ other: { [DEMO_USER]: { personaId } } }),
  });
  if (!res.ok) throw new Error(`POST /api/memory failed: ${res.status} ${await res.text()}`);
}

/** Reset: forget everything Memory holds about these demo users. Each starts from their own content when next shown. */
export async function forgetDemoUsers(personaIds: string[]): Promise<void> {
  for (const id of personaIds) {
    const res = await fetch(url("/memory", undefined, memoryUserOf(id)), { method: "DELETE" });
    if (!res.ok) throw new Error(`DELETE /api/memory failed: ${res.status} ${await res.text()}`);
  }
}
