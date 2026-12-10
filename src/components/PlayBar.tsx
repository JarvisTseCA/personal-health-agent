/**
 * The demo flow that is playing, above the app on phones and tablets (under 1080px, styles.css).
 * A wide screen shows the flow's steps as a list on the left (SidePanel.tsx); here they are a row
 * of numbered dots, to keep the bar low: the app's own page is right under it.
 *
 * From top to bottom: the flow's name with Play or Stop and "Back to the app"; a dot for each
 * step, done, current or to come, each one a button that shows its step; the name of the step
 * the phone is on; for a flow that shows several examples, a button for each; and the answers of
 * the current step when it has a choice. On a tablet the bar is wide and lower still: the name,
 * the dots and the controls share one row, and the step's name and its buttons the next. The dots, the examples, the answers and the controls are
 * the same pieces the list on the left is made of, with the same flow behind them.
 *
 * It is there while a flow is on the phone and gone with it.
 */
import { useEffect, useRef } from "react";
import { useDemo } from "../demo/DemoProvider";
import { FlowControls, FlowExamples, FlowOptions } from "./SidePanel";

export function PlayBar() {
  const demo = useDemo();
  const { flow, player } = demo;

  // The current step's dot stays in sight in a row that is wider than the screen. Only the row
  // itself moves, never the page around it.
  const dots = useRef<HTMLOListElement>(null);
  const at = player?.step ?? null;
  useEffect(() => {
    const row = dots.current;
    const dot = at === null ? null : row?.children[at] as HTMLElement | undefined;
    if (!row || !dot || row.scrollWidth <= row.clientWidth) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    row.scrollTo({ left: dot.offsetLeft - (row.clientWidth - dot.offsetWidth) / 2, behavior: still ? "auto" : "smooth" });
  }, [at, flow]);

  // On a phone the bar lies over the app (styles.css), whose page starts below it: the bar's
  // bottom edge (its height and the room above it) goes to the app's part as --play-h, and leaves with the bar.
  const bar = useRef<HTMLElement>(null);
  const shown = !!flow && !!player;
  useEffect(() => {
    const el = bar.current;
    const stage = el?.parentElement;
    if (!el || !stage) return;
    const set = () => stage.style.setProperty("--play-h", `${el.offsetTop + el.offsetHeight}px`);
    set();
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(set);
    watch?.observe(el);
    return () => { watch?.disconnect(); stage.style.removeProperty("--play-h"); };
  }, [shown]);

  if (!flow || !player) return null;
  const step = flow.steps[player.step];

  return (
    <section className="play-bar" ref={bar} aria-label="The demo flow that is playing">
      <div className="play-head">
        <h2 className="play-title">{flow.title}</h2>
        <FlowControls player={player} demo={demo} />
      </div>
      <ol className="play-dots" ref={dots}>
        {flow.steps.map((s, i) => {
          const now = i === player.step;
          return (
            <li key={i} className={now ? "now" : i < player.step ? "past" : undefined}>
              <button className="play-dot" aria-current={now ? "step" : undefined} aria-label={`Step ${i + 1}: ${s.label}`} onClick={() => demo.jump(i)}>
                <span className="flow-dot" aria-hidden>{i + 1}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {/* The step the phone is on: its name, then what can be picked at it. */}
      <div className="play-now">
        <p className="play-step" aria-live="polite">{step.label}</p>
        <FlowExamples flow={flow} demo={demo} />
        <FlowOptions step={step} index={player.step} player={player} demo={demo} />
      </div>
    </section>
  );
}
