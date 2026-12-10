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

/** Every image of a flow: its steps' in order, each followed by its options' pieces; of every example, when it has several. */
export function framesOf(f: DemoFlow): DemoFrame[] {
  const steps = f.examples ? f.examples.flatMap((e) => e.steps) : f.steps;
  return steps.flatMap((s) => [...s.frames, ...(s.options ?? []).flatMap((o) => o.frames)]);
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

/**
 * What each button on the page says or is called: its text without the markup inside it, the
 * same text as it is seen (without words only there for screen readers), and its accessible name.
 */
export function buttons(html: string): string[] {
  const text = (inner: string) => inner.replace(/<[^>]+>/g, "").trim();
  return Array.from(html.matchAll(/<button\b([^>]*)>(.*?)<\/button>/gs)).flatMap(([, attrs, inner]) => {
    const name = attrs.match(/aria-label="([^"]*)"/)?.[1];
    const seen = text(inner.replace(/<span class="sr-only">.*?<\/span>/gs, ""));
    return [text(inner), ...(seen !== text(inner) ? [seen] : []), ...(name ? [name] : [])];
  });
}

/**
 * The markup of the element a simple selector finds: a class (".plan-grid"), an attribute
 * ('[data-day="Friday"]'), or the two with a space between (the attribute inside the class). The
 * first one found, from its opening tag to its own closing tag; undefined when there is none.
 */
export function part(html: string, selector: string): string | undefined {
  let from = 0;
  for (const piece of selector.trim().split(/\s+/)) {
    const pattern = piece.startsWith(".")
      ? new RegExp(`<([a-z]+)\\b[^>]*\\bclass="[^"]*\\b${piece.slice(1)}\\b[^"]*"[^>]*>`, "g")
      : new RegExp(`<([a-z]+)\\b[^>]*\\b${piece.slice(1, -1).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^>]*>`, "g");
    pattern.lastIndex = from;
    const found = pattern.exec(html);
    if (!found) return undefined;
    from = found.index;
    html = html.slice(0, closing(html, from, found[1]));
  }
  return html.slice(from);
}

/** Where the element opening at `at`, a `tag`, closes: just after its own closing tag. */
function closing(html: string, at: number, tag: string): number {
  const tags = new RegExp(`<(/?)${tag}\\b[^>]*>`, "g");
  tags.lastIndex = at;
  let depth = 0;
  for (let t = tags.exec(html); t; t = tags.exec(html)) {
    depth += t[1] ? -1 : 1;
    if (depth === 0) return t.index + t[0].length;
  }
  return html.length;
}

/** What the agent and the user have said on Today, in order. */
export const said = (frame: DemoFrame): string[] => frame.state.today.entries.map((e) => e.text);
