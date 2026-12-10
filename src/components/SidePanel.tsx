/**
 * The left side of the website, beside the phone on wide screens. It follows the phone: the
 * name of the page the phone is on, a short introduction of it (demo/pages.ts), and the demo
 * flows of that page as tiles, two to a row, in groups, each under a small title with a line icon
 * (Today's check-ins and Fitbit syncs; Chat's questions and charts; Progress's actions and views;
 * one group on the first steps and on Settings).
 *
 * Clicking a tile plays its flow on the phone. The tile turns dark, and the flow's chart, its
 * steps from top to bottom, opens under the tile's row across the whole width; the tiles keep
 * their places. The open tile shows a pause sign while the flow plays, and clicking it stops
 * the flow; once the flow stops or is over, it shows a play sign again, and clicking it plays
 * on (Kate, 2026-12-08). The step the phone is on is marked. Any step can be clicked to see it. A step
 * with a choice lists its answers, and each can be clicked to see where it leads. A flow that
 * shows several examples of one thing has a row of buttons above its steps, one per example: the
 * steps are the picked example's, and picking another plays it from its start. "Back to the
 * app" gives the phone back as it was. While a flow is on the phone the left side stays with
 * that flow's page, also when the flow itself moves to another page.
 *
 * The page's name is at the top and the small print at the bottom, level with the phone's top and
 * bottom edges, whatever the page or the open flow (styles.css). Flows that don't fit scroll.
 *
 * On phones and tablets (under 1080px) this is the "Demo flows" part, one of three that show one
 * at a time (SwitchBar.tsx). There it starts with a row of page buttons, since the app's own page
 * is out of sight: they pick whose flows are listed, the app's own page to begin with. Anything
 * pressed here that changes what the phone shows also brings the app back in sight (`onShow`).
 * The steps of the flow that is playing are also above the app there (PlayBar.tsx), made of the
 * same pieces as the chart here: the examples, a step's answers, and the controls.
 */
