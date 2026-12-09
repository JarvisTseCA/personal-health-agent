import { useEffect, useRef, useState } from "react";
import { PERSONAS, type DemoPersona } from "../data/mockFitbit";
import { backendHealth, type BackendHealth } from "../services/backend";
import { fitbitStatus, type FitbitStatus } from "../services/fitbit";
import { personaProfile, useStore } from "../state/store";
import { numbersFor } from "../services/numbers";
import { DAY_NAMES_LONG } from "../lib/met";
import type { Screen, SuggestSource } from "../state/types";
import { suggestSourceOf } from "../state/suggestSource";
import { QrIcon } from "./Icons";
import { QrDialog } from "./QrDialog";

/** The small print: what in this build is simulated. Last in the panel, under what the backend runs on. */
export const SMALL_PRINT = "Demo build. Fitbit data and VO2 max readings are simulated unless a real Fitbit is connected through the backend.";
/** What the small QR button beside the panel's title is called: it opens the live demo's QR code, large. */
export const SHOW_QR = "Show the QR code of the live demo";
/** Opens the backend page. Under the backend's status, since that is what it is about. */
export const SEE_BACKEND = "See the backend →";
/** Shown for the moment the page is still asking the backend. */
const CHECKING = "Checking…";

/** Scenario's choices in the order it lists them: Fresh start (a new user, the one a visitor starts as) first, then the demo users with a name. */
export const SCENARIOS: DemoPersona[] = [...PERSONAS.filter((p) => p.id === "fresh"), ...PERSONAS.filter((p) => p.id !== "fresh")];
/** A choice as Scenario words it: the name, then the kind of user. */
export const scenarioLabel = (p: Pick<DemoPersona, "name" | "type">) => `${p.name} – ${p.type}`;

const FROM_TABLE = "The activity table (backend)";
const FROM_OWN_LIST = "The app's own list of activities";

/**
 * Where Today's suggestions come from, as the panel says it.
 * - With the backend (Memory remembers the user), they always come from the activity table.
 * - Else the app picks from its own list. The one exception: a backend answers but Memory couldn't
 *   be opened, and the app is set to ask the table (`source`); Today then asks the table itself.
 * `backend`: undefined while the page is still asking, null when no backend answers.
 */
export function suggestionsFrom(o: { withBackend: boolean; backend: BackendHealth | null | undefined; source: SuggestSource }): string {
  if (o.withBackend) return FROM_TABLE;
  if (o.backend === undefined) return CHECKING;
  return o.backend && o.source === "table" ? FROM_TABLE : FROM_OWN_LIST;
}

/**
 * What the backend is running on, to read: a name on the left, its status on the right.
 * `backend`: undefined while the page is still asking, null when no backend answers.
 * `fitbit`: undefined while the page is still asking.
 */
export function BackendStatus({ backend, fitbit }: { backend: BackendHealth | null | undefined; fitbit: FitbitStatus | null | undefined }) {
  if (backend === undefined) return <p className="status-box">{CHECKING}</p>;
  if (backend === null) return <p className="status-box">Not running. The app runs on its own in this browser.</p>;
  const rows: [name: string, status: string][] = [
    ["Backend", "Connected"],
    ["Jev", backend.jev === "live" ? "Live" : "Mock"],
    // The backend names what writes Chat replies: "placeholder" without an OpenAI key, else the model.
    ["Chat replies", backend.chat_writer && backend.chat_writer !== "placeholder" ? "ChatGPT" : "Placeholder"],
    ["Fitbit", fitbit === undefined ? CHECKING : !fitbit?.configured ? "Simulated" : fitbit.connected ? "Real, connected" : "Real, not connected"],
  ];
  return (
    <dl className="status-box">
      {rows.map(([name, status]) => <div key={name}><dt>{name}</dt><dd>{status}</dd></div>)}
    </dl>
  );
}

/**
 * Presenter controls shown beside the phone on wide screens. Not part of the app itself: Setup
 * picks the user on the phone and the day, Shortcuts jump past onboarding or start over, and
 * under those it says, to read only, where suggestions come from and what the backend is running on.
 *
 * Beside the title, at the right end of its row, a small button opens the live demo's QR code,
 * large, for a room to scan (QrDialog.tsx).
 *
 * `away`: a demo flow is on the phone (the left side of the website plays it). The controls
 * are about the app underneath, which is out of sight, so they are dimmed and can't be used
 * until "Back to the app".
 *
 * `seeBackend`: opens the backend page, which takes the website's place (backendPage/BackendPage.tsx).
 */
