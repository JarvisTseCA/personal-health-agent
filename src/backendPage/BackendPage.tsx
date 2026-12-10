/**
 * The backend page: what the backend does, for whoever is watching the demo. It takes the place
 * of the whole website (the demo flows, the phone and the demo controls) and is opened with
 * "See the backend" in the demo controls.
 *
 * The diagram is on the left and a card on the right. The card starts as a hint; a press on a
 * box of the diagram makes it that box's card: what the box does, which demo flows use it, and
 * how it works, in steps of pseudocode. "See the real code", or a press on a step, puts the
 * backend's own code for that step in the diagram's place, with the step's lines lit up.
 * The cards of Fitbit sync and Fitbit also show one workout's journey: the same walk as the
 * watch sends it, as the backend passes it on, and as Memory stores it. The card of Save user
 * data also shows one user's Memory: an example user's seven groups, in the shape Memory reads them.
 *
 * Everything on it is part of the website itself. It asks the backend for nothing and changes
 * nothing about the user on the phone, so it reads the same with or without a backend.
 *
 * On phones and tablets the card is under the diagram, in one column (styles.css). A phone shows
 * the diagram at a size that can be read and pressed, wider than its screen: it is moved
 * sideways, and starts on the backend's own boxes. A box pressed there brings its card up into
 * view. Small screens also have a button above the title that leads back to the demo, since
 * the one on the diagram may be out of sight.
 */
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BoxIcon, Diagram } from "./Diagram";
import { boxOf, type Box } from "./boxes";
import { codeFor, mainLit } from "./code";
import { DATA_LABEL, JOURNEY_TITLE, PART_HINT, PART_HINT_CHOSEN, PARTS, RAW, ROW, SEE_DATA, SIMPLE } from "./journey";
import { groupsOf, MEMORY_EXAMPLE, MEMORY_HINT, MEMORY_HOW, MEMORY_LABEL, MEMORY_TITLE, tokensOf } from "./memoryExample";
import { backToDiagram, seeCode, seeData, seeMemory, selectBox, selectPart, selectStep, START, type View } from "./view";

export const TITLE = "How the backend works";
export const INTRO =
  "The app sends every request to the backend. Connect brings in Fitbit data, Suggest picks today's workout and answers Chat, "
  + "and Memory keeps each user. Click any box to see what it does, then its steps to see the real code. "
  + "Click VO₂ Max Pal to go back to the demo.";
export const HINT_TITLE = "Explore the backend";
export const HINT_TEXT = "Click any box on the diagram to see its details.";
export const SEE_CODE = "See the real code →";
/** Under the pseudocode: before a step is chosen, and once one is. */
export const STEP_HINT = "Or click a step above to see its lines.";
export const STEP_HINT_CHOSEN = "Click another step to light up its lines.";
export const BACK_TO_DIAGRAM = "← Back to the diagram";
/** The button above the title on phones and tablets: the same words as the one drawn on the diagram. */
export const BACK_TO_DEMO = "← Back to the demo";
/** Under this width the card is under the diagram, not beside it (styles.css). */
const ONE_COLUMN = "(max-width: 1100px)";
export const SEE_ON_GITHUB = "See on GitHub ↗";

/** Before any box is chosen: what to do, shown as a picture of it (a box of the diagram being pressed). */
function HintCard() {
  return (
    <aside className="bp-card bp-hint">
      <div className="bp-hint-box" aria-hidden>
        <span className="bp-hint-node"><BoxIcon name="target" size={18} />Daily suggestion</span>
        <svg className="bp-hint-cursor" viewBox="0 0 24 24" width="26" height="26">
          <path d="M9 9l5 12 1.8-5.2L21 14Z" />
          <path d="M7.2 2.2 8 5.1M5.1 8 2.2 7.2M14 4.1 12 6.2M6.2 12l-2.1 2" />
        </svg>
      </div>
      <h2>{HINT_TITLE}</h2>
      <p>{HINT_TEXT}</p>
    </aside>
  );
}

/**
 * How a box works: pseudocode in steps, each under a comment that says what the step is about.
 * Each step is pressed to see its real code; the one whose code is showing stays lit.
 */
function Pseudocode({ box, chosen, onStep }: { box: Box; chosen: number | null; onStep: (step: number) => void }) {
  return (
    <div className="bp-ps">
      <div className="bp-ps-head">{box.head}</div>
      {box.steps.map((step, i) => (
        <button key={step.title} type="button" className="bp-step" aria-pressed={chosen === i} onClick={() => onStep(i)}>
          <span className="bp-comment"># {i + 1} {step.title}</span>
          {step.lines.map((line, n) => <span key={n} className="bp-line">{line}</span>)}
        </button>
      ))}
    </div>
  );
}

