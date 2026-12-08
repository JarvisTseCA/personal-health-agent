/**
 * The left side of the website, beside the phone on wide screens. It follows the phone: the
 * app's name, a short introduction of the page the phone is on (demo/pages.ts), and the demo
 * flows of that page, one line each.
 *
 * Clicking a flow unfolds its chart under its title, the steps from top to bottom, and plays it
 * on the phone; the step the phone is on is marked. Any step can be clicked to see it. A step
 * with a choice lists its answers, and each can be clicked to see where it leads. "Back to the
 * app" gives the phone back as it was. While a flow is on the phone the left side stays with
 * that flow's page, also when the flow itself moves to another page.
 */
import { useEffect, useRef } from "react";
import { useDemo, type Demo } from "../demo/DemoProvider";
import { flowsFor } from "../demo/flows";
import { PAGE_INTRO, type DemoPage } from "../demo/pages";
import type { Player } from "../demo/player";
import type { DemoFlow } from "../demo/types";

function FlowChart({ flow, player, demo }: { flow: DemoFlow; player: Player; demo: Demo }) {
  return (
    <div className="flow-chart">
      <ol>
        {flow.steps.map((step, i) => {
          const now = i === player.step;
          return (
            <li key={i} className={now ? "now" : i < player.step ? "past" : undefined}>
              <button className="flow-step" aria-current={now ? "step" : undefined} onClick={() => demo.jump(i)}>
                <span className="flow-dot" aria-hidden>{i + 1}</span>
                <span>{step.label}</span>
              </button>
              {step.options && (
                <div className="flow-options" role="group" aria-label={`Answers at "${step.label}"`}>
                  {step.options.map((option, k) => (
                    // The flow's own answer goes on along the flow. Each other answer is on while its piece is on the phone.
                    <button
                      key={k}
                      className={`flow-option${option.main ? " main" : ""}`}
                      aria-pressed={option.main ? undefined : now && player.option === k}
                      onClick={() => demo.pick(i, k)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="flow-controls">
        {player.playing
          ? <button className="btn btn-quiet small-btn" onClick={demo.stop}>Stop</button>
          : <button className="btn btn-primary small-btn" onClick={demo.play}>Play</button>}
        <button className="btn btn-quiet small-btn" onClick={demo.close}>Back to the app</button>
      </div>
    </div>
  );
}

export function SidePanel({ page }: { page: DemoPage }) {
  const demo = useDemo();
  const { flow, player } = demo;
  const shown = flow?.page ?? page;
  const flows = flowsFor(shown);

  // "Back to the app" is inside the chart it folds away. The keyboard goes on from the flow's
  // title, not from the top of the page. The title may come a moment later: the app returns to
  // its own page first (App.tsx).
  const list = useRef<HTMLUListElement>(null);
  const wasOpen = useRef<string | null>(null);
  const toFocus = useRef<string | null>(null);
  useEffect(() => {
    if (flow) {
      wasOpen.current = flow.id;
      toFocus.current = null;
      return;
    }
    if (wasOpen.current) toFocus.current = wasOpen.current;
    wasOpen.current = null;
    const title = toFocus.current && list.current?.querySelector<HTMLElement>(`[data-flow="${toFocus.current}"]`);
    if (!title) return;
    toFocus.current = null;
    if (!document.activeElement || document.activeElement === document.body) title.focus();
  }, [flow, page]);

  return (
    <section className="desk-intro" aria-label="About this page">
      <h1>VO2 Max Pal</h1>
      <p aria-live="polite">{PAGE_INTRO[shown]}</p>
      {flows.length > 0 && (
        <div className="flows">
          <h2>Demo flows</h2>
          <ul ref={list}>
            {flows.map((f) => {
              const open = flow?.id === f.id;
              return (
                <li key={f.id} className={open ? "open" : undefined}>
                  <button className="flow-title" data-flow={f.id} aria-expanded={open} onClick={() => (open ? demo.close() : demo.open(f.id))}>{f.title}</button>
                  {open && flow && player && <FlowChart flow={flow} player={player} demo={demo} />}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <p className="team">Demo build. Fitbit data and VO2 max readings are simulated unless a real Fitbit is connected through the backend.</p>
    </section>
  );
}
