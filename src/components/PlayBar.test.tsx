/**
 * The play bar: the demo flow that is playing, above the app on phones and tablets. It shows what
 * the list of steps on a wide screen shows (SidePanel.tsx), from the same flow.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DemoContext, NO_DEMO } from "../demo/DemoProvider";
import { jump, pick, showExample, started, type Player } from "../demo/player";
import { flow } from "../demo/testkit";
import { PlayBar } from "./PlayBar";
import { SidePanel } from "./SidePanel";

const asRead = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"');
const provided = (id: string, player: Player, example: number, what: JSX.Element) => asRead(renderToStaticMarkup(
  <DemoContext.Provider value={{ ...NO_DEMO, flow: showExample(flow(id), example), player }}>{what}</DemoContext.Provider>,
));
/** The play bar while a flow is on the phone; of a flow with several examples, the one named. */
const bar = (id: string, player: Player, example = 0) => provided(id, player, example, <PlayBar />);
/** The open flow's list of steps on a wide screen. */
const chart = (id: string, player: Player, example = 0) => provided(id, player, example, <SidePanel page="today" />).match(/<div class="flow-chart".*?<\/div><\/div>/s)![0];

/** Each dot: its number, what it is called, and whether its step is done, current or to come. */
const dots = (html: string) => [...html.matchAll(/<li(?: class="(now|past)")?><button class="play-dot"(?: aria-current="step")? aria-label="(.+?)"><span class="flow-dot" aria-hidden="true">(\d+)<\/span><\/button><\/li>/g)]
  .map(([, state, name, n]) => ({ n: Number(n), name, state: state ?? "to come" }));
const options = (html: string) => html.match(/<div class="flow-options".*?<\/div>/s)?.[0];

describe("the play bar", () => {
  it("is not there when no flow is on the phone", () => {
    expect(renderToStaticMarkup(<PlayBar />)).toBe("");
  });

  it("names the flow, with Stop while it plays and Play once it has stopped, and Back to the app beside either", () => {
    const playing = bar("today-check-in", started());
    expect(playing).toContain('<h2 class="play-title">Check-in and suggestion</h2>');
    expect(playing).toContain('<button class="btn btn-quiet small-btn">Stop</button>');
    expect(playing).not.toContain(">Play</button>");
    expect(playing).toContain("Back to the app</button>");
    const stopped = bar("today-check-in", jump(flow("today-check-in"), 1));
    expect(stopped).toContain('<button class="btn btn-primary small-btn">Play</button>');
    expect(stopped).not.toContain(">Stop</button>");
    expect(stopped).toContain("Back to the app</button>");
  });

  it("has a numbered dot for every step, each called by its step: done, current, or to come", () => {
    const shown = flow("today-check-in");
    const html = bar("today-check-in", jump(shown, 2));
    expect(dots(html)).toEqual([
      { n: 1, name: "Step 1: Confirm today's time", state: "past" },
      { n: 2, name: "Step 2: Where you'll exercise", state: "past" },
      { n: 3, name: "Step 3: How you feel", state: "now" },
      { n: 4, name: "Step 4: A suggestion", state: "to come" },
      { n: 5, name: "Step 5: Accepted", state: "to come" },
    ]);
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    // As many dots as the list on a wide screen has steps.
    expect(dots(html)).toHaveLength(chart("today-check-in", jump(shown, 2)).match(/class="flow-step"/g)!.length);
  });

  it("says the name of the step the phone is on, as the list on a wide screen writes it", () => {
    const shown = flow("today-check-in");
    shown.steps.forEach((step, i) => {
      const html = bar("today-check-in", jump(shown, i));
      expect(html).toContain(`<p class="play-step" aria-live="polite">${step.label}</p>`);
      expect(chart("today-check-in", jump(shown, i))).toContain(`<span>${step.label}</span>`);
    });
  });

  it("lists the answers of the current step only, the same buttons as under that step on a wide screen", () => {
    const shown = flow("today-check-in");
    // A step without a choice: no answers.
    expect(options(bar("today-check-in", jump(shown, 1)))).toBeUndefined();
    // The suggestion: the flow's own answer and its two others.
    const at = jump(shown, 3);
    const answers = options(bar("today-check-in", at))!;
    expect(answers).toContain('class="flow-option main">Let\'s start</button><button class="flow-option" aria-pressed="false">Remind me later</button><button class="flow-option" aria-pressed="false">Give me another option</button>');
    expect(chart("today-check-in", at)).toContain(answers);
    expect(bar("today-check-in", at).match(/class="flow-options"/g)).toHaveLength(1);
    // An answer that is playing is the one on.
    const side = bar("today-check-in", pick(shown, at, 3, 1));
    expect(side).toContain('class="flow-option" aria-pressed="true">Remind me later</button>');
    // The new branches are there too, at their steps.
    expect(options(bar("today-check-in", jump(shown, 0)))).toContain(">Take today off</button>");
    expect(options(bar("today-check-in", jump(shown, 4)))).toContain(">Change of plans: something hurts</button>");
  });

  it("always shows the three examples of the flow that has them, under the step's name, with the one on the phone marked", () => {
    for (const player of [started(), jump(flow("chat-wont-answer"), 1)]) {
      const html = bar("chat-wont-answer", player, 1);
      const row = html.match(/<div class="flow-examples" role="group" aria-label="Examples">(.*?)<\/div>/)![1];
      expect([...row.matchAll(/aria-pressed="(true|false)">([^<]+)</g)].map(([, on, name]) => [name, on])).toEqual([
        ["Urgent", "false"], ["Medical advice", "true"], ["Off topic", "false"],
      ]);
      expect(html.indexOf("flow-examples")).toBeGreaterThan(html.indexOf("play-step"));
      expect(chart("chat-wont-answer", player, 1)).toContain(`<div class="flow-examples" role="group" aria-label="Examples">${row}</div>`);
    }
    expect(dots(bar("chat-wont-answer", started(), 1)).map((d) => d.name)).toEqual([
      'Step 1: Ask "Should I stop my blood pressure pills before a run?"', "Step 2: Jev: a question for a clinician",
    ]);
    // A flow with one way through has no such row.
    expect(bar("today-check-in", started())).not.toContain("flow-examples");
  });
});
