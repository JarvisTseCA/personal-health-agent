/**
 * The right side of the website: the presenter's controls, in four blocks under small titles.
 * The first two are controls: Setup (the demo user and the day) and Shortcuts (past onboarding
 * or back to it, the check-in again, the whole demo again). The last two are to read only
 * (where suggestions come from, what the backend is running on), with one button under the
 * backend's status: the way to the page about the backend.
 *
 * These tests draw the panel to text. What it asks the backend once it is on the page (its
 * effects) needs a browser; what it then says is checked here through the two pieces that say it.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { PERSONAS } from "../data/mockFitbit";
import { DemoFrameContext } from "../demo/frame";
import type { DemoFrame } from "../demo/types";
import type { BackendHealth } from "../services/backend";
import { showNumbers } from "../services/numbers";
import { numbersLike } from "../services/numbers.testkit";
import { isHidden } from "../state/screens";
import { initialState, personaProfile, reducer, StoreProvider } from "../state/store";
import type { AppState } from "../state/types";
import { BackendStatus, DemoPanel, SCENARIOS, scenarioLabel, SEE_BACKEND, SMALL_PRINT, suggestionsFrom } from "./DemoPanel";

afterEach(() => showNumbers(null, null));

/** What the page shows, as text: "app's" and not "app&#x27;s". */
const asRead = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

/**
 * The panel as HTML. Without a state it is a new visitor's: Fresh start, at onboarding. A page
 * drawn to text can't take steps, so another user's state is handed in the way a demo image's is.
 */
function panel(state?: AppState, away = false): string {
  const drawn = <DemoPanel go={() => {}} away={away} seeBackend={() => {}} />;
  const frame = state && ({ screen: "today", state, view: {}, ms: 0 } satisfies DemoFrame);
  return asRead(renderToStaticMarkup(
    <StoreProvider>{frame ? <DemoFrameContext.Provider value={frame}>{drawn}</DemoFrameContext.Provider> : drawn}</StoreProvider>,
  ));
}

/** Alex: a demo user with a name, past onboarding. */
const alex = () => reducer(initialState(), { type: "loadPersona", personaId: "alex" });
/** Fresh start after "Skip onboarding": past onboarding without going through it. */
function skipped(): AppState {
  const fresh = initialState();
  return reducer(fresh, { type: "completeOnboarding", profile: personaProfile(fresh), plan: fresh.plan });
}
/** The panel for a new visitor, for Fresh start past onboarding, and for a demo user with a name. */
const panels = () => [panel(), panel(skipped()), panel(alex())];

/** The four blocks, in the order they come. */
const blocks = (html: string) => [...html.matchAll(/<section\b[^>]*>.*?<\/section>/gs)].map(([all]) => all);
const titles = (html: string) => [...html.matchAll(/<h3>([^<]+)<\/h3>/g)].map(([, title]) => title);
const buttons = (html: string) => [...html.matchAll(/<button\b[^>]*>(.*?)<\/button>/gs)].map(([, inner]) => inner.replace(/<[^>]+>/g, "").trim());
/** The opening tag of the button with this text. */
function button(html: string, text: string): string {
  const found = html.match(new RegExp(`<button\\b[^>]*>${text}</button>`));
  if (!found) throw new Error(`No button called ${text}`);
  return found[0];
}

/** Summary is hidden for now (state/screens.ts); its button comes back with it. */
const openSummary = isHidden("summary") ? [] : ["Open Summary"];

