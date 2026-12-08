/**
 * Progress shows one view at a time, picked with a Week | Month switch under the VO2 max card.
 * Week opens on this week: a bar for each day, the trophy and streak, changing the plan,
 * logging a workout, and how rewards work. Arrows step to earlier weeks and months; there is
 * no earlier week for a new visitor, and nothing later than this week.
 */
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DemoFrameContext } from "../demo/frame";
import { StoreProvider, initialState } from "../state/store";
import { PROGRESS_VIEWS, ProgressPage, ProgressScreen, type ProgressView } from "./ProgressScreen";

/** A page as a new visitor's first paint draws it: no past weeks yet. */
const draw = (el: ReactElement) => renderToStaticMarkup(<StoreProvider>{el}</StoreProvider>);
/** The same page for a demo user with past weeks, drawn the way a demo flow draws the phone. */
const drawFor = (persona: string, el: ReactElement) => renderToStaticMarkup(
  <StoreProvider>
    <DemoFrameContext.Provider value={{ screen: "progress", state: initialState(persona), view: {}, ms: 0 }}>{el}</DemoFrameContext.Provider>
  </StoreProvider>,
);
const page = (view: ProgressView) => draw(<ProgressPage view={view} />);

const LOG = "Log a workout Fitbit missed";
const FOOTNOTE = "MET-hours = MET value × minutes ÷ 60";

describe("the views of Progress", () => {
  it("are Week and Month, in this order", () => {
    expect(PROGRESS_VIEWS.map((v) => v.label)).toEqual(["Week", "Month"]);
  });

  it("opens on Week, with the VO2 max card above the switch", () => {
    const html = draw(<ProgressScreen />);
    expect(html).toMatch(/aria-pressed="true"[^>]*>Week</);
    expect(html).toMatch(/aria-pressed="false"[^>]*>Month</);
    expect(html.indexOf("VO2 max")).toBeGreaterThan(-1);
    expect(html.indexOf("VO2 max")).toBeLessThan(html.indexOf("pg-switch"));
    expect(html).toContain("<h2>This week</h2>");
  });
});

describe("Week", () => {
  it("this week has a bar per day, the plan, the trophy and streak, logging a workout and how rewards work", () => {
    const html = page("week");
    expect(html.match(/class="day-col[ "]/g)).toHaveLength(7);
    expect(html).toContain("Update my goals");
    expect(html).toContain("to this week&#x27;s trophy");
    expect(html).toContain(" in a row</b>");
    expect(html).toContain(LOG);
    expect(html).toContain(FOOTNOTE);
    expect(html.indexOf("<h2>How rewards work</h2>")).toBeGreaterThan(html.indexOf(LOG));
  });

  it("no day is picked until one is tapped", () => {
    const html = page("week");
    expect(html).not.toContain('aria-pressed="true"');
    expect(html).not.toContain("day-detail");
  });

  it("a new visitor has no earlier week, and nothing comes after this week", () => {
    const html = page("week");
    expect(html).toMatch(/aria-label="Earlier week" disabled=""/);
    expect(html).toMatch(/aria-label="Later week" disabled=""/);
  });

  it("a user with past weeks can step back to them", () => {
    const html = drawFor("sam", <ProgressPage view="week" />);
    expect(html).not.toMatch(/aria-label="Earlier week" disabled=""/);
    expect(html).toMatch(/aria-label="Later week" disabled=""/);
  });
});

describe("Month", () => {
  it("says so when there is nothing to show yet", () => {
    const html = page("month");
    expect(html).toContain("Nothing here yet. Check back after your first full week.");
  });

  it("opens on the latest month, with nothing later, and a calendar", () => {
    const html = drawFor("sam", <ProgressPage view="month" />);
    expect(html).toMatch(/aria-label="Later month" disabled=""/);
    expect(html).toContain("pg-cal-card");
    expect(html).not.toContain("<select");
  });
});
