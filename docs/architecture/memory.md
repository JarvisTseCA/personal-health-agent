# Memory and the numbers

When the app runs with the backend, the backend remembers the user and works out every number on
the screens. The frontend shows them and collects input. Without the backend none of this is used:
the app keeps its whole state in the browser (`src/services/store.ts`) and works the numbers out
itself (`src/lib`).

## What Memory holds

**Memory** is what the backend remembers about each user, kept in SQLite in seven groups
(`backend/app/memory.py`):

| Group | What it holds | Tables |
|---|---|---|
| who | Name; whether a Fitbit is connected | `memory_who` |
| preferences | 👍 / 👎 on the activity table's categories; equipment at home and at the gym; no vigorous exercise | `memory_preferences`, `memory_preferences_categories`, `memory_preferences_equipment` |
| goals | One row a week: the weekly goal, and the plan for its seven days | `memory_goals` |
| daily | Each day's check-in; suggestions accepted or declined; workouts; the days the app was opened | `memory_daily_check_ins`, `memory_daily_suggestions`, `memory_daily_workouts`, `memory_daily_app_opens` |
| health | VO2 max, one reading a month; the average heart rate of a workout | `memory_health_vo2_max`, `memory_health_heart_rates` |
| chat | The conversation in the Chat tab, one row a message: who said it, the words, when, for a reply from the backend what kind it was, and what came with the reply (the changes to confirm, a chart as it was drawn, the Fitbit offer). No limit on how many | `memory_chat_messages` |
| other | What the app keeps for itself and gets back as it sent it: the Today conversation, notes, clinician feedback | `memory_other` |

The backend works with the first five. "chat" is the record of the conversation; the app saves it
there message by message and is given all of it back when it opens. "other" the backend only looks
after.

## Opening

The app reads Memory (`GET /api/memory?date=…`), saves that it was opened today, and
puts its state back together from what came back. The first time, when Memory doesn't have the
app's content yet, the app puts the demo user's own starting content there once. A state saved in one
piece (`/api/state`) is left where it is and not brought over.

## Demo users

The demo has six users to switch between: *Fresh start* (the default, a new user
at the welcome page) and five named ones. Each has a Memory of their own, under the user id
followed by the demo user's id, so no table changes: `demo.maya` and `demo.fresh` in development,
where the user id is `demo`. A built app uses the browser's own id in its place. Which one is on
screen is kept under the base user, in "other" as `demo_user`; the Fitbit sign-in stays
with the base user too. Switching saves that pointer and opens the other user's Memory: a named
user comes back as they were left, *Fresh start* starts over each time it is picked, and also with
*Back to onboarding* in the demo controls while it is the one on screen. *Reset demo*
clears every demo user's Memory and goes back to *Fresh start*. Without the backend there is one
saved state in the browser, and switching starts the picked user anew (`src/services/userId.ts`,
`memoryClient.ts`, `src/state/memorySession.ts`).

## One step

For example, a 30-minute ride arriving from Fitbit:

```
the app runs the step once,  ──►  POST /api/memory?date=…  ──►  the backend stores it,  ──►  the app runs the step for real,
only to see what it changes       (what changed)                works the numbers out        with the new numbers, and
                                                                again and sends them back    shows the result
```

So the sentences in the Today conversation ("You're at 4.4 of 7.5 this week") use the backend's
numbers too. Four kinds of step are lighter:

- A step that changes no number (a chat message, a decline) is shown at once and saved right after.
- A chat reply arrives a few words at a time. Each piece is shown, and the reply is saved once, when it is whole.
- Editing an earlier chat message drops it and what came after it; those messages are taken out of Memory too.
- A step that changes only the screen (a toast closing, a sheet opening) is shown and nothing is sent.

When the backend doesn't answer, a toast says the step didn't go through. What wasn't saved goes
out with the next step that reaches the backend.

## A suggestion

The app sends only today's check-in to `POST /api/suggest/memory`. The backend reads the rest from
Memory (likes, limits, equipment, recent workouts and declines), works out today's target, and picks
from the activity table: see [Today](today.md#a-pick-with-the-backend). When no suggestion comes
back, the card says so and offers "Try again"; the in-app ranker's pick is not shown in its place.

## The numbers

`GET /api/numbers?date=…` gives every number on the screens for one day: this week
(done, each day's target, today's share), the streak, trophies, past weeks and months, the goal
offer, the last four weeks' summary (no page shows it now) and VO2 max. The `/api/memory` routes give the same numbers in their reply
when the request has `?date=`, so right after a save the app has the numbers that follow from it.

Rules the numbers follow:

- **The two calculators agree.** The app's own calculator (used without the backend) and the
  backend's are held to the same examples in `shared_examples/` (`today_target.json`,
  `progress.json`), each by a test of its own. When a rule changes, both copies and the examples
  change together.
- **A day's target stays within its planned time.** Each day's share of what's left is weighted by
  its minutes, but no day gets more than its minutes at 6 MET (`CAP_MET`; 10 min → 1.0 MET-hours,
  45+ min has no limit). What a day can't hold is split again over the days with room
  (`splitWithin` / `split_within`); what no day can hold is `unplanned`, which Progress reports.
- **The records decide.** A day counts toward the streak when it is on record as opened, today
  included; the app saves today's open before it shows any number. A week with no opens on record
  has none. Workouts are a separate record: they count toward the week's MET-hours and trophy
  either way. A week with nothing recorded is a week with 0 done, and it is still a week.
- **Memory keeps every week, and the app is given the last 26.** The past weeks and months in the
  numbers, and the Memory content the app reads, cover this week and the 26 before it. The totals
  (the streak, its best run, the trophies) count everything Memory holds.
- **"Today" is the date the app sends**, not the backend's clock.

## Files

| File | What it does |
|---|---|
| `backend/app/memory.py` | Memory: its tables; store, read, take one entry out, forget a user |
| `backend/app/calculator.py` | This week's numbers: each day's target, what is left, today's share |
| `backend/app/progress.py` | The streak, trophies, past weeks, months, the goal offer and the last four weeks' summary numbers |
| `backend/app/memory_numbers.py` | All the numbers for one day in one piece; and the recent part of Memory, as the app is given it |
| `backend/app/memory_suggest.py` | From the check-in and Memory to the request the table route takes |
| `src/state/memorySession.ts` | The app running with the backend: opening from Memory, and how each step is taken |
| `src/services/toMemory.ts`, `fromMemory.ts` | The app's state laid out as Memory's seven groups, and what a step changed; and the state put back together from Memory |
| `src/services/numbers.ts` | The backend's numbers, in the shape the screens use |
| `src/services/memoryClient.ts`, `memoryTypes.ts` | The calls to `/api/memory` and `/api/numbers`, and the shapes of Memory and the numbers |
| `shared_examples/` | The examples both calculators are held to |
