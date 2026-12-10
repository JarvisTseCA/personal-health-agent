/**
 * The backend page: what the backend does, opened from the demo controls in place of the website.
 *
 * These tests draw the page to text. What a press does is checked through the page's own steps
 * (view.ts, view.test.ts); what the page then shows, by drawing it in that state.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  BACK_TO_DEMO, BACK_TO_DIAGRAM, BackendPage, HINT_TEXT, HINT_TITLE, INTRO, SEE_CODE, SEE_ON_GITHUB, STEP_HINT, STEP_HINT_CHOSEN, TITLE,
} from "./BackendPage";
import { BOXES, boxOf, type BoxId } from "./boxes";
import { codeFor, SNAPSHOT } from "./code";
import { DATA_LABEL, JOURNEY_TITLE, PART_HINT, PART_HINT_CHOSEN, PARTS, RAW, ROW, SEE_DATA, SIMPLE } from "./journey";
import { MEMORY_EXAMPLE, MEMORY_GROUPS, MEMORY_HINT, MEMORY_HOW, MEMORY_LABEL, MEMORY_TITLE } from "./memoryExample";
import { START, type View } from "./view";

/** What the page shows, as text: "today's" and not "today&#x27;s". */
const asRead = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const page = (view: View = START) => asRead(renderToStaticMarkup(<BackendPage onBack={() => {}} initial={view} />));
/** The page with a box's card open: the diagram on the left, or the real code of one of its steps. */
const open = (box: BoxId, step: number | null = null) => page({ box, step, part: null });
/** The page with a part of the walk's journey chosen: its data on the left. */
const data = (box: BoxId, part: number) => page({ box, step: null, part });
/** The three parts of the journey on a card, each as its button's opening tag. */
const partButtons = (html: string) => [...html.matchAll(/<button type="button" class="bp-jcard[^>]*>/g)].map(([tag]) => tag);
/** The left side of the page: the diagram, or what took its place. */
const left = (html: string) => html.slice(html.indexOf('<div class="bp-left'), html.indexOf("<aside"));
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

  it("has one button above the title, for phones and tablets: the way back to the demo, as on the diagram", () => {
    // A wide screen hides it (styles.css): there the way back is on the diagram, always in sight.
    const html = page();
    const before = html.slice(0, html.indexOf("<svg"));
    expect(BACK_TO_DEMO).toBe("← Back to the demo");
    expect(before.match(/<(button|a)\b/g)).toHaveLength(1);
    expect(before).toContain(`<button type="button" class="btn btn-quiet small-btn bp-back-top">${BACK_TO_DEMO}</button><h1`);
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
    expect(html).toMatch(/<g class="bp-back-demo"[^>]*><rect class="bp-back-shadow" x="7" y="359"[^>]*><\/rect><rect x="4" y="356"[^>]*><\/rect><text[^>]*>← Back to the demo<\/text><\/g>/);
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

describe("one workout's journey, on the card", () => {
  const WITH = ["fitbitsync", "fitbit"] as BoxId[];

  it("is on the cards of Fitbit sync and Fitbit, and on no other", () => {
    expect(JOURNEY_TITLE).toBe("One workout's journey");
    expect(BOXES.filter((b) => b.journey).map((b) => b.id)).toEqual(WITH);
    for (const box of BOXES) {
      const shown = card(open(box.id));
      expect(shown.includes(JOURNEY_TITLE)).toBe(WITH.includes(box.id));
      expect(partButtons(shown)).toHaveLength(WITH.includes(box.id) ? 3 : 0);
    }
  });

  it("comes under Used in and above How it works", () => {
    for (const id of WITH) {
      const shown = card(open(id));
      const at = (text: string) => shown.indexOf(text);
      expect(at(`<div class="bp-card-head">${JOURNEY_TITLE}</div>`)).toBeGreaterThan(at("bp-used"));
      expect(at('<div class="bp-card-head">How it works</div>')).toBeGreaterThan(at(PART_HINT));
    }
  });

  it("is three coloured parts with arrows between: Fitbit, Backend, Memory", () => {
    expect(PARTS.map((p) => [p.name, p.line, p.sub])).toEqual([
      ["Fitbit", "Raw JSON", "UTC time, seconds"],
      ["Backend", "Simpler JSON", "Own clock, minutes"],
      ["Memory", "A table row", "Workouts table"],
    ]);
    const shown = card(open("fitbitsync"));
    const row = shown.slice(shown.indexOf('<div class="bp-journey">'), shown.indexOf('<button id="bp-see-data"'));
    expect(row.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, "|").replace(/\|+/g, "|")).toBe(
      "|Fitbit|Raw JSON|UTC time, seconds|→|Backend|Simpler JSON|Own clock, minutes|→|Memory|A table row|Workouts table|",
    );
    // Each part in its own colour, with an icon; the arrows are not for a screen reader.
    expect(partButtons(shown).map((tag) => tag.match(/class="([^"]+)"/)![1])).toEqual([
      "bp-jcard is-fitbit", "bp-jcard is-backend", "bp-jcard is-memory",
    ]);
    expect(row.match(/<svg class="bp-icon"/g)).toHaveLength(3);
    expect(row.match(/<span class="bp-jto" aria-hidden="true">→<\/span>/g)).toHaveLength(2);
  });

  it("before a part is chosen: See the data, and a line that says a part can be pressed too", () => {
    expect([SEE_DATA, PART_HINT, PART_HINT_CHOSEN]).toEqual([
      "See the data →", "An example walk, to show the path. Or click a part.", "Click another part to light up its data.",
    ]);
    for (const id of WITH) {
      const shown = card(open(id));
      expect(shown).toMatch(new RegExp(`</div><button id="bp-see-data"[^>]*>${SEE_DATA}</button><p class="bp-more-hint">${PART_HINT.replace(/\./g, "\\.")}</p>`));
      for (const tag of partButtons(shown)) expect(tag).toContain('aria-pressed="false"');
    }
  });

  it("once a part is chosen: the button is gone, the line changes, and that part is shown as chosen", () => {
    for (const id of WITH) {
      [0, 1, 2].forEach((part) => {
        const shown = card(data(id, part));
        expect(shown).not.toContain(SEE_DATA);
        expect(shown).not.toContain(PART_HINT);
        expect(shown).toContain(`<p class="bp-more-hint">${PART_HINT_CHOSEN}</p>`);
        partButtons(shown).forEach((tag, i) => expect(tag).toContain(`aria-pressed="${i === part}"`));
      });
    }
  });
});

describe("one workout's journey, the data", () => {
  /** The three boxes of data, each from its opening tag to the next. */
  const blocks = (html: string) => left(html).split('<div class="bp-jblock ').slice(1).map((b) => b.split("</pre></div>")[0].split("</table></div></div>")[0]);
  const notes = (html: string) => [...left(html).matchAll(/<p class="bp-jhow( is-lit)?"><span aria-hidden="true">↓ <\/span>([^<]*)<\/p>/g)];

  it("takes the diagram's place, on the page's own background, and the card stays", () => {
    const html = data("fitbitsync", 0);
    expect(left(html)).toMatch(/^<div class="bp-left"><section class="bp-data"/);
    expect(left(html)).not.toContain("<svg");
    expect(left(html)).not.toContain("bp-code");
    expect(card(html)).toContain("<h2>Fitbit sync</h2>");
  });

  it("has one line above it: back to the diagram and what this is, with no link to GitHub", () => {
    expect(DATA_LABEL).toBe("One workout's journey · an example walk");
    const bar = left(data("fitbit", 1)).match(/<div class="bp-bar">(.*?)<\/div>/s)![1];
    expect(bar).toBe(`<button type="button">← Back to the diagram</button><span>${DATA_LABEL}</span>`);
  });

  it("is three separate boxes, top to bottom, each in its part's colour and named by a small tag", () => {
    const drawn = blocks(data("fitbitsync", 0));
    expect(drawn).toHaveLength(3);
    expect(drawn.map((b) => b.match(/^is-(\w+)/)![1])).toEqual(["fitbit", "backend", "memory"]);
    expect(drawn.map((b) => b.match(/<div class="bp-jtitle"><span class="bp-jtag">([^<]+)<\/span>([^<]+)<\/div>/)!.slice(1))).toEqual([
      ["Fitbit", "raw JSON, as Google sends it"],
      ["Backend", "simpler JSON"],
      ["Memory", "one row of the workouts table"],
    ]);
  });

  it("shows the raw JSON, the simpler JSON, and the row with all eleven columns of the table", () => {
    const [raw, simple, row] = blocks(data("fitbitsync", 0));
    expect(raw).toContain(`<pre>${RAW}`);
    expect(simple).toContain(`<pre>${SIMPLE}`);
    expect([...row.matchAll(/<th>([^<]*)<\/th>/g)].map(([, c]) => c)).toEqual([
      "user_id", "id", "date", "activity_code", "activity_name", "met", "duration_min", "source", "confirmed", "band", "start_time",
    ]);
    expect([...row.matchAll(/<td>([^<]*)<\/td>/g)].map(([, v]) => v)).toEqual([
      "demo.maya", "users/111/dataTypes/exercise/dataPoints/8841", "2026-12-08", "", "Walking", "3.8", "30", "fitbit", "1", "fairly", "12:15 pm",
    ]);
    expect(ROW).toHaveLength(11);
  });

  it("says between the boxes what was done to the data on the way", () => {
    expect(notes(data("fitbitsync", 0)).map(([, , text]) => text)).toEqual([
      "Kept: type, start, duration, heart rate. Time moved to the user's clock (17:15 UTC − 5 h = 12:15); seconds became minutes.",
      "WALKING with mostly moderate heart rate = a regular walk, 3.8 MET. The frontend saves it; Memory stores one row.",
    ]);
    // Each note sits right above the box it leads to.
    const html = left(data("fitbitsync", 0));
    expect(html.match(/<\/p><div class="bp-jblock is-(backend|memory)/g)).toHaveLength(2);
  });

  it("the chosen part's box has the ring and the other two are dimmed; a note goes with the box under it", () => {
    [0, 1, 2].forEach((part) => {
      const html = data("fitbit", part);
      expect(blocks(html).map((b) => /^is-\w+ is-lit"/.test(b))).toEqual([0, 1, 2].map((i) => i === part));
      expect(notes(html).map(([, lit]) => !!lit)).toEqual([part === 1, part === 2]);
    });
  });

  it("the code and the data are never chosen together", () => {
    // The data showing: no step of the pseudocode is lit, and both of its lines are as before any step.
    const withData = card(data("fitbitsync", 2));
    for (const tag of stepButtons(withData)) expect(tag).toContain('aria-pressed="false"');
    expect(withData).toContain(SEE_CODE);
    // The code showing: no part is chosen, and See the data is back.
    const withCode = open("fitbitsync", 1);
    for (const tag of partButtons(card(withCode))) expect(tag).toContain('aria-pressed="false"');
    expect(card(withCode)).toContain(SEE_DATA);
    expect(left(withCode)).toContain("bp-code");
    expect(left(withCode)).not.toContain("bp-data");
  });
});

describe("one user's Memory", () => {
  const memory = () => page({ box: "mem", step: null, part: null, memory: true });

  it("is on the card of Save user data only, under Used in and above How it works", () => {
    expect(MEMORY_TITLE).toBe("One user's Memory");
    expect(BOXES.filter((b) => b.memory).map((b) => b.id)).toEqual(["mem"]);
    for (const box of BOXES) expect(card(open(box.id)).includes(MEMORY_TITLE)).toBe(box.id === "mem");
    const shown = card(open("mem"));
    const at = (text: string) => shown.indexOf(text);
    expect(at(`<div class="bp-card-head">${MEMORY_TITLE}</div>`)).toBeGreaterThan(at("bp-used"));
    expect(at('<div class="bp-card-head">How it works</div>')).toBeGreaterThan(at(MEMORY_HINT));
  });

  it("before it is open: See the data, and a line that says what it is", () => {
    expect(MEMORY_HINT).toBe("An example user, to show what Memory keeps.");
    expect(card(open("mem"))).toContain(`<button id="bp-see-memory" type="button" class="btn btn-quiet btn-block bp-more">${SEE_DATA}</button><p class="bp-more-hint">${MEMORY_HINT}</p>`);
  });

  it("once open: it takes the diagram's place, the card stays, and the button is gone", () => {
    const html = memory();
    expect(left(html)).toMatch(/^<div class="bp-left"><section class="bp-data"/);
    expect(left(html)).not.toContain("<svg");
    expect(card(html)).toContain("<h2>Save user data</h2>");
    expect(card(html)).not.toContain("bp-see-memory");
    expect(card(html)).toContain(MEMORY_HINT);
  });

  it("has one line above it, back to the diagram and what this is, then a line that says where the JSON comes from", () => {
    expect(MEMORY_LABEL).toBe("One user's Memory · an example: Maya");
    const shown = left(memory());
    expect(shown.match(/<div class="bp-bar">(.*?)<\/div>/s)![1]).toBe(`<button type="button">${BACK_TO_DIAGRAM}</button><span>${MEMORY_LABEL}</span>`);
    expect(shown).toContain(`<p class="bp-mem-how"><span class="bp-jtag">Memory</span>${MEMORY_HOW}</p>`);
  });

  it("shows the whole example, each of the seven groups as a block of its own with its name as a tag", () => {
    const shown = left(memory());
    const blocks = [...shown.matchAll(/<div class="bp-mem-group is-(\w+)"><span class="bp-mem-tagbox" aria-hidden="true"><span class="bp-mem-tag">(\w+)<\/span><\/span>/g)];
    expect(blocks.map(([, block, tag]) => [block, tag])).toEqual(MEMORY_GROUPS.map((g) => [g, g]));
    // Every character of the example is there, in order, once the tags are left out.
    const lines = shown.slice(shown.indexOf('<div class="bp-mem"')).replace(/<span class="bp-mem-tagbox"[^>]*><span class="bp-mem-tag">\w+<\/span><\/span>/g, "")
      .split('<span class="bp-mem-line">').slice(1).map((line) => line.replace(/<[^>]+>/g, ""));
    expect(lines.join("\n")).toBe(MEMORY_EXAMPLE);
  });

  it("colours a group's own name, the other field names, texts, and numbers each in their own way", () => {
    const shown = left(memory());
    expect(shown).toContain('<span class="bp-mem-name">"who"</span>');
    expect(shown).toContain('<span class="bp-mem-key">"name"</span>: <span class="bp-mem-text">"Maya"</span>');
    expect(shown).toContain('<span class="bp-mem-key">"met"</span>: <span class="bp-mem-value">3.8</span>');
    expect(shown).toContain('<span class="bp-mem-key">"gym"</span>: <span class="bp-mem-value">null</span>');
  });

  it("the example is JSON with the seven groups, in Memory's order", () => {
    expect(Object.keys(JSON.parse(MEMORY_EXAMPLE))).toEqual([...MEMORY_GROUPS]);
  });
});
