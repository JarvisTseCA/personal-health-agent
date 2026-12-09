/**
 * The backend page: what the backend does, opened from the demo controls in place of the website.
 *
 * These tests draw the page to text. What a press does is checked through the page's own steps
 * (view.ts, view.test.ts); what the page then shows, by drawing it in that state.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BackendPage, HINT_TEXT, HINT_TITLE, INTRO, TITLE } from "./BackendPage";
import { BOXES, type BoxId } from "./boxes";
import { START, type View } from "./view";

/** What the page shows, as text: "today's" and not "today&#x27;s". */
const asRead = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const page = (view: View = START) => asRead(renderToStaticMarkup(<BackendPage onBack={() => {}} initial={view} />));
/** A line of pseudocode as the page's text holds it: "yes < 0.3" is written "yes &lt; 0.3". */
const held = (line: string) => line.replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** The card beside the diagram. */
const card = (html: string) => html.slice(html.indexOf("<aside"), html.indexOf("</aside>"));
/** The boxes of the diagram that can be pressed, by name, each as its tag. */
const pressable = (html: string) =>
  Object.fromEntries([...html.matchAll(/<rect\b[^>]*role="button"[^>]*aria-label="([^"]+)"[^>]*>/g)].map(([tag, name]) => [name, tag]));
/** The text written on the diagram, in the order it is drawn. */
const written = (html: string) => [...html.matchAll(/<text\b[^>]*>(.*?)<\/text>/gs)].map(([, inner]) => inner.replace(/<[^>]+>/g, ""));

describe("the backend page", () => {
  it("has the title and one paragraph that says what the page is for", () => {
    expect(TITLE).toBe("How the backend works");
    expect(INTRO).toBe(
      "The app sends every request to the backend. Connect brings in Fitbit data, Suggest picks today's workout and answers Chat, "
      + "and Memory keeps each user. Click any box to see what it does, then its steps to see the real code. "
      + "Click VO₂ Max Pal to go back to the demo.",
    );
    const html = page();
    expect(html).toMatch(new RegExp(`<h1[^>]*>${TITLE}</h1>`));
    expect(html).toContain(`<p class="bp-lede">${INTRO}</p>`);
    expect(html.indexOf(INTRO)).toBeLessThan(html.indexOf("<svg"));
  });

  it("has no button of its own in a corner: the way back is on the diagram", () => {
    const html = page();
    expect(html.slice(0, html.indexOf("<svg"))).not.toMatch(/<(button|a)\b/);
  });

  it("has the diagram on the left and a card on the right", () => {
    for (const view of [START, { box: "daily" as BoxId }]) {
      const html = page(view);
      expect(html.indexOf('<figure class="bp-sheet">')).toBeGreaterThan(-1);
      expect(html.indexOf("<aside")).toBeGreaterThan(html.indexOf("</figure>"));
      expect(html.match(/<aside\b/g)).toHaveLength(1);
    }
  });
});

describe("as the page opens", () => {
  it("no box is chosen", () => {
    expect(START.box).toBeNull();
    const boxes = pressable(page());
    for (const box of BOXES) expect(boxes[box.name]).toContain('aria-pressed="false"');
  });

  it("the card is a hint: a title, one sentence, and a picture of a box being pressed", () => {
    expect(HINT_TITLE).toBe("Explore the backend");
    expect(HINT_TEXT).toBe("Click any box on the diagram to see its details.");
    const hint = card(page());
    expect(hint).toContain('class="bp-card bp-hint"');
    expect(hint).toContain(`<h2>${HINT_TITLE}</h2><p>${HINT_TEXT}</p>`);
    // The picture is the Daily suggestion box, and it is only a picture: nothing in the hint can be pressed.
    expect(hint).toMatch(/<div class="bp-hint-box" aria-hidden="true">.*Daily suggestion<\/span>/s);
    expect(hint).not.toMatch(/<(button|a)\b|role=|tabindex=/);
    // Nothing else is written on it.
    expect(hint.replace(/<[^>]+>/g, "")).toBe(`Daily suggestion${HINT_TITLE}${HINT_TEXT}`);
  });

  it("the hint is as tall as the diagram", () => {
    expect(page()).toContain('class="bp-columns is-start"');
    expect(page({ box: "chat" })).toContain('class="bp-columns"');
  });
});

describe("the card of a box", () => {
  it("every box but the app's can be pressed, with the pointer and the keyboard", () => {
    const boxes = pressable(page());
    expect(Object.keys(boxes)).toEqual([...BOXES.map((b) => b.name), "Back to the demo"]);
    expect(BOXES.map((b) => b.name)).toEqual(["Fitbit sync", "Daily suggestion", "Chat", "Save user data", "Fitbit", "Jev", "ChatGPT", "Database"]);
    for (const tag of Object.values(boxes)) expect(tag).toContain('tabindex="0"');
  });

  it("the box that is open keeps its ring, and only that one", () => {
    for (const box of BOXES) {
      const boxes = pressable(page({ box: box.id }));
      for (const other of BOXES) expect(boxes[other.name]).toContain(`aria-pressed="${other.id === box.id}"`);
    }
  });

  it("says, top to bottom: its name, what it does, Used in, How it works", () => {
    for (const box of BOXES) {
      const shown = card(page({ box: box.id }));
      expect(shown).toContain(
        `<h2>${box.name}</h2><p>${box.blurb}</p><div class="bp-label">Used in</div><div class="bp-used">${box.usedIn}</div>`,
      );
      expect(shown.indexOf('<div class="bp-card-head">How it works</div>')).toBeGreaterThan(shown.indexOf("bp-used"));
      expect(shown.indexOf('<div class="bp-ps">')).toBeGreaterThan(shown.indexOf("How it works"));
      expect(shown).not.toContain(HINT_TITLE);
    }
  });

  it("shows how it works as pseudocode in steps, each under a numbered comment", () => {
    for (const box of BOXES) {
      const shown = card(page({ box: box.id }));
      expect(shown).toContain(`<div class="bp-ps-head">${held(box.head)}</div>`);
      const comments = [...shown.matchAll(/<span class="bp-comment">([^<]*)<\/span>/g)].map(([, text]) => text);
      expect(comments).toEqual(box.steps.map((step, i) => `# ${i + 1} ${step.title}`));
      // Each step: its comment, then its own lines, in order.
      const steps = shown.split('<span class="bp-comment">').slice(1);
      steps.forEach((drawn, i) => {
        const lines = [...drawn.matchAll(/<span class="bp-line">([^<]*)<\/span>/g)].map(([, text]) => text);
        expect(lines).toEqual(box.steps[i].lines.map(held));
      });
    }
  });
});

describe("the diagram", () => {
  it("reads left to right: the app, the three modules with their functions, and what each uses", () => {
    expect(written(page())).toEqual([
      "VO2 Max Pal", "requests",
      "Connect", "Fitbit sync",
      "Suggest", "Daily suggestion", "Chat",
      "Memory", "Save user data", "• Profile", "• Goal & weekly plan", "• Workouts, numbers",
      "workouts", "today's suggestion", "free-text questions", "save / load",
      "Fitbit", "Jev", "ChatGPT", "Database", "[SQLite]",
      "← Back to the demo",
    ]);
  });

  it("shows the backend as it is: no Calendar, no other model, no Preferences", () => {
    const html = page();
    for (const gone of ["Calendar", "Other LLM", "Preferences"]) expect(html).not.toContain(gone);
  });

  it("is all solid lines, with no legend, and no empty space above it", () => {
    const html = page();
    expect(html).not.toMatch(/dash/i);
    expect(html).not.toMatch(/legend|planned|built/i);
    // Drawn from where Connect starts: the room Calendar took above it is gone.
    expect(html).toContain('viewBox="-8 66 888 514"');
  });

  it("the app and the button under it are one way back to the demo, for the pointer and the keyboard", () => {
    const html = page();
    const back = [...html.matchAll(/<rect\b[^>]*aria-label="Back to the demo"[^>]*>/g)].map(([all]) => all);
    expect(back).toHaveLength(1);
    expect(back[0]).toContain('role="button"');
    expect(back[0]).toContain('tabindex="0"');
    // One area over both: from above the app's box to below the button.
    expect(back[0]).toContain('y="241"');
    expect(back[0]).toContain('height="159"');
    // The button is drawn right under the app's box, with a plain left arrow.
    expect(html).toMatch(/<g class="bp-back-demo"[^>]*><rect x="4" y="356"[^>]*><\/rect><text[^>]*>← Back to the demo<\/text><\/g>/);
  });
});
