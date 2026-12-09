/**
 * The bar that switches between the three parts of the website on phones and tablets. The layout
 * it belongs to is in styles.css ("Phones and tablets"): under 1080px one part at a time, under
 * 760px the app without the phone's frame, and from 1080px nothing of this. A page drawn to text
 * has no width, so that layout is looked at in a browser, not here.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PANES, SwitchBar, type Pane } from "./SwitchBar";

const bar = (pane: Pane) => renderToStaticMarkup(<SwitchBar pane={pane} choose={() => {}} />);
const tabs = (html: string) => [...html.matchAll(/<button class="switch-tab" aria-pressed="(true|false)">([^<]+)<\/button>/g)].map(([, on, name]) => [name, on]);

describe("the switch bar on phones and tablets", () => {
  it("has three parts, in this order: Demo flows, App, Demo controls", () => {
    expect(PANES.map((p) => p.label)).toEqual(["Demo flows", "App", "Demo controls"]);
    expect(tabs(bar("app")).map(([name]) => name)).toEqual(["Demo flows", "App", "Demo controls"]);
    expect(bar("app")).toMatch(/^<nav class="switch-bar" aria-label="Parts of the demo">/);
  });

  it("marks the one part that is showing", () => {
    expect(tabs(bar("app"))).toEqual([["Demo flows", "false"], ["App", "true"], ["Demo controls", "false"]]);
    expect(tabs(bar("flows"))).toEqual([["Demo flows", "true"], ["App", "false"], ["Demo controls", "false"]]);
    expect(tabs(bar("controls"))).toEqual([["Demo flows", "false"], ["App", "false"], ["Demo controls", "true"]]);
  });
});
