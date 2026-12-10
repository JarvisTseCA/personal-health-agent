# VO2 Max Pal: Personal Health Agent (demo)

A mobile-style web app that helps busy adults **raise their VO2 max** without having to plan. Each day it
hands the user one workout that fits their time and where they are, learns which activities they like
from their feedback, counts it in MET-hours toward the weekly physical activity guideline (the training that builds VO2
max), and rewards them with a streak for showing up and a trophy for every week they reach their goal.

**Live demo:** https://jarvistseca.github.io/personal-health-agent/ (redeploys on every push to `main`)

To open it on a phone, scan this code:

<img src="src/assets/live-demo-qr.svg" alt="QR code that opens the live demo" width="200">

This is a **demo build**, and it follows the team's *PHA App Workflow* doc. The live demo runs on its own
in the browser: every screen is interactive, Fitbit data (including VO2 max) is simulated, and the agent
picks and answers from code and pre-written scripts. On a laptop the app can also run with a Python
backend. Then a model (Jev) picks from the full activity table, a database remembers the user, and
ChatGPT answers in Chat.

**Team:** Mengsha (Kate) Tan (Bio / clinical informatics), Sarah Danziger, MD (medicine / health),
Jarvis Tse (HCI / design / CS), Andy Kim (Biomedical Engineering)

## Run it

Requires Node 18 or newer.

```bash
npm install
npm run dev
```

Open the address Vite prints (usually http://localhost:5173). On a laptop you'll see the app inside a
phone frame, with its demo flows on the left and the demo controls on the right.

- **First time here?** [Getting started](docs/getting-started.md) walks through the app step by step.
- **The backend, its keys and a real Fitbit:** [Run the app on your computer](docs/guides/run-locally.md).

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Typecheck and build to `dist/` |
| `npm run preview` | Serve the built app locally |
| `npm test` | Run the frontend tests |
| `npm run typecheck` | TypeScript check only |

## What's in the demo

**The app** has four tabs, with onboarding before them.

| Page | What it does |
|---|---|
| Today | The daily loop: check in (time, place, energy), get one pick, and sync the workout from Fitbit |
| Progress | VO2 max, this week day by day, past weeks and months, the streak and the trophies |
| Chat | Questions in the user's own words. Feedback from the user's clinician comes in here |
| Settings | The user's name, the categories they like and dislike, and the weekly plan |

**Around the app**, the website has three more things.

| Part | What it does |
|---|---|
| Demo flows (left) | Twenty-four short walkthroughs that play on the phone, one feature each |
| Demo controls (right) | Switch demo user and day, and see whether the backend is running |
| The backend page | A diagram of the backend, with pseudocode and the real code for each step |

More: [A tour of the app](docs/product/app-tour.md) · [Design rules](docs/product/design-rules.md) ·
[The demo website](docs/product/demo-website.md)

## How it works

When the app opens it asks once whether the backend answers.

- **Without the backend** (the live demo): the app remembers the user in the browser, works the numbers
  out itself, picks with its own ranker and answers in Chat from its script.
- **With the backend** (on a laptop): the backend remembers the user, works out every number on the
  screens, suggests from the activity table, and answers in Chat.

The key idea is that **the model chooses and the code calculates**. Jev only picks from options the code
has already filtered, and every MET-hour comes from a calculator in plain code.

More: [Architecture overview](docs/architecture/overview.md)

## Documentation

Everything is in [`docs/`](docs/README.md).

| Where | What is there |
|---|---|
| [Getting started](docs/getting-started.md) | A first walk through the app, step by step |
| [`docs/product/`](docs/README.md#what-the-app-does-product) | What the app does: the pages, the design rules, the demo website |
| [`docs/architecture/`](docs/README.md#how-it-is-built-architecture) | How it is built: Today, Memory, Chat, Fitbit, the demo website, the API |
| [`docs/guides/`](docs/README.md#how-to-do-something-guides) | How to run it, test it, and host the backend |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How we work in this repo |

## Project layout

```
src/                 The frontend (React, TypeScript, Vite)
  lib/               Pure logic, unit-tested: MET-hours, targets, rewards, goal rules, the ranker
  state/             The app's state and the Today flow
  services/          The agent for Chat, the calls to the backend, saving in the browser
  screens/           One file per screen or bottom sheet
  components/        Shared pieces, the demo controls and the left side
  data/              The demo users and their simulated Fitbit data
  demo/              The demo flows
  backendPage/       The backend page
backend/             The backend (Python, FastAPI, SQLite)
  app/               The routes, Memory, the calculator, suggestions, Chat, Fitbit
  chat_content/      The wording of the Chat route, editable without code
  tests/             The backend's tests
activity_tables/     The activity table (2024 Adult Compendium) the backend suggests from
shared_examples/     Examples the frontend's and the backend's calculators are both held to
personas/            The team's persona sheet
scripts/             The walkthrough script, and the one that renews the backend page's code
docs/                The documentation
render.yaml          Render setup for hosting the backend
```

## Next steps

- **Host the backend** so the live demo runs with it. Today the live demo runs on its own in the browser.
  The steps are in [Host the backend for the live demo](docs/guides/hosting.md).

### Future

- Write each day's exercise time to the user's own Google Calendar. The calendar is simulated today.
- Send a real reminder for *Remind me later*.
- Import the user's schedule.
- Use location to know which activities are nearby.
- Use weather to swap in indoor options.
- Filter suggestions from the activity table by the equipment the user has.

## Disclaimer

Research prototype for demonstration only. Not medical advice.