describe("the demo controls", () => {
  it("come in four blocks under their titles, in this order", () => {
    for (const html of panels()) {
      expect(blocks(html)).toHaveLength(4);
      expect(titles(html)).toEqual(["Setup", "Shortcuts", "Suggestions from", "Backend status"]);
      expect(blocks(html).map(titles)).toEqual([["Setup"], ["Shortcuts"], ["Suggestions from"], ["Backend status"]]);
    }
  });

  it("Setup: the demo user and the pretend day, and nothing to press", () => {
    for (const html of panels()) {
      const [first] = blocks(html);
      expect(first).toContain('<label for="persona">Scenario</label>');
      expect(first).toContain('<label for="pretend-today">Pretend today is</label>');
      // Nothing here carries a screen's name as its id: the address ends in that name (#today),
      // and the browser's Back would put the keyboard on whatever has it.
      expect(html).not.toMatch(/ id="(onboarding|today|progress|chat|summary|showcase|settings)"/);
      expect(first.indexOf("Scenario")).toBeGreaterThan(-1);
      expect(first.indexOf("Pretend today is")).toBeGreaterThan(first.indexOf("Scenario"));
      expect(buttons(first)).toEqual([]);
      // Every demo user can be picked, and so can every day of the week.
      expect(first.match(/<option\b/g)).toHaveLength(PERSONAS.length + 7);
    }
  });

  it("Scenario lists Fresh start first, and says after each name what kind of user it is", () => {
    const listed = [...blocks(panel())[0].matchAll(/<option value="([a-z]+)"[^>]*>([^<]+)<\/option>/g)].map(([, id, text]) => [id, text]);
    expect(listed).toEqual([
      ["fresh", "Fresh start – New user"],
      ["maya", "Maya – Time-starved starter"],
      ["alex", "Alex – Busy habit builder"],
      ["jordan", "Jordan – Weekend warrior"],
      ["sam", "Sam – Shift-work regular"],
      ["priya", "Priya – Dedicated trainer"],
    ]);
    // Every demo user is listed once, under its own name and kind.
    expect(SCENARIOS.map((p) => p.id).sort()).toEqual(PERSONAS.map((p) => p.id).sort());
    for (const p of PERSONAS) expect(scenarioLabel(p)).toBe(`${p.name} – ${p.type}`);
    // Only what Scenario lists changed: the demo users themselves keep their order and their names.
    expect(PERSONAS[0].id).toBe("maya");
    expect(PERSONAS.find((p) => p.id === "fresh")!.name).toBe("Fresh start");
  });

  it("Shortcuts: past onboarding or back to it first, then the check-in again, then the whole demo", () => {
    const [fresh, past, named] = panels().map((html) => buttons(blocks(html)[1]));
    expect(fresh).toEqual(["Skip onboarding", "Restart check-in", ...openSummary, "Reset demo"]);
    expect(past).toEqual(["Back to onboarding", "Restart check-in", ...openSummary, "Reset demo"]);
    expect(named).toEqual(["Restart check-in", ...openSummary, "Reset demo"]);
  });

  it("Skip onboarding is there until onboarding is done, and Restart check-in waits for it", () => {
    const fresh = panel();
    expect(buttons(fresh)).toEqual(["Skip onboarding", "Restart check-in", ...openSummary, "Reset demo", SEE_BACKEND]);
    expect(button(fresh, "Restart check-in")).toContain("disabled");
    expect(button(fresh, "Reset demo")).not.toContain("disabled");

    const named = panel(alex());
    expect(buttons(named)).toEqual(["Restart check-in", ...openSummary, "Reset demo", SEE_BACKEND]);
    expect(button(named, "Restart check-in")).not.toContain("disabled");
  });

  it("the small print comes last, under the four blocks: what in this build is simulated", () => {
    expect(SMALL_PRINT).toBe("Demo build. Fitbit data and VO2 max readings are simulated unless a real Fitbit is connected through the backend.");
    for (const html of [...panels(), panel(alex(), true)]) {
      expect(html.endsWith(`</section><p class="small-print">${SMALL_PRINT}</p></aside>`)).toBe(true);
      expect(html.split(SMALL_PRINT)).toHaveLength(2);
      // Text to read: not one of the blocks, and nothing to press in it.
      expect(blocks(html)).toHaveLength(4);
      expect(blocks(html).join("")).not.toContain("Demo build.");
    }
  });

  it("Back to onboarding takes Skip onboarding's place once Fresh start is past onboarding", () => {
    const past = panel(skipped());
    expect(buttons(past)).toEqual(["Back to onboarding", "Restart check-in", ...openSummary, "Reset demo", SEE_BACKEND]);
    expect(button(past, "Back to onboarding")).not.toContain("disabled");
    expect(button(past, "Restart check-in")).not.toContain("disabled");
    // In the same place: first in Shortcuts.
    const [first, second] = blocks(past);
    expect(buttons(second)[0]).toBe("Back to onboarding");
    expect(panel()).not.toContain("Back to onboarding");
    // Scenario still says Fresh start, which is why it can't be picked there again.
    expect(first).toMatch(/<option value="fresh" selected="">Fresh start – New user<\/option>/);
  });

  it("a demo user with a name has neither: they never go through onboarding", () => {
    for (const p of PERSONAS.filter((x) => x.id !== "fresh")) {
      const html = panel(reducer(initialState(), { type: "loadPersona", personaId: p.id }));
      expect(buttons(blocks(html)[1])).toEqual(["Restart check-in", ...openSummary, "Reset demo"]);
      expect(html).not.toContain("Back to onboarding");
      expect(html).not.toContain("Skip onboarding");
    }
  });

  it("say under Scenario what the demo user is like: Fresh start starts at onboarding", () => {
    const fresh = PERSONAS.find((p) => p.id === "fresh")!;
    expect(fresh.blurb).toBe("New user: no history, nothing recorded this week. Starts at onboarding.");
    expect(panel()).toContain(`<p class="hint">${fresh.blurb}</p>`);
    expect(panel(alex())).toContain(`<p class="hint">${PERSONAS.find((p) => p.id === "alex")!.blurb}</p>`);
    for (const p of PERSONAS) expect(p.blurb).not.toMatch(/first log-in/i);
  });

  it("no longer have the buttons that showed a feature, nor what the backend block used to show", () => {
    const gone = [
      "First log-in", "Open Progress", "Simulate a calendar edit", "Simulate a Fitbit sync", "how-to video",
      "Jev prompt", "Verifier checks", "What the agent sees", "Current pick from", "a second agent runs these checks",
      "Start today's check-in over",
    ];
    for (const html of panels()) {
      for (const text of gone) expect(html).not.toContain(text);
    }
  });

  it("the two blocks to read have nothing to choose, and one thing to press: the way to the backend page", () => {
    for (const html of panels()) {
      const [, , from, status] = blocks(html);
      for (const block of [from, status]) {
        expect(block).toContain('class="to-read"');
        expect(block).not.toMatch(/<(select|input|textarea|a|label|summary)\b/);
        expect(block).not.toMatch(/\b(role|tabindex|onclick|href)=/i);
      }
      expect(buttons(from)).toEqual([]);
      expect(buttons(status)).toEqual([SEE_BACKEND]);
    }
  });

  it("See the backend comes under the backend's status, last before the small print", () => {
    expect(SEE_BACKEND).toBe("See the backend →");
    for (const html of [...panels(), panel(alex(), true)]) {
      const status = blocks(html)[3];
      expect(status.indexOf(SEE_BACKEND)).toBeGreaterThan(status.indexOf("status-box"));
      expect(status.endsWith(`${SEE_BACKEND}</button></section>`)).toBe(true);
      expect(html.split(SEE_BACKEND)).toHaveLength(2);
      // It waits for nothing: the page it opens is part of the website, with or without a backend.
      expect(button(html, SEE_BACKEND)).not.toContain("disabled");
    }
  });

  it("are dimmed and can't be used while a demo flow is on the phone", () => {
    const away = panel(alex(), true).match(/<aside\b[^>]*>/)![0];
    expect(away).toContain("is-away");
    expect(away).toContain("inert");
    const here = panel(alex()).match(/<aside\b[^>]*>/)![0];
    expect(here).not.toContain("is-away");
    expect(here).not.toContain("inert");
  });

  it("with the backend, say that suggestions come from the activity table", () => {
    const user = alex();
    showNumbers(user, numbersLike(user, "2026-11-29"));
    expect(blocks(panel(user))[2]).toContain('<p class="readout">The activity table (backend)</p>');
  });
});

