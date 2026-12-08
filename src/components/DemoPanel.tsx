import { useEffect, useState } from "react";
import { PERSONAS } from "../data/mockFitbit";
import { backendHealth, type BackendHealth } from "../services/backend";
import { fitbitStatus, type FitbitStatus } from "../services/fitbit";
import { verifySuggestion } from "../lib/verify";
import { buildSuggestInput } from "../services/context";
import { buildSystemPrompt } from "../services/prompts";
import { personaProfile, useStore } from "../state/store";
import { numbersFor } from "../services/numbers";
import { DAY_NAMES_LONG } from "../lib/met";
import type { Screen, SuggestSource } from "../state/types";
import { suggestSourceOf } from "../state/suggestSource";
import { isTableId } from "../lib/tableActivities";
import { isHidden } from "../state/screens";

/**
 * Presenter controls shown beside the phone on wide screens. Not part of
 * the app itself: it lets the team set up a scenario during a demo and show
 * the backend at work (the verifier's checks, the prompt the agent gets).
 */
export function DemoPanel({ go }: { go: (s: Screen) => void }) {
  const { state, dispatch, ctx } = useStore();
  const [show, setShow] = useState<null | "prompt" | "checks" | "jev">(null);
  const [backend, setBackend] = useState<BackendHealth | null | undefined>(undefined);
  const [fitbit, setFitbit] = useState<FitbitStatus | null>(null);
  useEffect(() => { backendHealth().then(setBackend); }, []);
  useEffect(() => { fitbitStatus().then(setFitbit); }, [state.profile.fitbitLive]);
  const picked = state.today.current;
  /** The app runs with the backend: Memory remembers the user and the backend works out the numbers. */
  const withBackend = numbersFor(state) !== null;

  const skipOnboarding = () => {
    dispatch({ type: "completeOnboarding", profile: personaProfile(state), plan: state.plan });
    go("today");
  };

  const current = state.today.accepted ?? state.today.current?.lead;
  const checks = current ? verifySuggestion(current, buildSuggestInput(state, ctx)) : [];

  return (
    <aside className="demo-panel" aria-label="Demo controls">
      <h2>Demo controls</h2>

      <div className="group">
        <label htmlFor="persona">Scenario</label>
        <select id="persona" value={state.personaId} onChange={(e) => {
          dispatch({ type: "loadPersona", personaId: e.target.value });
          // Picked from onboarding: a demo user with a name skips it and lands on Today.
          if (!state.onboarded) go("today");
        }}>
          {PERSONAS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <p className="hint">{PERSONAS.find((p) => p.id === state.personaId)?.blurb}</p>
      </div>

      <div className="group">
        <label htmlFor="today">Pretend today is</label>
        <select id="today" value={state.todayIndex} onChange={(e) => dispatch({ type: "setToday", index: Number(e.target.value) })}>
          {DAY_NAMES_LONG.map((d, i) => <option key={d} value={i}>{d}</option>)}
        </select>
      </div>

      <div className="group">
        {!state.onboarded && <button className="btn btn-quiet" onClick={skipOnboarding}>Skip onboarding</button>}
        <button className="btn btn-quiet" title="A new user, past onboarding: Today starts by setting the week's goal and plan" onClick={() => { dispatch({ type: "firstLogin" }); go("today"); }}>First log-in: plan the week</button>
        <button className="btn btn-quiet" disabled={!state.onboarded} onClick={() => { dispatch({ type: "restartDay" }); go("today"); }}>Start today's check-in over</button>
        <button className="btn btn-quiet" disabled={!state.onboarded} onClick={() => { dispatch({ type: "sync" }); go("today"); }}>Simulate a Fitbit sync</button>
        <button className="btn btn-quiet" disabled={!state.onboarded} title="The user shortens today's exercise block on their calendar" onClick={() => { dispatch({ type: "calendarEdit" }); go("today"); }}>Simulate a calendar edit</button>
        <button className="btn btn-quiet" disabled={!state.onboarded} onClick={() => { dispatch({ type: "videoExample" }); go("today"); }}>Show the how-to video example</button>
        <button className="btn btn-quiet" disabled={!state.onboarded} onClick={() => { dispatch({ type: "overlay", overlay: null }); go("progress"); }}>Open Progress</button>
        {!isHidden("summary") && <button className="btn btn-quiet" disabled={!state.onboarded} onClick={() => { dispatch({ type: "overlay", overlay: null }); go("summary"); }}>Open Summary</button>}
        <button className="btn btn-quiet" disabled={!state.onboarded} onClick={() => {
          dispatch({ type: "overlay", overlay: null });
          dispatch({ type: "clinicianChat", text: "My doctor said my blood pressure is a little high, so keep to moderate exercise for now and add two strength days a week." });
          go("chat");
        }}>Tell Chat what the clinician said</button>
        <button className="btn btn-quiet" onClick={() => { dispatch({ type: "reset" }); go("onboarding"); }}>Reset demo</button>
      </div>

      <div className="group">
        <label htmlFor="source">Suggestions from</label>
        <select id="source" value={suggestSourceOf(state)} disabled={withBackend} onChange={(e) => {
          dispatch({ type: "setSuggestSource", source: e.target.value as SuggestSource });
          if (state.onboarded) { dispatch({ type: "restartDay" }); go("today"); }
        }}>
          <option value="library">The app's 15 activities</option>
          <option value="table">The activity table (backend)</option>
        </select>
        <p className="hint">
          {withBackend
            ? "With the backend, Today sends only the check-in. The backend picks from the activity table, using what Memory holds about the user."
            : <>
                {suggestSourceOf(state) === "table"
                  ? "Today asks the backend to pick from the activity table and falls back to the in-app pick if it can't."
                  : "Today picks from the app's own list, and Jev re-ranks it when the backend is running."}
                {" "}Changing this starts today's check-in over.
              </>}
        </p>
      </div>

      <div className="group">
        <label>Backend</label>
        <p className="hint">
          {backend === undefined ? "Checking for the Python backend…"
            : backend === null ? "Python backend not running: suggestions come from the in-app ranker, data stays in this browser."
            : `Python backend connected (SQLite). Jev: ${backend.jev === "live" ? `live, ${backend.model}` : "mock (no API key set)"}.`}
          {withBackend && " Memory remembers this user, and the numbers on screen are worked out by the backend."}
          {picked && ` Current pick from: ${picked.pending ? "waiting for the activity table" : picked.source === "jev" ? "Jev" : picked.source === "mock" ? "mock Jev" : "in-app ranker"}${!picked.pending && picked.source !== "rules" && isTableId(picked.lead.variantId) ? ", activity table" : ""}.`}
          {backend && ` Fitbit: ${!fitbit?.configured ? "simulated (no Google client id in backend/.env)" : fitbit.connected ? "real, connected through the Google Health API" : "real Fitbit set up, not connected yet"}.`}
        </p>
        <div className="seg-toggle">
          <button aria-pressed={show === "jev"} onClick={() => setShow(show === "jev" ? null : "jev")}>Jev prompt</button>
          <button aria-pressed={show === "checks"} onClick={() => setShow(show === "checks" ? null : "checks")}>Verifier checks</button>
          <button aria-pressed={show === "prompt"} onClick={() => setShow(show === "prompt" ? null : "prompt")}>What the agent sees</button>
        </div>
        {show === "checks" && (
          current ? (
            <ul className="checks">
              {checks.map((c) => (
                <li key={c.name} className={c.ok ? "ok" : "fail"}>
                  <b>{c.ok ? "Pass" : "Fail"}: {c.name}</b>
                  <span>{c.detail}</span>
                </li>
              ))}
            </ul>
          ) : <p className="hint">Get to a suggestion on the Today tab; the verifier checks it before the user sees it.</p>
        )}
        {show === "prompt" && <pre className="prompt-view">{buildSystemPrompt(ctx)}</pre>}
        {show === "jev" && (
          picked?.jev
            ? <pre className="prompt-view">{`Sent to ${picked.jev.model} (log #${picked.jev.logId}):\n${JSON.stringify(picked.jev.request, null, 2)}\n\nAnswers:\n${JSON.stringify(picked.jev.answers, null, 2)}`}</pre>
            : <p className="hint">Get to a suggestion on the Today tab with the backend running to see the prompt sent to Jev and its answers.</p>
        )}
        <p className="hint">The agent writes; the calculator does the math; a second agent runs these checks. Replies are scripted in this demo.</p>
      </div>
    </aside>
  );
}
