/**
 * The backend page: what the backend does, opened from the demo controls in place of the website.
 *
 * These tests draw the page to text.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BackendPage, INTRO, TITLE } from "./BackendPage";

/** What the page shows, as text: "today's" and not "today&#x27;s". */
const asRead = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const page = () => asRead(renderToStaticMarkup(<BackendPage onBack={() => {}} />));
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
