/**
 * The left side of the website follows the phone: each page has its own short introduction
 * and its own demo flows, under the app's name and above the small print. An open flow shows
 * its chart, with the step the phone is on marked.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DemoContext, NO_DEMO } from "../demo/DemoProvider";
import { flowsFor } from "../demo/flows";
import { PAGE_INTRO, pageOf, type DemoPage } from "../demo/pages";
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

describe("the left side of the website", () => {
  it("keeps the app's name and shows the introduction of the page the phone is on", () => {
    for (const page of PAGES) {
      const html = text(page);
      expect(html).toContain("<h1>VO2 Max Pal</h1>");
      expect(html).toContain(PAGE_INTRO[page]);
      for (const other of PAGES.filter((p) => p !== page)) expect(html).not.toContain(PAGE_INTRO[other]);
    }
  });

  it("has an introduction of its own for each of the five pages", () => {
    expect(new Set(PAGES.map((p) => PAGE_INTRO[p])).size).toBe(5);
    expect(PAGE_INTRO.today).toContain("suggests one workout");
    expect(PAGE_INTRO.chat).toContain("Ask anything about your exercise.");
  });

  it("keeps the small print, without the sentence about scripted replies", () => {
    const html = text("today");
    expect(html).toContain("Demo build. Fitbit data and VO2 max readings are simulated unless a real Fitbit is connected through the backend.");
    expect(html).not.toContain("scripted");
  });

  it("knows which page a screen of the phone belongs to", () => {
    expect(PAGES.map(pageOf)).toEqual(PAGES);
    // Hidden for now, so nothing opens them; if one is ever shown, Today's introduction stands in.
    expect(pageOf("summary")).toBe("today");
    expect(pageOf("showcase")).toBe("today");
  });
});

describe("the demo flows on the left side", () => {
  it("lists the page's flows, one line each, all folded", () => {
    const html = text("today");
    const titles = flowsFor("today").map((f) => f.title);
    expect(titles).toHaveLength(7);
    for (const title of titles) expect(html).toContain(`aria-expanded="false">${title}</button>`);
    expect(html).not.toContain("flow-chart");
    expect(html).not.toContain("Back to the app");
    // The list sits between the introduction and the small print.
    expect(html.indexOf(PAGE_INTRO.today)).toBeLessThan(html.indexOf(titles[0]));
    expect(html.indexOf(titles[6])).toBeLessThan(html.indexOf("Demo build."));
  });

  it("unfolds the open flow's chart under its title: every step, top to bottom, the current one marked", () => {
    const html = withFlow("today-check-in", { ...started(), step: 2 });
    expect(html).toContain('aria-expanded="true">Check-in and suggestion</button>');
    expect(html.match(/aria-expanded="true"/g)).toHaveLength(1);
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
    expect(html).toContain('aria-expanded="false">A day off</button>');
  });

  it("shows Stop while the flow plays and Play once it has stopped, with Back to the app beside either", () => {
    const playing = withFlow("today-check-in", started());
    expect(playing).toContain(">Stop</button>");
    expect(playing).not.toContain(">Play</button>");
    expect(playing).toContain(">Back to the app</button>");
    const stopped = withFlow("today-check-in", jump(flow("today-check-in"), 1));
    expect(stopped).toContain(">Play</button>");
    expect(stopped).not.toContain(">Stop</button>");
    expect(stopped).toContain(">Back to the app</button>");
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
    expect(html).toContain('aria-expanded="true">A day off</button>');
  });
});