describe("Suggestions from", () => {
  const connected: BackendHealth = { ok: true, jev: "mock", model: "jev-latest", chat_writer: "placeholder" };
  const TABLE = "The activity table (backend)";
  const OWN_LIST = "The app's own list of activities";

  it("with the backend: the activity table, whatever the app's own setting says", () => {
    expect(suggestionsFrom({ withBackend: true, backend: connected, source: "table" })).toBe(TABLE);
    expect(suggestionsFrom({ withBackend: true, backend: connected, source: "library" })).toBe(TABLE);
    // The app is on Memory before the panel's own question to the backend is answered.
    expect(suggestionsFrom({ withBackend: true, backend: undefined, source: "table" })).toBe(TABLE);
  });

  it("without the backend: the app's own list, also when an old save still says the table", () => {
    expect(suggestionsFrom({ withBackend: false, backend: null, source: "library" })).toBe(OWN_LIST);
    expect(suggestionsFrom({ withBackend: false, backend: null, source: "table" })).toBe(OWN_LIST);
  });

  it("a backend answers but Memory couldn't be opened: what the app is set to ask", () => {
    expect(suggestionsFrom({ withBackend: false, backend: connected, source: "table" })).toBe(TABLE);
    expect(suggestionsFrom({ withBackend: false, backend: connected, source: "library" })).toBe(OWN_LIST);
  });

  it("says it is checking for the moment the page is still asking", () => {
    expect(suggestionsFrom({ withBackend: false, backend: undefined, source: "library" })).toBe("Checking…");
  });
});