export function DemoPanel({ go, away = false, seeBackend }: { go: (s: Screen) => void; away?: boolean; seeBackend: () => void }) {
  const { state, dispatch } = useStore();
  const [backend, setBackend] = useState<BackendHealth | null | undefined>(undefined);
  const [fitbit, setFitbit] = useState<FitbitStatus | null | undefined>(undefined);
  useEffect(() => { backendHealth().then(setBackend); }, []);
  useEffect(() => { fitbitStatus().then(setFitbit); }, [state.profile.fitbitLive]);
  /** The app runs with the backend: Memory remembers the user and the backend works out the numbers. */
  const withBackend = numbersFor(state) !== null;
  /** The QR code is open. Closing it puts the keyboard back on the button that opened it. */
  const [qr, setQr] = useState(false);
  const qrButton = useRef<HTMLButtonElement>(null);
  const closeQr = () => {
    setQr(false);
    qrButton.current?.focus();
  };

  const skipOnboarding = () => {
    dispatch({ type: "completeOnboarding", profile: personaProfile(state), plan: state.plan });
    go("today");
  };
  /** Fresh start once more: a new user, at onboarding's welcome page. Fresh start can't be picked in Scenario while it is the one picked. */
  const backToOnboarding = () => {
    dispatch({ type: "loadPersona", personaId: "fresh" });
    go("onboarding");
  };

  return (
    <aside className={`demo-panel${away ? " is-away" : ""}`} aria-label="Demo controls" {...(away ? { inert: "" } : {})}>
      <div className="demo-head">
        <h2>Demo controls</h2>
        <button ref={qrButton} className="icon-btn" aria-label={SHOW_QR} aria-haspopup="dialog" onClick={() => setQr(true)}><QrIcon /></button>
      </div>

      <section>
        <h3>Setup</h3>
        <div className="group">
          <label htmlFor="persona">Scenario</label>
          <select id="persona" value={state.personaId} onChange={(e) => {
            dispatch({ type: "loadPersona", personaId: e.target.value });
            // Picked from onboarding: a demo user with a name skips it and lands on Today.
            if (!state.onboarded) go("today");
          }}>
            {SCENARIOS.map((p) => <option key={p.id} value={p.id}>{scenarioLabel(p)}</option>)}
          </select>
          <p className="hint">{PERSONAS.find((p) => p.id === state.personaId)?.blurb}</p>
        </div>
        <div className="group">
          {/* Not id "today": that is the Today screen's name in the address, and the browser's Back
              would put the keyboard on whatever carries that id. */}
          <label htmlFor="pretend-today">Pretend today is</label>
          <select id="pretend-today" value={state.todayIndex} onChange={(e) => dispatch({ type: "setToday", index: Number(e.target.value) })}>
            {DAY_NAMES_LONG.map((d, i) => <option key={d} value={i}>{d}</option>)}
          </select>
        </div>
      </section>

      <section>
        <h3>Shortcuts</h3>
        {/* One place, two ways: past onboarding without going through it, and back to its start. Only Fresh start goes through onboarding. */}
        {!state.onboarded
          ? <button className="btn btn-quiet" onClick={skipOnboarding}>Skip onboarding</button>
          : state.personaId === "fresh" && <button className="btn btn-quiet" onClick={backToOnboarding}>Back to onboarding</button>}
        <button className="btn btn-quiet" disabled={!state.onboarded} onClick={() => { dispatch({ type: "restartDay" }); go("today"); }}>Restart check-in</button>
        <button className="btn btn-quiet" onClick={() => { dispatch({ type: "reset" }); go("onboarding"); }}>Reset demo</button>
      </section>

      <section className="to-read">
        <h3>Suggestions from</h3>
        <p className="readout">{suggestionsFrom({ withBackend, backend, source: suggestSourceOf(state) })}</p>
      </section>

      <section className="to-read">
        <h3>Backend status</h3>
        <BackendStatus backend={backend} fitbit={fitbit} />
        {/* The one thing to press among what is to read: the way to the page about the backend. */}
        <button id="see-backend" className="btn btn-quiet" onClick={seeBackend}>{SEE_BACKEND}</button>
      </section>
      <p className="small-print">{SMALL_PRINT}</p>
      {qr && <QrDialog onClose={closeQr} />}
    </aside>
  );
}
