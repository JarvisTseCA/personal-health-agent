# Today: suggestions and typed answers

How Today's pick is made, how a typed answer is read, and what the ring and a day off do. What the
user sees is in [A tour of the app](../product/app-tour.md#today), and the rules behind it are in
[Design rules](../product/design-rules.md).

## Where a pick comes from

| The app runs | The pick comes from |
|---|---|
| With the backend | The activity table, through `POST /api/suggest/memory` |
| Without the backend | The in-app ranker, from the app's own 15 activities (`src/lib/suggest.ts`, `src/lib/activities.ts`) |

*Suggestions from* in the demo controls says which of the two it is.

Jev only answers multiple-choice questions, with a probability for each option; it doesn't write
text. The card's wording comes from code. Jev API reference: https://docs.typesafe.ai/api/system-one.md

## A pick with the backend

```
today's check-in ──► read the rest ──► filter the ──► Call 1: which ──► Call 2: which activity? ──► Call 3: how long? ──► one pick
(from the frontend)   from Memory       table (code)    heading?          1 question per heading      1 question per        and up to
                                                        1 question        (up to five headings)       picked activity       4 backups
```

1. **The frontend sends only today's check-in:** minutes, place, energy, mood, whether the user wants
   more today, the date and who the user is. A request that carries a goal or numbers of its own is
   refused, so the app's numbers can never get mixed in with the backend's.
2. **The backend reads the rest from Memory** (`memory_suggest.py`) and stores the check-in there:
   👍 and 👎 categories, no vigorous exercise and the equipment at this place; this week's goal and
   plan, from which the calculator works out today's target and what is still needed; the workouts
   done this week and last; the suggestions accepted at this place ("picked before"); and the
   declined ones. Without a goal and a plan in Memory the route answers 422.
3. **Filter.** `candidates()` in `activities.py` keeps the rows marked `exercise_rec` that can be done
   where the user is, need no partner and are 3 MET or more (light activity doesn't count toward the
   goal). Places: *indoors, private* reads `at_home`; *indoors, with others* reads `loc_gym` or
   `at_home`; *outside* reads `loc_outside`. Likes never filter. A 👎 category is left out, and so is
   what a decline rules out (the table below). *Health condition*, or a decline that asks for
   something lighter, caps the MET value.
4. **Call 1, which heading.** One Choice question whose options are the headings (the table's
   categories) that have a candidate today. A 👍 category says "A category they like." and a heading
   picked before says "Picked before (#n).", so Jev ranks them higher. Skipped when there is only one
   heading.
5. **Call 2, which activity.** One question per heading for up to five top-ranked headings. The options are
   that heading's candidates, named by their code; one picked before says "Picked before.".
6. **One pick and up to four backups.** `suggest.py` takes one activity per category first.
   It prefers different activities over two speeds of the same one ("Running, 6 mph" and
   "Running, 7 mph"). Fewer eligible activities mean fewer backups.
   In a week that has been mostly one category (3 or more workouts, 3 in 4 of them), the best
   pick of another category leads. About one check-in in five, the second option is a category the
   user hasn't rated, picked or done.
7. **Call 3, how long.** One question for each picked activity, so each gets its own minutes. The
   question names the activity's MET value, since how long it takes to cover today's target depends
   on it. *Up for a challenge* asks for about 1.5× today's target.
8. **The backend adds the numbers.** Each pick comes back with its MET-hours from the backend's
   calculator, and today's numbers come back with the suggestion. The frontend shows them as sent.

Why the heading comes first: one user can have hundreds of candidates, more than a question takes
(255 options). And if every row were one option, a heading with many rows would outweigh a heading
with few on numbers alone.

**What a decline rules out** (`memory_suggest.py`; the in-app ranker has its own version,
`afterDecline` in `src/lib/suggest.ts`):

| Decline | Made | Rules out |
|---|---|---|
| Weather | today | everything outdoors (`indoor_only`) |
| Too tired | today | everything that isn't lighter than the pick turned down (`below_met`) |
| Something hurts | today | everything at 3.5 MET or more |
| Did this recently | today | that activity and its whole category (`exclude_headings`) |
| Not in the mood, Other | today | that activity (`exclude_codes`) |
| Can't access it | at this place or with no place saved, on any day | that activity and every row whose description starts with the same word (`no_access_codes`, `main_word`: "Swimming laps, …" → every "Swimming, …" row, but not "Water walking"), until the decline is deleted |

"No time" changes nothing here: the app shortens the minutes in the check-in itself.

**Each pick comes back with** `activity_code`, `major_heading`, `activity_description`, `label` (the
description up to its effort level, for example "Bicycling, stationary, 60 watts", for the card),
`met_value`, `duration_min`, `places`, `heading_probability` and `met_hours`, so the app can show it
without its own copy of the table.

**Equipment is not filtered.** The table says whether an activity needs equipment, not which. Jev
sees the user's equipment list in `state`.

### In the frontend

- While the backend decides, the card says "Finding one for you…". If no pick comes back (the
  backend can't be reached, errors, finds nothing that fits, or takes more than 10 seconds,
  `TABLE_WAIT_MS` in `src/state/suggestSource.ts`), the card says "No suggestion came back" and
  offers *Try again*. The in-app ranker's pick is not shown in its place.
- A check-in with 0 minutes doesn't ask the backend: the app offers its own desk moves.
- Each row the backend returns becomes a one-variant activity with the id `table-<code>`
  (`src/lib/tableActivities.ts`), registered so `getFamily` / `getVariant` find it. The rows are
  saved with the app's state (`tableActivities`), so a reload keeps today's pick and past sessions.
- *Show me how* appears only when the app's own list has an activity with the same Compendium code.

### Looking at what Jev was asked

Every suggestion's prompts, Jev's answers and the result are logged together in SQLite
(`suggestion_log`). `GET /api/suggestions/log?limit=20` returns the recent ones, or:

```bash
sqlite3 backend/data/pha.db "select id, source, error from suggestion_log order by id desc limit 5"
```

The prompts are built in `backend/app/prompt.py`: edit that file to tune them.

## The activity table

`activity_tables/2024_compendium_exercise_recommendations.csv` lists the 2024 Adult Compendium's
activities, each marked with where it can be done, whether it needs equipment or a partner, and
whether it is an exercise to recommend (`exercise_rec`). Each time the backend starts, it copies the
CSV into the `activities` table in SQLite. So the CSV is the only place to edit: change it and
restart the backend. A mistake in the CSV (a MET value that isn't a number, a code used twice) stops
the backend from starting and names the line.

Suggestions are told apart only by the Compendium's own columns: one option per category
(`major_heading`) first, and never the same activity twice, judged by the words of
`activity_description` without its speed, power or effort (`activities.activity_words`: "Running, 6
mph" and "Running, 7 mph" are both "running"). `activity_tables/update_table.py` holds the hand
fixes to rows (by code, each with its reason); run it after editing the CSV.

`activity_code`, the 5-digit Compendium code, is the id. The frontend's own list stores the same
code for each of its activities (`code`), so both sides can point at the same activity.
`GET /api/activities` returns the table itself.

## A pick without the backend

The in-app ranker (`src/lib/suggest.ts`) works on the app's own list of 15 activities and suggests
13 of them: *Other activity* is for a workout the list doesn't have, and *Desk moves* are offered
only on a day with 0 minutes. It drops what the user
can't do today (a 👎 category, an activity marked as not accessible or ruled out today, anything at
6 MET or more with *Health condition* on, equipment that isn't where the user is, anything under
3 MET). It [scores the remaining options](../product/design-rules.md#exercise-suggestions)
and returns one pick and up to four backups when a match exists.

## The two older routes

The backend has two earlier suggestion routes. The app calls one of them only when the
backend answers but Memory could not be opened.

- **`POST /api/suggest`.** The frontend sends its own filtered activities as the options, together
  with the check-in. Jev answers two calls, which activity and how long, and the result is a pick
  and up to two backups. The frontend adds the MET-hours with its own calculator.
- **`POST /api/suggest/table`.** The frontend sends the check-in and what the user likes and has
  ruled out (`buildTableRequest` in `src/services/backend.ts`). The backend follows the same
  selection steps as the Memory route, returning one pick and up to four backups.
  The app uses it in place of `/api/suggest` when it is built with
  `VITE_SUGGEST_SOURCE=table`.

With either of them, the in-app ranker's pick is shown when the backend fails.

## A typed answer on Today

ChatGPT answers in the Chat tab only. On Today, Jev reads what the user types and code writes every
sentence from a fixed format, so nothing on Today is written by a model.

| Job | How | Why it can be trusted |
|---|---|---|
| Read a typed answer | The "Other" box sends the text and the question on screen to `POST /api/today/read`. Jev gets one request: what kind of message it is (an answer, or which kind of question), the two safety questions from the Chat tab (urgent, medical advice), and the step's own questions, each with the buttons' options plus "not said": minutes, place, energy, a decline reason, the week's goal, each day of the plan | Every value is one of the options. A field is kept only when Jev's favourite option is at least 0.6 likely and isn't "not said"; anything else goes to the app's own word rules |
| Answer a question typed on Today | Jev says which kind: does an activity count, why this pick, MET-hours, today's target and the week, a different activity, or something else. Today answers from the activity table and its own numbers (`answerQuestion`): "Yes. Yardwork is 2.3 to 6.0 MET in the Compendium…"; "how long do I need today?" adds the minutes of the pick on screen. Anything else: "I can't answer that here. Please ask me in the Chat tab." | The urgent keywords are checked before Jev. Jev's urgent answer is acted on for any message, and its medical-advice answer for a question: both give the Chat tab's fixed reply. After an urgent message the pick on screen is taken away and vigorous suggestions are turned off, as after "Something hurts" |
| The "Based on" line | `basedOnLine`: the check-in's free minutes, the two most telling of the pick's reasons and today's check-in, then what the pick's minutes earn in the card's numbers: "Based on your 45 free minutes and exercising outside, 30 min earns 1.8 of today's 1.9 MET-hours." Covering the target reads "…, covering today's 1.9"; with no target left, "… toward this week's goal" | True by construction; nothing to wait for |
| The week's recap | `recapText`, at the week's first log-in: "Last week you did 11.6 MET-hours on 2 days and reached your 7.5 goal. You're on 3 days in a row." A missed goal isn't mentioned | Every number is the app's own count, or the backend's |

Without the Jev key (`/api/today/read` answers 503), when Jev is slow (the app waits 8 seconds) or
can't be reached (502), and without the backend, the app reads the text with its own word rules
(`src/lib/freeText.ts`).

Files: `backend/app/today_read.py` (the questions and the reading), `src/services/todayRead.ts`,
`applyTyped`, `answerQuestion`, `basedOnLine` and `recapText` in `src/state/today.ts`, and
`useTypedAnswer` in `src/state/store.tsx`.

## The Today ring and a day off

- **The ring** (`todayRing` in `src/services/context.ts`, drawn by `TodayRing` in `src/App.tsx`) is
  around the Today tab icon whenever the user is onboarded. A day with a target: filled by today's
  MET-hours against the target (the same numbers as Today's bar), closed with a green check once
  reached. A day off: closed in yellow (`--off-day`, #D1B806) with a beach umbrella where the check
  would be. A day with no target (for example 0 min): the faint track, or closed with a check if
  something was done. A screen reader hears "Today, 0.6 of 1.0 MET-hours today", "Today, day off",
  and so on.
- **A day off** (`startDay`, step `off`): one message, "Today is a day off, Maya. Rest up; see you
  tomorrow." (without the name when the user gave none), then nothing: no suggestion, no text box,
  and the demo's Fitbit sync logs nothing. *Off* at the time question ends the same way. The week's
  goal and plan setup still comes first when the week's first log-in falls on a day off.

## The calendar is simulated

The weekly plan is the source of free time: the user says how much they have each day, and the app
takes it as true. `AppState.planSource` records, per day, whether its time came from the plan or
from an edited calendar block (`DaySource` in `src/lib/plan.ts`), and the check-in names that
source. Nothing reads or writes a real calendar: the demo flow *The calendar block changed* stands
in for the user shortening today's block.
