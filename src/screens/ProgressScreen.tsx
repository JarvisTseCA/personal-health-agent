/**
 * Progress tab: one place to see how activity adds up.
 * VO2 max (the mission) stays on top. Under it, a Week | Month switch:
 *   Week   one week at a time, this week first; the arrows step back to earlier weeks.
 *          A bar for each day; tapping a bar shows that day's workouts. This week also has
 *          the trophy and streak, changing each day's time, and logging a workout Fitbit
 *          missed. The week just before this one has the recap and the goal offer.
 *   Month  one month at a time, the latest first; the arrows step back to earlier months.
 *          Streaks and trophies on a calendar.
 * It opens on this week every time.
 *
 * In a demo flow, what Progress keeps of its own (the view, the week or month, the tapped day,
 * the sheet to log a workout) comes from the flow's image instead (demo/types.ts, ProgressView).
 */
import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { TimeOptions } from "../components/TimeOptions";
import { WeekLegend } from "../components/WeekBar";
import { Counted, MOTION, playEntry, reducedMotion, useArrivals, useCountIn } from "../components/Motion";
import { useProgressImage } from "../demo/frame";
import type { ProgressView as ProgressImage } from "../demo/types";
import { PlusIcon } from "../components/Icons";
import { Flame, RewardCalendar, RewardKey, Trophy } from "../components/Rewards";
import { trophyEarned } from "../lib/rewards";
import { Vo2Card } from "../components/Vo2Card";
import { OtherInput } from "../components/OtherInput";
import { getFamily, getVariant } from "../lib/activities";
import { parsePlanChanges } from "../lib/freeText";
import { RAISE_STEP } from "../lib/goal";
import { DAY_NAMES_LONG, fmt, fmtGoal, type SessionWithCredit } from "../lib/met";
import { SLOT_HINT, SLOT_LABEL, SLOT_MINUTES } from "../lib/plan";
import { useStore } from "../state/store";
import { groupWeeks, type Period, type WeekIn } from "../lib/periods";
import { numbersFor, periodsFromNumbers } from "../services/numbers";
import { weekStart, type AgentContext, type PastWeek } from "../services/context";
import { LogWorkoutSheet } from "./LogWorkoutSheet";
import { goalNote } from "../lib/goalNote";
import { sessionMeta } from "../lib/sessionMeta";

export type ProgressView = "week" | "month";

/** The two views, in the order of their buttons. */
export const PROGRESS_VIEWS: { id: ProgressView; label: string }[] = [
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];

/**
 * In a demo, a step to another week or month, or between Week and Month, comes in the way a page
 * does (Kate, 2026-12-07): a fade, the cards rising, the bars growing one after another. The demo
 * knows each image's period, so it plays this here first; in real use the view changes at once,
 * as before. `period` is null outside a demo.
 */
function useDemoPeriodEntry(period: string | null, switcher: RefObject<HTMLElement | null>) {
  const last = useRef(period);
  useLayoutEffect(() => {
    const before = last.current;
    last.current = period;
    if (period === null || before === null || before === period) return;
    const page = switcher.current?.nextElementSibling;
    if (page instanceof HTMLElement) playEntry(page, { barStep: 60 });
  }, [period, switcher]);
}

/** Progress opens on Month (Jarvis, 2026-12-09). */
export const OPENS_ON: ProgressView = "month";

export function ProgressScreen() {
  const [own, setView] = useState<ProgressView>(OPENS_ON);
  const demo = useProgressImage();
  // The demo flows are about the week on show, so an image that names no view shows Week (demo/types.ts).
  const view = demo ? demo.view ?? "week" : own;
  const switcher = useRef<HTMLDivElement>(null);
  useDemoPeriodEntry(demo ? `${view}/${demo.back ?? 0}` : null, switcher);
  return (
    <>
      <div className="screen-head">
        <div>
          <h1>Progress</h1>
          <p className="sub">How your weekly training builds your VO2 max</p>
        </div>
      </div>
      <Vo2 />
      <div className="pg-switch" role="group" aria-label="What to show" ref={switcher}>
        {PROGRESS_VIEWS.map((v) => (
          <button key={v.id} aria-pressed={view === v.id} onClick={() => setView(v.id)}>{v.label}</button>
        ))}
      </div>
      <ProgressPage view={view} />
    </>
  );
}

