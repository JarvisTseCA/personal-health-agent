/**
 * Progress tab: one place to see how activity adds up.
 * VO2 max (the mission) stays on top. Under it, one page at a time:
 *   This week       total, streak and trophy, and how rewards work
 *   Day by day      the week's plan and workouts, and logging one Fitbit missed
 *   Last week       the recap with the goal offer
 *   Month by month  streaks and trophies on a calendar
 * It opens on This week every time.
 */
import { useMemo, useState } from "react";
import { TimeOptions } from "../components/TimeOptions";
import { WeekBars, WeekLegend } from "../components/WeekBar";
import { PlusIcon } from "../components/Icons";
import { Flame, RewardCalendar, RewardKey, Trophy } from "../components/Rewards";
import { Vo2Card } from "../components/Vo2Card";
import { OtherInput } from "../components/OtherInput";
import { getFamily, getVariant } from "../lib/activities";
import { parsePlanChanges } from "../lib/freeText";
import { RAISE_STEP } from "../lib/goal";
import { DAY_NAMES_LONG, fmt, fmtGoal } from "../lib/met";
import { SLOT_HINT, SLOT_LABEL, SLOT_MINUTES } from "../lib/plan";
import { useStore } from "../state/store";
import { groupWeeks, type WeekIn } from "../lib/periods";
import { numbersFor, periodsFromNumbers } from "../services/numbers";
import { weekStart } from "../services/context";
import { LogWorkoutSheet } from "./LogWorkoutSheet";
import { goalNote } from "../lib/goalNote";
import { sessionMeta } from "../lib/sessionMeta";

export type ProgressPageId = "week" | "days" | "last" | "months";

/** The pages, in the order of their buttons. */
export const PROGRESS_PAGES: { id: ProgressPageId; label: string }[] = [
  { id: "week", label: "This week" },
  { id: "days", label: "Day by day" },
  { id: "last", label: "Last week" },
  { id: "months", label: "Month by month" },
];

export function ProgressScreen() {
  const [page, setPage] = useState<ProgressPageId>("week");
  return (
    <>
      <div className="screen-head">
        <div>
          <h1>Progress</h1>
          <p className="sub">How your weekly training builds your VO2 max</p>
        </div>
      </div>
      <Vo2 />
      <div className="seg-toggle pg-tabs" role="group" aria-label="What to show">
        {PROGRESS_PAGES.map((p) => (
          <button key={p.id} aria-pressed={page === p.id} onClick={() => setPage(p.id)}>{p.label}</button>
        ))}
      </div>
      <ProgressPage page={page} />
    </>
  );
}

/** One page of Progress. */
export function ProgressPage({ page }: { page: ProgressPageId }) {
  return (
    <div className="pg-page">
      {page === "week" && <><ThisWeek /><RewardRules /></>}
      {page === "days" && <DayByDay />}
      {page === "last" && <LastWeek />}
      {page === "months" && <MonthByMonth />}
    </div>
  );
}

function Vo2() {
  const { ctx, state } = useStore();
  return <Vo2Card vo2={ctx.vo2} live={!!state.profile.fitbitLive} />;
}

/** A day in the list: a check if there was activity, otherwise a quiet circle. Never a mark for a miss. */
function DayMark({ active, future, off, today }: { active: boolean; future: boolean; off: boolean; today: boolean }) {
  const label = active ? "Active" : off ? "Day off" : future ? "Coming up" : today ? "Today" : "Rest";
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" role="img" aria-label={label} className="day-mark">
      {active ? (
        <>
          <circle cx="14" cy="14" r="12" fill="var(--good)" />
          <path d="M8.5 14.5l3.6 3.6 7.4-7.6" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <circle cx="14" cy="14" r="11" fill="none" stroke={today ? "var(--ink)" : "var(--line-strong)"} strokeWidth="1.5" strokeDasharray={today ? "3 3" : future ? "1 3" : undefined} />
          {off && <path d="M9.5 14h9" stroke="var(--ink-3)" strokeWidth="1.5" strokeLinecap="round" />}
        </>
      )}
    </svg>
  );
}

