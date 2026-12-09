/** What each press on the backend page changes: the steps the page takes, without the page. */
import { describe, expect, it } from "vitest";
import { backToDiagram, seeCode, selectBox, selectStep, START } from "./view";

describe("the backend page's view", () => {
  it("opens with no box chosen and the diagram on the left", () => {
    expect(START).toEqual({ box: null, step: null });
  });

  it("a press on a box opens its card, and a press on another box opens that one", () => {
    const daily = selectBox(START, "daily");
    expect(daily).toEqual({ box: "daily", step: null });
    expect(selectBox(daily, "jev")).toEqual({ box: "jev", step: null });
    // What the page had before is left as it was.
    expect(START).toEqual({ box: null, step: null });
  });

  it("See the real code chooses the first step", () => {
    expect(seeCode(selectBox(START, "chat"))).toEqual({ box: "chat", step: 0 });
    // With no card open there is no step to show.
    expect(seeCode(START)).toEqual(START);
  });

  it("a press on a step chooses that step, from the diagram or from another step", () => {
    const daily = selectBox(START, "daily");
    expect(selectStep(daily, 4)).toEqual({ box: "daily", step: 4 });
    expect(selectStep(seeCode(daily), 2)).toEqual({ box: "daily", step: 2 });
    expect(selectStep(START, 2)).toEqual(START);
  });

  it("Back to the diagram keeps the card and lets go of the step", () => {
    expect(backToDiagram(selectStep(selectBox(START, "mem"), 3))).toEqual({ box: "mem", step: null });
    expect(backToDiagram(START)).toEqual(START);
  });

  it("another box starts with no step chosen", () => {
    expect(selectBox(selectStep(selectBox(START, "daily"), 5), "db")).toEqual({ box: "db", step: null });
  });
});
