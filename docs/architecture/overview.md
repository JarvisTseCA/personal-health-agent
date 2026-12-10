# Architecture overview

VO2 Max Pal is a frontend that runs on its own, and an optional backend that makes the suggestions,
remembers the user and answers in Chat.

| Part | What it is | Where |
|---|---|---|
| Frontend | React and TypeScript, built with Vite: the app, its demo flows, the demo controls and the backend page | `src/` |
| Backend | Python (FastAPI) with one SQLite file | `backend/` |
| Activity table | The 2024 Adult Compendium's activities, each marked with where it can be done | `activity_tables/` |
| Jev | TypeSafe AI's System One model. It answers multiple-choice questions with a probability for each option, and doesn't write text | called by the backend |
| ChatGPT | Writes the Chat replies | called by the backend |
| Google Health API | The user's own Fitbit workouts and VO2 max | called by the backend |

## Two ways to run, one switch

When the app opens it asks once whether the backend answers.

- **Without the backend** (the live demo on GitHub Pages): the app remembers the user in the
  browser, works the numbers out itself, picks with the in-app ranker and answers in Chat from its
  script.
- **With the backend** (on a laptop): Memory remembers the user, and the backend works out every
  number on the screens, suggests, and answers in Chat. The frontend shows them and collects input.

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
   │      without the backend: the in-app ranker picks            lib/suggest.ts
   │      with the backend: only the check-in is sent, the card   services/backend.ts → backend/
   │      waits, and the pick shown is the backend's              (POST /api/suggest/memory)
   │
   └─► agentFor(session).reply(history, ctx)   (Chat tab)          services/agent.ts
          without the backend: MockAgent picks a scripted reply   services/mockResponses.ts
          and streams it word by word
          with the backend: MemoryAgent sends the message to      backend/ (POST /api/chat/memory)
          the backend: two checks, then a model writes the reply
