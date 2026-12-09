import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { DemoPanel } from "./components/DemoPanel";
import { PlayBar } from "./components/PlayBar";
import { usePageEntry } from "./components/Motion";
import { SidePanel } from "./components/SidePanel";
import { SwitchBar, type Pane } from "./components/SwitchBar";
import { DemoLayer } from "./demo/DemoLayer";
import { useDemo } from "./demo/DemoProvider";
import { pageOf } from "./demo/pages";
import { BeachIcon, ChatIcon, ProgressIcon, GearIcon, TodayIcon } from "./components/Icons";
import { ChatScreen } from "./screens/ChatScreen";
import { Onboarding } from "./screens/Onboarding";
import { PreferencesSheet } from "./screens/PreferencesSheet";
import { ProgressScreen } from "./screens/ProgressScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { ShowcaseScreen } from "./screens/ShowcaseScreen";
import { fmt } from "./lib/met";
import { TodayScreen } from "./screens/TodayScreen";
import { useStore } from "./state/store";
import type { Screen } from "./state/types";
import { isHidden } from "./state/screens";
import { todayRing, todayRingLabel } from "./services/context";

const TABS: Array<{ id: Screen; label: string; Icon: ComponentType<{ className?: string }> }> = [
  { id: "today", label: "Today", Icon: TodayIcon },
  { id: "progress", label: "Progress", Icon: ProgressIcon },
  { id: "chat", label: "Chat", Icon: ChatIcon },
  { id: "settings", label: "Settings", Icon: GearIcon },
];

const SCREENS: Screen[] = ["onboarding", "today", "progress", "chat", "showcase", "settings"];
/**
 * Old links: Week and Medals are now part of Progress; Coach is now Chat. The Summary page is gone
 * (2026-12-09): its old links (#summary, and #clinician before that) name no screen, so they open Today.
 */
const RENAMED: Record<string, Screen> = { week: "progress", medals: "progress", coach: "chat" };

/** The screen a link's name stands for (the part after #); null when it names none that can be opened. */
export function screenNamed(name: string): Screen | null {
  const h = (RENAMED[name] ?? name) as Screen;
  return SCREENS.includes(h) && !isHidden(h) ? h : null;
}

/** Screen lives in the URL hash (#progress) so links and refreshes keep your place. */
function readHash(): Screen | null {
  return screenNamed(window.location.hash.replace(/^#\/?/, ""));
}

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  return <span>{now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M/i, "")}</span>;
}

/**
 * The ring around the Today icon: a faint track, filled clockwise by `share` (0 to 1); closed with a
 * check when complete. On a day off it's closed in yellow (#D1B806) with a beach umbrella where the check would be.
 */
function TodayRing({ share, complete, off }: { share: number; complete: boolean; off: boolean }) {
  const r = 17;
  const length = 2 * Math.PI * r;
  return (
    <svg className={`today-ring${off ? " is-off" : ""}`} viewBox="0 0 40 40" aria-hidden>
      <circle className="today-ring-track" cx="20" cy="20" r={r} />
      {share > 0 && (
        <circle className="today-ring-fill" cx="20" cy="20" r={r}
          strokeDasharray={`${(length * share).toFixed(2)} ${length.toFixed(2)}`} transform="rotate(-90 20 20)" />
      )}
      {off ? (
        <g className="today-ring-off">
          <circle cx="34" cy="6" r="9" />
          <BeachIcon x={28.5} y={0.5} size={11} />
        </g>
      ) : complete && (
        <g className="today-ring-check">
          <circle cx="33" cy="7" r="6" />
          <path d="M30.4 7 L32.3 8.9 L35.6 5.3" />
        </g>
      )}
    </svg>
  );
}

/** Which page the phone is on: a new user is in onboarding whatever the link says, and onboarding is over once they are through it. */
function activeScreen(onboarded: boolean, screen: Screen): Screen {
  return !onboarded && screen !== "showcase" ? "onboarding" : screen === "onboarding" && onboarded ? "today" : screen;
}

/**
 * Everything inside the phone's frame: the page, the tab bar, an open sheet and a toast. The app
 * draws it from the user's own state. A demo flow draws it once more from its image, on top,
 * where `go` leads nowhere (demo/DemoLayer.tsx).
 */