describe("Backend status", () => {
  const mock: BackendHealth = { ok: true, jev: "mock", model: "jev-latest", chat_writer: "placeholder" };
  const live: BackendHealth = { ok: true, jev: "live", model: "jev-latest", chat_writer: "ChatGPT gpt-6-luna" };
  const box = (backend: BackendHealth | null | undefined, fitbit?: { configured: boolean; connected: boolean } | null) =>
    asRead(renderToStaticMarkup(<BackendStatus backend={backend} fitbit={fitbit} />));
  /** Each line of the box: its name on the left, its status on the right. */
  const rows = (html: string) => [...html.matchAll(/<dt>([^<]*)<\/dt><dd>([^<]*)<\/dd>/g)].map(([, name, status]) => [name, status]);

  it("with the backend, has four lines: the backend, Jev, Chat's replies and Fitbit", () => {
    expect(rows(box(mock, { configured: false, connected: false }))).toEqual([
      ["Backend", "Connected"], ["Jev", "Mock"], ["Chat replies", "Placeholder"], ["Fitbit", "Simulated"],
    ]);
    expect(rows(box(live, { configured: true, connected: true }))).toEqual([
      ["Backend", "Connected"], ["Jev", "Live"], ["Chat replies", "ChatGPT"], ["Fitbit", "Real, connected"],
    ]);
  });

  it("tells a real Fitbit that is connected from one that is only set up", () => {
    const fitbit = (f: { configured: boolean; connected: boolean } | null | undefined) => rows(box(mock, f))[3];
    expect(fitbit({ configured: true, connected: false })).toEqual(["Fitbit", "Real, not connected"]);
    expect(fitbit({ configured: true, connected: true })).toEqual(["Fitbit", "Real, connected"]);
    expect(fitbit({ configured: false, connected: false })).toEqual(["Fitbit", "Simulated"]);
    // The backend didn't answer about Fitbit: nothing real is set up as far as the app knows.
    expect(fitbit(null)).toEqual(["Fitbit", "Simulated"]);
    // Still asking.
    expect(fitbit(undefined)).toEqual(["Fitbit", "Checking…"]);
  });

  it("says Placeholder for Chat's replies when the backend names no writer", () => {
    expect(rows(box({ ok: true, jev: "live", model: "jev-latest" }, null))[2]).toEqual(["Chat replies", "Placeholder"]);
  });

  it("names no model", () => {
    const html = box(live, { configured: true, connected: true });
    expect(html).not.toContain("jev-latest");
    expect(html).not.toContain("gpt-6-luna");
  });

  it("without the backend, has one line and no names", () => {
    const html = box(null);
    expect(html).toBe('<p class="status-box">Not running. The app runs on its own in this browser.</p>');
    expect(rows(html)).toEqual([]);
  });

  it("says it is checking for the moment the page is still asking", () => {
    expect(box(undefined)).toBe('<p class="status-box">Checking…</p>');
  });

  it("has nothing to press", () => {
    for (const html of [box(mock, null), box(null), box(undefined)]) {
      expect(html).not.toMatch(/<(button|select|input|a|label)\b/);
    }
  });
});
