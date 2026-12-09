/**
 * The left side of the website follows the phone: each page has its name at the top, its own
 * short introduction and its own demo flows as tiles, two to a row, in groups under titles,
 * above the small print. An open flow's chart opens under its tile's row, with the step the
 * phone is on marked, and the tiles keep their places.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DemoContext, NO_DEMO } from "../demo/DemoProvider";
import { flowsFor } from "../demo/flows";
import { GROUP_LABEL, inGroups, PAGE_INTRO, PAGE_NAME, pageOf, type DemoPage, type FlowGroup } from "../demo/pages";
import { jump, pick, started, type Player } from "../demo/player";
import { flow } from "../demo/testkit";
import { SidePanel } from "./SidePanel";

const PAGES: DemoPage[] = ["onboarding", "today", "progress", "chat", "settings"];
/** What the page shows, as text: "you've" and not "you&#x27;ve". */
const asRead = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"');
const text = (page: DemoPage) => asRead(renderToStaticMarkup(<SidePanel page={page} />));

/** The left side while a flow is on the phone. */
function withFlow(id: string, player: Player, page: DemoPage = "today"): string {
  const shown = flow(id);
  return asRead(renderToStaticMarkup(
    <DemoContext.Provider value={{ ...NO_DEMO, flow: shown, player }}><SidePanel page={page} /></DemoContext.Provider>,
  ));
}

/** The tiles, the group titles and the open chart, in the order they come: a tile by its flow's id. */
function layout(html: string): string[] {
  return [...html.matchAll(/data-flow="([^"]+)"|<h3>(?:(?!<\/h3>).)*?>([^<>]+)<\/h3>|class="flow-chart"/g)]
    .map(([all, id, group]) => id ?? (group ? `# ${group}` : all === 'class="flow-chart"' ? "chart" : all));
}

/** One tile's whole button. */
function tile(html: string, id: string): string {
  const found = html.match(new RegExp(`<button class="flow-tile" data-flow="${id}"[^>]*>.*?</button>`));
  if (!found) throw new Error(`No tile for ${id}`);
  return found[0];
}

/** A group's title, icon and all: what comes before its name in its <h3>. */
function groupTitle(html: string, group: FlowGroup): string {
  const found = html.match(new RegExp(`<h3>((?:(?!</h3>).)*)${GROUP_LABEL[group]}</h3>`));
  if (!found) throw new Error(`No title for ${group}`);
  return found[1];
}

// The icons, by a piece of their drawing (components/Icons.tsx).
const PLAY = 'd="M8 5.5v13l11-6.5z"';
const PAUSE = 'd="M9 4h-2a2 2 0 0 0 -2 2v12';
const BACK_ARROW = 'd="M9 14l-4 -4l4 -4"';
const GROUP_DRAWING: Record<FlowGroup, string> = {
  start: 'd="M5 5a5 5 0 0 1 7 0',
  checkin: 'd="M12 3v2M12 19v2',
  sync: 'd="M20 11a8 8 0 0 0-14.5-4.5L4 8"',
  changes: 'd="M4 7h10M18 7h2',
  questions: 'd="M3 20l1.3 -3.9',
  charts: 'd="M4 15l4 -6l4 2l4 -5l4 4"',
  actions: 'd="M8 13v-8.5a1.5 1.5 0 0 1 3 0v7.5"',
  views: 'd="M21 12c-2.4 4 -5.4 6 -9 6',
};

