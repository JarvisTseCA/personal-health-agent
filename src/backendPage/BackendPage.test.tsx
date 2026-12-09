/**
 * The backend page: what the backend does, opened from the demo controls in place of the website.
 *
 * These tests draw the page to text. What a press does is checked through the page's own steps
 * (view.ts, view.test.ts); what the page then shows, by drawing it in that state.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  BACK_TO_DIAGRAM, BackendPage, HINT_TEXT, HINT_TITLE, INTRO, SEE_CODE, SEE_ON_GITHUB, STEP_HINT, STEP_HINT_CHOSEN, TITLE,
} from "./BackendPage";
import { BOXES, boxOf, type BoxId } from "./boxes";
import { codeFor, SNAPSHOT } from "./code";
import { START, type View } from "./view";

/** What the page shows, as text: "today's" and not "today&#x27;s". */
const asRead = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const page = (view: View = START) => asRead(renderToStaticMarkup(<BackendPage onBack={() => {}} initial={view} />));
/** The page with a box's card open: the diagram on the left, or the real code of one of its steps. */
const open = (box: BoxId, step: number | null = null) => page({ box, step });
/** The left side of the page: the diagram, or what took its place. */
const left = (html: string) => html.slice(html.indexOf('<div class="bp-left">'), html.indexOf("<aside"));
/** The steps of the pseudocode, each as its button's opening tag. */
const stepButtons = (html: string) => [...html.matchAll(/<button type="button" class="bp-step"[^>]*>/g)].map(([tag]) => tag);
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
    for (const html of [page(), open("daily")]) {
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
    expect(open("chat")).toContain('class="bp-columns"');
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
      const boxes = pressable(open(box.id));
      for (const other of BOXES) expect(boxes[other.name]).toContain(`aria-pressed="${other.id === box.id}"`);
    }
  });

  it("says, top to bottom: its name, what it does, Used in, How it works", () => {
    for (const box of BOXES) {
      const shown = card(open(box.id));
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
      const shown = card(open(box.id));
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

describe("under the pseudocode", () => {
  it("before a step is chosen: See the real code, and a line that says a step can be pressed too", () => {
    expect([SEE_CODE, STEP_HINT, STEP_HINT_CHOSEN]).toEqual([
      "See the real code →", "Or click a step above to see its lines.", "Click another step to light up its lines.",
    ]);
    for (const box of BOXES) {
      const shown = card(open(box.id));
      expect(shown).toMatch(new RegExp(`</div><button id="bp-see-code"[^>]*>${SEE_CODE}</button><p class="bp-more-hint">${STEP_HINT.replace(".", "\\.")}</p>$`));
      expect(shown).not.toContain(STEP_HINT_CHOSEN);
    }
  });

  it("once a step is chosen: the button is gone and the line says another step can be pressed", () => {
    for (const box of BOXES) {
      const shown = card(open(box.id, 0));
      expect(shown).not.toContain(SEE_CODE);
      expect(shown).not.toContain(STEP_HINT);
      expect(shown.endsWith(`</div><p class="bp-more-hint">${STEP_HINT_CHOSEN}</p>`)).toBe(true);
    }
  });

  it("every step is a button, for the pointer and the keyboard", () => {
    for (const box of BOXES) {
      const steps = stepButtons(open(box.id));
      expect(steps).toHaveLength(box.steps.length);
      for (const tag of steps) expect(tag).toContain('aria-pressed="false"');
    }
  });
});

describe("the real code", () => {
  it("takes the diagram's place, and the card stays", () => {
    const html = open("daily", 0);
    expect(left(html)).not.toContain("<svg");
    expect(left(html)).not.toContain("bp-sheet");
    expect(left(html)).toMatch(/^<div class="bp-left"><section class="bp-code"/);
    expect(card(html)).toContain("<h2>Daily suggestion</h2>");
    // And the other way: with no step chosen the diagram is there, and no code.
    expect(left(open("daily"))).toContain("<svg");
    expect(open("daily")).not.toContain("bp-code");
  });

  it("has one line above it: back to the diagram, the file and its lines, and the same lines on GitHub", () => {
    expect([BACK_TO_DIAGRAM, SEE_ON_GITHUB]).toEqual(["← Back to the diagram", "See on GitHub ↗"]);
    const bar = left(open("daily", 0)).match(/<div class="bp-bar">(.*?)<\/div>/s)![1];
    expect(bar).toBe(
      `<button type="button">${BACK_TO_DIAGRAM}</button><span>app/main.py · lines 385–415</span>`
      + `<a href="https://github.com/JarvisTseCA/personal-health-agent/blob/${SNAPSHOT.commit}/backend/app/main.py#L385-L415"`
      + ` target="_blank" rel="noreferrer">${SEE_ON_GITHUB}</a>`,
    );
  });

  it("shows the step's code line by line, each with its real number, the step's lines lit", () => {
    for (const box of BOXES) {
      box.steps.forEach((step, i) => {
        const shown = codeFor(step.code);
        const drawn = [...left(open(box.id, i)).matchAll(/<span class="bp-row( is-lit)?( is-apart)?"><i>(\d+)<\/i>/g)];
        expect(drawn.map(([, , , n]) => Number(n))).toEqual(shown.rows.map((r) => r.n));
        expect(drawn.map(([, lit]) => !!lit)).toEqual(shown.rows.map((r) => r.lit));
        expect(drawn.map(([, , apart]) => !!apart)).toEqual(shown.rows.map((r) => r.apart));
      });
    }
  });

  it("the step whose code is showing is lit in the pseudocode, and only that one", () => {
    for (const box of BOXES) {
      box.steps.forEach((_, i) => {
        const steps = stepButtons(open(box.id, i));
        steps.forEach((tag, n) => expect(tag).toContain(`aria-pressed="${n === i}"`));
      });
    }
  });

  it("another step shows another file and other lines", () => {
    const first = left(open("daily", 0));
    const second = left(open("daily", 1));
    expect(first).toContain("app/main.py · lines 385–415");
    expect(second).toContain("app/calculator.py · lines 112–161");
    expect(second).toContain("def today_numbers(");
    expect(first).not.toContain("def today_numbers(");
    // The lines the first step lights up: the check-in being saved.
    const lit = [...first.matchAll(/<span class="bp-row is-lit"><i>(\d+)<\/i>([^<]*)<\/span>/g)].map(([, n, text]) => [Number(n), text.trim()]);
    expect(lit.map(([n]) => n)).toEqual([397, 398, 399]);
    expect(lit[0][1]).toBe('memory.save(req.user_id, {"daily": {"check_ins": [');
    expect(boxOf("daily").steps[0].title).toBe("save the check-in");
  });

  it("a function's long opening comment is folded into one line, and the lines after keep their numbers", () => {
    const rows = [...left(open("daily", 0)).matchAll(/<span class="bp-row[^"]*"><i>(\d+)<\/i>([^<]*)<\/span>/g)]
      .map(([, n, text]) => [Number(n), text.replace(/&gt;/g, ">").replace(/&lt;/g, "<")]);
    expect(rows.slice(0, 4)).toEqual([
      [385, '@app.post("/api/suggest/memory", response_model=MemorySuggestResponse)'],
      [386, "def suggest_from_memory(req: MemorySuggestRequest) -> MemorySuggestResponse:"],
      [387, '    """…"""'],
      [395, "    today = _day(req.date)"],
    ]);
  });
});
