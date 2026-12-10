/**
 * The phone's pages and the links to them. The Summary page (a summary for the user's clinician)
 * was removed on 2026-12-09: nothing leads to it, and its old links open Today.
 */
import { describe, expect, it } from "vitest";
import { screenNamed } from "./App";
import { buttons, flow, phone } from "./demo/testkit";

/** A demo user past onboarding, on Today. */
const onToday = () => flow("today-check-in").steps[0].frames[0];

describe("the phone's pages", () => {
  it("a link opens the page it names, also under an older name", () => {
    expect(screenNamed("progress")).toBe("progress");
    expect(screenNamed("chat")).toBe("chat");
    expect(screenNamed("settings")).toBe("settings");
    expect(screenNamed("week")).toBe("progress");
    expect(screenNamed("coach")).toBe("chat");
  });

  it("the Summary page's old links name no page, so the app opens Today", () => {
    // App.tsx falls back to Today whenever a link names no page.
    expect(screenNamed("summary")).toBeNull();
    expect(screenNamed("clinician")).toBeNull();
    expect(screenNamed("")).toBeNull();
  });

  it("the tab bar has Today, Progress, Chat and Settings, and no Summary", () => {
    const html = phone(onToday());
    const tabs = Array.from(html.matchAll(/<button class="tab"[^>]*>(.*?)<\/button>/gs)).map(([, inner]) => inner.replace(/<span class="sr-only">.*?<\/span>/gs, "").replace(/<[^>]+>/g, "").trim());
    expect(tabs).toEqual(["Today", "Progress", "Chat", "Settings"]);
  });

  it("Preferences keeps the Health condition switch and has no way to a summary", () => {
    const frame = onToday();
    const html = phone({ ...frame, state: { ...frame.state, overlay: "prefs" } });
    expect(html).toContain("Health condition");
    expect(html).toContain('aria-label="Health condition"');
    expect(html).not.toMatch(/Summary/);
    expect(buttons(html)).not.toContain("Open");
  });
});
