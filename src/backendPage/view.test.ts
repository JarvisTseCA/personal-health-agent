/** What each press on the backend page changes: the steps the page takes, without the page. */
import { describe, expect, it } from "vitest";
import { backToDiagram, seeCode, seeData, seeMemory, selectBox, selectPart, selectStep, START } from "./view";

describe("the backend page's view", () => {
  it("opens with no box chosen and the diagram on the left", () => {
    expect(START).toEqual({ box: null, step: null, part: null });
  });

  it("a press on a box opens its card, and a press on another box opens that one", () => {
    const daily = selectBox(START, "daily");
    expect(daily).toEqual({ box: "daily", step: null, part: null });
    expect(selectBox(daily, "jev")).toEqual({ box: "jev", step: null, part: null });
    // What the page had before is left as it was.
    expect(START).toEqual({ box: null, step: null, part: null });
  });

  it("See the real code chooses the first step", () => {
    expect(seeCode(selectBox(START, "chat"))).toEqual({ box: "chat", step: 0, part: null });
    // With no card open there is no step to show.
    expect(seeCode(START)).toEqual(START);
  });

  it("a press on a step chooses that step, from the diagram or from another step", () => {
    const daily = selectBox(START, "daily");
    expect(selectStep(daily, 4)).toEqual({ box: "daily", step: 4, part: null });
    expect(selectStep(seeCode(daily), 2)).toEqual({ box: "daily", step: 2, part: null });
    expect(selectStep(START, 2)).toEqual(START);
  });

  it("Back to the diagram keeps the card and lets go of the step", () => {
    expect(backToDiagram(selectStep(selectBox(START, "mem"), 3))).toEqual({ box: "mem", step: null, part: null });
    expect(backToDiagram(START)).toEqual(START);
  });

  it("See the data chooses the first part of the journey, on the cards that show it", () => {
    for (const box of ["fitbitsync", "fitbit"] as const) {
      expect(seeData(selectBox(START, box))).toEqual({ box, step: null, part: 0 });
      expect(selectPart(selectBox(START, box), 2)).toEqual({ box, step: null, part: 2 });
    }
    // The other cards have no journey, and with no card open there is none either.
    const daily = selectBox(START, "daily");
    expect(seeData(daily)).toEqual(daily);
    expect(selectPart(daily, 1)).toEqual(daily);
    expect(seeData(START)).toEqual(START);
  });

  it("the code and the data take each other's place: choosing one lets go of the other", () => {
    const sync = selectBox(START, "fitbitsync");
    expect(selectStep(selectPart(sync, 1), 3)).toEqual({ box: "fitbitsync", step: 3, part: null });
    expect(seeCode(seeData(sync))).toEqual({ box: "fitbitsync", step: 0, part: null });
    expect(selectPart(selectStep(sync, 3), 1)).toEqual({ box: "fitbitsync", step: null, part: 1 });
    expect(seeData(seeCode(sync))).toEqual({ box: "fitbitsync", step: null, part: 0 });
  });

  it("Back to the diagram from the data keeps the card and lets go of the part", () => {
    expect(backToDiagram(selectPart(selectBox(START, "fitbit"), 2))).toEqual({ box: "fitbit", step: null, part: null });
  });

  it("another box starts with no step chosen", () => {
    expect(selectBox(selectStep(selectBox(START, "daily"), 5), "db")).toEqual({ box: "db", step: null, part: null });
    expect(selectBox(selectPart(selectBox(START, "fitbit"), 1), "fitbitsync")).toEqual({ box: "fitbitsync", step: null, part: null });
  });

  it("See the data on Save user data shows the example user's Memory, and only there", () => {
    const mem = selectBox(START, "mem");
    expect(seeMemory(mem)).toEqual({ box: "mem", step: null, part: null, memory: true });
    expect(seeMemory(selectBox(START, "fitbit"))).toEqual(selectBox(START, "fitbit"));
    expect(seeMemory(START)).toEqual(START);
  });

  it("Back to the diagram, a step, or another box lets go of the example user's Memory", () => {
    const shown = seeMemory(selectBox(START, "mem"));
    expect(backToDiagram(shown)).toEqual({ box: "mem", step: null, part: null });
    expect(selectStep(shown, 2)).toEqual({ box: "mem", step: 2, part: null });
    expect(seeCode(shown)).toEqual({ box: "mem", step: 0, part: null });
    expect(selectBox(shown, "db")).toEqual({ box: "db", step: null, part: null });
  });
});
