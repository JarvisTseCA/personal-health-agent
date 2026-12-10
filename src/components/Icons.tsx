type P = { className?: string };
const base = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const WeekIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <rect x="3" y="9" width="7" height="6" rx="1.5" /><rect x="11" y="9" width="5" height="6" rx="1.5" /><path d="M18 9h3v6h-3" strokeDasharray="2 2" />
  </svg>
);
export const PlanIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <path d="M4 6h10M4 12h16M4 18h7" /><circle cx="18" cy="6" r="2" /><circle cx="15" cy="18" r="2" />
  </svg>
);
export const ChatIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <path d="M4 5h16v11H9l-5 4z" /><path d="M8 10h8" />
  </svg>
);
export const GearIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);
export const SettingsIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" />
  </svg>
);
export const PlusIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden><path d="M12 5v14M5 12h14" /></svg>
);
export const SyncIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <path d="M20 11a8 8 0 0 0-14.5-4.5L4 8" /><path d="M4 4v4h4" /><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16" /><path d="M20 20v-4h-4" />
  </svg>
);
export const SendIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden><path d="M5 12h13M13 6l6 6-6 6" /></svg>
);
export const ChevronIcon = ({ open, ...p }: P & { open?: boolean }) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform 160ms", width: 20, height: 20 }}>
    <path d="M6 9l6 6 6-6" />
  </svg>
);
export const WatchIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden style={{ width: 24, height: 24 }}>
    <rect x="6" y="6" width="12" height="12" rx="3" /><path d="M9 6V3h6v3M9 18v3h6v-3M9 12h2l1-2 1 4 1-2h1" />
  </svg>
);
export const TodayIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
  </svg>
);
/** Progress tab: a trophy outline */
export const ProgressIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <path d="M8 4h8v5a4 4 0 0 1-8 0z" /><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" /><path d="M12 13v4M8.5 20h7M10 17h4" />
  </svg>
);
export const CameraIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" />
  </svg>
);
export const PlayIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...p} aria-hidden><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
);
export const ArrowIcon = ({ dir = "up", ...p }: P & { dir?: "up" | "down" }) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden style={{ width: 18, height: 18, transform: dir === "down" ? "rotate(180deg)" : undefined }}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </svg>
);
export const CloseIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
);
/** The live demo's QR code: three corner squares and a few dots */
export const QrIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" />
    <path d="M14 14h2v2M20 14v2M14 20h2M18 18h2v2" />
  </svg>
);
export const PencilIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <path d="M14.5 5.5l4 4" /><path d="M4 20l1-4.5L16 4.5a1.4 1.4 0 0 1 2 0l1.5 1.5a1.4 1.4 0 0 1 0 2L8.5 19z" />
  </svg>
);
export const BackIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
);

// Line icons in place of emoji (paths from Tabler Icons, MIT). Colored with `color` or CSS.
const BEACH_PATHS = (
  <>
    <path d="M17.553 16.75a7.5 7.5 0 0 0 -10.606 0" />
    <path d="M18 3.804a6 6 0 0 0 -8.196 2.196l10.392 6a6 6 0 0 0 -2.196 -8.196z" />
    <path d="M16.732 10c1.658 -2.87 2.225 -5.644 1.268 -6.196c-.957 -.552 -3.075 1.326 -4.732 4.196" />
    <path d="M15 9l-3 5.196" />
    <path d="M3 19.25a2.4 2.4 0 0 1 1 -.25a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 1 .25" />
  </>
);
/** A beach umbrella: a day off. `x`, `y` and `size` place it inside another SVG (the Today ring). */
export const BeachIcon = ({ x, y, size, className }: { x?: number; y?: number; size?: number; className?: string }) => (
  <svg x={x} y={y} width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth={2.2} className={className} aria-hidden>{BEACH_PATHS}</svg>
);
/** Thumbs up: a category the user likes. */
export const ThumbUpIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <path d="M7 11v8a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1v-7a1 1 0 0 1 1 -1h3a4 4 0 0 0 4 -4v-1a2 2 0 0 1 4 0v5h3a2 2 0 0 1 2 2l-1 5a2 3 0 0 1 -2 2h-7a3 3 0 0 1 -3 -3" />
  </svg>
);
/** Thumbs down: a category the user doesn't like. */
export const ThumbDownIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <path d="M7 13v-8a1 1 0 0 0 -1 -1h-2a1 1 0 0 0 -1 1v7a1 1 0 0 0 1 1h3a4 4 0 0 1 4 4v1a2 2 0 0 0 4 0v-5h3a2 2 0 0 0 2 -2l-1 -5a2 3 0 0 0 -2 -2h-7a3 3 0 0 0 -3 3" />
  </svg>
);

