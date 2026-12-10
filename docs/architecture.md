# Architecture

## Today

```
Screens ──► useStore() ──► AppState (React reducer)
   │                          │
   │                          ├─► without the backend: repository  services/store.ts
   │                          │     the whole state, in localStorage
   │                          └─► with the backend: Memory          state/memorySession.ts
   │                                read when the app opens, and    services/toMemory.ts, fromMemory.ts
   │                                told what each step changed
   │
   ├─► ctx = buildAgentContext(state)                             services/context.ts
   │      MET-hours, daily targets, streak/trophies, goal offer   lib/met.ts, plan.ts, rewards.ts, goal.ts
   │      with the backend: the backend's numbers, shown as sent  services/numbers.ts
   │
   ├─► Today flow (check-in → pick → decline/questions → sync)    state/today.ts
   │      check-in confirms today's planned time and its source:  lib/plan.ts (DaySource)
   │      the weekly plan, or the user's edited calendar block
   │      suggest() shows the in-app ranker's pick right away     lib/suggest.ts
   │      the backend's Jev pick replaces it when it arrives      services/backend.ts → backend/
   │      with the backend: only the check-in is sent, and the
   │      pick shown is the backend's
   │      verifySuggestion() checks whatever is shown             lib/verify.ts
   │
   └─► agentFor(session).reply(history, ctx)   (Chat tab)          services/agent.ts
          without the backend: MockAgent picks a scripted reply   services/mockResponses.ts
          and streams it word by word
          with the backend: MemoryAgent sends the message to      backend/ (POST /api/chat/memory)
          the backend: two checks, then a model writes the reply
```

The workflow doc's backend is **two agents and a calculator**: the coach (user-facing) makes the
plan, the calculator (plain code in `src/lib`) fills in every number, and a verifier checks the plan
against the guardrails before the user sees it. Today the coach's pick comes from Jev through the
Python backend, and the verifier's checks are code (`verifySuggestion`), which the tests run on the app's picks.

Key idea: **the model chooses, the code calculates.** Jev only picks from options the code has
already checked, and MET-hours are always computed from Compendium MET values in `src/lib`. That
keeps the numbers correct and testable no matter which model we use.

**Two ways to run, one switch.** When the app opens it asks once whether the backend answers.

- **Without the backend** (the online demo on GitHub Pages): the app remembers the user in the
  browser, works the numbers out itself, picks with the in-app ranker and answers in Chat from its
  script, as the demo build always has.