```

## The model chooses, the code calculates

- **Jev only picks from options the code has already filtered.** Its answer is a probability for
  each option, and code decides what to do with it.
- **ChatGPT writes sentences, never numbers.** The numbers it is given are the ones on the screens,
  and nothing it writes is read as a change to the user's settings.
- **Every number comes from a calculator in plain code.** There are two, held to the same examples
  in `shared_examples/`: `src/lib` when the app runs on its own, and `backend/app/calculator.py`
  and `progress.py` when it runs with the backend.

That keeps the numbers correct and testable no matter which model is used.

The team's workflow doc describes two agents and a calculator: a coach that talks to the user, a
calculator, and a verifier that checks the coach's plan. In the code, the coach's pick comes from
Jev or from the in-app ranker, the calculator is code, and the verifier's checks are code as well
(`verifySuggestion` in `src/lib/verify.ts`), which the tests run on the app's own picks. No second
agent runs.

## Rules the code keeps

- Only suggest activities that aren't marked inaccessible or ruled out today: code filters the
  options before Jev sees them. Liked activities rank higher but don't limit the options.
- Never suggest an activity in a category the user disliked (👎 in onboarding or Settings): these
  are filtered out before Jev sees the options. Liked categories (👍) rank higher.
- With *Health condition* on: nothing at 6 MET or more.
- Use `clinician_notes` (the user's own account of their clinician's feedback) as context when
  relevant; never treat them as a goal.
- Remind the user that AI can make mistakes: the app shows this at the top of every conversation.
- Never point out a missed day or a broken streak.
- Symptoms like chest pain or dizziness: stop and contact a clinician. Without the backend this is
  the script's `safety` reply; with it, the urgent keywords and Jev's `urgent` question, in Chat and
  on Today.
- Never let a model produce a number: MET-hours come from the calculator.

## Code map

**Frontend** (`src/`)

| Folder | What is in it |
|---|---|
| `lib/` | Pure logic, unit-tested: activities and MET values, MET-hours, daily targets, streaks and trophies, goal rules, equipment, moves and how-to videos, reading clinician feedback, the in-app ranker, the verifier's checks, reading Fitbit workouts, weeks by month |
| `state/` | The app's state (React context and reducer), the Today flow (`today.ts`), the session with Memory (`memorySession.ts`), shared types |
| `services/` | What the screens ask: the agent for Chat (`agent.ts`: `MockAgent` without the backend, `MemoryAgent` with it), the scripted replies (`mockResponses.ts`, `answers.ts`, `clinicianChat.ts`), the context and the numbers (`context.ts`, `numbers.ts`), the calls to the backend (`backend.ts`, `memoryClient.ts`, `fitbit.ts`, `todayRead.ts`), saving in the browser (`store.ts`), and the briefs (`prompts.ts`) |
| `screens/` | One file per screen or bottom sheet |
| `components/` | Flame, trophy and month calendar, VO2 max card, video card, AI notice, week bars, time options, icons, sheet, the demo controls, the left side, the QR code dialog, and for phones and tablets the switch bar and the play bar |
| `data/` | The demo users: about six months of past weeks and this week each, sign-in days, equipment and monthly VO2 max estimates |
| `demo/` | The demo flows the left side plays on the phone |
| `backendPage/` | The backend page, with `snapshot/`, a copy of the backend's code taken from one commit |

**Backend** (`backend/app/`)

| File | What it does |
|---|---|
| `main.py` | The API routes, and what happens when the backend starts |
| `schemas.py` | Request and response shapes |
| `db.py` | SQLite: the connection, the log of every prompt and answer, the activity table, the Fitbit tokens |
| `jev.py` | Calls Jev with the API key; the mock used when there is no key |
| `activities.py` | The activity table: copies the CSV into SQLite when the backend starts, and picks the rows that fit a user today |
| `prompt.py` | Builds the prompts for a suggestion. **Edit this to tune them** |
| `suggest.py` | Turns Jev's answers into a pick and its backups |
| `challenge.py` | *Up for a challenge*: the aim of 1.5× today's target |
| `memory.py` | Memory: its tables; store, read, take one entry out, forget a user |
| `memory_suggest.py` | From the check-in and Memory to the request a suggestion needs |
| `memory_numbers.py` | All the numbers for one day in one piece; and the recent part of Memory, as the app is given it |
| `calculator.py` | This week's numbers: each day's target, what is left, today's share |
| `progress.py` | The streak, trophies, past weeks, months, the goal offer |
| `today_read.py` | Reads a typed answer on Today with Jev |
| `chat_rules.py`, `chat_gate.py` | Chat's two checks: the urgent keywords, and Jev's three yes/no questions with their thresholds. **Edit `chat_gate.py` to tune the questions** |
| `chat_settings.py` | Chat: the questions that tell whether the user asked to change a setting, and the changes offered to confirm |
| `chat_data.py`, `chat_show.py` | Chat: the four contents the user can be shown, and how the model picks one |
| `chat_prompt.py`, `memory_chat.py`, `chat_writer.py` | Chat: the system prompt, what the model is told about the user, and the call to ChatGPT |
| `chat_wording.py`, `chat_replies.py` | Chat: read the fixed sentences and the three fixed replies from `backend/chat_content/` |
| `google_health.py`, `fitbit_data.py` | Fitbit: the calls to the Google Health API, and its JSON reshaped into plain rows |

Outside those two folders: `activity_tables/` (the CSV and `update_table.py`), `backend/chat_content/`
(the wording of the Chat route, editable without code), `shared_examples/` (the examples both
calculators are held to), `personas/` (the team's persona sheet), `scripts/` (the walkthrough
script and the one that renews the backend page's copy), `render.yaml` (hosting the backend) and
`.github/workflows/` (CI, and publishing the live demo).

## The other pages

| Page | What it covers |
|---|---|
| [Today](today.md) | How a pick is made, with and without the backend; typed answers; the ring and a day off |
| [Memory and the numbers](memory.md) | What the backend remembers, how a step is saved, and the rules the numbers follow |
| [Chat](chat.md) | The two checks, the model that writes, changing a setting, showing the user's data |
| [Fitbit data](fitbit.md) | From the Google Health API to workouts, weeks and VO2 max |
| [The demo website](demo-website.md) | The demo flows, phones and tablets, and the backend page |
| [API and settings](api.md) | Every route, every setting, and the database's tables |
