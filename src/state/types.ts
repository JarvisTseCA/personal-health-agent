import type { CategoryPref, CategoryPrefs } from "../lib/categories";
import type { EquipmentProfile, WeekRecord } from "../data/mockFitbit";
import type { Session } from "../lib/met";
import type { Video } from "../lib/moves";
import type { ClinicianNote } from "../lib/clinicianNotes";
import type { DaySource, WeekPlan } from "../lib/plan";
import type { Access, Constraint, DeclineReason, Energy, Place, Suggestion } from "../lib/suggest";
import type { TableActivity } from "../lib/tableActivities";

/** Who last changed the weekly goal, on which day of the app ("YYYY-MM-DD"), and the agent's reason. */
export interface GoalSet {
  by: "user" | "agent";
  on: string;
  /** For the agent's offers: the rule that triggered it, e.g. "You were under half your goal 3 weeks in a row." */
  reason?: string;
  from: number;
}

/** The app's built-in list of 15 activities, or the activity table through the backend. */
export type SuggestSource = "library" | "table";

export type UsualTime = "under1" | "1to2" | "2to3" | "3plus";

/** Everything we know about the user. Later this lives in the database. */
export interface UserProfile {
  /** Typed in onboarding or Settings, or a demo persona's own. Empty: not given, and nothing addresses the user by name. */
  name: string;
  /** Activity family ids the user enjoys, favorite first */
  enjoyed: string[];
  access: Record<string, Access>;
  usualTime: UsualTime;
  /** Set at onboarding or by a "something hurts" decline: no vigorous suggestions */
  hasHealthCondition: boolean;
  fitbitConnected: boolean;
  /** Connected to the user's real Fitbit through the backend (Google Health API). Missing or false: simulated. */
  fitbitLive?: boolean;
  /** Equipment at home and at the gym. Missing on older saves: then nothing is filtered by equipment. */
  equipment?: EquipmentProfile;
  /**
   * The user's 👍 / 👎 on the activity table's categories ("Bicycling", "Dancing", …), set in
   * onboarding or on the Settings tab. A category not listed has no preference. Missing on older saves.
   */
  categoryPrefs?: CategoryPrefs;
  /**
   * Activity-table rows the user accepted, by check-in place, as Compendium codes, first accepted
   * first. Sent as picked_codes when Today's suggestions come from the table, for that place only,
   * so each place learns from its own feedback. Missing on older saves.
   */
  pickedCodes?: Partial<Record<Place, string[]>>;
}

/**
 * Feedback from the user's clinician, as the user typed it in Chat. Context
 * for the agent (see lib/clinicianNotes.ts); it never changes the user's goal.
 */
export interface ClinicianNotes {
  entries: ClinicianNote[];
}

/** One "not today" the coach remembers. `day` is relative to this week's Sunday. */
export interface DeclineRecord {
  id: string;
  familyId: string;
  reason: DeclineReason;
  day: number;
  note?: string;
  /** Where the user was checking in from. Missing on declines saved before places were recorded. */
  place?: Place;
}

/** Something the user typed that the app couldn't turn into a choice. The coach keeps it. */
export interface NoteRecord {
  id: string;
  text: string;
  /** Where it was typed, e.g. "Progress: plan" or "Today: mood" */
  where: string;
  day: number;
}

/**
 * What kind of reply the backend's Chat route gave: the model wrote it, one of the three fixed
 * replies a message gets when a check stops it, "settings": the fixed sentences about a change
 * to a setting, or "data": the fixed sentences about a day there is no data for
 * (backend/app/main.py, X-Chat-Reply).
 */
export type ChatReply = "model" | "urgent" | "medical_advice" | "off_topic" | "settings" | "data";

/**
 * One change to a setting that the user asked Chat for, as the backend lists it
 * (backend/app/chat_settings.py). These three settings are the only ones Chat can change.
 */
