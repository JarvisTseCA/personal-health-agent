/**
 * Jev reads a typed answer on the Today tab, through the backend (backend/app/today_read.py).
 * ChatGPT isn't used on Today; it answers in the Chat tab only.
 *
 * readTyped gives back what kind of message it is (an answer, or which kind of question) and the
 * fields the buttons would give. It gives back null when there's no backend, no Jev key, or a slow
 * or failed answer: the app then reads the text with its own word rules, as before.
 */
import type { TypedRead } from "../state/today";
import { BASE, backendHealth } from "./backend";

/** Whether Jev is connected: the backend answers and has TYPESAFE_API_KEY. Checked once per page load. */
export async function jevLive(): Promise<boolean> {
  return (await backendHealth())?.jev === "live";
}

/** How long Today waits before it reads the answer itself (the user is looking at a typing dot). */
export const READ_WAIT_MS = 8000;

export async function readTyped(step: string, question: string, text: string): Promise<TypedRead | null> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), READ_WAIT_MS);
  try {
    const res = await fetch(`${BASE}/today/read`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step, question, text }), signal: stop.signal,
    });
    return res.ok ? ((await res.json()) as TypedRead) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