/**
 * One workout's journey, on the cards of the boxes a workout passes: three parts in a row, each
 * pressed to see the walk's data at that point. They are coloured cards, to look nothing like
 * the dark pseudocode under them.
 */
function Journey({ chosen, onPart, onSeeData }: { chosen: number | null; onPart: (part: number) => void; onSeeData: () => void }) {
  return (
    <>
      <div className="bp-card-head">{JOURNEY_TITLE}</div>
      <div className="bp-journey">
        {PARTS.map((part, i) => (
          <Fragment key={part.id}>
            {i > 0 && <span className="bp-jto" aria-hidden>→</span>}
            <button type="button" className={`bp-jcard is-${part.id}`} aria-pressed={chosen === i} onClick={() => onPart(i)}>
              <BoxIcon name={part.icon} />
              <span className="bp-jname">{part.name}</span>
              <span className="bp-jline">{part.line}</span>
              <span className="bp-jsub">{part.sub}</span>
            </button>
          </Fragment>
        ))}
      </div>
      {chosen === null && <button id="bp-see-data" type="button" className="btn btn-quiet btn-block bp-more" onClick={onSeeData}>{SEE_DATA}</button>}
      <p className="bp-more-hint">{chosen === null ? PART_HINT : PART_HINT_CHOSEN}</p>
    </>
  );
}

/**
 * One user's Memory, on the card of Save user data: a button that puts an example user's Memory
 * in the diagram's place. It goes away while that is showing.
 */
function MemoryExample({ open, onSee }: { open: boolean; onSee: () => void }) {
  return (
    <>
      <div className="bp-card-head">{MEMORY_TITLE}</div>
      {!open && <button id="bp-see-memory" type="button" className="btn btn-quiet btn-block bp-more" onClick={onSee}>{SEE_DATA}</button>}
      <p className="bp-more-hint">{MEMORY_HINT}</p>
    </>
  );
}

function BoxCard({ box, view, onStep, onSeeCode, onPart, onSeeData, onSeeMemory }: {
  box: Box; view: View; onStep: (step: number) => void; onSeeCode: () => void; onPart: (part: number) => void; onSeeData: () => void;
  onSeeMemory: () => void;
}) {
  const { step } = view;
  return (
    <aside className="bp-card">
      <h2>{box.name}</h2>
      <p>{box.blurb}</p>
      <div className="bp-label">Used in</div>
      <div className="bp-used">{box.usedIn}</div>
      {box.journey && <Journey chosen={view.part} onPart={onPart} onSeeData={onSeeData} />}
      {box.memory && <MemoryExample open={!!view.memory} onSee={onSeeMemory} />}
      <div className="bp-card-head">How it works</div>
      <Pseudocode box={box} chosen={step} onStep={onStep} />
      {step === null && <button id="bp-see-code" type="button" className="btn btn-quiet btn-block bp-more" onClick={onSeeCode}>{SEE_CODE}</button>}
      <p className="bp-more-hint">{step === null ? STEP_HINT : STEP_HINT_CHOSEN}</p>
    </aside>
  );
}

/**
 * The backend's own code for one step, in the diagram's place: the function (or the stretch) that
 * does the step, every line with its real number in the file, the step's lines lit and the rest dimmed.
 */
function RealCode({ box, step, onBack }: { box: Box; step: number; onBack: () => void }) {
  const shown = useMemo(() => codeFor(box.steps[step].code), [box, step]);
  // The lit lines come into view by themselves, a few lines down from the top. In a narrow window
  // the code is above the card, not beside it: there the page goes up to it.
  const lines = useRef<HTMLPreElement>(null);
  useEffect(() => {
    const first = lines.current?.children[mainLit(shown.rows)] as HTMLElement | undefined;
    if (lines.current && first) lines.current.scrollTop = first.offsetTop - 60;
    lines.current?.parentElement?.scrollIntoView({ block: "nearest" });
  }, [shown]);

  return (
    <section className="bp-code" aria-label={`${box.name}, step ${step + 1}: the real code`}>
      <div className="bp-bar">
        <button type="button" onClick={onBack}>{BACK_TO_DIAGRAM}</button>
        <span>{shown.file} · lines {shown.from}–{shown.to}</span>
        <a href={shown.url} target="_blank" rel="noreferrer">{SEE_ON_GITHUB}</a>
      </div>
      <pre ref={lines} tabIndex={0}>
        {shown.rows.map((row) => (
          <span key={row.n} className={`bp-row${row.lit ? " is-lit" : ""}${row.apart ? " is-apart" : ""}`}><i>{row.n}</i>{row.text || " "}</span>
        ))}
      </pre>
    </section>
  );
}