export type ChatChange =
  /** A category's 👍 / 👎 on the Settings tab; null clears it */
  | { setting: "category"; category: string; to: CategoryPref | null }
  /** "Avoid vigorous exercise": the Health condition switch in Preferences. Chat only turns it on */
  | { setting: "no_vigorous"; to: true }
  /** The weekly goal on the Settings tab, in MET-hours */
  | { setting: "weekly_goal"; to: number };

/** One change in words ("stop suggesting Running"); `bold` is the part of `text` shown in bold ("Running"), "" for none. */
export interface ChangePhrase {
  text: string;
  bold: string;
}

/** Where the changes that were saved can be changed by hand: the Settings tab, Preferences, or some in each. */
export type SavedWhere = "settings" | "preferences" | "both";

/** Changes the backend listed for the user to confirm. Nothing is saved until the user says yes. */
export interface ConfirmChanges {
  kind: "confirm_changes";
  changes: ChatChange[];
  /** The two buttons under the message */
  yes: string;
  no: string;
  /** What the agent says after each answer */
  saved: string;
  not_saved: string;
  /** Each change in words, in the order of `changes`. Missing on a message from before Chat showed them one by one. */
  phrases?: ChangePhrase[];
  /** With two changes or more: the words for picking which ones to save. Missing: it is all or nothing. */
  edit?: {
    /** The button between yes and no that opens the list */
    button: string;
    /** The two buttons under the list */
    save: string;
    cancel: string;
    /** What the user's side shows after "Save selected"; "{changes}" stands for the picked ones */
    said: string;
    /** What the agent says after it, by where the saved changes can be changed by hand */
    saved: Record<SavedWhere, string>;
  };
  /** What the user answered. Missing: not answered */
  answer?: "yes" | "no";
  /** After "Save selected": which of `changes` were saved, by position. Missing after "Yes, save": all of them. */
  kept?: number[];
}

/**
 * The user's own data, shown with a reply as one of four fixed charts (backend/app/chat_data.py).
 * The numbers are the backend's, as they were when the reply was written: the chart is kept
 * with its message and looks the same when Chat is opened again.
 */
interface ChartOf<Name extends string> {
  kind: "chart";
  chart: Name;
  /** The one day the user asked about, "2026-11-23", when they asked about one */
  day: string | null;
}

/** A bar for each day of the week, Sunday first, with the day's target. MET-hours. */
export interface ThisWeekChart extends ChartOf<"this_week"> {
  week_start: string;
  /** 0 = Sunday. The days after it haven't come yet */
  today_index: number;
  goal_met_hours: number;
  done_met_hours: number;
  days: Array<{ day: string; date: string; done_met_hours: number; target_met_hours: number }>;
}

/** A bar for each of the last full weeks, oldest first, with the week's goal. MET-hours. */
export interface PastWeeksChart extends ChartOf<"past_weeks"> {
  weeks: Array<{ week_start: string; label: string; done_met_hours: number; goal_met_hours: number; trophy: boolean }>;
}

/** A line: the last monthly VO2 max readings, oldest first, in mL/kg/min. */
export interface Vo2MaxChart extends ChartOf<"vo2_max"> {
  readings: Array<{ month: string; label: string; ml_kg_min: number }>;
}

export interface WorkoutRow {
  date: string;
  day: string;
  activity: string;
  minutes: number;
  met_hours: number;
  avg_heart_rate: number | null;
  source: "fitbit" | "manual";
  /** A Fitbit workout the user hasn't confirmed yet: it counts at `counted_met` until they do, on Today */
  unconfirmed: boolean;
  counted_met: number | null;
}

/** A table: the workouts of the last two weeks, newest first, or of one day. */
export interface WorkoutsChart extends ChartOf<"workouts"> {
  from: string;
  to: string;
  rows: WorkoutRow[];
}

export type ChatChart = ThisWeekChart | PastWeeksChart | Vo2MaxChart | WorkoutsChart;

