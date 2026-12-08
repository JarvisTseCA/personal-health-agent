/**
 * Progress shows one page at a time: This week (with how rewards work), Day by day (with
 * logging a workout), Last week and Month by month. The VO2 max card and the row of buttons
 * stay on top, and the tab opens on This week.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StoreProvider } from "../state/store";
import { PROGRESS_PAGES, ProgressPage, ProgressScreen, type ProgressPageId } from "./ProgressScreen";

/** The page as a new visitor's first paint draws it: no past weeks yet. */
const page = (id: ProgressPageId) => renderToStaticMarkup(<StoreProvider><ProgressPage page={id} /></StoreProvider>);
const screen = () => renderToStaticMarkup(<StoreProvider><ProgressScreen /></StoreProvider>);

const LOG = "Log a workout Fitbit missed";
const FOOTNOTE = "MET-hours = MET value × minutes ÷ 60";

describe("the pages of Progress", () => {
  it("has four, in this order", () => {
    expect(PROGRESS_PAGES.map((p) => p.label)).toEqual(["This week", "Day by day", "Last week", "Month by month"]);
  });

  it("opens on This week, with the VO2 max card above the buttons", () => {
    const html = screen();
    expect(html).toMatch(/aria-pressed="true"[^>]*>This week</);
    for (const other of ["Day by day", "Last week", "Month by month"]) expect(html).toMatch(new RegExp(`aria-pressed="false"[^>]*>${other}<`));
    expect(html.indexOf("VO2 max")).toBeGreaterThan(-1);
    expect(html.indexOf("VO2 max")).toBeLessThan(html.indexOf("pg-tabs"));
    expect(html).toContain("<h2>This week</h2>");
    expect(html).not.toContain("<h2>Day by day</h2>");
    expect(html).not.toContain("<h2>Last week</h2>");
    expect(html).not.toContain("<h2>Month by month</h2>");
  });

  it("This week ends with how rewards work, and has no day list", () => {
    const html = page("week");
    expect(html).toContain("MET-hours</span>");
    expect(html).toContain("to this week&#x27;s trophy");
    expect(html).toContain(" in a row</b>");
    expect(html.indexOf("<h2>How rewards work</h2>")).toBeGreaterThan(html.indexOf(" in a row</b>"));
    expect(html).not.toContain(LOG);
    expect(html).not.toContain(FOOTNOTE);
  });

  it("Day by day has the seven days, the button to log a workout and the MET-hours note", () => {
    const html = page("days");
    expect(html.match(/<li class="day /g)).toHaveLength(7);
    expect(html).toContain("Update my goals");
    expect(html).toContain(LOG);
    expect(html).toContain(FOOTNOTE);
    expect(html).not.toContain("How rewards work");
  });

  it("Last week says when the first recap comes, before there is one", () => {
    const html = page("last");
    expect(html).toContain("<h2>Last week</h2>");
    expect(html).toContain("Your first recap arrives on Sunday, after your first full week.");
    expect(html).not.toContain("How rewards work");
  });

  it("Month by month says so when there is nothing to show yet", () => {
    const html = page("months");
    expect(html).toContain("<h2>Month by month</h2>");
    expect(html).toContain("Nothing here yet. Check back after your first full week.");
  });
});
