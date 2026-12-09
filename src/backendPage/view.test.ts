/** What each press on the backend page changes: the steps the page takes, without the page. */
import { describe, expect, it } from "vitest";
import { selectBox, START } from "./view";

describe("the backend page's view", () => {
  it("opens with no box chosen", () => {
    expect(START).toEqual({ box: null });
  });

  it("a press on a box opens its card, and a press on another box opens that one", () => {
    const daily = selectBox(START, "daily");
    expect(daily).toEqual({ box: "daily" });
    expect(selectBox(daily, "jev")).toEqual({ box: "jev" });
    // What the page had before is left as it was.
    expect(START).toEqual({ box: null });
  });
});