/**
 * The agent asking whether to get the latest from the user's Fitbit, when the day they asked
 * about has no workouts (backend/app/chat_show.py). Yes: the app syncs, as the Sync Fitbit
 * button on Today does, and asks the agent again.
 */
export interface SyncOffer {
  kind: "offer_sync";
  /** The two buttons under the message */
  yes: string;
  no: string;
  /** What the agent says after a no */
  declined: string;
  /** What the user answered. Missing: not answered */
  answer?: "yes" | "no";
}

/** What the backend sends along with a reply (X-Chat-Attached): something to act on, or a chart to show. */
export type ChatAttached = ConfirmChanges | ChatChart | SyncOffer;

export interface ChatMessage {
  id: string;
  role: "user" | "agent";
  text: string;
  /** When it was sent (ms since epoch) */
  at?: number;
  /** Optional suggested replies shown under an agent message */
  suggestions?: string[];
  /** An agent message waiting for a specific answer: the clinician's feedback, or yes to adding strength */
  kind?: "ask-clinician" | "offer-strength";
  /** An agent message from the backend: what kind of reply it was. Kept on record, not shown. */
  reply?: ChatReply;
  /** An agent message from the backend: what came with it (changes to confirm, a chart, an offer to sync) */
  attached?: ChatAttached;
}

export interface CheckIn {
  minutes: number;
  place: Place;
  energy: Energy;
  mood: string;
}

export type TodayStep =
  // The first time Today opens after onboarding: the weekly goal, then the weekly plan.
  | "setup-goal" | "setup-plan"
  | "time-confirm" | "time" | "place" | "energy" | "mood"
  | "suggested" | "reason" | "remind" | "reminded"
  | "accepted" | "confirm" | "confirm-other" | "nudge" | "wrap"
  // The user's own exercise, after five options or when nothing fits: what, how long, did or plan.
  | "own" | "own-minutes" | "own-confirm"
  // A day off: no suggestion, nothing to log, no questions; the conversation ends with the opener.
  | "off";

export interface TodayEntry {
  id: string;
  role: "agent" | "user" | "trophy";
  text: string;
  /** An agent message that teaches a move with a video */
  video?: Video;
  /** When it was sent (ms since epoch) */
  at?: number;
  /** On a user answer: the app as it was just before it, so the pencil can go back to that question */
  rewind?: TodayRewind;
}

/** Everything a Today answer can change, as it was before the answer. */
export interface TodayRewind {
  /** How many conversation entries came before the answer */
  entryCount: number;
  today: Omit<TodayState, "entries">;
  /** Missing on rewind points saved before "Off" could change the plan */
  plan?: WeekPlan;
  /** Missing on rewind points saved before calendar blocks */
  planSource?: DaySource[];
  sessions: Session[];
  declines: DeclineRecord[];
  profile: UserProfile;
  notes: NoteRecord[];
  painReports: number;
  syncCount: number;
  /** Missing on rewind points saved before the goal could be set in Today */
  goal?: number;
  goalSource?: AppState["goalSource"];
  goalSet?: GoalSet;
  weekSetup?: boolean;
  weekPlanned?: boolean;
}

