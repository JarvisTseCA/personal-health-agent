/**
 * For tests only: a demo flow's images as the phone draws them, and what a reader would check
 * on them.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { PhoneBody } from "../App";
import { StoreProvider } from "../state/store";
import { DemoFrameContext } from "./frame";
import { FLOWS } from "./flows";
import { buildFlow } from "./reel";
import type { DemoFlow, DemoFrame } from "./types";

/** The flow with this id, made afresh. */
export function flow(id: string): DemoFlow {
  const script = FLOWS.find((f) => f.id === id);
  if (!script) throw new Error(`No demo flow called ${id}`);
  return buildFlow(script);
}

/** Every image of a flow: its steps' in order, then each option's piece. */
export function framesOf(f: DemoFlow): DemoFrame[] {
  return f.steps.flatMap((s) => [...s.frames, ...(s.options ?? []).flatMap((o) => o.frames)]);
}

/**
 * Drawing a page to text is not a browser: React says each time that Today's own scrolling
 * (a layout effect) won't run. That is expected here, so that one message is left out.
 */
function quietly<T>(draw: () => T): T {
  const error = console.error;
  console.error = (...args: unknown[]) => {
    if (!String(args[0]).includes("useLayoutEffect does nothing on the server")) error(...args);
  };
  try {
    return draw();
  } finally {
    console.error = error;
  }
}

/** The inside of the phone for an image, as HTML, with apostrophes as they are read. */
export function phone(frame: DemoFrame): string {
  return quietly(() => renderToStaticMarkup(
    <StoreProvider>
      <DemoFrameContext.Provider value={frame}>
        <PhoneBody screen={frame.screen} go={() => {}} />
      </DemoFrameContext.Provider>
    </StoreProvider>,
  )).replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}

/** What each button on the page says or is called: its text without the markup inside it, and its accessible name. */
export function buttons(html: string): string[] {
  return Array.from(html.matchAll(/<button\b([^>]*)>(.*?)<\/button>/gs)).flatMap(([, attrs, inner]) => {
    const name = attrs.match(/aria-label="([^"]*)"/)?.[1];
    return [inner.replace(/<[^>]+>/g, "").trim(), ...(name ? [name] : [])];
  });
}

/** What the agent and the user have said on Today, in order. */
export const said = (frame: DemoFrame): string[] => frame.state.today.entries.map((e) => e.text);