/** This week: total, streak and trophy. */
function ThisWeek() {
  const { state, ctx } = useStore();
  const t = state.todayIndex;
  const { streak } = ctx;

  const goalNote =
    ctx.steppingStone ? "A stepping stone back to the 7.5 guideline"
    : ctx.goal > 7.5 ? "Raised after strong weeks"
    : "The activity guideline: 150 min moderate or 75 vigorous";
  const reached = ctx.week.done + 1e-9 >= ctx.goal;

  return (
    <>
      <div className="pg-week-head">
        <h2>This week</h2>
        <p className="xs muted">{goalNote}</p>
      </div>

      <div className="hero-number">
        <span className="big num">{fmt(ctx.week.done)}</span>
        <span className="of">of {fmtGoal(ctx.goal)} MET-hours</span>
      </div>
      <div className="pg-bars">
        <WeekLegend />
        <WeekBars
          doneByDay={ctx.week.doneByDay} todayIndex={t} todayTarget={ctx.todayTarget} todayDone={ctx.todayDone}
          weekDone={ctx.week.done} goal={ctx.goal} todayOff={state.plan[t] === "off" && ctx.todayTarget === 0}
        />
      </div>

      <div className="pg-rewards">
        <div className={`pg-reward${reached ? " won" : ""}`}>
          <Trophy size={30} earned={reached} />
          <div>
            <b>{reached ? "This week's trophy is yours" : `${fmt(ctx.left)} MET-hours to this week's trophy`}</b>
            <span className="xs muted">{reached ? `${ctx.trophies} ${ctx.trophies === 1 ? "trophy" : "trophies"} so far` : `${Math.round((ctx.week.done / ctx.goal) * 100)}% done · ${ctx.trophies} ${ctx.trophies === 1 ? "trophy" : "trophies"} so far`}</span>
          </div>
        </div>
        <div className="pg-reward">
          <Flame size={30} />
          <div>
            <b><span className="num">{streak.current}</span> {streak.current === 1 ? "day" : "days"} in a row</b>
            <span className="xs muted">Opening the app counts · best run {streak.best} days</span>
          </div>
        </div>
      </div>

      {ctx.unplanned > 0.05 && (
        <p className="note" style={{ marginTop: 16 }}>
          {fmt(ctx.unplanned)} MET-hours don't fit in the time your plan has left this week. Add time or a day to fit them in; the weekly goal stays the same.
        </p>
      )}
    </>
  );
}

