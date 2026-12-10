/**
 * Onboarding, short: the user's name, connect Fitbit, a disclaimer to agree to, "Tell us what
 * you love doing". The weekly goal and plan come next, in the Today conversation (today.ts, "setup").
 * Only the "Fresh start" demo user goes through it; the others are past it (store.tsx, "loadPersona").
 *
 * The name is optional. It is what Chat calls the user, and it can be changed in Settings.
 * Connecting Fitbit can be skipped too: the switch is in Preferences, the gear on Today.
 *
 * The disclaimer takes the place of the health question (Kate, 2026-12-09): the app no longer asks
 * about conditions here, and a new user starts with Health condition off (the switch is still in
 * Preferences). "Agree and continue" goes on; "Disagree and exit" leads to a page that says the
 * app can't be used without agreeing, with a way back to the disclaimer.
 *
 * "Tell us what you love doing" shows the activity table's categories: one tap
 * likes a category (👍), a second dislikes it (👎), a third clears it. It's
 * optional; the same chips are on the Settings tab. There's no observing week
 * and no equipment question: the coach also learns from feedback on suggestions
 * (accepting one adds it to their likes; "Not in the mood" or "Can't access it"
 * steer away from it).
 *
 * Every page after the welcome has Back, which returns to the page the user came from. The exit
 * page has its own button back to the disclaimer instead.
 *
 * In a demo flow the page and what is filled in come from the flow's image (demo/types.ts,
 * OnboardingView), and nothing is asked of the backend.
 */
import { useEffect, useState } from "react";
import { BackIcon, WatchIcon } from "../components/Icons";
import { START_PLAN } from "../lib/plan";
import { CategoryChips, CategoryHelp } from "../components/CategoryChips";
import { withPref, type CategoryPrefs } from "../lib/categories";
import { cleanName, NAME_MAX } from "../lib/userName";
import { DEFAULT_PROFILE, pullFitbit, useStore } from "../state/store";
import { connectFitbit, fitbitStatus } from "../services/fitbit";
import { useDemoView } from "../demo/frame";
import type { OnboardingStep as Step } from "../demo/types";

const ORDER: Step[] = ["name", "fitbit", "disclaimer", "likes"];

/** The disclaimer, word for word as Kate gave it (2026-12-09): not to be reworded. */
export const DISCLAIMER =
  "Disclaimer: Consult your healthcare provider before engaging in vigorous exercise. Exercise at your own risk. " +
  "Exercise recommendations provided here are not a substitute for individualized medical evaluation or exercise clearance.";
export const AGREE = "Agree and continue";
export const DISAGREE = "Disagree and exit";
export const BACK_TO_DISCLAIMER = "Back to the disclaimer";

