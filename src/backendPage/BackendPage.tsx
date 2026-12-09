/**
 * The backend page: what the backend does, for whoever is watching the demo. It takes the place
 * of the whole website (the demo flows, the phone and the demo controls) and is opened with
 * "See the backend" in the demo controls.
 *
 * Everything on it is part of the website itself. It asks the backend for nothing and changes
 * nothing about the user on the phone, so it reads the same with or without a backend.
 */
import { useEffect, useRef } from "react";
import { Diagram } from "./Diagram";

export const TITLE = "How the backend works";
export const INTRO =
  "The app sends every request to the backend. Connect brings in Fitbit data, Suggest picks today's workout and answers Chat, "
  + "and Memory keeps each user. Click any box to see what it does, then its steps to see the real code. "
  + "Click VO₂ Max Pal to go back to the demo.";

export function BackendPage({ onBack }: { onBack: () => void }) {
  // The page takes over the website: the keyboard starts at its title, not on the button left behind.
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus(); }, []);

  return (
    <div className="backend-page">
      <main className="bp-wrap">
        <h1 ref={title} tabIndex={-1}>{TITLE}</h1>
        <p className="bp-lede">{INTRO}</p>
        <div className="bp-columns">
          <div className="bp-left">
            <figure className="bp-sheet"><Diagram onBack={onBack} /></figure>
          </div>
        </div>
      </main>
    </div>
  );
}