/** One view of Progress, opening on the latest week or month. */
export function ProgressPage({ view }: { view: ProgressView }) {
  return view === "week" ? <WeekView /> : <MonthView />;
}

function Vo2() {
  const { ctx, state } = useStore();
  const drawIn = !!useProgressImage()?.drawVo2;
  return <Vo2Card vo2={ctx.vo2} live={!!state.profile.fitbitLive} drawIn={drawIn} />;
}

/** "‹ This week ›": the period on show, with arrows to an earlier and a later one. */
function PeriodHead({ label, sub, earlier, later, unit }: {
  label: string;
  sub?: string;
  earlier?: () => void;
  later?: () => void;
  unit: "week" | "month";
}) {
  return (
    <div className="period-head">
      <button className="period-arrow" aria-label={`Earlier ${unit}`} disabled={!earlier} onClick={earlier}>
        <svg viewBox="0 0 24 24" aria-hidden><path d="M15 6l-6 6 6 6" /></svg>
      </button>
      <div className="period-label">
        <h2>{label}</h2>
        {sub && <p className="xs muted">{sub}</p>}
      </div>
      <button className="period-arrow" aria-label={`Later ${unit}`} disabled={!later} onClick={later}>
        <svg viewBox="0 0 24 24" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Week

function WeekView() {
  const { ctx } = useStore();
  // 0 is this week, 1 the week before, and so on, as far back as there are weeks.
  const [own, setBack] = useState(0);
  const demo = useProgressImage();
  const back = demo ? demo.back ?? 0 : own;
  const oldest = ctx.past.length;
  const step = Math.min(back, oldest);
  const week = step > 0 ? ctx.past[ctx.past.length - step] : null;
  const label = step === 0 ? "This week" : step === 1 ? "Last week" : `Week of ${week!.label}`;

  const sub =
    step > 0 ? (step === 1 ? `Week of ${week!.label}` : undefined)
    : ctx.steppingStone ? "A stepping stone back to the 7.5 guideline"
    : ctx.goal > 7.5 ? "Raised after strong weeks"
    : "The activity guideline: 150 min moderate or 75 vigorous";

  return (
    <div className="pg-page">
      <PeriodHead
        unit="week"
        label={label}
        sub={sub}
        earlier={step < oldest ? () => setBack(step + 1) : undefined}
        later={step > 0 ? () => setBack(step - 1) : undefined}
      />
      {/* A new key per week, so a tapped day doesn't carry over to another week. */}
      {week ? <PastWeekView key={step} week={week} newest={step === 1} /> : <ThisWeek key="now" />}
      {/* Every week ends with how MET-hours are counted, this one and each before it. */}
      <MetNote />
    </div>
  );
}

/** One bar of the week. Heights are in MET-hours; the chart scales them. */
interface DayBar {
  label: string;
  done: number;
  /** What's left of today's target (today only) */
  left: number;
  /** A coming day's target */
  upcoming: number;
  off: boolean;
  today: boolean;
}

/** A bar for each day, Sunday to Saturday. Tapping a bar picks that day; tapping it again lets go. */
function DayBars({ days, picked, onPick }: { days: DayBar[]; picked: number | null; onPick: (i: number | null) => void }) {
  const top = Math.max(1, ...days.map((d) => d.done + d.left + d.upcoming));
  /** The tallest bar's height, in px; the value sits above each bar. */
  const TALL = 84;
  return (
    <div className="day-bars" role="group" aria-label="Each day of the week">
      {days.map((d, i) => {
        const full = DAY_NAMES_LONG[i];
        const rest = d.off && d.done === 0;
        const said = rest ? "day off" : d.upcoming > 0 ? `${fmt(d.upcoming)} MET-hours planned` : `${fmt(d.done)} MET-hours${d.left > 0 ? `, ${fmt(d.left)} left` : ""}`;
        const total = d.done + d.left + d.upcoming;
        // Done so far on past days and today; what's planned on the days to come.
        // A day off has no value above it.
        const value = d.upcoming > 0 ? d.upcoming : d.done;
        // Each part's share of the bar. All three are always there, so when a workout comes in the
        // parts move to their new sizes: today's amber gives way to green instead of swapping.
        const share = (part: number) => `${total > 0 ? (part / total) * 100 : 0}%`;
        return (
          <button
            key={i}
            className={`day-col${d.today ? " today" : ""}`}
            aria-pressed={picked === i}
            aria-label={`${d.today ? "Today" : full}: ${said}`}
            onClick={() => onPick(picked === i ? null : i)}
          >
            <span className="day-plot" aria-hidden="true">
              {rest ? <span className="day-val" /> : <Counted className={`day-val num${d.upcoming > 0 ? " muted" : ""}`} value={value} format={fmt} />}
              <span className="day-stack" style={{ height: rest ? 3 : Math.max(3, (total / top) * TALL) }}>
                {!rest && (
                  <>
                    <span className="wb-upcoming" style={{ height: share(d.upcoming) }} />
                    <span className="wb-left" style={{ height: share(d.left) }} />
                    <span className="wb-done" style={{ height: share(d.done) }} />
                  </>
                )}
              </span>
            </span>
            <span className="day-col-label">{d.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The workouts of one day, as the list under the bars shows them. One added while the day is open floats in. */
function Workouts({ sessions }: { sessions: SessionWithCredit[] }) {
  const arrived = useArrivals(sessions.map((s) => s.id));
  return (
    <>
      {sessions.map((s) => {
        const { family, variant } = getVariant(s.variantId);
        return (
          <div key={s.id} className={arrived(s.id) ? "arrive-group" : undefined} style={{ display: "contents" }}>
          <div className="item">
            <span className="dot" style={{ background: family.color }} />
            <div className="what">
              <b>{s.customName ?? family.name}</b> {s.durationMin} min
              <div className="meta">{sessionMeta(s, variant.label, variant.met)}</div>
            </div>
            <span className="credit">{s.credit > 0 ? `+${fmt(s.credit)}` : "light"}</span>
          </div>
          </div>
        );
      })}
    </>
  );
}

/** This week: the total, a bar per day, the trophy and streak, the plan, and logging a workout. */
/**
 * A week's total against its goal, at the top of the bars card.
 */
function WeekTotal({ done, goal }: { done: number; goal: number }) {
  return (
    <p className="week-total" aria-label={`${fmt(done)} of ${fmtGoal(goal)} MET-hours`}>
      <Counted className="num" value={done} format={fmt} />
      <span aria-hidden="true"> of {fmtGoal(goal)} MET-hours</span>
    </p>
  );
}

function ThisWeek() {
  const { state, ctx, dispatch } = useStore();
  const t = state.todayIndex;
  const { streak } = ctx;
  const demo = useProgressImage();
  const [ownPicked, setPicked] = useState<number | null>(null);
  const picked = demo ? demo.picked ?? null : ownPicked;
  const [editing, setEditing] = useState(false);
  const [ownLog, setLog] = useState(false);
  const log = demo ? !!demo.log : ownLog;
  const [hint, setHint] = useState<string | null>(null);
  const reached = ctx.week.done + 1e-9 >= ctx.goal;

  const days: DayBar[] = state.plan.map((slot, i) => {
    const done = ctx.week.doneByDay[i];
    return {
      label: i === t ? "Today" : DAY_NAMES_LONG[i].slice(0, 2),
      done,
      left: i === t ? Math.max(0, ctx.targets[i] - done) : 0,
      upcoming: i > t ? ctx.targets[i] : 0,
      off: slot === "off",
      today: i === t,
    };
  });

  const typedPlan = (text: string) => {
    const changes = parsePlanChanges(text);
    const changed = Object.keys(changes).map(Number).filter((d) => d >= t);
    if (!changed.length) {
      dispatch({ type: "addNote", text, where: "Progress: plan" });
      setHint('Noted. To change a day, try something like "Thursday off, Saturday 45 min".');
      return;
    }
    for (const d of changed) dispatch({ type: "setSlot", day: d, slot: changes[d] });
    setHint(`Updated ${changed.map((d) => `${DAY_NAMES_LONG[d]} to ${SLOT_LABEL[changes[d]]}`).join(", ")}. The rest of the goal is re-split.`);
  };

  return (
    <>
      <div className="pg-bars">
        <div className="pg-bars-head">
          <WeekTotal done={ctx.week.done} goal={ctx.goal} />
          <button className={`btn small-btn ${editing ? "btn-primary" : "btn-quiet"}`} aria-pressed={editing} onClick={() => setEditing((e) => !e)}>
            {editing ? "Done" : "Update my goals"}
          </button>
        </div>
        {editing ? (
          <PlanEditor onTyped={typedPlan} hint={hint} />
        ) : (
          <>
            <WeekLegend />
            <DayBars days={days} picked={picked} onPick={setPicked} />
            {picked !== null && <ThisWeekDay day={picked} />}
          </>
        )}
      </div>

      <div className="pg-rewards">
        <div className={`pg-reward${reached ? " won" : ""}`}>
          <Trophy size={30} earned={reached} />
          <div>
            {/* The numbers count to their new values; the count of trophies keeps its place, so it counts up when the trophy comes. */}
            <b>{reached ? "This week's trophy is yours" : <><Counted className="num" value={ctx.left} format={fmt} /> MET-hours to this week's trophy</>}</b>
            <span className="xs muted">
              {!reached && <><Counted className="num" value={Math.round((ctx.week.done / ctx.goal) * 100)} />% done · </>}
              <Counted className="num" value={ctx.trophies} /> {ctx.trophies === 1 ? "trophy" : "trophies"} so far
            </span>
          </div>
        </div>
        <div className="pg-reward">
          <Flame size={30} />
          <div>
            <b><Counted className="num" value={streak.current} /> {streak.current === 1 ? "day" : "days"} in a row</b>
            <span className="xs muted">Opening the app counts · best run {streak.best} days</span>
          </div>
        </div>
      </div>

      {ctx.unplanned > 0.05 && (
        <p className="note" style={{ marginTop: 16 }}>
          {fmt(ctx.unplanned)} MET-hours don't fit in the time your plan has left this week. Add time or a day to fit them in; the weekly goal stays the same.
        </p>
      )}

      <button className="btn btn-quiet btn-block" style={{ marginTop: 12 }} onClick={() => setLog(true)}><PlusIcon />Log a workout Fitbit missed</button>
      {log && <LogWorkoutSheet onClose={() => setLog(false)} />}
    </>
  );
}

/** A tapped day of this week: its target, its workouts, or what the plan has for it. */
function ThisWeekDay({ day }: { day: number }) {
  const { state, ctx } = useStore();
  const t = state.todayIndex;
  const slot = state.plan[day];
  const here = ctx.week.sessions.filter((s) => s.dayIndex === day);
  const name = day === t ? "Today" : DAY_NAMES_LONG[day];
  const amount = slot === "off" && here.length === 0
    ? <span className="muted">Off</span>
    : SLOT_MINUTES[slot] === 0 && ctx.targets[day] === 0 && ctx.week.doneByDay[day] === 0
      ? <span className="muted">Desk moves</span>
      : <><Counted className="num" value={ctx.week.doneByDay[day]} format={fmt} /><span className="muted"> of {fmt(ctx.targets[day])}</span></>;
  const plan = state.planSource[day] === "calendar" ? `${SLOT_MINUTES[slot]} min, changed on your calendar` : SLOT_HINT[slot];

  return (
    <div className="day-detail">
      <div className="day-top">
        <span className="day-name">{name}</span>
        <span className="day-target small">{amount}</span>
      </div>
      {/* The list is there even while empty, so a workout logged for this day floats in. */}
      <Workouts sessions={here} />
      {here.length === 0 && <p className="xs muted">{day < t ? (slot === "off" ? "A day off." : "No workout this day.") : plan}</p>}
    </div>
  );
}

/** "Update my goals": each day's time from today on, and a line to type changes. */
function PlanEditor({ onTyped, hint }: { onTyped: (text: string) => void; hint: string | null }) {
  const { state, ctx, dispatch } = useStore();
  const t = state.todayIndex;
  return (
    <>
      <p className="small muted plan-help">
        Mark days you can't exercise as Off, and pick how much time you have on the others (0 min means desk moves only). What's left of the goal is split over the days by their time, so changing a day re-plans the rest. Each day's time goes on your calendar as an exercise block; if you change a block there, the plan follows it.
      </p>
      <ul className="days">
        {state.plan.map((slot, i) => i < t ? null : (
          <li key={i} className={`day${i === t ? " today" : ""}`}>
            <div className="day-body">
              <span className="day-name">{i === t ? "Today" : DAY_NAMES_LONG[i]}</span>
              <div className="slot-pick">
                <TimeOptions variant="slot" label={`${DAY_NAMES_LONG[i]} time`} value={slot} onPick={(s) => dispatch({ type: "setSlot", day: i, slot: s })} />
                <span className="xs muted">
                  {slot === "off" ? "Day off: no target" : SLOT_MINUTES[slot] === 0 ? "Desk moves only: no target" : ctx.left <= 0 ? "Goal met" : `Target: ${fmt(ctx.targets[i])} MET-hours`}
                </span>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <OtherInput placeholder="Other: e.g. Thu off, Sat 45 min" onSubmit={onTyped} hint={hint} />
    </>
  );
}

/** An earlier week: its total, a bar per day, and the recap. The week just before this one also has the goal offer. */
function PastWeekView({ week, newest }: { week: PastWeek; newest: boolean }) {
  const demo = useProgressImage();
  const [ownPicked, setPicked] = useState<number | null>(null);
  const picked = demo ? demo.picked ?? null : ownPicked;
  const { totals } = week;
  const days: DayBar[] = totals.doneByDay.map((done, i) => ({
    label: DAY_NAMES_LONG[i].slice(0, 2), done, left: 0, upcoming: 0, off: week.plan[i] === "off", today: false,
  }));

  const minutesBy = new Map<string, number>();
  for (const s of totals.sessions) minutesBy.set(s.familyId, (minutesBy.get(s.familyId) ?? 0) + s.durationMin);
  const top = [...minutesBy.entries()].sort((a, b) => b[1] - a[1])[0];
  const activeDays = totals.activeByDay.filter(Boolean).length;
  const praise = week.trophy
    ? `Trophy week: ${Math.round((totals.done / week.goal) * 100)}% of your goal.`
    : activeDays >= 5
      ? `You moved on ${activeDays} days. That consistency is what builds the habit.`
      : "Every one of those MET-hours counted.";
  const pickedSessions = picked === null ? [] : totals.sessions.filter((s) => s.dayIndex === picked);

  return (
    <>
      <div className="pg-bars">
        <div className="pg-bars-head">
          <WeekTotal done={totals.done} goal={week.goal} />
        </div>
        <DayBars days={days} picked={picked} onPick={setPicked} />
        {picked !== null && (
          <div className="day-detail">
            <div className="day-top">
              <span className="day-name">{DAY_NAMES_LONG[picked]}</span>
              <span className="day-target small"><span className="num">{fmt(totals.doneByDay[picked])}</span><span className="muted"> MET-hours</span></span>
            </div>
            {pickedSessions.length > 0 ? <Workouts sessions={pickedSessions} /> : (
              <p className="xs muted">{week.plan[picked] === "off" ? "A day off." : "No workout this day."}</p>
            )}
          </div>
        )}
      </div>

      <div className={`pg-card pg-recap${week.trophy ? " is-gold" : ""}`}>
        {week.trophy && <Trophy size={36} title="Trophy" />}
        <div>
          <p className="small">{praise}</p>
          {top && <p className="xs muted" style={{ marginTop: 2 }}>Most time on {getFamily(top[0]).noun}: {top[1]} min.</p>}
        </div>
      </div>

      {newest && <GoalOffer />}
    </>
  );
}

/** Last week's goal offer: change the goal, keep it, or type one. */
function GoalOffer() {
  const { state, ctx, dispatch } = useStore();
  const offer = ctx.offer;
  const [hint, setHint] = useState<string | null>(null);

  /** A typed goal: a number sets it; "keep" keeps it; anything else is noted. */
  const typedGoal = (text: string) => {
    const n = text.match(/(\d+(?:\.\d+)?)/);
    if (n) {
      const to = Math.min(30, Math.max(1, parseFloat(n[1])));
      dispatch({ type: "setGoal", to });
      return;
    }
    if (/\b(keep|same|stay|no change)\b/i.test(text)) { dispatch({ type: "keepGoal" }); return; }
    dispatch({ type: "addNote", text, where: "Progress: goal" });
    setHint("Noted. Type a number of MET-hours to set your own goal, like 6.");
  };

  return (
    <div className={`goal-offer ${offer.kind}`} style={{ marginTop: 12 }}>
      {state.recapHandled ? (
        <>
          <b>Your goal this week: {fmtGoal(ctx.goal)} MET-hours</b>
          <p className="small muted">{goalNote(state)}{ctx.steppingStone ? " A stepping stone; the guideline is still 7.5." : ""}</p>
        </>
      ) : offer.kind === "keep" ? (
        <>
          <b>Keep your goal at {fmtGoal(offer.from)}</b>
          <p className="small muted">{offer.reason}</p>
        </>
      ) : (
        <>
          <b>{offer.kind === "raise" ? "Ready for more?" : "Want an easier goal for now?"}</b>
          <p className="small">{offer.reason} I'd suggest {fmtGoal(offer.to)} MET-hours{offer.kind === "lower" ? ", a stepping stone back to 7.5" : ""}.</p>
          <p className="xs muted">
            {offer.kind === "raise"
              ? `Rule: the lower of your last 2 weeks, rounded down to a multiple of ${RAISE_STEP}.`
              : "Rule: under half the goal 3 weeks in a row → half the goal."}
          </p>
          <div className="btn-row" style={{ marginTop: 12 }}>
            <button className="btn btn-primary" onClick={() => dispatch({ type: "acceptGoal", to: offer.to, reason: offer.reason })}>Change to {fmtGoal(offer.to)}</button>
            <button className="btn btn-quiet" onClick={() => dispatch({ type: "keepGoal" })}>Keep {fmtGoal(offer.from)}</button>
          </div>
          <OtherInput placeholder="Other: e.g. make it 6" onSubmit={typedGoal} hint={hint} />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Month

/**
 * Past weeks one month at a time, the latest month first; the arrows step to an earlier or
 * later month (only months with data). The month shows its trophies and streaks, then a
 * calendar: a row per week, a flame on each day the app was opened (days in a row joined into
 * a band), and a trophy at the end of each week that reached its goal.
 */
function MonthView() {
  const { ctx } = useStore();
  const [own, setBack] = useState(0);
  const demo = useProgressImage();
  const back = demo ? demo.back ?? 0 : own;
  const months = useMemo(() => monthsOf(ctx), [ctx]);
  // Newest first.
  const step = Math.min(back, months.length - 1);
  const p = months.length ? months[step] : null;

  // In a demo the calendar can fill in (ProgressView.reveal), each number counting up with what it counts.
  const reveal = demo?.reveal;
  const card = useRef<HTMLDivElement>(null);
  const pace = revealPace(p?.weeks ?? []);
  useCalendarReveal(card, reveal, pace);
  const best = useCountIn(p?.bestStreak ?? 0, 0, reveal === "flames" ? "count" : undefined, { ms: pace.flames.span });
  const won = useCountIn(p?.trophies ?? 0, 0, reveal === "flames" ? "before" : reveal === "trophies" ? "count" : undefined, { ms: pace.trophies.span });

  if (!p) {
    return (
      <div className="pg-page">
        <PeriodHead unit="month" label="Month by month" />
        <p className="small muted">Nothing here yet. Check back after your first full week.</p>
        <RewardRules />
        <MetNote />
      </div>
    );
  }

  const ordered = [...p.weeks].sort((a, b) => a.start.getTime() - b.start.getTime());

  return (
    <div className="pg-page">
      <PeriodHead
        unit="month"
        label={p.label}
        sub={p.partial ? "So far" : undefined}
        earlier={step < months.length - 1 ? () => setBack(step + 1) : undefined}
        later={step > 0 ? () => setBack(step - 1) : undefined}
      />
      <div className="pg-cal-card" ref={card}>
        <div className="week-list-head">
          <b>{p.label}{p.partial && <span className="muted" style={{ fontWeight: 400 }}> · so far</span>}</b>
          <span className="small"><span className="num">{fmt(p.done)}</span><span className="muted"> MET-hours</span></span>
        </div>
        <div className="month-stats">
          <span><Trophy size={18} earned={p.trophies > 0} /><b className="num">{Math.round(won)}</b> {p.trophies === 1 ? "trophy" : "trophies"}</span>
          <span><Flame size={18} />Best streak <b className="num">{Math.round(best)}</b> {p.bestStreak === 1 ? "day" : "days"}</span>
          <span className="muted">{p.signInDays} days with the app · {p.activeDays} active</span>
        </div>
        <RewardCalendar weeks={ordered} month={{ year: p.year, month: p.month }} />
      </div>
      <RewardKey />
      <RewardRules />
      <MetNote />
    </div>
  );
}

/**
 * The months Month steps through, newest first: with the backend, added up there; otherwise
 * added up here from the past weeks.
 */
export function monthsOf(ctx: AgentContext): Period[] {
  const fromBackend = numbersFor(ctx.state);
  if (fromBackend) return periodsFromNumbers(ctx.past, fromBackend);
  return groupWeeks(ctx.past.map((w): WeekIn => ({ start: w.start, label: w.label, done: w.totals.done, goal: w.goal, active: w.totals.activeByDay, signIns: w.signIns, plan: w.plan, trophy: w.trophy })), weekStart(0));
}

/** How a demo's month calendar fills in: each flame, then each trophy, this long after the one before, all in `span`. */
interface RevealPace {
  flames: { step: number; span: number };
  trophies: { step: number; span: number };
}

/** The pace for a month's weeks: the flames together take about as long as a chart's line, the trophies a beat each. */
function revealPace(weeks: WeekIn[]): RevealPace {
  const flames = weeks.reduce((n, w) => n + w.signIns.filter(Boolean).length, 0);
  const trophies = weeks.filter((w) => w.trophy ?? trophyEarned(w.done, w.goal)).length;
  const flameStep = Math.min(60, MOTION.draw / Math.max(1, flames));
  const trophyStep = 350;
  return {
    flames: { step: flameStep, span: Math.max(1, flames) * flameStep },
    trophies: { step: trophyStep, span: Math.max(0, trophies - 1) * trophyStep + POP_MS },
  };
}

/** A trophy pops in: the app's own pop (styles.css, pop-in). */
const POP_MS = 460;
const POP_EASE = "cubic-bezier(.2,1.4,.4,1)";

/**
 * A demo's month calendar filling in (Kate, 2026-12-07): "flames", the flame of each day the app
 * was opened comes in one after another while the trophies wait; "trophies", the trophy at the end
 * of each week that reached its goal pops in, one after another. Nothing moves outside a demo or
 * with reduced motion.
 */
function useCalendarReveal(card: RefObject<HTMLElement | null>, reveal: ProgressImage["reveal"], pace: RevealPace) {
  useLayoutEffect(() => {
    const el = card.current;
    if (!reveal || !el || reducedMotion() || typeof el.animate !== "function") return;
    const running: Animation[] = [];
    const trophies = el.querySelectorAll<SVGElement>(".rcal-total .trophy");
    if (reveal === "flames") {
      el.querySelectorAll<SVGElement>(".rcal-day .flame").forEach((f, i) => {
        running.push(f.animate([{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: "none" }], { duration: 280, delay: MOTION.drawAfter + i * pace.flames.step, easing: "ease-out", fill: "backwards" }));
      });
      // The trophies wait for their own turn.
      trophies.forEach((t) => running.push(t.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 60_000, fill: "both" })));
    } else {
      trophies.forEach((t, i) => {
        running.push(t.animate([{ opacity: 0, transform: "scale(.4) rotate(-12deg)" }, { opacity: 1, transform: "none" }], { duration: POP_MS, delay: MOTION.drawAfter + i * pace.trophies.step, easing: POP_EASE, fill: "backwards" }));
      });
    }
    return () => running.forEach((a) => a.cancel());
    // The pace belongs to the month on show, which a reveal doesn't change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card, reveal]);
}

/** What a MET-hour is: at the end of every week and every month, always (Jarvis, 2026-12-09). */
function MetNote() {
  return (
    <p className="xs muted" style={{ marginTop: 14 }}>
      MET-hours = MET value × minutes ÷ 60, with MET values from the 2024 Adult Compendium of Physical Activities. 7.5 MET-hours equals 150 minutes at 3 MET or 75 minutes at 6 MET.
    </p>
  );
}

/** How streaks and trophies are earned: under Month only, after its calendar (Jarvis, 2026-12-09). */
function RewardRules() {
  return (
    <section className="section">
      <h2>How rewards work</h2>
      <ul className="legend" style={{ marginTop: 0 }} aria-label="How rewards work">
        <li><Flame size={30} /><div><b>Streak</b><span>Every day you open the app adds a day to your streak</span></div></li>
        <li><Trophy size={30} /><div><b>Trophy</b><span>Reach your weekly goal and that week's trophy is yours to keep</span></div></li>
      </ul>
      <p className="xs muted" style={{ marginTop: 12 }}>Trophies are yours to keep, and your best streak stays on record.</p>
    </section>
  );
}
