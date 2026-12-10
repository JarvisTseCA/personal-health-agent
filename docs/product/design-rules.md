# Design rules

The app is built from the team's design brief and the *PHA App Workflow* doc, including the decisions the
team made on its open questions. The one-line goal behind every feature: **take away decision fatigue by
telling the user what exercise to do.** It's for people with little time, or who don't want to think about
what to do, and once they start moving it encourages them to keep going.

The Workflow section shows how the features fit together. Each section after it gives the
instruction, then how the app follows it. What the user sees on each page is in
[A tour of the app](app-tour.md).

## Workflow

The app runs on three loops: onboarding once, planning every week, and a check-in every day.

```mermaid
flowchart TD
    A["Onboarding (once)<br/>name, Fitbit, disclaimer,<br/>likes"] --> B["Weekly planning<br/>(the week's first visit)<br/>goal, time for each day"]
    B --> C["1. Check in<br/>time, place, energy"]
    C --> D["2. Suggest<br/>1 pick"]
    D --> E{Let's start?}
    E -- "Give me another option" --> D
    E -- "Remind me later" --> F["Ask when,<br/>remind then"]
    F -- "reminder" --> D
    Q["3. Ask a question<br/>e.g. What's a MET?"] -. "any time" .-> D
    E -- yes --> G["4. Work out<br/>Fitbit sync, confirm if unsure"]
    G --> H["Credit and trophy<br/>MET-hours toward the week"]
    H -- "next day" --> C
    H -- "end of week" --> R["Weekly review<br/>recap, goal offer"]
    R --> B
```

1. **Onboarding (once).** The user gives a name, connects Fitbit, agrees to a disclaimer and can mark
   the categories they like or dislike. The rest of what they like is learned afterwards, from their
   feedback on suggestions.
2. **Weekly planning (the first visit of each week).** In Today's conversation the user sets the weekly
   goal and how much free time they have on each day (or marks it off), and the app takes those numbers
   as true. The weekly goal is split over the days by how much time
   each one has. Each day's time goes on the user's own calendar as an exercise block, next to their other
   events (the calendar is simulated in the demo). If the user edits a block there, that day's time follows it. Empty calendar space never counts as
   free time. The plan can change mid-week, and what's left is re-split.
3. **The daily loop.**
   1. *Check in:* the coach confirms today's time and its source (weekly plan or calendar) and asks if they
      want more or less, then where they'll exercise and how they feel.
   2. *Suggest:* the coach gives one pick with three buttons: *Let's start*, *Remind me later* or *Give me
      another option*. A reason for turning it down can be typed, and the coach saves it.
   3. *Ask:* at any point the user can tap or type a question, such as *What's a MET?*
   4. *Work out:* Fitbit syncs the workout and the user confirms it if the app isn't sure. It's converted to
      MET-hours, progress updates, and if the user got partway to today's target the coach nudges them to keep
      going. The rest of the week's targets adjust.
4. **Weekly review (end of week).** Last week on Progress (one step back in *Week*) shows last week's total and trophy,
   then offers to raise, lower or keep the goal. The next week is set up in Today's conversation, at
   that week's first visit.

Outside these loops, after a visit, the user tells the agent in Chat what their clinician said, and the agent
uses it as context from then on. Goals stay the user's to set.

## Onboarding

**Instruction:** Get the user to their first suggestion quickly. Ask only what can't be learned later.

- A welcome page, then four pages: *What should I call you?*, *Connect your Fitbit*, *Before you start*
  (the disclaimer) and *Tell us what you love doing*. Each of the four has *Back* at the top, and the
  name, Fitbit and the likes can be skipped.
- The disclaimer has to be agreed to: *Disagree and exit* leads to a page that says the app can't be
  used without agreeing, with a way back.
- *Tell us what you love doing* shows the activity table's categories: tap once to like (thumbs-up),
  twice to dislike (thumbs-down), a third time to clear. It can be changed later on Settings.
- Nothing is asked about health conditions, equipment or access, and there is no observing week. A new
  user starts with *Health condition* off; the switch and the equipment are in Preferences. Every
  activity outside a disliked category can be suggested from day one.
- Preferences are learned from feedback: an accepted suggestion joins the user's likes and ranks higher
  afterwards, while *Not in the mood* and *Can't access it* steer away from an activity. If the user
  can't do something, typing so when turning a pick down ("can't, my bike is broken") rules it out from
  then on.