export function PhoneBody({ screen, go }: { screen: Screen; go: (to: Screen) => void }) {
  const { state, dispatch } = useStore();
  // A progress ring around the Today icon: how much of today's target is done, the same numbers as
  // the "Today" bar on the Today tab. Always shown once onboarded; closed, with a check, once the
  // target is reached; yellow with a beach umbrella on a day off. Nothing red: an unfinished day just isn't full yet.
  const ring = useMemo(() => todayRing(state), [state]);

  useEffect(() => {
    if (!state.toast) return;
    const t = setTimeout(() => dispatch({ type: "toast", text: null }), 6000);
    return () => clearTimeout(t);
  }, [state.toast, dispatch]);

  // Showcase works without onboarding (it's for visitors); everything else needs it.
  const active = activeScreen(state.onboarded, screen);
  // Each new page comes in with a short fade, its cards rising one after another.
  const statusBar = useRef<HTMLDivElement>(null);
  usePageEntry(active, statusBar);
  const overlay = state.onboarded ? state.overlay : null;
  const close = () => dispatch({ type: "overlay", overlay: null });

  return (
    <>
      <div className="status-bar" aria-hidden ref={statusBar}>
        <Clock />
        <div className="island" />
        <div className="status-icons">
          <span style={{ width: 3, height: 6 }} /><span style={{ width: 3, height: 8 }} /><span style={{ width: 3, height: 10 }} />
          <span style={{ width: 22, height: 11, borderRadius: 3, marginLeft: 4 }} />
        </div>
      </div>

      {active === "chat" ? (
        <ChatScreen />
      ) : (
        <main className="screen" key={active}>
          {active === "onboarding" && <Onboarding onDone={() => go("today")} />}
          {active === "today" && <TodayScreen go={go} openPrefs={() => dispatch({ type: "overlay", overlay: "prefs" })} />}
          {active === "progress" && <ProgressScreen />}
          {active === "showcase" && <ShowcaseScreen />}
          {active === "settings" && <SettingsScreen />}
        </main>
      )}

      {active !== "onboarding" && (
        <nav className="tabbar" aria-label="Main">
          {TABS.filter((t) => !isHidden(t.id)).map(({ id, label, Icon }) => (
            <button key={id} className="tab" aria-current={active === id ? "page" : undefined} onClick={() => go(id)}>
              <span className="tab-icon">
                {id === "today" && ring && <TodayRing share={ring.share} complete={ring.complete} off={ring.rest === "off"} />}
                <Icon />
              </span>
              {label}
              {id === "today" && ring && (
                <span className="sr-only">
                  {todayRingLabel(ring, fmt)}
                </span>
              )}
            </button>
          ))}
        </nav>
      )}

      {overlay === "prefs" && <PreferencesSheet onClose={close} openSettings={() => { close(); go("settings"); }} />}

      {state.toast && (
        <div className="toast" role="status">
          <span>{state.toast}</span>
          <button onClick={() => dispatch({ type: "toast", text: null })}>Dismiss</button>
        </div>
      )}
    </>
  );
}

/** In a demo flow the phone's own buttons lead nowhere. */
const nowhere = () => {};

/** The backend page is only loaded when someone opens it: the demo itself starts without it. */
const BackendPage = lazy(() => import("./backendPage/BackendPage").then((m) => ({ default: m.BackendPage })));

/** The step the backend page takes in the browser's history, so the browser's Back button leaves it too. */
const onBackendPage = () => !!(window.history.state as { backendPage?: boolean } | null)?.backendPage;

