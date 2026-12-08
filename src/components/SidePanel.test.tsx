/**
 * The left side of the website follows the phone: each page has its own short introduction,
 * under the app's name and above the small print.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PAGE_INTRO, pageOf, type DemoPage } from "../demo/pages";
import { SidePanel } from "./SidePanel";

const PAGES: DemoPage[] = ["onboarding", "today", "progress", "chat", "settings"];
/** What the page shows, as text: "you've" and not "you&#x27;ve". */
const text = (page: DemoPage) => renderToStaticMarkup(<SidePanel page={page} />).replace(/&#x27;/g, "'");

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