- The first week is set up in Today's first conversation, right after onboarding: the weekly goal
  (*7.5, the guideline*, *5 to start*, *10*, or a typed number), then the time for each day. Every day
  starts at 10 min; the user changes the days that differ (*Off*, 0, 5, 10, 30 or 45+ min).

Code: `src/screens/Onboarding.tsx`, `src/state/today.ts`

## Weekly planning and daily targets

**Instruction:** Split the weekly goal across the days the user can exercise. Let them mark days they can't
exercise at all, and let them change the plan mid-week, with the remaining goal split over the remaining days.

- The week is set up at its first visit, whatever day that is, in Today's conversation: the goal
  first, then the days.
- Each day is *Off* or 0, 5, 10, 30 or 45+ min, the same list as Today's time question. *0 min* means desk
  moves only, so it has no target but isn't a day off.
- The weekly goal never drops because of off days; their share moves to the other days, weighted by minutes.
- A day's target stays within its planned time: at most its minutes at 6 MET (5 min → 0.5, 10 min → 1.0,
  30 min → 3.0 MET-hours; 45+ min has no limit). What a day can't hold goes to the days with room. What no day
  can hold doesn't fit in the plan: Progress says how many MET-hours don't fit and suggests adding time
  or a day.
- *Update my goals* works at any point; so does tapping *Off* at Today's time question. Every change, and every Fitbit sync, re-splits what's left.
- Today's target is fixed at the start of the day, so it doesn't move during a workout.
- **Calendar blocks.** Each day's time is an exercise block on the user's calendar (one calendar, so they see
  exercise next to everything else). `planSource` records whether a day's time came from the weekly plan or
  from the user editing its block on the calendar; the check-in names that source. The calendar is
  simulated in the demo: the left side's flow *The calendar block changed* shortens today's block to the next
  shorter time.
- Free time only comes from what the user said or from their edited blocks, never from gaps in the calendar.

Code: `src/lib/plan.ts` (`DaySource`, `shorterSlot`, `applyCalendarEdit`), `src/screens/ProgressScreen.tsx`

## Daily check-in

**Instruction:** Ask for the user's preferences and availability each day.

- The time isn't asked from scratch. The coach confirms the time the user already gave and names its source:
  "Your plan has 30 min for today. Keep as is, or try something different?" *Keep 30 min* keeps it. *Pick a different time* opens the time list (*Off*, or 0, 5, 10, 30 or 45+ min); a different pick
  replaces today's time and its calendar block, and the coach says the new target. Typed minutes ("25 min")
  count for today's suggestion only.
- Then two quick questions, each answered with one tap: where they'll exercise (indoors, private; indoors, with others, which includes the gym; or outside),
  and how they feel (*Up for a challenge* or *Normal*).
- There's no "what are you in the mood for?" question: the coach picks, to avoid decision fatigue.
- Feeling tired isn't a button, to nudge toward moving, but typing it works and the pick gets easier.
- *Up for a challenge* aims for 1.5× today's target, through a harder pace rather than a longer session;
  *Normal* aims for today's target.
- Answering *0 min* skips the rest and offers desk moves.

Code: `src/state/today.ts`, `src/screens/TodayScreen.tsx`

## Exercise suggestions

**Instruction:** Suggest an exercise for the day that fits the user's preferences, what they can access, their
time and their goal. Avoid repetition. Use their past feedback. If they have no time, suggest something they
can do at their desk.

- One pick on screen. The ranker keeps four backups (each of a kind not yet in the set where possible) for
  *Give me another option*, which shows them in turn. On the fifth option the button reads *None of these
  work*; pressing it makes the agent ask for the user's own exercise, which is matched to the activity table.
- *Remind me later* asks when (in 30 min, in 1 hour, this evening, or a typed time) and brings the same pick
  back then.
- The in-app ranker considers every activity the user can access and has time for, that isn't in a
  disliked category, that their health settings allow, and whose equipment is where they'll exercise
  today when the user has said (indoors, indoor activities only). It then scores them on liked
  categories and what they've accepted before, fit to today's target, how recently each was done, past
  declines and today's energy. Liked activities rank higher but don't limit the options, so new ones
  get tried.