/** Day by day: the week's plan and workouts (what used to be the Week tab), and logging a workout Fitbit missed. */
function DayByDay() {
  const { state, ctx, dispatch } = useStore();
  const [editing, setEditing] = useState(false);
  const [log, setLog] = useState(false);
  const t = state.todayIndex;
  const [hint, setHint] = useState<string | null>(null);

  const typedPlan = (text: string) => {
    const changes = parsePlanChanges(text);
    const days = Object.keys(changes).map(Number).filter((d) => d >= t);
    if (!days.length) {
      dispatch({ type: "addNote", text, where: "Progress: plan" });
      setHint('Noted. To change a day, try something like "Thursday off, Saturday 45 min".');
      return;
    }
    for (const d of days) dispatch({ type: "setSlot", day: d, slot: changes[d] });
    setHint(`Updated ${days.map((d) => `${DAY_NAMES_LONG[d]} to ${SLOT_LABEL[changes[d]]}`).join(", ")}. The rest of the goal is re-split.`);
  };

  return (
    <>
      <section className="section">
        <div className="section-head">
          <h2>Day by day</h2>
          <button className={`btn small-btn ${editing ? "btn-primary" : "btn-quiet"}`} aria-pressed={editing} onClick={() => setEditing((e) => !e)}>
            {editing ? "Done" : "Update my goals"}
          </button>
        </div>
        {editing && (
          <p className="small muted plan-help">
            Mark days you can't exercise as Off, and pick how much time you have on the others (0 min means desk moves only). What's left of the goal is split over the days by their time, so changing a day re-plans the rest. Each day's time goes on your calendar as an exercise block; if you change a block there, the plan follows it.
          </p>
        )}
        <ul className="days">
          {state.plan.map((slot, i) => {
            const here = ctx.week.sessions.filter((s) => s.dayIndex === i);
            const past = i < t;
            const cls = i === t ? "today" : past ? "past" : "";
            return (
              <li key={i} className={`day ${cls}`}>
                <div className="day-coin">
                  <DayMark active={here.length > 0} future={i > t} today={i === t} off={slot === "off"} />
                </div>
                <div className="day-body">
                  <div className="day-top">
                    <span className="day-name">{i === t ? "Today" : DAY_NAMES_LONG[i]}</span>
                    {!editing && (
                      <span className="day-target small">
                        {slot === "off" ? <span className="muted">Off</span> : SLOT_MINUTES[slot] === 0 && ctx.targets[i] === 0 && ctx.week.doneByDay[i] === 0 ? <span className="muted">Desk moves</span> : <><span className="num">{fmt(ctx.week.doneByDay[i])}</span><span className="muted"> of {fmt(ctx.targets[i])}</span></>}
                      </span>
                    )}
                  </div>
                  {editing && !past ? (
                    <div className="slot-pick">
                      <TimeOptions variant="slot" label={`${DAY_NAMES_LONG[i]} time`} value={slot} onPick={(s) => dispatch({ type: "setSlot", day: i, slot: s })} />
                      <span className="xs muted">
                        {slot === "off" ? "Day off: no target" : SLOT_MINUTES[slot] === 0 ? "Desk moves only: no target" : ctx.left <= 0 ? "Goal met" : `Target: ${fmt(ctx.targets[i])} MET-hours`}
                      </span>
                    </div>
                  ) : (
                    !editing && slot !== "off" && i >= t && here.length === 0 && (
                      <span className="xs muted">{state.planSource[i] === "calendar" ? `${SLOT_MINUTES[slot]} min, changed on your calendar` : SLOT_HINT[slot]}</span>
                    )
                  )}
                  {here.map((s) => {
                    const { family, variant } = getVariant(s.variantId);
                    return (
                      <div className="item" key={s.id}>
                        <span className="dot" style={{ background: family.color }} />
                        <div className="what">
                          <b>{s.customName ?? family.name}</b> {s.durationMin} min
                          <div className="meta">{sessionMeta(s, variant.label, variant.met)}</div>
                        </div>
                        <span className="credit">{s.credit > 0 ? `+${fmt(s.credit)}` : "light"}</span>
                      </div>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
        {editing && <OtherInput placeholder="Other: e.g. Thu off, Sat 45 min" onSubmit={typedPlan} hint={hint} />}
      </section>

      <button className="btn btn-quiet btn-block" style={{ marginTop: 8 }} onClick={() => setLog(true)}><PlusIcon />Log a workout Fitbit missed</button>
      <p className="xs muted" style={{ marginTop: 14 }}>
        MET-hours = MET value × minutes ÷ 60, with MET values from the 2024 Adult Compendium of Physical Activities. 7.5 MET-hours equals 150 minutes at 3 MET or 75 minutes at 6 MET.
      </p>
      {log && <LogWorkoutSheet onClose={() => setLog(false)} />}
    </>
  );
}

/** Last week's recap (what used to be the weekly recap sheet), with the goal offer. */
function LastWeek() {
  const { state, ctx, dispatch } = useStore();
  const last = ctx.past.at(-1);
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

  if (!last) {
    return (
      <section className="section">
        <h2>Last week</h2>
        <p className="small muted">Your first recap arrives on Sunday, after your first full week.</p>
      </section>
    );
  }

  const minutesBy = new Map<string, number>();
  for (const s of last.totals.sessions) minutesBy.set(s.familyId, (minutesBy.get(s.familyId) ?? 0) + s.durationMin);
  const top = [...minutesBy.entries()].sort((a, b) => b[1] - a[1])[0];
  const activeDays = last.totals.activeByDay.filter(Boolean).length;
  const praise = last.trophy
    ? `Trophy week: ${Math.round((last.totals.done / last.goal) * 100)}% of your goal.`
    : activeDays >= 5
      ? `You moved on ${activeDays} days. That consistency is what builds the habit.`
      : "Every one of those MET-hours counted.";

  return (
    <section className="section">
      <h2>Last week</h2>
      <div className={`pg-card${last.trophy ? " is-gold" : ""}`}>
        <div className="pg-card-head">
          <b>Week of {last.label}</b>
          <span className="small"><span className="num" style={{ fontWeight: 700 }}>{fmt(last.totals.done)}</span><span className="muted"> of {fmtGoal(last.goal)}</span></span>
        </div>
        <div className="pg-lastweek">
          {last.trophy && <Trophy size={40} title="Trophy" />}
          <ol className="active-dots" aria-label={`Active on ${activeDays} days`}>
            {last.totals.activeByDay.map((a, i) => <li key={i} className={a ? "on" : ""}><span />{DAY_NAMES_LONG[i].slice(0, 2)}</li>)}
          </ol>
        </div>
        <p className="small" style={{ marginTop: 10 }}>{praise}</p>
        {top && <p className="xs muted" style={{ marginTop: 2 }}>Most time on {getFamily(top[0]).noun}: {top[1]} min.</p>}
      </div>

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
    </section>
  );
}

const MONTH_NAMES = Array.from({ length: 12 }, (_, m) => new Date(2000, m, 1).toLocaleDateString(undefined, { month: "long" }));

/**
 * Past weeks one month at a time, picked with a Year and a Month dropdown
 * (only months with data are listed). It opens on the latest month. The
 * month shows its trophies and streaks, then a calendar: a row per week, a
 * flame on each day the app was opened (days in a row joined into a band),
 * and a trophy at the end of each week that reached its goal.
 */
function MonthByMonth() {
  const { ctx } = useStore();
  const [pick, setPick] = useState<string | null>(null);
  const months = useMemo(
    () => {
      // With the backend, the months come added up already; otherwise they are added up here.
      const fromBackend = numbersFor(ctx.state);
      if (fromBackend) return periodsFromNumbers(ctx.past, fromBackend);
      return groupWeeks(ctx.past.map((w): WeekIn => ({ start: w.start, label: w.label, done: w.totals.done, goal: w.goal, active: w.totals.activeByDay, signIns: w.signIns, plan: w.plan, trophy: w.trophy })), weekStart(0));
    },
    [ctx.past, ctx.state],
  );
  if (!months.length) {
    return (
      <section className="section">
        <h2>Month by month</h2>
        <p className="small muted">Nothing here yet. Check back after your first full week.</p>
      </section>
    );
  }

  const p = months.find((m) => m.key === pick) ?? months[0];
  const years = [...new Set(months.map((m) => m.year))];
  const inYear = months.filter((m) => m.year === p.year).sort((a, b) => a.month - b.month);
  const ordered = [...p.weeks].sort((a, b) => a.start.getTime() - b.start.getTime());

  return (
    <section className="section">
      <h2>Month by month</h2>
      <div className="pg-month-pick">
        <label>
          <span className="cl-label">Year</span>
          <select className="cl-select" value={p.year} onChange={(e) => setPick(months.find((m) => m.year === Number(e.target.value))!.key)}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <label>
          <span className="cl-label">Month</span>
          <select className="cl-select" value={p.key} onChange={(e) => setPick(e.target.value)}>
            {inYear.map((m) => <option key={m.key} value={m.key}>{MONTH_NAMES[m.month]}{m.partial ? " (so far)" : ""}</option>)}
          </select>
        </label>
      </div>
      <div className="pg-cal-card">
        <div className="week-list-head">
          <b>{p.label}{p.partial && <span className="muted" style={{ fontWeight: 400 }}> · so far</span>}</b>
          <span className="small"><span className="num">{fmt(p.done)}</span><span className="muted"> MET-hours</span></span>
        </div>
        <div className="month-stats">
          <span><Trophy size={18} earned={p.trophies > 0} /><b className="num">{p.trophies}</b> {p.trophies === 1 ? "trophy" : "trophies"}</span>
          <span><Flame size={18} />Best streak <b className="num">{p.bestStreak}</b> {p.bestStreak === 1 ? "day" : "days"}</span>
          <span className="muted">{p.signInDays} days with the app · {p.activeDays} active</span>
        </div>
        <RewardCalendar weeks={ordered} month={{ year: p.year, month: p.month }} />
      </div>
      <RewardKey />
    </section>
  );
}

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