// The left side of the website (components/SidePanel.tsx). Paths from Tabler Icons, MIT.
/** Pause, filled like PlayIcon: the demo flow that is open (Tabler `player-pause-filled`). */
export const PauseIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...p} aria-hidden fill="currentColor">
    <path d="M9 4h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h2a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2z" />
    <path d="M17 4h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h2a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2z" />
  </svg>
);
/**
 * A flag: the first steps' demo flows (Tabler `flag`). Today's check-ins use the tab bar's
 * TodayIcon and its Fitbit syncs SyncIcon; Settings' flows the sliders of SettingsIcon.
 */
export const FlagIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <path d="M5 5a5 5 0 0 1 7 0a5 5 0 0 0 7 0v9a5 5 0 0 1 -7 0a5 5 0 0 0 -7 0v-9z" />
    <path d="M5 21v-7" />
  </svg>
);
/** A finger pointing up: demo flows that do something (Tabler `hand-finger`). */
export const HandFingerIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <path d="M8 13v-8.5a1.5 1.5 0 0 1 3 0v7.5" />
    <path d="M11 11.5v-2a1.5 1.5 0 1 1 3 0v2.5" />
    <path d="M14 10.5a1.5 1.5 0 0 1 3 0v1.5" />
    <path d="M17 11.5a1.5 1.5 0 0 1 3 0v4.5a6 6 0 0 1 -6 6h-2h.208a6 6 0 0 1 -5.012 -2.7a69.74 69.74 0 0 1 -.196 -.3c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.5 1.5 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.28 .28l1.47 1.47" />
  </svg>
);
/** An eye: demo flows that only show something (Tabler `eye`). */
export const EyeIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <path d="M10 12a2 2 0 1 0 4 0a2 2 0 0 0 -4 0" />
    <path d="M21 12c-2.4 4 -5.4 6 -9 6c-3.6 0 -6.6 -2 -9 -6c2.4 -4 5.4 -6 9 -6c3.6 0 6.6 2 9 6" />
  </svg>
);
/** A speech bubble: Chat's questions (Tabler `message-circle`). */
export const MessageCircleIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <path d="M3 20l1.3 -3.9c-2.324 -3.437 -1.426 -7.872 2.1 -10.374c3.526 -2.501 8.59 -2.296 11.845 .48c3.255 2.777 3.695 7.266 1.029 10.501c-2.666 3.235 -7.615 4.215 -11.574 2.293l-4.7 1" />
  </svg>
);
/** A line chart: Chat's charts (Tabler `chart-line`). */
export const ChartLineIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <path d="M4 19l16 0" />
    <path d="M4 15l4 -6l4 2l4 -5l4 4" />
  </svg>
);
/** A route through several stops: Today's "Full sequence" group, the whole loop in one flow (Tabler `route`). */
export const RouteIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <path d="M3 19a2 2 0 1 0 4 0a2 2 0 0 0 -4 0" />
    <path d="M19 7a2 2 0 1 0 0 -4a2 2 0 0 0 0 4z" />
    <path d="M11 19h5.5a3.5 3.5 0 0 0 0 -7h-8a3.5 3.5 0 0 1 0 -7h4.5" />
  </svg>
);
/** An arrow that turns back: "Back to the app" (Tabler `arrow-back-up`). */
export const ArrowBackUpIcon = (p: P) => (
  <svg viewBox="0 0 24 24" {...base} {...p} aria-hidden>
    <path d="M9 14l-4 -4l4 -4" />
    <path d="M5 10h11a4 4 0 1 1 0 8h-1" />
  </svg>
);