export function Onboarding({ onDone }: { onDone: () => void }) {
  const { state, dispatch } = useStore();
  /** A demo flow's image of onboarding; outside a demo there is none, and the page shows what the user did. */
  const view = useDemoView();
  const inDemo = view !== null;
  const shown = view?.onboarding;
  const [ownStep, setStep] = useState<Step>("welcome");
  const step = shown?.step ?? ownStep;
  /** What the user wants to be called. Empty: they skipped it. */
  const [ownName, setName] = useState(state.profile.name);
  const name = shown ? shown.name ?? "" : ownName;
  const [ownConnected, setConnected] = useState(false);
  const connected = shown ? !!shown.connected : ownConnected;
  const [connecting, setConnecting] = useState(false);
  /** The backend can connect a real Fitbit (a Google OAuth client is set up); otherwise Connect is simulated */
  const [real, setReal] = useState(false);
  const [connectFailed, setConnectFailed] = useState(false);
  useEffect(() => { if (!inDemo) fitbitStatus().then((s) => setReal(!!s?.configured)); }, [inDemo]);
  const [ownPrefs, setPrefs] = useState<CategoryPrefs>({});
  const prefs = shown ? shown.prefs ?? {} : ownPrefs;

  /** Pages visited, so Back returns to the one the user came from */
  const [trail, setTrail] = useState<Step[]>([]);
  const go = (s: Step) => { setTrail((t) => [...t, step]); setStep(s); };
  const back = () => {
    const prev = trail.at(-1);
    if (!prev) return;
    setTrail(trail.slice(0, -1));
    setStep(prev);
  };
  const idx = ORDER.indexOf(step);

  /** Google's sign-in opens in a new tab; once the backend has the tokens, the user's own weeks are imported. */
  const connectReal = () => {
    setConnecting(true);
    setConnectFailed(false);
    connectFitbit().then((ok) => {
      setConnecting(false);
      if (!ok) { setConnectFailed(true); return; }
      setConnected(true);
      dispatch({ type: "updateProfile", patch: { fitbitConnected: true, fitbitLive: true } });
      void pullFitbit(dispatch);
    });
  };

  const finish = () => {
    dispatch({
      type: "completeOnboarding",
      profile: {
        ...DEFAULT_PROFILE, ...state.profile,
        name: cleanName(name),
        // Nothing liked or ruled out yet: feedback on suggestions fills these in.
        enjoyed: [], access: {},
        // No equipment asked: suggestions aren't limited by equipment until the user sets it in Preferences.
        equipment: undefined,
        // Not asked any more: Health condition starts off, and the user can turn it on in Preferences.
        hasHealthCondition: false, fitbitConnected: connected,
        categoryPrefs: prefs,
      },
      plan: START_PLAN,
      setUpWeek: true,
    });
    onDone();
  };

  return (
    <div className="onb">
      {step !== "welcome" && step !== "exit" && (
        <div className="onb-top">
          <button className="onb-back" onClick={back} disabled={trail.length === 0 && !inDemo}><BackIcon />Back</button>
          <div className="onb-progress" aria-label={`Step ${idx + 1} of ${ORDER.length}`}>
            {ORDER.map((s, i) => <span key={s} className={i <= idx ? "on" : ""} />)}
          </div>
        </div>
      )}

      {step === "welcome" && (
        <>
          <div className="grow">
            <div className="welcome-vo2" aria-hidden>
              <span className="welcome-vo2-k">VO2 max</span>
              <svg viewBox="0 0 220 64" width="220" height="64">
                <path d="M6 54 C 40 52, 60 46, 84 40 S 130 30, 152 22 S 196 10, 214 8" fill="none" stroke="var(--good)" strokeWidth="4" strokeLinecap="round" />
                <circle cx="214" cy="8" r="6" fill="var(--good)" />
              </svg>
            </div>
            <h1 style={{ fontSize: 40, lineHeight: 1.05 }}>Raise your VO2 max. Skip the planning.</h1>
            <p className="lead" style={{ marginTop: 14 }}>
              VO2 max is the best single measure of cardio fitness. Each day I'll hand you one workout that fits your time
              and where you are, and count it toward the weekly guideline: the training that builds VO2 max. You just tap,
              and I learn what you like from what you pick.
            </p>
          </div>
          <div className="actions">
            <button className="btn btn-primary btn-block" onClick={() => go("name")}>Get started</button>
          </div>
        </>
      )}

      {step === "name" && (
        <>
          <div className="grow">
            <h1>What should I call you?</h1>
            <p className="lead">I'll use your name when we chat. You can change it any time in Settings.</p>
            <label className="sr-only" htmlFor="user-name">Your name</label>
            <input
              id="user-name"
              className="name-box"
              value={name}
              maxLength={NAME_MAX}
              autoComplete="given-name"
              placeholder="Your first name or a nickname"
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") go("fitbit"); }}
            />
          </div>
          <div className="actions">
            <button className="btn btn-primary btn-block" onClick={() => go("fitbit")}>{cleanName(name) ? "Continue" : "Skip for now"}</button>
          </div>
        </>
      )}

      {step === "fitbit" && (
        <>
          <div className="grow">
            <h1>Connect your Fitbit</h1>
            <p className="lead">I read your workouts to see how much each one counts.{real ? " You'll sign in with the Google account your Fitbit uses." : " In this demo the data is simulated."} You can connect it later in Preferences.</p>
            <div className="device">
              <div className="device-icon"><WatchIcon /></div>
              <div style={{ flex: 1 }}>
                <b>Fitbit</b>
                <p className="small muted">{connected ? "Connected" : "Not connected"}</p>
              </div>
              {!connected && (
                <button className="btn btn-quiet" style={{ minHeight: 40 }} disabled={connecting}
                  onClick={real ? connectReal : () => { setConnecting(true); setTimeout(() => { setConnecting(false); setConnected(true); }, 800); }}>
                  {connecting ? "Connecting…" : "Connect"}
                </button>
              )}
            </div>
          </div>
          {connectFailed && <p className="small muted" role="status">Fitbit wasn't connected. Try again, and finish the sign-in in the tab that opens.</p>}
          <div className="actions">
            <button className="btn btn-primary btn-block" onClick={() => go("disclaimer")}>{connected ? "Continue" : "Skip for now"}</button>
          </div>
        </>
      )}

      {step === "disclaimer" && (
        <>
          <div className="grow">
            <h1>Before you start</h1>
            <p className="lead">{DISCLAIMER}</p>
          </div>
          <div className="actions">
            <button className="btn btn-primary btn-block" onClick={() => go("likes")}>{AGREE}</button>
            <button className="btn btn-quiet btn-block" onClick={() => go("exit")}>{DISAGREE}</button>
          </div>
        </>
      )}

      {step === "exit" && (
        <>
          <div className="grow">
            <h1>You can't use the app without agreeing</h1>
            <p className="lead">You can close this page now. If you change your mind, go back and read the disclaimer again.</p>
          </div>
          <div className="actions">
            <button className="btn btn-primary btn-block" onClick={back}>{BACK_TO_DISCLAIMER}</button>
          </div>
        </>
      )}

      {step === "likes" && (
        <>
          <div className="grow">
            <h1>Tell us what you love doing</h1>
            <p className="lead">I'll suggest more of what you like and skip what you don't. <CategoryHelp /> You can change these any time in Settings.</p>
            <CategoryChips prefs={prefs} onChange={(c, p) => setPrefs((cur) => withPref(cur, c, p))} />
          </div>
          <div className="actions">
            <button className="btn btn-primary btn-block" onClick={finish}>{Object.keys(prefs).length ? "Continue" : "Skip for now"}</button>
          </div>
        </>
      )}

    </div>
  );
}