/**
 * The walk's data, in the diagram's place: three boxes down the page, in the colours of the three
 * parts, with a line between them that says what was done to the data on the way. The chosen
 * part's box has a ring; the other two are dimmed.
 */
function JourneyData({ chosen, onBack }: { chosen: number; onBack: () => void }) {
  // The chosen part's box comes into view by itself, where the window is too short to show all three.
  const boxes = useRef<HTMLDivElement>(null);
  useEffect(() => {
    boxes.current?.querySelector(".bp-jblock.is-lit")?.scrollIntoView({ block: "nearest" });
  }, [chosen]);

  return (
    <section className="bp-data" aria-label={DATA_LABEL}>
      <div className="bp-bar">
        <button type="button" onClick={onBack}>{BACK_TO_DIAGRAM}</button>
        <span>{DATA_LABEL}</span>
      </div>
      <div ref={boxes} className="bp-jboxes">
      {PARTS.map((part, i) => {
        const lit = chosen === i ? " is-lit" : "";
        return (
          <Fragment key={part.id}>
            {part.how && <p className={`bp-jhow${lit}`}><span aria-hidden>↓ </span>{part.how}</p>}
            <div className={`bp-jblock is-${part.id}${lit}`}>
              <div className="bp-jtitle"><span className="bp-jtag">{part.name}</span>{part.title}</div>
              {part.id === "memory"
                ? (
                  <div className="bp-jrow" role="group" aria-label={`${part.name}: ${part.title}`} tabIndex={0}>
                    <table>
                      <thead><tr>{ROW.map(([column]) => <th key={column}>{column}</th>)}</tr></thead>
                      <tbody><tr>{ROW.map(([column, value]) => <td key={column}>{value}</td>)}</tr></tbody>
                    </table>
                  </div>
                )
                : <pre>{part.id === "fitbit" ? RAW : SIMPLE}</pre>}
            </div>
          </Fragment>
        );
      })}
      </div>
    </section>
  );
}

/**
 * The example user's Memory, in the diagram's place: the seven groups as JSON, in the shape the
 * backend reads them in, on the pseudocode's dark ground and coloured by kind (a field's name, a
 * text, a number). Each group is a block of its own colour, with its name at the top right
 * (Kate, 2026-12-09).
 */
function MemoryData({ onBack }: { onBack: () => void }) {
  // In a narrow window it is above the card, not beside it: there the page goes up to it.
  const section = useRef<HTMLElement>(null);
  useEffect(() => { section.current?.scrollIntoView({ block: "nearest" }); }, []);

  return (
    <section ref={section} className="bp-data" aria-label={MEMORY_LABEL}>
      <div className="bp-bar">
        <button type="button" onClick={onBack}>{BACK_TO_DIAGRAM}</button>
        <span>{MEMORY_LABEL}</span>
      </div>
      <div className="bp-jboxes">
        <p className="bp-mem-how"><span className="bp-jtag">Memory</span>{MEMORY_HOW}</p>
        <div className="bp-mem" role="group" aria-label={MEMORY_TITLE} tabIndex={0}>
          <div className="bp-mem-in">
            <span className="bp-mem-line">{"{"}</span>
            {groupsOf(MEMORY_EXAMPLE).map((group) => (
              <div key={group.name} className={`bp-mem-group is-${group.name}`}>
                <span className="bp-mem-tagbox" aria-hidden><span className="bp-mem-tag">{group.name}</span></span>
                {group.lines.map((line, n) => (
                  <span key={n} className="bp-mem-line">
                    {tokensOf(line).map((token, i) => (
                      token.kind === "plain"
                        ? <Fragment key={i}>{token.text}</Fragment>
                        // The group's own name, first on its first line, is in the group's colour.
                        : <span key={i} className={n === 0 && token.kind === "key" && token.text === `"${group.name}"` ? "bp-mem-name" : `bp-mem-${token.kind}`}>{token.text}</span>
                    ))}
                  </span>
                ))}
              </div>
            ))}
            <span className="bp-mem-line">{"}"}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * The sheet the diagram is drawn on. Where the diagram is wider than the sheet (a phone), it
 * starts with the open box in the middle, or the backend's own boxes when none is open; from
 * there it is moved sideways by hand.
 */
function Sheet({ children }: { children: ReactNode }) {
  const sheet = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = sheet.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const box = el.querySelector('.bp-hit[aria-pressed="true"]') ?? el.querySelector('.bp-hit[aria-label="Daily suggestion"]');
    if (!box) return;
    const [at, within] = [box.getBoundingClientRect(), el.getBoundingClientRect()];
    el.scrollLeft += at.left + at.width / 2 - (within.left + within.width / 2);
  }, []);
  return <figure className="bp-sheet" ref={sheet}>{children}</figure>;
}