describe("the left side of the website", () => {
  it("is headed by the name of the page the phone is on, with that page's introduction", () => {
    for (const page of PAGES) {
      const html = text(page);
      expect(html).toContain(`<h1>${PAGE_NAME[page]}</h1>`);
      expect(html).not.toContain("VO2 Max Pal");
      expect(html).toContain(PAGE_INTRO[page]);
      for (const other of PAGES.filter((p) => p !== page)) expect(html).not.toContain(PAGE_INTRO[other]);
    }
  });

  it("calls each page by its tab's name, and onboarding the first steps", () => {
    expect(PAGES.map((p) => PAGE_NAME[p])).toEqual(["First steps", "Today", "Progress", "Chat", "Settings"]);
  });

  it("is headed by the flow's own page while a flow is on the phone", () => {
    const html = withFlow("chat-question", started(), "today");
    expect(html).toContain("<h1>Chat</h1>");
    expect(html).not.toContain("<h1>Today</h1>");
  });

  it("has an introduction of its own for each of the five pages", () => {
    expect(new Set(PAGES.map((p) => PAGE_INTRO[p])).size).toBe(5);
    expect(PAGE_INTRO.today).toContain("suggests one workout");
    expect(PAGE_INTRO.chat).toContain("Ask anything about your exercise.");
  });

  it("has no small print: what is simulated is said under the demo controls, on the right", () => {
    for (const page of PAGES) {
      const html = text(page);
      expect(html).not.toContain("Demo build.");
      expect(html).not.toContain("simulated");
      expect(html).not.toContain("scripted");
    }
    // Also with a flow open: its chart is the last thing on the left side.
    const open = withFlow("today-day-off", started());
    expect(open).toContain("flow-chart");
    expect(open).not.toContain("Demo build.");
  });

  it("knows which page a screen of the phone belongs to", () => {
    expect(PAGES.map(pageOf)).toEqual(PAGES);
    // Hidden for now, so nothing opens them; if one is ever shown, Today's introduction stands in.
    expect(pageOf("summary")).toBe("today");
    expect(pageOf("showcase")).toBe("today");
  });
});

