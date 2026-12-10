/**
 * The demo flow on the phone, if any, and the buttons that move it (components/SidePanel.tsx, and
 * components/PlayBar.tsx on phones and tablets).
 *
 * Opening a flow makes its images afresh and starts playing: each image stays for its time,
 * then the next comes. Closing it gives the phone back to the app, which was left as it was.
 * A flow stays open when the window is made narrower or wider: small screens have their own
 * way to play one.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { FLOWS } from "./flows";
import { DemoOnContext } from "./frame";
import { frameOf, jump, pick, play, showExample, started, stop, tick, type Player } from "./player";
import { buildFlow } from "./reel";
import type { DemoFlow, DemoFrame } from "./types";

export interface Demo {
  /** The flow on the phone, where it is, and the image shown. All null when the phone shows the app. */
  flow: DemoFlow | null;
  player: Player | null;
  frame: DemoFrame | null;
  /** Unfold a flow and play it from its first step */
  open: (id: string) => void;
  /** Back to the app */
  close: () => void;
  play: () => void;
  stop: () => void;
  /** Show a step of the chart */
  jump: (step: number) => void;
  /** Play an answer of a step with a choice */
  pick: (step: number, option: number) => void;
  /** Show another example of a flow that has several, from its first step */
  example: (example: number) => void;
}

const nothing = () => {};
/** No flow, and buttons that do nothing: what a page drawn without the provider gets. */
export const NO_DEMO: Demo = { flow: null, player: null, frame: null, open: nothing, close: nothing, play: nothing, stop: nothing, jump: nothing, pick: nothing, example: nothing };

export const DemoContext = createContext<Demo>(NO_DEMO);

export const useDemo = (): Demo => useContext(DemoContext);

interface Showing {
  flow: DemoFlow;
  player: Player;
}

export function DemoProvider({ children }: { children: ReactNode }) {
  const [showing, setShowing] = useState<Showing | null>(null);
  const move = useCallback((to: (flow: DemoFlow, player: Player) => Player) => {
    setShowing((now) => now && { flow: now.flow, player: to(now.flow, now.player) });
  }, []);

  // While playing, each image stays for its own time.
  useEffect(() => {
    if (!showing?.player.playing) return;
    const timer = setTimeout(() => {
      setShowing((now) => (now === showing ? { flow: now.flow, player: tick(now.flow, now.player) } : now));
    }, frameOf(showing.flow, showing.player).ms);
    return () => clearTimeout(timer);
  }, [showing]);

  const on = showing !== null;

  // The buttons are the same ones from one image to the next: only what is shown changes.
  const buttons = useMemo(() => ({
    open: (id: string) => {
      const script = FLOWS.find((f) => f.id === id);
      if (script) setShowing({ flow: buildFlow(script), player: started() });
    },
    close: () => setShowing(null),
    play: () => move(play),
    // A flow that isn't playing stays exactly as it is.
    stop: () => move((_flow, p) => (p.playing ? stop(p) : p)),
    jump: (step: number) => move((flow) => jump(flow, step)),
    pick: (step: number, option: number) => move((flow, p) => pick(flow, p, step, option)),
    example: (k: number) => setShowing((now) => (now?.flow.examples?.[k] ? { flow: showExample(now.flow, k), player: started() } : now)),
  }), [move]);

  const demo = useMemo<Demo>(() => ({
    flow: showing?.flow ?? null,
    player: showing?.player ?? null,
    frame: showing ? frameOf(showing.flow, showing.player) : null,
    ...buttons,
  }), [showing, buttons]);

  return (
    <DemoContext.Provider value={demo}>
      <DemoOnContext.Provider value={on}>{children}</DemoOnContext.Provider>
    </DemoContext.Provider>
  );
}