/** `initial`: the view the page opens in. The website opens it with no box chosen; tests draw the others. */
export function BackendPage({ onBack, initial = START }: { onBack: () => void; initial?: View }) {
  const [view, setView] = useState(initial);
  // The page takes over the website: the keyboard starts at its title, not on the button left behind.
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus(); }, []);
  // "See the real code" and "See the data" go away once pressed: the keyboard moves on to the step or the part it chose,
  // and a long card scrolls to it, so what is lit on the right is in view beside the left side.
  const pressedSee = useRef(false);
  useEffect(() => {
    // The example user's Memory has nothing to choose on the card: the keyboard goes to its way back.
    if (pressedSee.current) {
      (document.querySelector<HTMLElement>('.bp-card [aria-pressed="true"]') ?? document.querySelector<HTMLElement>(".bp-data .bp-bar button"))?.focus();
    }
    pressedSee.current = false;
  }, [view]);
  // Back at the diagram, the keyboard is on the box whose card is open: "Back to the diagram" went
  // away with what it was above, and the diagram is where the press was.
  const wasAway = useRef(false);
  const away = view.step !== null || view.part !== null || !!view.memory;
  useEffect(() => {
    if (!away && wasAway.current) document.querySelector<SVGElement>('.bp-hit[aria-pressed="true"]')?.focus();
    wasAway.current = away;
  }, [away]);
  const box = view.box && boxOf(view.box);
  // In one column the card is under the diagram: a box pressed on the diagram brings its card up
  // into view when most of it would be below the screen's edge.
  const opened = useRef(view.box);
  useEffect(() => {
    const changed = opened.current !== view.box;
    opened.current = view.box;
    if (!changed || !view.box || !window.matchMedia?.(ONE_COLUMN).matches) return;
    const card = document.querySelector<HTMLElement>(".backend-page .bp-card");
    const page = card?.closest<HTMLElement>(".backend-page");
    if (!card || !page) return;
    const top = card.getBoundingClientRect().top;
    if (top < window.innerHeight * 0.55) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    page.scrollBy({ top: top - 12, behavior: still ? "auto" : "smooth" });
  }, [view.box]);

  return (
    <div className="backend-page">
      <main className="bp-wrap">
        <button type="button" className="btn btn-quiet small-btn bp-back-top" onClick={onBack}>{BACK_TO_DEMO}</button>
        <h1 ref={title} tabIndex={-1}>{TITLE}</h1>
        <p className="bp-lede">{INTRO}</p>
        <div className={`bp-columns${view.box ? "" : " is-start"}`}>
          <div className="bp-left">
            {box && view.step !== null
              ? <RealCode box={box} step={view.step} onBack={() => setView(backToDiagram)} />
              : box && view.part !== null
                ? <JourneyData chosen={view.part} onBack={() => setView(backToDiagram)} />
                : box && view.memory
                  ? <MemoryData onBack={() => setView(backToDiagram)} />
                  : (
                    <Sheet>
                      <Diagram selected={view.box} onSelect={(id) => setView((v) => selectBox(v, id))} onBack={onBack} />
                    </Sheet>
                  )}
          </div>
          {box
            ? (
              <BoxCard
                box={box} view={view}
                onStep={(i) => setView((v) => selectStep(v, i))} onSeeCode={() => { pressedSee.current = true; setView(seeCode); }}
                onPart={(i) => setView((v) => selectPart(v, i))} onSeeData={() => { pressedSee.current = true; setView(seeData); }}
                onSeeMemory={() => { pressedSee.current = true; setView(seeMemory); }}
              />
            )
            : <HintCard />}
        </div>
      </main>
    </div>
  );
}