describe("the demo flows on the left side", () => {
  it("lists the page's flows as tiles, each one button with a play sign and the title, all folded", () => {
    const html = text("today");
    const flows = flowsFor("today");
    expect(flows).toHaveLength(8);
    expect(html.match(/class="flow-tile"/g)).toHaveLength(8);
    for (const f of flows) {
      const one = tile(html, f.id);
      expect(one).toContain('aria-expanded="false"');
      expect(one).toContain(`<span class="flow-tile-title">${f.title}</span>`);
      expect(one).toContain(PLAY);
      expect(one).not.toContain(PAUSE);
    }
    expect(layout(html)).toEqual(inGroups(flows).flatMap((g) => [...(g.group ? [`# ${GROUP_LABEL[g.group]}`] : []), ...g.flows.map((f) => f.id)]));
    expect(html).not.toContain("flow-chart");
    expect(html).not.toContain("Back to the app");
    // The tiles come after the introduction.
    for (const f of flows) expect(html.indexOf(PAGE_INTRO.today)).toBeLessThan(html.indexOf(f.title));
  });

  it("gives the full sequence's tile a route icon across from its play sign, and no other tile an icon", () => {
    const html = text("today");
    const full = tile(html, "today-full-sequence");
    expect(full).toMatch(/<span class="flow-tile-top"><span class="flow-tile-play"[^]*<\/span><svg[^>]*class="flow-tile-icon"/);
    expect(full).toContain('d="M11 19h5.5a3.5 3.5 0 0 0 0 -7h-8a3.5 3.5 0 0 1 0 -7h4.5"');
    for (const page of PAGES) {
      for (const f of flowsFor(page).filter((x) => x.id !== "today-full-sequence")) {
        expect(tile(text(page), f.id), f.id).not.toContain("flow-tile-icon");
      }
    }
  });

  it("shows no \"Demo flows\" title on any page, only group titles; it stays for screen readers", () => {
    for (const page of PAGES) {
      const html = text(page);
      expect(html, page).toContain('<h2 class="sr-only">Demo flows</h2>');
      expect(html, page).not.toContain("<h2>Demo flows</h2>");
      // Every flow is in a group, but Today's "Full sequence", which stands on its own above them.
      expect(flowsFor(page).filter((f) => !f.group).map((f) => f.id), page).toEqual(page === "today" ? ["today-full-sequence"] : []);
    }
  });

  it("lists the first steps and Settings in one group each, under its own title with its icon", () => {
    for (const [page, group] of [["onboarding", "start"], ["settings", "changes"]] as const) {
      const html = text(page);
      expect(layout(html), page).toEqual([`# ${GROUP_LABEL[group]}`, ...flowsFor(page).map((f) => f.id)]);
      expect(groupTitle(html, group), page).toContain(GROUP_DRAWING[group]);
    }
    expect([GROUP_LABEL.start, GROUP_LABEL.changes]).toEqual(["Getting started", "Changes"]);
  });

  it("lists Today's flows in two groups: Check-in, before a workout, then Fitbit sync, after one; the full sequence above them", () => {
    const html = text("today");
    expect(layout(html)).toEqual([
      "today-full-sequence",
      "# Check-in", "today-first-day", "today-check-in", "today-calendar", "today-new-week", "today-day-off",
      "# Fitbit sync", "today-sync-planned", "today-sync-unplanned",
    ]);
    expect(groupTitle(html, "checkin")).toContain(GROUP_DRAWING.checkin);
    expect(groupTitle(html, "sync")).toContain(GROUP_DRAWING.sync);
  });

  it("lists Chat's flows in two groups, Questions then Charts, each under its own title with its icon", () => {
    const html = text("chat");
    const questions = flowsFor("chat").filter((f) => f.group === "questions").map((f) => f.id);
    const charts = flowsFor("chat").filter((f) => f.group === "charts").map((f) => f.id);
    expect(questions).toContain("chat-no-data");
    expect(questions.length + charts.length).toBe(flowsFor("chat").length);
    expect(layout(html)).toEqual(["# Questions", ...questions, "# Charts", ...charts]);
    expect(groupTitle(html, "questions")).toContain(GROUP_DRAWING.questions);
    expect(groupTitle(html, "charts")).toContain(GROUP_DRAWING.charts);
    // The group titles stand where "Demo flows" is; that one stays for screen readers.
    expect(html).toContain('<h2 class="sr-only">Demo flows</h2>');
    // Each group's tiles are a grid of their own, so a group starts a new row.
    expect(html.match(/class="flow-tiles"/g)).toHaveLength(2);
  });

  it("lists Progress's flows in their groups, Actions with a finger and Views with an eye, however many there are", () => {
    const html = text("progress");
    const flows = flowsFor("progress");
    expect(flows.length).toBeGreaterThan(0);
    expect(flows.every((f) => f.group === "actions" || f.group === "views")).toBe(true);
    const groups = inGroups(flows);
    expect(layout(html)).toEqual(groups.flatMap((g) => [`# ${GROUP_LABEL[g.group!]}`, ...g.flows.map((f) => f.id)]));
    for (const { group } of groups) expect(groupTitle(html, group!), group!).toContain(GROUP_DRAWING[group!]);
  });

  it("puts each group once, in the order its first flow comes, and its flows in their own order", () => {
    const f = (id: string, group?: FlowGroup) => ({ id, group });
    expect(inGroups([f("a", "charts"), f("b", "questions"), f("c", "charts"), f("d", "questions")])).toEqual([
      { group: "charts", flows: [f("a", "charts"), f("c", "charts")] },
      { group: "questions", flows: [f("b", "questions"), f("d", "questions")] },
    ]);
    expect(inGroups([f("a"), f("b")])).toEqual([{ group: null, flows: [f("a"), f("b")] }]);
    expect(inGroups([])).toEqual([]);
  });

  it("opens a tile's chart under its row, across it, and leaves every tile where it was", () => {
    const [full, checkIns, syncs] = inGroups(flowsFor("today")).map((g) => g.flows.map((f) => f.id));
    expect(full).toEqual(["today-full-sequence"]);
    expect(checkIns).toHaveLength(5);
    // Left or right in its row, the chart comes after the row; a last tile alone has the row to itself.
    for (const [open, rowEnd] of [[0, 1], [1, 1], [2, 3], [3, 3], [4, 4]]) {
      const html = withFlow(checkIns[open], started());
      expect(layout(html), checkIns[open]).toEqual([...full, "# Check-in", ...checkIns.slice(0, rowEnd + 1), "chart", ...checkIns.slice(rowEnd + 1), "# Fitbit sync", ...syncs]);
    }
    // The full sequence's chart comes right under it, before the first group.
    expect(layout(withFlow(full[0], started()))).toEqual([...full, "chart", "# Check-in", ...checkIns, "# Fitbit sync", ...syncs]);
  });

  it("opens a chart inside its own group, under the tile's row, before the next group", () => {
    const groups = inGroups(flowsFor("chat"));
    const questions = groups[0].flows.map((f) => f.id);
    const charts = groups[1].flows.map((f) => f.id);
    const last = questions.length - 1;
    const rowEnd = Math.min(last - (last % 2) + 1, last);
    const html = withFlow(questions[last], started(), "chat");
    expect(layout(html)).toEqual(["# Questions", ...questions.slice(0, rowEnd + 1), "chart", ...questions.slice(rowEnd + 1), "# Charts", ...charts]);
    const second = withFlow(charts[1], started(), "chat");
    expect(layout(second)).toEqual(["# Questions", ...questions, "# Charts", charts[0], charts[1], "chart", ...charts.slice(2)]);
  });

  it("shows a play sign again on the open tile once its flow stops or is over", () => {
    const stopped = tile(withFlow("today-check-in", jump(flow("today-check-in"), 2)), "today-check-in");
    expect(stopped).toContain('aria-expanded="true"');
    expect(stopped).toContain(PLAY);
    expect(stopped).not.toContain(PAUSE);
    const shown = flow("today-check-in");
    const over = tile(withFlow("today-check-in", { ...jump(shown, shown.steps.length - 1), playing: false }), "today-check-in");
    expect(over).toContain(PLAY);
  });

  it("turns the open tile dark with a pause sign while it plays, and points it at its chart", () => {
    const html = withFlow("today-check-in", { ...started(), step: 2 });
    const open = tile(html, "today-check-in");
    expect(open).toContain('aria-expanded="true" aria-controls="flow-chart-today-check-in"');
    expect(open).toContain(PAUSE);
    expect(open).not.toContain(PLAY);
    expect(html).toContain('<div class="flow-chart" id="flow-chart-today-check-in">');
    expect(html.match(/aria-expanded="true"/g)).toHaveLength(1);
    expect(tile(html, "today-day-off")).toContain(PLAY);
  });

  it("unfolds the open flow's chart: every step, top to bottom, the current one marked", () => {
    const html = withFlow("today-check-in", { ...started(), step: 2 });
    expect(html.match(/class="flow-chart"/g)).toHaveLength(1);
    const steps = ["Confirm today's time", "Where you'll exercise", "How you feel", "A suggestion", "Accepted"];
    let at = html.indexOf("flow-chart");
    for (const label of steps) {
      const next = html.indexOf(`<span>${label}</span>`, at);
      expect(next, label).toBeGreaterThan(at);
      at = next;
    }
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(html).toMatch(/<li class="now"><button class="flow-step" aria-current="step"[^>]*><span class="flow-dot" aria-hidden="true">3<\/span><span>How you feel<\/span>/);
    expect(html.match(/<li class="past">/g)).toHaveLength(2);
    // The other flows stay listed, folded.
    expect(tile(html, "today-day-off")).toContain('aria-expanded="false"');
  });

  it("shows Stop while the flow plays and Play once it has stopped, with Back to the app beside either", () => {
    const playing = withFlow("today-check-in", started());
    expect(playing).toContain('<button class="btn btn-quiet small-btn">Stop</button>');
    expect(playing).not.toContain(">Play</button>");
    expect(playing).toContain("Back to the app</button>");
    const stopped = withFlow("today-check-in", jump(flow("today-check-in"), 1));
    expect(stopped).toContain('<button class="btn btn-primary small-btn">Play</button>');
    expect(stopped).not.toContain(">Stop</button>");
    expect(stopped).toContain("Back to the app</button>");
  });

  it("draws Back to the app white with a green border, a back arrow before its words, inside the chart", () => {
    const html = withFlow("today-check-in", started());
    const back = html.match(/<button class="btn small-btn flow-back">(.*?)<\/button>/);
    expect(back?.[1]).toMatch(new RegExp(`^<svg[^>]*aria-hidden="true"><path ${BACK_ARROW}></path>.*</svg>Back to the app$`));
    expect(html.indexOf('class="flow-chart"')).toBeLessThan(html.indexOf("flow-back"));
    expect(html.indexOf("flow-back")).toBeLessThan(html.indexOf('data-flow="today-sync-planned"'));
  });

  it("lists the answers under a step with a choice, the flow's own first as a plain button, and marks the other whose piece is on the phone", () => {
    const shown = flow("today-check-in");
    const html = withFlow("today-check-in", started());
    expect(html).toMatch(/class="flow-option main">Let's start<\/button><button class="flow-option" aria-pressed="false">Remind me later<\/button><button class="flow-option" aria-pressed="false">Give me another option<\/button>/);
    expect(html.match(/class="flow-options"/g)).toHaveLength(1);
    const side = withFlow("today-check-in", pick(shown, started(), 3, 1));
    expect(side).toContain('class="flow-option" aria-pressed="true">Remind me later</button>');
    expect(side.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(side).toMatch(/aria-current="step"[^>]*><span class="flow-dot" aria-hidden="true">4<\/span>/);
  });

  it("stays with the flow's own page while the flow is on the phone, whatever page the app is on", () => {
    const html = withFlow("today-day-off", started(), "settings");
    expect(html).toContain(PAGE_INTRO.today);
    expect(html).not.toContain(PAGE_INTRO.settings);
    expect(tile(html, "today-day-off")).toContain('aria-expanded="true"');
  });
});
