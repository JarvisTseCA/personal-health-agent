/**
 * Progress shows one view at a time, picked with a Week | Month switch under the VO2 max card,
 * and opens on Month. Week opens on this week: a bar for each day, the trophy and streak,
 * changing the plan and logging a workout. Month shows a calendar, then how rewards work. Arrows step to earlier weeks and months; there is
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

  it("opens on Month, with the VO2 max card above the switch", () => {
    const html = draw(<ProgressScreen />);
    expect(html).toMatch(/aria-pressed="false"[^>]*>Week</);
    expect(html).toMatch(/aria-pressed="true"[^>]*>Month</);
    expect(html.indexOf("VO2 max")).toBeGreaterThan(-1);
    expect(html.indexOf("VO2 max")).toBeLessThan(html.indexOf("pg-switch"));
    expect(html).not.toContain("<h2>This week</h2>");
    expect(html).toContain('Your VO2 max <span class="vo2-source">(estimated with Fitbit data)</span>');
    expect(html).toContain("<h2>How rewards work</h2>");
  });

  it("labels VO2 max as Fitbit's estimate, with or without readings yet", () => {
    for (const html of [draw(<ProgressScreen />), drawFor("sam", <ProgressScreen />)]) {
      expect(html).toContain('<p class="vo2-kicker">Your VO2 max <span class="vo2-source">(estimated with Fitbit data)</span></p>');
    }
  });

  it("in a demo image that names no view, shows Week, as the demo flows expect", () => {
    const html = drawFor("sam", <ProgressScreen />);
    expect(html).toMatch(/aria-pressed="true"[^>]*>Week</);
    expect(html).toContain("<h2>This week</h2>");
  });
});

describe("Week", () => {
  it("this week has a bar per day, the plan, the trophy and streak, and logging a workout, but not how rewards work", () => {
    const html = page("week");
    expect(html.match(/class="day-col[ "]/g)).toHaveLength(7);
    expect(html).toContain("Update my goals");
    expect(html).toContain("to this week&#x27;s trophy");
    expect(html).toContain(" in a row</b>");
    expect(html).toContain(LOG);
    expect(html).toContain(FOOTNOTE);
    expect(html).not.toContain("How rewards work");
    const past = drawFor("sam", <ProgressPage view="week" />);
    expect(past).not.toContain("How rewards work");
    expect(past).toContain(FOOTNOTE);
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

  it("every week ends with how MET-hours are counted: this week, last week and earlier ones", () => {
    const back = (n: number) => renderToStaticMarkup(
      <StoreProvider>
        <DemoFrameContext.Provider value={{ screen: "progress", state: initialState("sam"), view: { progress: { back: n } }, ms: 0 }}>
          <ProgressPage view="week" />
        </DemoFrameContext.Provider>
      </StoreProvider>,
    );
    for (const [n, heading] of [[0, "This week"], [1, "Last week"], [2, "Week of"]] as const) {
      const html = back(n);
      expect(html, heading).toContain(heading);
      expect(html.match(new RegExp(FOOTNOTE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")), heading).toHaveLength(1);
      expect(html.indexOf(FOOTNOTE), heading).toBeGreaterThan(html.indexOf("pg-bars"));
    }
  });

  it("a user with past weeks can step back to them", () => {
    const html = drawFor("sam", <ProgressPage view="week" />);
    expect(html).not.toMatch(/aria-label="Earlier week" disabled=""/);
    expect(html).toMatch(/aria-label="Later week" disabled=""/);
  });
});

describe("Month", () => {
  it("says so when there is nothing to show yet, and still says how rewards work", () => {
    const html = page("month");
    expect(html).toContain("Nothing here yet. Check back after your first full week.");
    expect(html).toContain("<h2>How rewards work</h2>");
  });

  it("opens on the latest month, with nothing later, and a calendar", () => {
    const html = drawFor("sam", <ProgressPage view="month" />);
    expect(html).toMatch(/aria-label="Later month" disabled=""/);
    expect(html).toContain("pg-cal-card");
    expect(html).not.toContain("<select");
  });

  it("explains MET-hours at the end, with past weeks or with none yet", () => {
    for (const html of [page("month"), drawFor("sam", <ProgressPage view="month" />)]) {
      expect(html).toContain(FOOTNOTE);
      expect(html.indexOf(FOOTNOTE)).toBeGreaterThan(html.indexOf("<h2>How rewards work</h2>"));
    }
  });

  it("ends with how rewards work: the streak, the trophy, and what stays on record", () => {
    const html = drawFor("sam", <ProgressPage view="month" />);
    expect(html.indexOf("<h2>How rewards work</h2>")).toBeGreaterThan(html.indexOf("pg-cal-card"));
    expect(html).toContain("Every day you open the app adds a day to your streak");
    expect(html).toContain("Reach your weekly goal and that week&#x27;s trophy is yours to keep");
    expect(html).toContain("Trophies are yours to keep, and your best streak stays on record.");
  });
});