import { Fragment, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { useDemo, type Demo } from "../demo/DemoProvider";
import { flowsFor } from "../demo/flows";
import { GROUP_LABEL, inGroups, PAGE_BUTTON, PAGE_INTRO, PAGE_NAME, PAGES, type DemoPage, type FlowGroup } from "../demo/pages";
import type { Player } from "../demo/player";
import type { FlowScript } from "../demo/reel";
import type { DemoFlow, DemoStep } from "../demo/types";
import { ArrowBackUpIcon, ChartLineIcon, EyeIcon, FlagIcon, HandFingerIcon, MessageCircleIcon, PauseIcon, PlayIcon, RouteIcon, SettingsIcon, SyncIcon, TodayIcon } from "./Icons";

/** The small line icon before each group's title. */
const GROUP_ICON: Record<FlowGroup, ComponentType<{ className?: string }>> = {
  full: RouteIcon,
  start: FlagIcon,
  checkin: TodayIcon,
  sync: SyncIcon,
  changes: SettingsIcon,
  questions: MessageCircleIcon,
  charts: ChartLineIcon,
  actions: HandFingerIcon,
  views: EyeIcon,
};

const chartId = (flowId: string) => `flow-chart-${flowId}`;

/** The tile after which an open tile's chart goes: the last one of its row, two to a row. */
const rowEnd = (open: number, count: number) => Math.min(open - (open % 2) + 1, count - 1);

/**
 * The examples of a flow that shows several, as a row of buttons: the one on the phone is the dark
 * one. Nothing for a flow with one way through. The same row is in the play bar on small screens.
 */
export function FlowExamples({ flow, demo }: { flow: DemoFlow; demo: Demo }) {
  if (!flow.examples) return null;
  return (
    <div className="flow-examples" role="group" aria-label="Examples">
      {flow.examples.map((example, k) => (
        <button key={k} className="flow-example" aria-pressed={k === (flow.example ?? 0)} onClick={() => demo.example(k)}>
          {example.label}
        </button>
      ))}
    </div>
  );
}

/** The answers of a step with a choice, as buttons. Nothing for a step with one way on. */
export function FlowOptions({ step, index, player, demo }: { step: DemoStep; index: number; player: Player; demo: Demo }) {
  if (!step.options) return null;
  const now = index === player.step;
  return (
    <div className="flow-options" role="group" aria-label={`Answers at "${step.label}"`}>
      {step.options.map((option, k) => (
        // The flow's own answer goes on along the flow. Each other answer is on while its piece is on the phone.
        <button
          key={k}
          className={`flow-option${option.main ? " main" : ""}`}
          aria-pressed={option.main ? undefined : now && player.option === k}
          onClick={() => demo.pick(index, k)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Stop while the flow plays, Play once it has stopped, and the way back to the app beside either. */
export function FlowControls({ player, demo }: { player: Player; demo: Demo }) {
  return (
    <div className="flow-controls">
      {player.playing
        ? <button className="btn btn-quiet small-btn" onClick={demo.stop}>Stop</button>
        : <button className="btn btn-primary small-btn" onClick={demo.play}>Play</button>}
      <button className="btn small-btn flow-back" onClick={demo.close}><ArrowBackUpIcon />Back to the app</button>
    </div>
  );
}

function FlowChart({ flow, player, demo }: { flow: DemoFlow; player: Player; demo: Demo }) {
  return (
    <div className="flow-chart" id={chartId(flow.id)}>
      <FlowExamples flow={flow} demo={demo} />
      <ol>
        {flow.steps.map((step, i) => {
          const now = i === player.step;
          return (
            <li key={i} className={now ? "now" : i < player.step ? "past" : undefined}>
              <button className="flow-step" aria-current={now ? "step" : undefined} onClick={() => demo.jump(i)}>
                <span className="flow-dot" aria-hidden>{i + 1}</span>
                <span>{step.label}</span>
              </button>
              <FlowOptions step={step} index={i} player={player} demo={demo} />
            </li>
          );
        })}
      </ol>
      <FlowControls player={player} demo={demo} />
    </div>
  );
}

/**
 * One flow: a light purple tile with a dark play button; dark while open, with a pause button
 * while it plays and a play button once it stops.
 */
function FlowTile({ flow, open, playing, demo }: { flow: FlowScript; open: boolean; playing: boolean; demo: Demo }) {
  return (
    <button
      className="flow-tile"
      data-flow={flow.id}
      aria-expanded={open}
      aria-controls={open ? chartId(flow.id) : undefined}
      onClick={() => (!open ? demo.open(flow.id) : playing ? demo.stop() : demo.play())}
    >
      <span className="flow-tile-play" aria-hidden>{playing ? <PauseIcon /> : <PlayIcon />}</span>
      <span className="flow-tile-title">{flow.title}</span>
    </button>
  );
}

/** After `act`, also `then`: for the buttons that change what the phone shows. */
const and = <A extends unknown[]>(act: (...args: A) => void, then: () => void) => (...args: A) => {
  act(...args);
  then();
};

/**
 * `page` is the page the app is on. `onShow` is called whenever something pressed here changes
 * what the phone shows (a flow opened, played, moved to a step or an answer, or closed): on a
 * small screen that brings the app back in sight.
 */
export function SidePanel({ page, onShow }: { page: DemoPage; onShow?: () => void }) {
  const live = useDemo();
  const demo = useMemo<Demo>(() => {
    if (!onShow) return live;
    return {
      ...live,
      open: and(live.open, onShow), close: and(live.close, onShow), play: and(live.play, onShow),
      jump: and(live.jump, onShow), pick: and(live.pick, onShow), example: and(live.example, onShow),
    };
  }, [live, onShow]);
  const { flow, player } = demo;

  // The page picked with the page buttons (small screens only). It holds while the app stays on
  // the page it was picked on; the app moving to another page puts the buttons back on that page.
  const [picked, setPicked] = useState<{ page: DemoPage; on: DemoPage } | null>(null);
  useEffect(() => {
    // The buttons are not there on a wide screen: nothing stays picked when the window grows.
    const wide = window.matchMedia?.("(min-width: 1081px)");
    if (!wide) return;
    const forget = () => {
      if (wide.matches) setPicked(null);
    };
    wide.addEventListener("change", forget);
    return () => wide.removeEventListener("change", forget);
  }, []);
  // Once the app has moved to another page the pick is forgotten: it does not come back with the page.
  useEffect(() => {
    setPicked((was) => (was && was.on !== page ? null : was));
  }, [page]);
  const shown = (picked?.on === page ? picked.page : null) ?? flow?.page ?? page;
  const flows = flowsFor(shown);
  const groups = inGroups(flows);

  // "Back to the app" is inside the chart it folds away. The keyboard goes on from the flow's
  // tile, not from the top of the page. The tile may come a moment later: the app returns to
  // its own page first (App.tsx).
  const list = useRef<HTMLDivElement>(null);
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
    const tile = toFocus.current && list.current?.querySelector<HTMLElement>(`[data-flow="${toFocus.current}"]`);
    if (!tile) return;
    toFocus.current = null;
    if (!document.activeElement || document.activeElement === document.body) tile.focus();
  }, [flow, page]);

  // A chart opened low in a list that scrolls is brought into view, as far as the tile stays in sight.
  const openId = flow?.id ?? null;
  useEffect(() => {
    const box = list.current;
    const chart = openId && box?.querySelector<HTMLElement>(".flow-chart");
    const tile = openId && box?.querySelector<HTMLElement>(`[data-flow="${openId}"]`);
    if (!box || !chart || !tile) return;
    const view = box.getBoundingClientRect();
    const by = Math.min(chart.getBoundingClientRect().bottom - view.bottom + 6, tile.getBoundingClientRect().top - view.top - 6);
    if (by <= 0) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    box.scrollBy({ top: by, behavior: still ? "auto" : "smooth" });
  }, [openId]);

  return (
    <section className="desk-intro" aria-label="About this page">
      <div className="flow-pages" role="group" aria-label="Demo flows of which page">
        {PAGES.map((p) => (
          <button key={p} className="flow-page" aria-pressed={p === shown} onClick={() => setPicked({ page: p, on: page })}>{PAGE_BUTTON[p]}</button>
        ))}
      </div>
      <h1>{PAGE_NAME[shown]}</h1>
      <p className="desk-intro-text" aria-live="polite">{PAGE_INTRO[shown]}</p>
      {flows.length > 0 && (
        <div className="flows">
          {/* The groups' own titles stand where "Demo flows" is; it is there for screen readers. */}
          <h2 className="sr-only">Demo flows</h2>
          {/* A new page starts at the top of its list. */}
          <div className="flows-list" ref={list} key={shown}>
            {groups.map(({ group, flows: tiles }) => {
              const Icon = group && GROUP_ICON[group];
              const open = tiles.findIndex((f) => f.id === flow?.id);
              const after = open < 0 ? -1 : rowEnd(open, tiles.length);
              return (
                <div className="flow-group" key={group ?? "flows"}>
                  {group && Icon && <h3><Icon />{GROUP_LABEL[group]}</h3>}
                  <div className="flow-tiles">
                    {tiles.map((f, i) => (
                      <Fragment key={f.id}>
                        <FlowTile flow={f} open={i === open} playing={i === open && !!player?.playing} demo={demo} />
                        {i === after && flow && player && <FlowChart flow={flow} player={player} demo={demo} />}
                      </Fragment>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