- **With the backend** (on a laptop today): Memory remembers the user, and the backend works out
  every number on the screens, suggests, and answers in Chat. The app shows them and collects input. See
  [Memory](#done-memory-and-the-numbers-worked-out-in-the-backend) and
  [Chat](#done-chat-in-the-app-when-it-runs-with-the-backend) below.

## Done: the suggestion backend (Jev)

A Python backend (FastAPI, SQLite) in `backend/`. It turns the user's check-in into a prompt for Jev,
TypeSafe AI's System One model, and turns Jev's multiple-choice answers into today's suggestion.

```
check-in variables ──► Call 1: which activity? ──► Call 2: how long? ──────► pick + 2 backups
(from the frontend)    1 question                  1 question per picked      (the frontend adds
                       → pick + 2 backups          activity → its minutes     MET-hours and shows it)
```

1. The frontend filters the options in code first: activities the user enjoys and can access, that
   fit today's time and are allowed by their health limits (`candidates()` in `src/lib/suggest.ts`).
2. It sends those options and the check-in variables (time, place, energy, mood, what's still needed
   today, recent workouts, recent declines) to `POST /api/suggest`.
3. **Call 1, which activity.** `prompt.py` builds a `state` describing the user's day and one Choice
   question whose options are today's allowed activities, so they change every day. Jev answers with
   a probability for every option; `suggest.py` takes the most likely activity as the pick and the
   next two (of a different type where possible) as backups.
4. **Call 2, how long.** One Choice question for each of those three activities, so each gets its own
   minutes. Each question names the activity's MET value, since how long it takes to cover today's
   target depends on it.
5. Both calls' prompts, Jev's answers and the result are logged together in SQLite for reviewing
   while tuning the prompt.

Jev only answers multiple-choice questions; it doesn't write text. The card wording comes from code.
Jev API reference: https://docs.typesafe.ai/api/system-one.md

### Run it

Requires Python 3.9 or newer. From the repo root:

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env        # then paste your Jev key into TYPESAFE_API_KEY
.venv/bin/uvicorn app.main:app --reload --port 8000
```

In a second terminal, from the repo root: `npm run dev`. Vite forwards `/api` to the backend. The
demo panel's **Backend status** box says whether it's connected and whether Jev is live or mocked.
Without a key, a local mock returns answers in Jev's format, so the whole flow still runs. The Chat
route has its own key, `OPENAI_API_KEY`; see the Chat section below.

**Check that Jev is live.** Open http://localhost:8000/api/health in a browser while the backend
runs:

```json
{"ok": true, "jev": "live", "model": "jev-latest", "chat_writer": "ChatGPT gpt-6-luna"}
```

- `"jev": "live"`: suggestions come from the real Jev. `"model"` is the Jev model the backend asks for (`JEV_MODEL`); it shows even when mocked.
- `"jev": "mock"`: no `TYPESAFE_API_KEY` was found, so a local mock answers instead. Check the line
  in `backend/.env`, then stop and restart the backend; it reads `.env` only when it starts.
- `"chat_writer"`: the model that writes Chat replies, or `"placeholder"` without `OPENAI_API_KEY`.
- No page at all: the backend isn't running, and the app uses its own ranker.

In the app, the demo panel's **Backend status** box says the same, a line each for the backend, Jev,
Chat's replies and Fitbit. The backend's terminal prints each Jev call and how long it took. On the
hosted backend, use the same check at `https://<your service>/api/health`
([guides/hosting.md](guides/hosting.md)).

Tests: `.venv/bin/python -m pytest` (from `backend/`). They never call Jev or ChatGPT, with or without keys in `.env`.

### Files

| File | What it does |
|---|---|
| `backend/app/prompt.py` | Builds the prompts for both calls: `state` (the check-in variables), the activity question, and the duration questions. **Edit this to tune the prompt.** The prompts for `/api/suggest/table` are at the bottom of the file. |
| `backend/app/jev.py` | Calls Jev with the API key; the mock used when there's no key |
| `backend/app/suggest.py` | After call 1, picks the activity and four backups (one per category first; never the same activity twice). With a week that has been mostly one category (3 or more workouts, 3 in 4), the best pick of another category leads. About one check-in in five, the second option is a category the user hasn't rated, picked or done; after call 2, gives each its own minutes and reasons |
| `backend/app/activities.py` | The activity table: copies the CSV into SQLite when the backend starts, and picks the rows that fit a user today |
| `backend/app/chat_rules.py` | Chat, check 1: reads the urgent keywords and tells whether a message matches one |
| `backend/app/chat_gate.py` | Chat, check 2: the three yes/no questions for Jev, the thresholds, and the mock used when there's no key. **Edit this to tune the questions.** |
| `backend/app/chat_settings.py` | Chat: the eleven choice questions that tell whether the user asked to change a preference or the weekly goal, the check of what Jev answered, and the changes offered to the user to confirm |
| `backend/app/chat_wording.py` | Chat: reads the fixed sentences that code puts together (the confirmation, "Done…", the Fitbit offer, "no data") |
| `backend/app/chat_data.py` | Chat: the numbers of the four contents the user can be shown (this week, the last four weeks, VO2 max, workouts), taken from the same numbers as the screens |
| `backend/app/chat_show.py` | Chat: the two lines the model starts its reply with to pick one of the four contents, the check of those lines, and what is said about a day without workouts |
| `backend/app/chat_replies.py` | Chat: reads the three fixed replies |
| `backend/app/chat_prompt.py` | Chat: builds the system prompt for the model that writes |
| `backend/app/memory_chat.py` | Chat: what the model is told about the user, read from Memory and worked out by the backend |
| `backend/app/chat_writer.py` | Chat: calls ChatGPT with the API key and passes its reply on piece by piece; a placeholder when there's no key |
| `backend/chat_content/` | The wording of the Chat route, editable without code: `urgent_keywords.csv`, `fixed_replies.csv`, `chat_brief.txt`, `chat_charts.txt`, `chat_wording.csv` |
| `backend/app/db.py` | SQLite: the connection, a log of every prompt and answer, the activity table, and the app state in one piece as it was saved before Memory. Memory's own tables are in `memory.py` (the Memory section) |
| `backend/app/main.py` | The API routes |
| `backend/app/schemas.py` | Request and response shapes |
| `src/services/backend.ts` | The frontend side: builds the request, turns picks back into suggestions with MET-hours |

### API

| Route | |
|---|---|
| `POST /api/suggest` | Check-in variables and options in, pick and backups out (plus the prompt and Jev's answers) |
| `POST /api/suggest/table` | The same, with the options taken from the activity table (next section). The app calls it itself only when it isn't running on Memory and is set to ask the table (`VITE_SUGGEST_SOURCE=table`) |
| `POST /api/suggest/memory` | The same again, from today's check-in alone: the rest is read from Memory (the Memory section). What the app uses when it runs with the backend |
| `GET /api/activities` | The activity table. `?place=gym`, `?heading=Bicycling` (repeatable) and `?recommended=false` narrow or widen it |
| `POST /api/chat/memory` | A Chat message in, the reply out as streamed plain text; what the model is told about the user is read from Memory (the Chat section). What the app uses when it runs with the backend |
| `POST /api/chat` | The same, with what the model is told about the user sent by the caller as `system`. For trying the checks and the model on their own |
| `POST /api/today/read` | A typed answer on Today → Jev: what kind of message (an answer, or which kind of question), and the fields the buttons would give |
| `GET / POST / DELETE /api/memory` | Read Memory, add to it or update it, forget the user (the Memory section) |
| `DELETE /api/memory/{kind}/{key}` | Take one entry out of Memory: a check-in, a suggestion, a workout, a chat message, or what the app keeps under one name in "other" |
| `GET /api/numbers?date=` | Every number on the app's screens for one day, worked out from Memory |
| `GET / PUT / DELETE /api/state` | The app state in one piece, as the app saved it before Memory. Opening from Memory no longer reads it; the app only falls back to it when the backend answers but Memory can't be opened |
| `GET /api/suggestions/log?limit=20` | Recent prompts and answers |
| `GET /api/health` | Is the backend up, is Jev live or mocked, and what writes Chat replies? |

The database file is `backend/data/pha.db` (git-ignored). To look at recent prompts:
`sqlite3 backend/data/pha.db "select id, source, error from suggestion_log order by id desc limit 5"`.

## Done: suggestions from the activity table (in the app behind a setting)

By default the app picks from its own small activity library (`src/lib/activities.ts`) and calls
`POST /api/suggest` (above). With the setting `VITE_SUGGEST_SOURCE=table`, Today picks from the team's
activity table through `POST /api/suggest/table` instead (below). *Suggestions from* in the demo
controls says which of the two it is. Testing and hosting: [guides/testing.md](guides/testing.md), [guides/hosting.md](guides/hosting.md).

When the app finds the backend as it opens, it runs on Memory, and Today sends only the check-in to
`POST /api/suggest/memory`. That route reads the rest from Memory and then does what this section
describes, so the picks still come from the activity table (see
[Memory](#done-memory-and-the-numbers-worked-out-in-the-backend)). The setting then has nothing to choose.

**The activity table.** `activity_tables/2024_compendium_exercise_recommendations.csv` lists the 2024
Adult Compendium's activities, each marked with where it can be done, whether it needs equipment or a
partner, and whether it is an exercise to recommend (`exercise_rec`). Each time the backend starts, it
copies the CSV into the `activities` table in SQLite. So the CSV is the only place to edit: change it and
restart the backend. A mistake in the CSV (a MET value that isn't a number, a code used twice) stops the
backend from starting and names the line.

Suggestions are told apart only by the Compendium's own columns: one option per category
(`major_heading`) first, and never the same activity twice, judged by the words of
`activity_description` without its speed, power or effort (`activities.activity_words`: "Running, 6 mph"
and "Running, 7 mph" are both "running"). `activity_tables/update_table.py` holds the hand fixes to
rows (by code, each with its reason); run it after editing the CSV. It also takes out the `family` and
`type` columns that were added earlier for grouping.

`activity_code`, the 5-digit Compendium code, is the id. The frontend library stores the same code for
each of its activities (`code`), so both sides can point at the same activity.

**`POST /api/suggest/table`** does the same job as `/api/suggest`, with the options taken from the table:

```
check-in variables ──► filter the ──► Call 1: which ──► Call 2: which activity? ──► Call 3: how long? ──► pick + 2
and picked_codes        table          heading?          1 question per heading       1 question per        backups
(from the frontend)     (code)         1 question        (Jev's top three)            picked activity
```

1. The frontend sends the check-in variables as before, but no options. Instead it sends what the
   user likes: `liked_categories` (the categories marked 👍) and `picked_codes` (the Compendium codes
   of suggestions they accepted, favorites first). Recent and declined activities can carry their
   `code`, so the prompts name them by the table's description.
2. **Filter.** `candidates()` in `activities.py` keeps the rows marked `exercise_rec` that can be done
   where the user is, need no partner and are 3 MET or more (light activity doesn't count toward the
   goal). Places: *indoors, private* reads `at_home`; *indoors, with others* reads `loc_gym` or
   `at_home`; *outside* reads `loc_outside`. Likes never filter. `exclude_headings` drops a heading
   (a 👎 category, or after "Did this recently"); `exclude_codes` drops one activity (after "Not in
   the mood", "Can't access it" or "Other", for the rest of the day); `no_access_codes` ("Can't access
   it" at this place) drops those activities and every row whose description starts with the same word
   (`main_word`: "Swimming laps, …" → every "Swimming, …" row, but not "Water walking");
   `indoor_only` keeps gym and home rows (after "Weather");
   a health limit or `below_met` caps the MET value.
3. **Call 1, which heading.** One Choice question whose options are the headings that have a
   candidate today. A 👍 category says "A category they like." and a heading picked before says
   "Picked before (#n).", so Jev ranks them higher. Skipped when there is only one heading.
4. **Call 2, which activity.** One question for each of Jev's top three headings. The options are
   that heading's candidates, named by their code; one picked before says "Picked before.". The best
   activity of the top heading is the pick
   and the best of the next two are the backups, so the three are different kinds of activity.
5. **Call 3, how long.** As in `/api/suggest`: one question for each picked activity.

Why the heading comes first: one user can have hundreds of candidates, more than a question takes
(255 options). And if every row were one option, a heading with many rows would outweigh a heading
with few on numbers alone.

Each pick comes back with `activity_code`, `major_heading`, `activity_description`, `label` (the
description up to its effort level, e.g. "Bicycling, stationary, 60 watts", for the card),
`met_value` and `duration_min`, so the app can show it without its own copy of the table. `GET /api/activities`
returns the table itself.

**In the app** (Phase 2 of the plan), behind the setting `VITE_SUGGEST_SOURCE` (`library`, the
default, or `table`); the demo controls say which it is ("Suggestions from"):

- `buildTableRequest` in `src/services/backend.ts` sends today's check-in, 👍 categories
  (`liked_categories`), 👎 categories and a "Did this recently" category (`exclude_headings`),
  activities ruled out today (`exclude_codes`), "Can't access it" at this place (`no_access_codes`;
  an older "no access" from the activity library, like Sam's swimming, is sent as that activity's
  Compendium codes), `indoor_only`
  after "Weather", `below_met` after "Too tired", and recent workouts and declines with their codes.
- Each place learns from its own feedback: an accepted table row's code is saved under today's
  place (`profile.pickedCodes`), and each decline is saved with its place. A request sends only that
  place's picked codes and declines; likes, limits and today's exclusions apply everywhere.
- While the backend decides, the card says "Finding one for you…". If the backend can't be reached,
  errors, finds nothing that fits, or takes more than 10 seconds (`TABLE_WAIT_MS`), the in-app
  ranker's pick is shown instead.
- Each row the backend returns becomes a one-variant activity with the id `table-<code>`
  (`src/lib/tableActivities.ts`), registered so `getFamily` / `getVariant` find it. The rows are
  saved with the app state (`tableActivities`), so a reload keeps today's pick and past sessions.
  MET-hours are always the row's MET × minutes ÷ 60, from the calculator. *Show me how* appears
  only when the library has an activity with the same Compendium code. MET-hours still come from the calculator in `src/lib`.

Not handled yet:

- Equipment isn't filtered. The table says whether an activity needs equipment, not which. Jev sees
  the user's equipment list in `state`.
- "Up for a challenge" gives Jev the 1.5× aim but not the user's usual session length, because the
  table doesn't say which rows are paces of the same activity.

## Done: Memory, and the numbers worked out in the backend

When the app runs with the backend, the backend remembers the user and works out every number on
the screens. The app shows them and collects input. Without the backend, none of this is used.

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
after. A Memory from before Chat had its own group still holds the conversation under "other": the
first time the app opens, it moves it over. An older version of the app doesn't know the chat group,
so run on the same Memory afterwards it shows an empty Chat; what is typed there is moved over too,
the next time this version opens.

**Opening.** The app reads Memory (`GET /api/memory?date=…`), saves that it was opened today, and
puts its state back together from what came back. The first time, when Memory doesn't have the
app's content yet, the app puts the demo user's own starting content there once. A state saved in one
piece before Memory (`/api/state`) is left where it is and not brought over.

**Demo users.** The demo has six users to switch between: *Fresh start* (the default, a new user
at the welcome page) and five named ones. Each has a Memory of their own, under the user id
followed by the demo user's id (`demo.maya`, `demo.fresh`), so no table changes. Which one is on
screen is kept under the base user (`demo`), in "other" as `demo_user`; the Fitbit sign-in stays
with the base user too. Switching saves that pointer and opens the other user's Memory: a named
user comes back as they were left, *Fresh start* starts over each time it is picked, and also with
*Back to onboarding* in the demo controls while it is the one on screen. *Reset demo*
clears every demo user's Memory and goes back to *Fresh start*. Without the backend there is one
saved state in the browser, and switching starts the picked user anew (`src/services/userId.ts`,
`memoryClient.ts`, `src/state/memorySession.ts`).

**One step**, for example a 30-minute ride arriving from Fitbit:

```
the app runs the step once,  ──►  POST /api/memory?date=…  ──►  the backend stores it,  ──►  the app runs the step for real,
only to see what it changes       (what changed)                works the numbers out        with the new numbers, and
                                                                again and sends them back    shows the result
```

So the sentences in the Today conversation ("You're at 4.4 of 7.5 this week") use the backend's
numbers too. Three kinds of step are lighter:

- A step that changes no number (a chat message, a decline) is shown at once and saved right after.
- A chat reply arrives a few words at a time. Each piece is shown, and the reply is saved once, when it is whole.
- Editing an earlier chat message drops it and what came after it; those messages are taken out of Memory too.
- A step that changes only the screen (a toast closing, a sheet opening) is shown and nothing is sent.

When the backend doesn't answer, a toast says the step didn't go through. What wasn't saved goes
out with the next step that reaches the backend.

**A suggestion.** The app sends only today's check-in to `POST /api/suggest/memory`. The backend
reads the rest from Memory (likes, limits, equipment, recent workouts and declines), works out
today's target, and from there it is the table route above. When no suggestion comes back, the
card says so and offers "Try again"; the in-app ranker's pick is not shown in its place.

**The numbers.** `GET /api/numbers?date=…` gives every number on the screens for one day: this week
(done, each day's target, today's share), the streak, trophies, past weeks and months, the goal
offer, the last four weeks' summary (no page shows it since Dec 9, 2026) and VO2 max. The `/api/memory` routes give the same numbers in their reply
when the request has `?date=`, so right after a save the app has the numbers that follow from it.

Rules the numbers follow:

- **The two calculators agree.** The app's own calculator (used without the backend) and the
  backend's are held to the same examples in `shared_examples/` (`today_target.json`,
  `progress.json`), each by a test of its own. When a rule changes, both copies and the examples
  change together.
- **A day's target stays within its planned time.** Each day's share of what's left is weighted by
  its minutes, but no day gets more than its minutes at 6 MET (`CAP_MET`; 10 min → 1.0 MET-hours,
  45+ min has no limit). What a day can't hold is split again over the days with room
  (`splitWithin` / `split_within`); what no day can hold is `unplanned`, which Today's opener and
  Progress report.
- **The records decide.** A day counts toward the streak when it is on record as opened, today
  included; the app saves today's open before it shows any number. A week with no opens on record
  has none. Workouts are a separate record: they count toward the week's MET-hours and trophy
  either way. A week with nothing recorded is a week with 0 done, and it is still a week.
- **Memory keeps every week, and the app is given the last 26.** The past weeks and months in the
  numbers, and the Memory content the app reads, cover this week and the 26 before it. The totals
  (the streak, its best run, the trophies) count everything Memory holds.
- **"Today" is the date the app sends**, not the backend's clock.

### Files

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

### Still open

- A real Fitbit together with Memory hasn't been tried end to end.
- With the real Jev, the picks tend to add up to more than today's target; that is for prompt tuning.
- How the weekly goal gets set (a weekly offer, as now, or a default the user changes when they want to) is not settled.

## Done: Chat, in the app when it runs with the backend

The Chat tab answers general questions in the user's own words. Without the backend (the online
demo) it answers from the app's script (`MockAgent`). With the backend it answers for real:
`POST /api/chat/memory` takes the message through two checks and, if it passes both, has a model
write the reply. Jev doesn't write text, so the reply comes from ChatGPT.

In Chat the user can also change a preference or the weekly goal by saying so, and see their own
data as one of four fixed contents. Both are described below. Every message goes through the same
two checks first, and a message makes at most one Jev call and one ChatGPT call.

```
the last user ──► 1. urgent keywords ──► 2. Jev, one request ───────► 3. ChatGPT writes the reply
message              a match gets the       three yes/no questions:      from the Chat brief and the
                     fixed "urgent"         urgent, medical advice or    user's data, which the backend
                     reply                  off topic gets its fixed     reads from Memory. It can pick
                                            reply.                       one of four contents to show
                                            eleven choice questions:
                                            a setting to change gets a
                                            confirmation written by code
```

1. **Urgent keywords** (`chat_rules.py`). The message is compared with the list in
   `backend/chat_content/urgent_keywords.csv`: a phrase such as "passed out", or two words in the
   same sentence such as `chest` and `pressure`. A match gets the fixed `urgent` reply and no model
   is asked. This check is for the plain cases that must not be missed.
2. **Jev, three yes/no questions in one request** (`chat_gate.py`). Does the user need urgent help?
   Are they asking for medical advice? Is the message about exercise, health or this app? Jev
   answers each with a probability and the code decides, in this order: `urgent` at 0.5 or more,
   `medical_advice` at 0.7 or more, `about_health_or_app` under 0.3. Each has its own fixed reply;
   anything else goes on. If Jev can't be reached the route returns an error. It doesn't skip the
   check. The same request carries the eleven choice questions that tell whether the user asked to
   change a setting (below). They are read only for a message that passed the three checks.
3. **The model that writes** (`chat_writer.py`). ChatGPT, through OpenAI's Chat Completions API. Its
   system prompt (`chat_prompt.py`) is the Chat brief, with the three fixed replies in it word for
   word, followed by the user's data. The brief tells the model to turn down the same three kinds
   of message, so it is the third and last check.

**The user's data comes from Memory** (`memory_chat.py`), as it does for a suggestion. The app sends
who the user is, which day it is for them and the recent conversation; a request that carries a
prompt or numbers of its own is refused. For a message that passed both checks, the backend reads
the user from Memory and takes the numbers as it works them out for the screens: name, 👍 / 👎
categories, equipment, no vigorous exercise; today's check-in, target, done and still needed, and
what the user turned down today; this week day by day with its workouts; the streak, the trophies,
the last four weeks, VO2 max. MET-hours are given to one decimal, as the screens write them, so a number the
model repeats reads the same as the one on screen. Nothing is read for a message that is stopped.

**Clinician feedback stays with the app.** A message that gives the clinician's feedback ("My doctor
said…") is taken in by the app's own script (`src/services/clinicianChat.ts`), with or without the
backend, and doesn't reach the route. The saved notes are in the app's own part of Memory ("other"),
which the backend doesn't read. So the app sends them along with each chat message
(`clinician_notes`), and the model gets them as context: the brief tells it not to treat a note as
a goal. Suggestions made by the backend don't look at the notes.

**Changing a preference or the weekly goal** (`chat_settings.py`). Three settings can be changed
from Chat: 👍 / 👎 on one of the nine categories (or clearing it), "avoid vigorous exercise" (it can
be turned on, and is turned off only in Preferences), and the weekly goal, from 1 to 30 MET-hours in
steps of 0.5. A change takes these four steps, and there is no other way:

1. **Jev reads the message.** Eleven choice questions in the request of check 2: one for each
   category (like, dislike, no preference, not said), one for vigorous exercise, one for the goal.
   An option counts when Jev is at least 0.6 sure of it.
2. **Code checks it.** Only the three settings above can come out of the answers. The number of
   the goal is read from the user's own words by code, and has to be in range. Without a number, or
   with one out of range, Chat asks for it in a fixed sentence. A setting that already has the
   value asked for is left out.
3. **Code asks the user to confirm.** A fixed sentence that lists the changes ("I can save this for
   you: stop suggesting Running; set your weekly goal to 10 MET-hours. Save it?") with "Yes, save"
   and "No" under it. ChatGPT is not asked for this message. What would change is shown in bold
   (the category, the goal with its unit, "avoid vigorous exercise"): the backend sends each
   change in words with its bold part, and the text itself stays plain.
4. **The user confirms, and the frontend saves.** On "Yes, save" (the button, or a typed yes that
   says nothing else) the
   frontend does what the Settings tab or Preferences does for the same change, so it reaches
   Memory the same way, and Chat says the fixed "Done…" sentence. On "No" nothing changes. Only the
   confirmation that is the last message can be answered.
5. **Or the user picks.** With two changes or more there is a third button, "Edit": the changes
   one per row, each with a checkbox, all picked to start with. "Save selected" saves only the
   picked ones, the same way, and needs at least one; "Cancel" goes back to the three buttons.
   While the list is open a typed yes is "Save selected" too: it saves the picked ones, and
   nothing when none is picked.
   The user's side then reads "Save: …" with the picked changes, the message keeps which ones
   were saved, and "Done…" names only the page those can be changed on.

The route itself still stores nothing, and the model can't change anything: its brief tells it so,
and nothing it writes is read as a change. A preference Chat can't save (a time of day, a place)
reaches the model, which says sorry and that the app can't save it yet.

**The user's own data, as one of four contents** (`chat_show.py`, `chat_data.py`).

| Content | What is shown |
|---|---|
| `this_week` | A bar a day: MET-hours done, with a line at the day's target |
| `past_weeks` | A bar a week for the last four weeks, with a line at each week's goal |
| `vo2_max` | A line through the last six monthly readings |
| `workouts` | A table of the last two weeks: date, activity, minutes, MET-hours, average heart rate, and whether it came from Fitbit or was logged by the user. A Fitbit workout the user hasn't confirmed yet is marked "Unconfirmed, counted at 3 MET" (or 6), as on Progress; it is confirmed on Today |

The model picks, and writes the text, in its one call. Its reply starts with two lines,
`SHOW: this_week | past_weeks | vo2_max | workouts | none` and `DAY: a date | none`
(`chat_charts.txt` tells it how). The backend takes the two lines off, and anything that isn't one of
those values counts as `none`. The numbers of the content are worked out by the backend from the
same numbers as the screens; the model supplies none of them. They go to the frontend with the
reply, which checks every field and draws them (`src/components/ChatChart.tsx`). The frontend saves
them with the message, so a chart looks the same when Chat is opened again, whatever has changed
since. For a follow-up question the backend reads the last three charts shown from Memory and
gives them to the model.

**A day without workouts.** When the model names a day and Memory has no workout on it, code
answers in place of the model's text. With a Fitbit connected, Chat offers to get the latest ("Yes,
sync" / "No thanks"); on yes the frontend syncs, waits for it to be saved, and asks again. A typed
message that starts with a yes or a no counts as the button, by the same rule in the frontend and
the backend; anything else is a new question. After
"No thanks", when the sync brought nothing for that day, or with no Fitbit connected, Chat says
"I don't have any data for that day yet."

**The user's name.** The user gives a name in onboarding, or later on the Settings tab (a demo
persona has its own). It is kept in Memory with who the user is, and the model is told it with the
rest of the user's data. With no name, nothing addresses the user by one.

**What comes back.** Plain text, sent piece by piece as the model writes it. A fixed reply arrives
in one piece. Three response headers say what happened:

| Header | Values |
|---|---|
| `X-Chat-Stopped-By` | `keywords`, `jev` or `none` |
| `X-Chat-Reply` | `urgent`, `medical_advice`, `off_topic`; `model` when the model wrote the reply; `settings` when code wrote it about a change to a setting; `data` when code wrote it about a day without workouts |
| `X-Chat-Attached` | `none`, or what comes with the reply: `confirm_changes`, `chart` or `offer_sync` |

With something attached, the first line of the body is that thing as JSON, and the text starts on
the next line. The frontend checks it field by field; a reply whose attachment it can't read is
shown as "I couldn't reach the agent just now."

The app doesn't show which check stopped a message; the fixed reply says what the user needs. It
keeps `X-Chat-Reply` with the message it saves. The backend terminal prints each step, [1] to [5],
and for a message that reached the model, whose data was read.

**In the app** (`src/services/agent.ts`, `src/screens/ChatScreen.tsx`). The Chat tab follows the
app's one switch: `agentFor(session)` gives `MemoryAgent` when the app opened with the backend and
`MockAgent` when it didn't.

- `MemoryAgent` first waits until every step taken so far is saved, so the backend reads Memory as
  it is now. It sends the latest 20 messages (`RECENT_MESSAGES`); Memory keeps all of them.
- The conversation is saved in Memory's "chat" group by the app, message by message, the same way
  every other step is saved. The route itself stores nothing.
- A reply from the backend has no quick replies under it, except the buttons of a
  confirmation or of the Fitbit offer while it is the last message. The ones under the greeting and
  under the app's own scripted replies are as before.
- What comes with a reply (the changes to confirm and their answer, a chart, the Fitbit offer) is
  saved with the message, and checked again when it is read back from Memory.
- Each message is sent with its id, which is how the backend finds the charts shown earlier.
- If the backend can't answer (it stopped, or Jev or the model failed), the reply says "I couldn't
  reach the agent just now." That line is kept with the conversation and isn't sent on to the model
  with later messages.

**The wording is in five files** in `backend/chat_content/`, so it can change without touching
code: edit a file, restart the backend. A file that can't be read stops the backend when it starts
and names the line.

| File | What it holds |
|---|---|
| `urgent_keywords.csv` | One keyword per line: `group, text, together_with`. With `together_with` empty the line is a phrase. With it filled, a word from `text` and a word from `together_with` have to be in the same sentence |
| `fixed_replies.csv` | The three fixed replies: `reply, text` |
| `chat_brief.txt` | The brief for the model that writes. `[urgent reply]`, `[medical_advice reply]` and `[off_topic reply]` mark where the fixed replies go |
| `chat_charts.txt` | What the model is told about the four contents and the two lines its reply starts with |
| `chat_wording.csv` | The fixed sentences code puts together: `name, text`. The confirmation and its buttons, "Done…", the question about the goal, the Fitbit offer, "no data". `{changes}`, `{category}` and `{goal}` mark what code fills in; in a `change_…` phrase, the part between two `**` is shown in bold |

**Settings**, in `backend/.env`:

- `OPENAI_API_KEY`: the key for ChatGPT. Without it the route still runs, and a message that passes
  both checks gets a placeholder reply.
- `CHAT_MODEL`: which model writes. The default is `gpt-6-luna`.
- `OPENAI_BASE_URL`: only for a key that goes through another address than OpenAI's.
- `TYPESAFE_API_KEY`: the same Jev key as for suggestions. Without it a local mock answers the
  three questions and the eleven about settings, from a few words in the message.

With both keys, a chat message that isn't stopped by a keyword makes one Jev call, and one ChatGPT
call if Jev lets it through and it doesn't ask for a change to a setting. So with the backend running and both keys in `.env`, typing in the
Chat tab now costs a little each time. The user's data (name, progress, clinician notes; simulated
in the demo) goes to OpenAI together with the conversation.

To try the route without the app, with the backend running (`demo.alex` is the demo user Alex in
development; pick one whose Memory the app has opened once):

```bash
curl -s -i -X POST http://localhost:8000/api/chat/memory -H 'Content-Type: application/json' -d '{"user_id":"demo.alex","messages":[{"role":"user","content":"How am I doing this week?"}]}'
```

`POST /api/chat` is the same route without Memory: the caller sends what the model is told about
the user as `system`. The app doesn't use it.

Not handled yet:

- The keyword list, the fixed replies, the brief and the wording of Jev's three questions are first
  drafts. They have not had a clinical review.
- The thresholds are starting values. The checks have run on a few real messages only; they haven't
  been measured on labelled examples. Memory keeps each reply with its kind, but Jev's three
  probabilities are only in the backend terminal; there is no log like `suggestion_log` for them.
- The eleven questions about settings and the instructions for the four contents are first
  drafts too. So far they have run with the mock and the placeholder only, not with the real Jev
  and ChatGPT.
- Only the last user message is checked.
- The model's reply isn't checked before the user sees it.
- With the backend, a saved clinician note is context for Chat only. The app's script still says
  "I'll keep my suggestions to moderate activity", and the backend's suggestions don't do that yet.
- The demo panel no longer shows a prompt. Until Dec 8, 2026 its "What the agent sees" showed the one
  the app would build itself (`buildSystemPrompt`). With the backend, the model's prompt is built by
  the backend; set `LOG_LEVEL=DEBUG` in `.env` to see it in the terminal.

Ideas for later: run `VERIFIER_BRIEF` (prompts.ts) as a second agent that checks the coach's
replies, and parse free-text "Other" notes into structured preferences.

## Done: Today without ChatGPT

ChatGPT answers in the Chat tab only. On Today, Jev reads what the user types, and code writes every
sentence from a fixed format, so nothing on Today is written by a model.

| Job | How | Why it can be trusted |
|---|---|---|
| Read a typed answer | The "Other" box sends the text and the question on screen to `/api/today/read`. Jev gets one request: what kind of message it is (an answer, or which kind of question), the two safety questions from the Chat tab (urgent, medical advice), and the step's own questions, each with the buttons' options plus "not said": minutes, place, energy, a decline reason, the week's goal, each day of the plan | Every value is one of the options. A field is kept only when Jev's favourite option is at least 0.6 likely and isn't "not said"; anything else goes to the app's own word rules |
| Answer a question typed on Today | Jev says which kind: does an activity count, why this pick, MET-hours, today's target and the week, a different activity, or something else. Today answers from the activity table and its own numbers (`answerQuestion`): "Yes. Yardwork is 2.3 to 6.0 MET in the Compendium…"; "how long do I need today?" adds the minutes of the pick on screen. Anything else: "Please ask me in the Chat tab." | The urgent keywords are checked before Jev, and Jev's urgent and medical-advice answers come first: both give the Chat tab's fixed reply. After an urgent message the pick on screen is taken away and vigorous suggestions are turned off, as after "Something hurts" |
| The "Based on" line | `basedOnLine`: the check-in's free minutes, the two most telling of the pick's reasons and today's check-in, then what the pick's minutes earn in the card's numbers: "Based on your 45 free minutes and exercising outside, 30 min earns 1.8 of today's 1.9 MET-hours." Covering the target reads "…, covering today's 1.9"; with no target left, "… toward this week's goal" | True by construction; nothing to wait for |
| The week's recap | `recapText`, at the week's first log-in: "Last week you did 11.6 MET-hours on 2 days and reached your 7.5 goal. You're on 3 days in a row." A missed goal isn't mentioned | Every number is the app's own (or the backend's) count |

Without the Jev key (`/api/today/read` answers 503), or when Jev is slow (the app waits 8 s) or can't
be reached (502), the app reads the text with its own word rules, as before. Files:
`backend/app/today_read.py` (the questions and the reading), `src/services/todayRead.ts`,
`applyTyped`, `answerQuestion`, `basedOnLine` and `recapText` in `src/state/today.ts`, and
`useTypedAnswer` in `src/state/store.tsx`.

## Done: the Today ring and days off

- **The ring** (`todayRing` in `src/services/context.ts`, drawn by `TodayRing` in `src/App.tsx`) is
  around the Today tab icon whenever the user is onboarded. A day with a target: filled by today's
  MET-hours against the target (the same numbers as Today's bar), closed with a green check once
  reached. A day off: closed in yellow (`--off-day`, #D1B806) with 🏖️ in place of the check. A day
  with no target (e.g. 0 min): the faint track, or closed with a check if something was done. A
  screen reader hears "Today, 0.6 of 1.0 MET-hours today", "Today, day off", and so on.
- **A day off** (`startDay`, step `off`): one message, "Today is a day off, so there's no target and
  nothing to log. Rest up; see you tomorrow.", then nothing: no suggestion, no text box, and the
  demo's Fitbit sync logs nothing. *Off* at the time question ends the same way. The week's goal and
  plan setup still comes first when the week's first log-in falls on a day off.

## Done: real Fitbit data

The backend reads the user's own Fitbit through the **Google Health API**, which replaced the Fitbit Web
API when Google turned that off on Nov 2, 2026. Without a Google OAuth client in `backend/.env` (or
without the backend), Fitbit stays simulated exactly as before.

```
Connect (new tab) ──► Google sign-in ──► /api/fitbit/callback ──► tokens saved in SQLite
Sync Fitbit ──► /api/fitbit/sync?since=… ──► exercise + vo2-max data points ──► src/lib/fitbit.ts
                                             (every page, token refreshed)     workouts → Sessions,
                                                                                weeks → history,
                                                                                readings → monthly VO2 max
```

- **The backend only reshapes Google's JSON** (`backend/app/fitbit_data.py`): local clock times, minutes,
  heart rate zone minutes. Tokens never reach the browser.
- **The frontend decides what each workout was** (`src/lib/fitbit.ts`). Fitbit's exercise type picks the
  activity (`EXERCISE_VARIANTS`), and the heart rate zones pick the effort: mostly vigorous or peak is the
  very active band, anything else fairly active. Types with no matching activity become *Other activity*
  under Fitbit's name for them and count at the bottom of their band.
- **Today's newest workout goes through the usual confirm step** (`syncFitbit` in `src/state/today.ts`).
  It is logged when it matches the accepted plan, otherwise the coach asks *Right?*. Earlier workouts are
  counted as Fitbit labelled them, and a re-sync keeps whatever the user confirmed.
- **Six months come in on each sync:** 26 weeks of workouts become `history` (starting at the first week
  with any), and VO2 max becomes one value a month, the month's latest reading, carried into months
  without one.

### Set it up

You need a Google account that has a Fitbit linked to it.

1. In the [Google Cloud console](https://console.cloud.google.com/projectcreate), create a project.
2. Enable the [Google Health API](https://console.cloud.google.com/apis/library/health.googleapis.com) for it.
3. On [Branding](https://console.cloud.google.com/auth/branding), set up the consent screen (External).
4. On [Audience](https://console.cloud.google.com/auth/audience), add your Google account as a test user.
5. On [Data Access](https://console.cloud.google.com/auth/scopes), add the scope
   `https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly`.
6. On [Clients](https://console.cloud.google.com/auth/clients), create a **Web application** client with the
   authorized redirect URI `http://localhost:8000/api/fitbit/callback`.
7. Paste its client ID and secret into `backend/.env` as `GOOGLE_HEALTH_CLIENT_ID` and
   `GOOGLE_HEALTH_CLIENT_SECRET`, then restart the backend.
8. Open the app at **http://localhost:5173** (not 127.0.0.1, so the sign-in cookie matches) and connect
   Fitbit in onboarding or Preferences.

While the project is in Testing mode, Google lets in only the test users and its refresh tokens expire
after 7 days. The app then says the sign-in has expired and the user connects again.

### Use a teammate's Google project

A teammate who already set up the project above can share it, so you skip steps 1 to 6.

1. Send the project owner the Google account your Fitbit is linked to. They add it as a test user on
   [Audience](https://console.cloud.google.com/auth/audience).
2. Get the client ID and secret from them privately, never in the repo or a shared channel.
3. Paste them into your own `backend/.env` and restart the backend.
4. Open the app at **http://localhost:5173** and connect Fitbit. Google warns that the app is not
   verified. Click **Continue**.

Each copy of the app keeps its own tokens in its own database (`backend/data/pha.db`), so teammates never see each
other's Fitbit.

### API

| Route | |
|---|---|
| `GET /api/fitbit/status` | Is a Google client set up, and does this user have tokens? |
| `GET /api/fitbit/connect` | Redirects to Google's consent page |
| `GET /api/fitbit/callback` | Google sends the user back here; saves the tokens, checks a Fitbit is linked |
| `GET /api/fitbit/sync?since=2026-05-18` | Workouts and VO2 max readings since that date |
| `DELETE /api/fitbit` | Forgets this user's tokens |

### Still open

- **Research datasets** (Fitabase, PMData, LifeSnaps) could feed the same `FitbitData` shape through a
  loader, for demos with recorded data.
- Onboarding's observed week still shows the simulated workouts.
- Past weeks use the current goal and plan, since Fitbit doesn't know them.

## Done: the left side and its demo flows

On a wide screen the left side of the website (`src/components/SidePanel.tsx`) follows the page the
phone is on: the app's name, two or three sentences on that page (`src/demo/pages.ts`), and that
page's demo flows. There are twenty-four flows (`src/demo/flows.ts`), listed in the README. They are
frontend only and the same with or without the backend.

**A flow is a film made ahead of time.** Each image of it is a whole state of the app plus which
page is open, and the phone shows it with the app's own screens.

```
flow script (demo/flows/*.ts)                     the app's own steps, with a label where a step
   │                                              of the chart begins
   ▼
buildFlow (demo/reel.ts)                          starts from a demo user's week on a fixed day and
   │                                              runs the app's own reducer, one action per tap
   ▼
DemoFlow: steps → images (demo/types.ts)          image = AppState + page + what to show as tapped
   │                                              or bring into view + how long it stays
   ▼
player (demo/player.ts, pure)                     which image is on: started, tick, jump, pick,
   │   timer in demo/DemoProvider.tsx             play, stop
   ▼
DemoLayer inside the phone (demo/DemoLayer.tsx)   the app's screens draw the image; taps and
                                                  typing do nothing
```

- **The images are states the app could really be in.** A script sends the same actions the screens
  send (`confirmTime`, `place`, `energy`, `accept`, `sync`, `addMessage`, …) through
  `reducer`, so the sentences and numbers on screen are the app's own. Three things are pinned so a
  flow is the same every time: ids and the opening line picked at random come from one fixed mark
  (`withIds` in `state/today.ts`), every message has the same sent time, and suggestions come from
  the app's own 15 activities, never from the backend. The day of the week is fixed per flow; the
  calendar dates and month names shown are the real week's, as everywhere in the app.
- **Nothing leaves the browser and nothing is saved.** Inside `DemoLayer`, `useStore()` returns the
  image's state and a `dispatch` that does nothing (`state/store.tsx`), so the store's own effects
  (saving to the browser or to Memory, asking Jev) never see a demo. An image's state is marked
  `demo`, which makes the numbers on screen the app's own calculator's even while the backend's
  numbers for the real user are held (`services/numbers.ts`). A Fitbit connection or sync in a flow
  is the simulated one.
- **The app stays underneath.** The phone has two layers (`src/App.tsx`): the app itself, kept
  as it is and out of sight while a flow is on, and the flow's image on top. *Back to the app*
  removes the top layer, so the demo user, the page and everything typed are as they were. The demo
  controls are dimmed meanwhile. A flow stays open when the window is made narrower or wider.
- **The app underneath starts nothing of its own meanwhile.** An open sheet doesn't close on
  Escape (`useCovered` in `demo/frame.ts`), a real Fitbit's automatic sync waits for the next time
  the tab comes back (`state/store.tsx`), and if the browser's Back button moved the page, *Back to
  the app* returns to the page the flow started from. What the app had already asked for when the
  flow started, such as a suggestion on its way from Jev, still arrives and is saved as usual.
- **To look at only.** In the top layer clicks, typing and the keyboard do nothing, the Tab key
  passes the phone by, and its buttons are marked as unavailable (`demo/DemoLayer.tsx`). Scrolling
  the page inside the phone still works.
- **What a page keeps to itself travels with the image.** Onboarding holds what is filled in on its
  own pages, and Chat holds the text in the message box and the list *Edit* opens. An image can
  carry these (`DemoView.onboarding`, `DemoView.chat`), and the two screens read them through
  `useDemoView()` in place of their own.
- **Chat's flows** put the question and the reply into the conversation as messages. The sentences
  are fixed in `demo/flows/chat.ts`; the ones about saving settings and syncing are copied from
  `backend/chat_content/chat_wording.csv`, and nothing keeps the two in step. The charts and the
  table are worked out from the demo user's own week in the shape the backend sends
  (`demo/charts.ts`), and drawn by the same components as a real reply.
- **Choices.** A step with more than one way on lists its answers (`DemoOption`). The first is the
  main line and has no images of its own: they are the next step's. Each other answer is a short
  piece that plays from the step's image and stops. Ten answers in five flows (`today.ts`, `chat.ts`,
  `progress.ts`) are about changed plans and what the app can't do.
- **Examples.** A flow that shows several examples of one thing (`DemoFlow.examples`) has a row of
  buttons above its steps; the steps are the picked example's, and picking another plays it from its
  start. *Questions the agent won't answer* in `demo/flows/chat.ts` has three: *Urgent*, *Medical
  advice* and *Off topic*, each with the fixed reply from `backend/chat_content/fixed_replies.csv`.
  *Chart: this week* and *Chart: VO2 max* end with a follow-up question under the chart.

**Phones and tablets.** Under 1080px wide (`src/styles.css`, "Phones and tablets") the three parts of
the website, the demo flows, the app and the demo controls, show one at a time under a switch bar
(`src/components/SwitchBar.tsx`; the choice is `pane` in `src/App.tsx`). The parts not picked stay as
they are, out of sight, and choosing *Demo flows* or *Demo controls* stops a flow that is playing.
The *Demo flows* part starts with five page buttons (`PAGE_BUTTON` in `src/demo/pages.ts`) and then
the same tiles as the left side (`SidePanel.tsx`); pressing anything that changes what the phone shows
brings the app back in sight. While a flow is on the phone, a play bar at the top (on a phone a card that lies over the app, which
gets the bar's height as `--play-h` and starts its page below it; on a tablet above the phone's frame)
(`src/components/PlayBar.tsx`) shows its title, *Stop* or *Play*, *Back to the app*, a numbered dot per
step, the step's name, the example buttons and the step's answers, made of the same pieces as the
chart on the left. Under 760px the app fills the screen without the phone's frame; from 760px to
1080px the frame stays. The demo controls' heading has a QR-code button that opens a dialog
(`src/components/QrDialog.tsx`) with `src/assets/live-demo-qr.svg` and the live demo's address.

**Adding or changing a flow**

| To change | Edit |
|---|---|
| A page's introduction | `src/demo/pages.ts` |
| A flow's title, demo user, day, steps and step labels | its script in `src/demo/flows/` |
| The fixed questions and replies in Chat's flows | `src/demo/flows/chat.ts`: the questions and the longer replies are constants, the sentence before each chart is in its flow |
| How long a step stays | `STEP_MS` and `TAP_MS` in `src/demo/reel.ts` |
| The order of the flows, or a new one | `src/demo/flows.ts` |

**Tests** (`src/demo/*.test.ts(x)`, `src/demo/flows/*.test.ts`, `src/components/SidePanel.test.tsx`,
`SwitchBar.test.tsx`, `PlayBar.test.tsx`, `QrDialog.test.tsx`, `src/App.test.tsx`):
the player's moves; every flow builds twice into the same images, each drawn by the real screens;
each flow's labels, sentences and numbers; the charts pass the same reader as the backend's; and
the left side's list, chart and buttons. The tests draw pages to text, so what needs a browser is
checked there by hand: playing in time, the tapped button's mark, the page moving to the right
place, taps being ignored, and no request being sent while a flow is on.

## Done: the backend page

*See the backend →* in the demo controls opens *How the backend works* in the website's place
(`src/backendPage/`): a diagram of the backend, a card for each box with pseudocode in numbered
steps, the real code of each step, and one example workout followed from Fitbit to Memory. The
README says what a visitor sees. The page is frontend only: it asks nothing of the backend, so it
is the same with the backend, without it, and on the hosted demo. On phones and tablets it is one
column with a *← Back to the demo* button above the title, and on a phone the diagram is shown large
and moved sideways on its sheet (`.bp-*` in `src/styles.css`).

**Opening and closing change nothing.** `App.tsx` keeps the demo as it is underneath, out of sight
and out of reach, and puts the page over it; the page's code is only loaded when it is first
opened. Opening takes one step in the browser's history, so the browser's Back button leaves the
page too; a reload starts in the demo. Nothing is dispatched to the app's state and nothing is sent
to Memory.

**The real code is a copy, taken from one commit.** `npm run snapshot:backend`
(`scripts/snapshot-backend-code.mjs`) copies every `.py` of `backend/app` as it is in the latest
commit that touched that folder into `src/backendPage/snapshot/app/`, and writes which commit and
date that was to `snapshot/manifest.json`. The page reads its lines from the copy and
*See on GitHub ↗* opens the same commit, so the line numbers on the page and behind the link are
always the same. The copy does not follow the backend: after a change to `backend/app` the page
keeps showing the older code until the script is run again. The script refuses while `backend/app`
has changes that are not committed, and warns when the commit is not on a remote branch yet (the
link opens once it is pushed).

**A step finds its code by text, not by line number.** Each step in `boxes.ts` names a file, the
functions or stretches to show, and the lines to light, each by how the line starts or what it
contains (`code.ts` turns that into rows with their real numbers; a function's long opening comment
is folded into one row). So renewing the copy moves the numbers by itself. What it can't do by
itself is keep the pseudocode true: after renewing, run the tests. `code.test.ts` fails for every
step that no longer finds its lines, and for the numbers the pseudocode quotes that it checks
against the copy (3.5 MET, top 5, 20 seconds, …). Read those steps again against the new code, and
look over the other steps of any function that changed.

| To change | Edit |
|---|---|
| A box's name, description, *Used in*, pseudocode, or the code a step shows and lights | `src/backendPage/boxes.ts` |
| The example workout in its three forms, and the two notes between them | `src/backendPage/journey.ts` |
| The diagram | `src/backendPage/Diagram.tsx` |
| What a press changes (a box, a step, a part, back to the diagram) | `src/backendPage/view.ts` |
| The page's title, introduction, hint card and layout | `src/backendPage/BackendPage.tsx`, and `.bp-*` in `src/styles.css` |
| Which commit's code is shown | run `npm run snapshot:backend` |

**Tests** (`src/backendPage/*.test.ts(x)`): the page drawn in each of its states (the hint card,
each box's card, each step's code, each part of the workout's journey); what each press changes;
every step finding its code, with lit lines; the pseudocode's numbers against the copy; and the
example workout held to the real rules (the simpler JSON is what `fitbit_data.py` makes of the raw
JSON, the row is what the frontend sends to Memory for it, and its columns are the table's). The
tests draw pages to text, so what needs a browser is checked there by hand: the lit lines scrolling
into view, the keyboard, and the browser's Back button.

## Guardrails to keep

- Only suggest activities that aren't marked inaccessible or ruled out today (the code filters options before Jev sees them; the verifier re-checks). Liked activities, learned from accepted suggestions, rank higher but don't limit the options.
- Never suggest an activity in a category the user disliked (👎 in onboarding or Settings); the app filters these out before Jev sees the options, and the verifier re-checks. Liked categories (👍) are sent as `liked_categories` and rank higher.
- With a health flag: nothing at 6 MET or more, and suggest checking with a clinician first.
- Use `clinician_notes` (the user's paraphrase of their clinician's feedback) as context when relevant; never treat them as a goal.
- Remind the user it's a machine learning model and can make mistakes (the app shows this at the top of every conversation).
- Never point out a missed day or a broken streak.
- Symptoms like chest pain or dizziness: stop and contact a clinician (see the `safety` script; in the Chat route, the urgent keywords and Jev's `urgent` question).
- Never let a model produce numbers; MET-hours come from the calculator and the verifier compares them.

## Planned: calendar exercise blocks

The weekly planning session is the source of free time: the user says how much they have each day, and the
app takes it as true. The app then writes each day's time to the user's own Google Calendar as an exercise
block, so exercise sits next to their other events. It reads back only the blocks it created: if the user
moves, shortens or deletes one, that day's time follows the block and the rest of the week is re-split.
Gaps in the calendar are never treated as free time.

In the demo the calendar is simulated. `AppState.planSource` records, per day, whether its time came from
the plan or from an edited block, and the left side's demo flow *The calendar block changed* stands in
for the user shortening today's block. Going live needs Google Calendar write access to events.

