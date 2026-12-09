/**
 * The backend page: what the backend does, for whoever is watching the demo. It takes the place
 * of the whole website (the demo flows, the phone and the demo controls) and is opened with
 * "See the backend" in the demo controls.
 *
 * The diagram is on the left and a card on the right. The card starts as a hint; a press on a
 * box of the diagram makes it that box's card: what the box does, which demo flows use it, and
 * how it works, in steps of pseudocode.
 *
 * Everything on it is part of the website itself. It asks the backend for nothing and changes
 * nothing about the user on the phone, so it reads the same with or without a backend.
 */
import { useEffect, useRef, useState } from "react";
import { BoxIcon, Diagram } from "./Diagram";
import { boxOf, type Box } from "./boxes";
import { selectBox, START, type View } from "./view";

export const TITLE = "How the backend works";
export const INTRO =
  "The app sends every request to the backend. Connect brings in Fitbit data, Suggest picks today's workout and answers Chat, "
  + "and Memory keeps each user. Click any box to see what it does, then its steps to see the real code. "
  + "Click VO₂ Max Pal to go back to the demo.";
export const HINT_TITLE = "Explore the backend";
export const HINT_TEXT = "Click any box on the diagram to see its details.";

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

/** How a box works: pseudocode in steps, each under a comment that says what the step is about. */
function Pseudocode({ box }: { box: Box }) {
  return (
    <div className="bp-ps">
      <div className="bp-ps-head">{box.head}</div>
      {box.steps.map((step, i) => (
        <div key={step.title} className="bp-step">
          <span className="bp-comment"># {i + 1} {step.title}</span>
          {step.lines.map((line, n) => <span key={n} className="bp-line">{line}</span>)}
        </div>
      ))}
    </div>
  );
}

function BoxCard({ box }: { box: Box }) {
  return (
    <aside className="bp-card" aria-live="polite">
      <h2>{box.name}</h2>
      <p>{box.blurb}</p>
      <div className="bp-label">Used in</div>
      <div className="bp-used">{box.usedIn}</div>
      <div className="bp-card-head">How it works</div>
      <Pseudocode box={box} />
    </aside>
  );
}

/** `initial`: the view the page opens in. The website opens it with no box chosen; tests draw the others. */
export function BackendPage({ onBack, initial = START }: { onBack: () => void; initial?: View }) {
  const [view, setView] = useState(initial);
  // The page takes over the website: the keyboard starts at its title, not on the button left behind.
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus(); }, []);

  return (
    <div className="backend-page">
      <main className="bp-wrap">
        <h1 ref={title} tabIndex={-1}>{TITLE}</h1>
        <p className="bp-lede">{INTRO}</p>
        <div className={`bp-columns${view.box ? "" : " is-start"}`}>
          <div className="bp-left">
            <figure className="bp-sheet">
              <Diagram selected={view.box} onSelect={(box) => setView((v) => selectBox(v, box))} onBack={onBack} />
            </figure>
          </div>
          {view.box ? <BoxCard box={boxOf(view.box)} /> : <HintCard />}
        </div>
      </main>
    </div>
  );
}