export interface TodayState {
  /** Which demo day this flow belongs to; a new day starts a new check-in */
  dayKey: string;
  /** How-to videos already shown for the current pick, so "Show me how" moves on to the next move */
  howShown?: number;
  step: TodayStep;
  checkIn: Partial<CheckIn>;
  entries: TodayEntry[];
  exclude: string[];
  constraint?: Constraint;
  boost: boolean;
  /** How many options "Give me another option" has passed over since the last reason (capped by MAX_PASSES) */
  passed?: number;
  /** The recap of last week at the week's first log-in: "due" until its two sentences (recapText) are added, then "done" */
  recap?: "due" | "done";
  /** The exercise the user named themselves: what they typed, its table matches (best first) and minutes */
  own?: { text: string; codes: string[]; minutes?: number };
  current?: {
    lead: Suggestion;
    backups: Suggestion[];
    desk: boolean;
    showBackups: boolean;
    /** How many times "Give me another option" has moved through this set (the lead and its backups) */
    seen?: number;
    /** The option just passed over with "Give me another option": the user may say why (optional) */
    skipped?: Suggestion;
    /** Who picked it: the in-app ranker, or Jev via the backend (live or mocked) */
    source?: "rules" | "jev" | "mock";
    /**
     * Waiting for the backend's pick from the activity table: the card says "Finding one for
     * you…" until it arrives, or shows the ranker's pick if the backend fails or is too slow.
     */
    pending?: boolean;
    /** With the backend: no pick came back. The card offers to try again instead of showing the ranker's pick. */
    failed?: boolean;
    /** The prompt sent to Jev and its answers, for the demo panel */
    jev?: { model: string; logId: number; request: unknown; answers: unknown };
  };
  accepted?: Suggestion;
  /** When the user asked to be reminded about the current pick ("in 1 hour") */
  reminder?: string;
  pendingSessionId?: string;
  nudged: boolean;
}

export type Screen = "onboarding" | "today" | "progress" | "chat" | "showcase" | "settings";
export type Overlay = null | "prefs";

export interface AppState {
  version: 2;
  onboarded: boolean;
  profile: UserProfile;
  clinician: ClinicianNotes;
  /** The user's weekly goal in MET-hours. Only the user changes it (typing it, or accepting the agent's offer). */
  goal: number;
  /** default: the 7.5 guideline · recap: the agent's offer, accepted · user: typed or stepped by the user */
  goalSource: "default" | "recap" | "user";
  /** When and why the goal last changed, shown beside it. Missing: the default, or an older save. */
  goalSet?: GoalSet;
  plan: WeekPlan;
  /** Where each day's time came from: the weekly plan, or an exercise block the user edited on their calendar */
  planSource: DaySource[];
  sessions: Session[];
  history: WeekRecord[];
  /** Days this week the user opened the app (today is added when the day starts) */
  signIns: boolean[];
  /** Fitbit's monthly VO2 max estimates, oldest first, ending this month */
  vo2: number[];
  declines: DeclineRecord[];
  notes: NoteRecord[];
  /** Today, as an index into the demo week (0 = Sunday) */
  todayIndex: number;
  today: TodayState;
  chat: ChatMessage[];
  personaId: string;
  syncCount: number;
  /** Sunday of the real week in YYYY-MM-DD format, once a real Fitbit has synced. */
  fitbitWeek?: string;
  /** When a real Fitbit last synced, as an ISO time, so the app knows when to sync again */
  fitbitSyncedAt?: string;
  /** Fitbit workouts the user said weren't exercise, so a later sync doesn't bring them back */
  removedFitbitIds?: string[];
  /** Where Today's suggestions come from; missing means the build setting (VITE_SUGGEST_SOURCE) */
  suggestSource?: SuggestSource;
  /** Activity-table rows the backend has suggested, by code, so a reload still knows them */
  tableActivities?: Record<string, TableActivity>;
  /** "Something hurts" reports, counted for the summary's things to mention (services/summary.ts) */
  painReports: number;
  overlay: Overlay;
  toast: string | null;
  recapHandled: boolean;
  /**
   * True while Today's conversation is setting the weekly goal and plan: after onboarding, and at
   * the first log-in of each week. Missing: not setting up now.
   */
  weekSetup?: boolean;
  /** This week's goal and plan are set, so a later log-in this week goes straight to the day. Reset each week. */
  weekPlanned?: boolean;
  /**
   * A state made up for a demo flow on the left side of the website (src/demo). It is only ever
   * shown: never saved, never sent to the backend, and its numbers are worked out in the app.
   */
  demo?: true;
}