- With the backend, the options come from the activity table and Jev ranks them
  ([Today](../architecture/today.md#a-pick-with-the-backend)). The same rules decide what is left out,
  except equipment: Jev is told what equipment is there, and the table is not filtered by it.
- Each card says why it was picked ("Your favorite", "Not done in the last few days").
- Strength and interval picks come with a circuit built from the equipment on hand, and *Show me how*
  shares a short how-to video for each move (`src/lib/moves.ts`).
- With 0 minutes, it offers desk moves with a resistance band.

Code: `src/lib/suggest.ts`

## Declining a suggestion

**Instruction:** The user can turn a suggestion down and say why. The coach remembers the reason and uses it
for later suggestions.

- There's no *Not today* button on the pick: typing a reason in the Other box ("my knee hurts", "no time")
  starts it. *Change of plans* on an accepted workout offers the reasons as bubbles: no time, too tired,
  not in the mood, did this recently, can't access it, weather, something hurts.
- *Can't access it* on a pick from the activity table leaves out, at that place, every activity whose
  description starts with the same word: on swimming laps, every "Swimming, …" row (water walking and water
  aerobics stay).
- Each reason changes the next pick right away (shorter, lighter, indoors, a different type) and is saved.
  Preferences shows what the coach remembers, and the user can delete any of it.
- *Something hurts* always takes the safety path: gentle options only, vigorous suggestions off, and a
  prompt to check with a clinician.

Code: `src/state/today.ts`, `src/screens/PreferencesSheet.tsx`

## Clarification questions

**Instruction:** The user can ask questions (for example, "What is MET?") at any point.

- On Today, questions are typed in the box under the pick, after *Let's start* or at the end of the day;
  the coach answers anything it doesn't read as an answer to the current step. Today has no one-tap question
  chips: only *Show me how* is under the pick, when there's a how-to video.
- Chat opens with four starter chips (*What's VO2 max?*, *What's a MET?*, …).
- Answers come from a fixed glossary, the ranker's real reasons and the calculator's real numbers, never
  numbers the coach makes up.
- The Chat tab takes questions in the user's own words.

Code: `src/services/answers.ts`, `src/services/mockResponses.ts`

## Workout detection

**Instruction:** Use Fitbit data to infer what the user did, and ask them to confirm.

- A workout that matches the accepted plan is logged automatically.
- Otherwise the coach asks: "Looks like 32 min of cycling at 6:10 pm. Right?"
- Until it's confirmed, a workout counts conservatively, at the bottom of the effort band Fitbit measured
  (3.0 or 6.0 MET).

Code: `src/state/today.ts`, `src/data/mockFitbit.ts`

## Keeping going and doing more

**Instruction:** Once a user starts, encourage them to keep going. If they want to do more today, suggest a
bigger session and ask less of another day.

- When a workout gets at least halfway to today's target, the coach sends one nudge: "8 more minutes
  finishes it."
- *Up for a challenge* at check-in offers a harder session (aiming for 1.5× today's target), and the rest of
  the week's targets drop to match. The extra comes from intensity, not time: the session stays at its usual
  length and the pace goes up.

Code: `src/state/today.ts`

## Streaks and trophies

**Instruction:** A streak for signing in, and a reward for finishing each weekly goal. Only reward users;
never penalize them.

- **Streak (flame):** days in a row the user opened the app. Today counts as soon as the app is open.
- A missed day quietly starts a new run. The app doesn't say the streak was lost, ask why, or show a
  warning. The best run stays on Progress so it still counts for something.
- **Trophy:** one for each week the weekly goal is reached, kept for good. Reaching it brings the trophy
  moment on Today.
- The Today card shows the streak and what's left to the trophy; Progress shows both, and its *Month* view
  shows past streaks as flame bands and past trophies at the end of each week.

Code: `src/lib/rewards.ts`, `src/components/Rewards.tsx`, `src/screens/ProgressScreen.tsx`

## Goal setting and adjustment

**Instruction:** The default weekly goal is 7.5 MET-hours. Adjust it up or down based on the user's past
weeks.

- 7.5 MET-hours equals the activity guideline: 150 min at 3 MET or 75 min at 6 MET.
- **Raise:** take the lower of the last 2 weeks and round it down to a multiple of 2.5. If that's above the
  current goal, offer it.
- **Lower:** if the user is under half the goal 3 weeks in a row, offer half the goal.
- The same rules apply at every goal level, including below 7.5. A goal below 7.5 is labeled a stepping stone.
- Last week on Progress (one step back in *Week*) makes the offer and the user accepts, keeps or types their own goal.
  The user always makes the final call: nothing changes until they tap, and clinician feedback never
  changes the goal.

Code: `src/lib/goal.ts`, `src/screens/ProgressScreen.tsx`

## Clinician feedback

**Instruction:** Clinicians give feedback, which the agent uses as context for its suggestions. No
hand-over for now: the user enters the clinician's feedback through Chat.

- Clinician feedback is typed in Chat, either as *Add feedback from my clinician* (the agent then asks
  what was said) or directly as "My doctor said…". It is saved as a list of notes and sent to the agent
  as `clinician_notes`.
- Feedback only makes picks more cautious (moderate only) or favors strength; it never changes the goal.
- Notes are listed in Preferences and can be removed, which undoes their effect.

Code: `src/services/clinicianChat.ts`, `src/lib/clinicianNotes.ts`

## Tap first, type anytime

**Instruction:** Show option bubbles so users rarely have to type, but always let them type their own answer.

- Every question offers bubbles or buttons, with an *Other* text box below them.
- Typed answers become the same choices the bubbles make ("25 min", "Thursday off, Saturday long", "my knee
  hurts").
- Anything the app can't place is saved as a note the coach remembers. An activity that isn't in the list
  keeps the user's name for it.
- Tapping any answer the user sent shows when it was sent and a pencil, as in Claude's chat. On Today, the
  pencil goes back to that question, with the options and the old answer in the Other box; *Cancel* undoes
  it. On Chat, the message turns into an edit box with *Cancel* and *Save*, and Save resends it.

Code: `src/lib/freeText.ts`, `src/components/OtherInput.tsx`, `src/components/UserMessage.tsx`

## Two agents and guardrails

**Instruction:** Use two agents in the back end to check each other's work, while the user talks to only one.
Add a guardrail to check calculation outputs. Describe each agent's task in natural language.

- The user talks to one agent. A model only ever chooses among options that code has already checked,
  and all numbers come from plain code (the calculator), never from a language model.
- The verifier's checks are code: the MET source, the arithmetic, the time fit, preferences and
  disliked categories, repetition, the health flag or clinician advice to keep it moderate, equipment
  where the user is, and session length. The tests run them on the app's own picks. No second agent
  runs.
- In Chat with the backend, every message passes two checks before a model writes the reply
  ([Chat](../architecture/chat.md)).
- The agent's brief says it's a machine learning model that can make mistakes, and that it must never point
  out a missed day or a broken streak.
- Each agent's task is written as a short plain-English brief that anyone on the team can edit.

Code: `src/lib/verify.ts`, `src/services/prompts.ts`, `backend/chat_content/chat_brief.txt`

## How the numbers work

- **MET-hours = MET × minutes ÷ 60**, with MET values from the [2024 Adult Compendium of Physical Activities](https://pacompendium.com/adult-compendium/) (`src/lib/activities.ts`).
- **Weekly goal: 7.5 MET-hours** = 150 min at 3 MET = 75 min at 6 MET. Only activity ≥ 3 MET counts by default (`LIGHT_COUNTS_TOWARD_GOAL` in `src/lib/met.ts`). Unconfirmed Fitbit bouts count at 3.0 or 6.0 MET, the bottom of their band.
- **Daily targets** (`src/lib/plan.ts`): what's left, split over the remaining available days by their time. Off days never lower the weekly goal. Today's target is fixed at the start of the day.
- **Rewards** (`src/lib/rewards.ts`): the streak is days in a row the app was opened, ending today; a trophy is earned when a week's MET-hours reach its goal.
- **VO2 max** (`src/services/context.ts`): Fitbit's monthly estimate in mL/kg/min. Peak METs = VO2 max ÷ 3.5.
- **Goal rules** (`src/lib/goal.ts`): raise to the lower of the last 2 weeks rounded down to a multiple of 2.5 (if higher); after 3 weeks under 50%, offer half. Only the user changes the goal. `WEEKLY_UPPER_LIMIT` is `null`, so a raise has no upper limit.
- **Suggestions without the backend** (`src/lib/suggest.ts`): filter (not in a disliked category, accessible, fits time, safe, equipment where the user is) → score (preference, goal fit, variety, past declines, energy) → one lead and four backups, each of a different type where possible. The tests hold these picks to the checks in `src/lib/verify.ts`. With the backend, picks come from the activity table ([Today](../architecture/today.md)).
- **With the backend** the same rules are worked out by the backend (`backend/app/calculator.py`, `progress.py`). The two calculators are held to the same examples in `shared_examples/` ([Memory and the numbers](../architecture/memory.md#the-numbers)).