export default function App() {
  const { state } = useStore();
  const { flow, frame, stop } = useDemo();
  const [screen, setScreen] = useState<Screen>(() => readHash() ?? "today");

  // On phones and tablets one of the three parts shows at a time (components/SwitchBar.tsx); a
  // wide screen shows all three and takes no notice of this. The parts not picked stay as they
  // are underneath. A flow that is playing stops where it is when the app goes out of sight, so
  // coming back finds the step it was on.
  const [pane, setPane] = useState<Pane>("app");
  const choose = useCallback((to: Pane) => {
    if (to !== "app") stop();
    setPane(to);
  }, [stop]);
  /** A flow picked or moved from the list of flows: the app comes back in sight to show it. */
  const showApp = useCallback(() => setPane("app"), []);
  // What the keyboard was on can go out of sight with its part, or go away with the play bar when
  // its flow closes. On a small screen the keyboard then goes on from the bar's button of the part
  // that is showing; a wide screen has no such button, and nothing happens there.
  const paneSeen = useRef(false);
  useEffect(() => {
    if (!paneSeen.current) {
      paneSeen.current = true;
      return;
    }
    const at = document.activeElement;
    const lost = !at || at === document.body || getComputedStyle(at).visibility === "hidden";
    if (lost) document.querySelector<HTMLElement>('.switch-tab[aria-pressed="true"]')?.focus();
  }, [pane, flow?.id]);

  const go = useCallback((to: Screen) => {
    const s = isHidden(to) ? "today" : to;
    setScreen(s);
    try {
      if (window.location.hash !== `#${s}`) window.history.pushState(null, "", `#${s}`);
    } catch {
      /* some embedded viewers block history changes; navigation still works in memory */
    }
  }, []);

  // The backend page takes the website's place ("See the backend" in the demo controls). The demo
  // stays as it is underneath, out of sight and out of reach, so coming back finds the phone, the
  // demo user, the day and the controls unchanged. Opening and closing it changes nothing about the user.
  const [backend, setBackend] = useState(false);
  const seeBackend = useCallback(() => {
    setBackend(true);
    try {
      window.history.pushState({ backendPage: true }, "");
    } catch {
      /* some embedded viewers block history changes; the page still opens */
    }
  }, []);
  const backToDemo = useCallback(() => {
    setBackend(false);
    // Its own step in the browser's history goes with it, so Back doesn't open the page again.
    try {
      if (onBackendPage()) window.history.back();
    } catch {
      /* as above */
    }
  }, []);
  // Back in the demo, by the diagram or by the browser's Back button: the keyboard is on the button that opened the page.
  const wasOnBackend = useRef(false);
  useEffect(() => {
    if (!backend && wasOnBackend.current) document.getElementById("see-backend")?.focus();
    wasOnBackend.current = backend;
  }, [backend]);

  useEffect(() => {
    // A reload starts in the demo, also when the page was reloaded on the backend page.
    try {
      if (onBackendPage()) window.history.replaceState(null, "");
    } catch {
      /* as above */
    }
    const onPop = () => {
      setScreen(readHash() ?? "today");
      setBackend(onBackendPage());
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // "Back to the app" returns to the page the app was on when the demo flow took the phone, also
  // when the browser's own Back button moved the page underneath meanwhile.
  const covered = frame !== null;
  const screenNow = useRef(screen);
  screenNow.current = screen;
  const leftOn = useRef<Screen | null>(null);
  useEffect(() => {
    if (covered) {
      leftOn.current = screenNow.current;
      return;
    }
    const back = leftOn.current;
    leftOn.current = null;
    if (back && back !== screenNow.current) go(back);
  }, [covered, go]);

  return (
    <>
    <div className="desk" data-pane={pane} aria-hidden={backend ? true : undefined} {...(backend ? { inert: "" } : {})}>
      <SwitchBar pane={pane} choose={choose} />
      <SidePanel page={pageOf(activeScreen(state.onboarded, screen))} onShow={showApp} />

      {/* The app's part: on a wide screen only the phone (styles.css: this wrapper lays out nothing there). */}
      <div className="stage">
      <PlayBar />
      <div className="phone">
        {/* The app itself. While a demo flow is on the phone it stays as it is underneath, out of sight, so "Back to the app" finds it unchanged. */}
        <div className={`phone-layer${frame ? " is-away" : ""}`} aria-hidden={frame ? true : undefined}>
          <PhoneBody screen={screen} go={go} />
        </div>
        {frame && (
          // A new flow starts on a fresh phone: nothing of the last one's numbers or messages carries over.
          <DemoLayer key={flow?.id} frame={frame}>
            <PhoneBody screen={frame.screen} go={nowhere} />
          </DemoLayer>
        )}
      </div>
      </div>

      <DemoPanel go={go} away={!!frame} seeBackend={seeBackend} />
    </div>
    {backend && <Suspense fallback={null}><BackendPage onBack={backToDemo} /></Suspense>}
    </>
  );
}
