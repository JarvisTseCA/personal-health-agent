/**
 * memoryClient.ts: readMemory(date) sends the date, so the backend answers with the recent part
 * of Memory (this week and the 26 before it). And each demo user has a Memory of their own: the
 * calls go out under the id of the one on screen, and which one that is, is kept under the browser's id.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { BASE } from "./backend";
import { forgetDemoUsers, readDemoUser, readMemory, showDemoUser, useDemoUser } from "./memoryClient";
import type { Memory } from "./memoryTypes";
import { memoryUserOf, USER_ID } from "./userId";

afterEach(() => {
  vi.unstubAllGlobals();
  useDemoUser("fresh");
});

const aMemory = { who: { name: "Alex", fitbit_connected: null }, goals: [] } as unknown as Memory;

function stubFetch(reply: { ok: boolean; status?: number; body?: unknown }) {
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => ({
    ok: reply.ok,
    status: reply.status ?? (reply.ok ? 200 : 500),
    json: async () => reply.body,
    text: async () => "nope",
  }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const userOf = (url: string) => new URLSearchParams(url.split("?")[1]).get("user_id");

describe("readMemory", () => {
  it("makes one GET to /memory with the demo user on screen and the date, and returns the reply's memory", async () => {
    const fetchMock = stubFetch({ ok: true, body: { memory: aMemory } });
    useDemoUser("alex");

    const memory = await readMemory("2026-11-23");

    expect(memory).toEqual(aMemory);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url.startsWith(`${BASE}/memory?`)).toBe(true);
    const query = new URLSearchParams(url.split("?")[1]);
    expect(query.get("user_id")).toBe(`${USER_ID}.alex`);
    expect(query.get("date")).toBe("2026-11-23");
    expect(init?.method).toBe("GET");
  });

  it("throws when the backend does not answer ok", async () => {
    stubFetch({ ok: false, status: 503 });
    await expect(readMemory("2026-11-23")).rejects.toThrow(/503/);
  });
});

describe("the demo users", () => {
  it("each has a Memory user of their own, apart from the browser's id", () => {
    expect(memoryUserOf("maya")).toBe(`${USER_ID}.maya`);
    expect(memoryUserOf("alex")).not.toBe(memoryUserOf("maya"));
    expect(memoryUserOf("fresh")).not.toBe(USER_ID);
  });

  it("showDemoUser keeps who is on screen under the browser's id, and Memory is theirs from then on", async () => {
    const fetchMock = stubFetch({ ok: true, body: { ok: true, memory: aMemory } });

    await showDemoUser("maya");

    const [url, init] = fetchMock.mock.calls[0];
    expect(userOf(url)).toBe(USER_ID);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({ other: { demo_user: { personaId: "maya" } } });

    await readMemory("2026-11-23");
    expect(userOf(fetchMock.mock.calls[1][0])).toBe(`${USER_ID}.maya`);
  });

  it("readDemoUser reads it back from the browser's own part of Memory", async () => {
    const fetchMock = stubFetch({ ok: true, body: { memory: { other: { demo_user: { personaId: "jordan" } } } } });

    expect(await readDemoUser()).toBe("jordan");

    const [url] = fetchMock.mock.calls[0];
    expect(userOf(url)).toBe(USER_ID);
    expect(new URLSearchParams(url.split("?")[1]).get("group")).toBe("other");
  });

  it("readDemoUser is null while Memory has kept none", async () => {
    stubFetch({ ok: true, body: { memory: { other: {} } } });
    expect(await readDemoUser()).toBeNull();
  });

  it("forgetDemoUsers empties the Memory of each one named, and of no one else", async () => {
    const fetchMock = stubFetch({ ok: true, body: { ok: true } });

    await forgetDemoUsers(["maya", "alex"]);

    expect(fetchMock.mock.calls.map(([url, init]) => [userOf(url), init?.method])).toEqual([
      [`${USER_ID}.maya`, "DELETE"],
      [`${USER_ID}.alex`, "DELETE"],
    ]);
  });
});
