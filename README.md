# VO2 Max Pal: Personal Health Agent (demo)

A mobile-style web app that helps busy adults **raise their VO2 max** without having to plan. Each day it
hands the user one workout that fits their time and where they are, learns which activities they like
from their feedback, counts it in MET-hours toward the weekly physical activity guideline (the training that builds VO2
max), and rewards them with a streak for showing up and a trophy for every week they reach their goal.

**Live demo:** https://jarvistseca.github.io/personal-health-agent/ (redeploys on every push to `main`)

To open it on a phone, scan this code:

<img src="src/assets/live-demo-qr.svg" alt="QR code that opens the live demo" width="200">

This is the **demo build**: every screen is interactive, Fitbit data (including VO2 max) is simulated, and
the agent answers from pre-written scripts. It follows the team's *PHA App Workflow* doc. The code is organized
so a real LLM and a database can be plugged in later without rewriting the screens.

**Team:** Mengsha (Kate) Tan (Bio / clinical informatics), Sarah Danziger, MD (medicine / health),
Jarvis Tse (HCI / design / CS), Andy Kim (Biomedical Engineering)

## Run it

Requires Node 18 or newer.

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173). On a laptop you'll see the app inside a
phone frame, with a short introduction of the page and its demo flows on the left and the demo controls on
the right. Under 1080px wide (a phone, a tablet or a narrow window), a bar at the top shows one of the three at
a time, and under 760px the app fills the screen without the phone frame.
To try it on your phone, connect to the same Wi-Fi and open the "Network" URL Vite prints.

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Typecheck and build to `dist/` |
| `npm run preview` | Serve the built app locally |
| `npm test` | Run the unit tests for the MET-hour math, targets, streaks and trophies, goal rules, equipment, ranker and Today flow |
| `npm run typecheck` | TypeScript check only |

**With the Python backend, or with a real Fitbit:** [docs/guides/run-locally.md](docs/guides/run-locally.md).
Suggestions then come from the activity table through Jev, the user is remembered in a database, and a
model answers in Chat. Without the backend, the app works exactly as the demo above.

**Testing, and hosting the backend for the live demo:** [docs/guides/testing.md](docs/guides/testing.md)
and [docs/guides/hosting.md](docs/guides/hosting.md).

## What's in the demo

The app has four tabs, **Today · Progress · Chat · Settings**, with onboarding before them. Around the
app, the website has demo flows on the left, demo controls on the right, and a page that shows how the
backend works.

- [A tour of the app](docs/product/app-tour.md): what the user sees on each page.
- [Design rules](docs/product/design-rules.md): the instruction behind each feature, how the app follows
  it, and how the numbers work.
- [The demo website](docs/product/demo-website.md): the demo flows, the demo controls, phones and
  tablets, and the backend page.

## Project layout

```
src/
  lib/            Pure logic, unit-tested: activities + MET values, MET-hours, daily targets,
                  streaks and trophies, goal rules, equipment, moves and how-to videos,
                  reading clinician feedback, suggestion ranker, verifier checks, weeks by month
  data/           Demo scenarios: about 6 months of past weeks + this week each (shaped like PMData
                  exercise logs), sign-in days, equipment and monthly VO2 max estimates, and the
                  sample photos' scripted analysis (samplePhotos.ts)
  assets/samples/ The built-in sample photos for the equipment upload (home, gym)
  services/
    agent.ts        Agent interface; MockAgent (today) and HttpAgent (example for later)
    answers.ts      Grounded answers to the one-tap questions
    mockResponses.ts  The pre-written Chat-tab script. Edit this to change demo answers
    summary.ts      The last four weeks' numbers, in plain and clinical forms (no page shows them since the Summary page was removed)
    clinicianChat.ts  Chat turns that save the clinician's feedback
    context.ts      Builds the structured user context the agent sees
    prompts.ts      Plain-English task briefs for the coach and verifier agents
    store.ts        Persistence; localStorage today, swap for a database later
  state/          App state (React context + reducer), the Today flow (today.ts), shared types
  screens/        One file per screen / bottom sheet
  components/     Flame, trophy and month calendar, VO2 max card, video card, AI notice, week bars,
                  time options, icons, sheet, demo panel, side panel (the left side), the QR code
                  dialog, and for phones and tablets the switch bar and the play bar
  backendPage/    The backend page ("See the backend" in the demo controls): the diagram, each box's
                  text, pseudocode and the code each step shows (boxes.ts), the example workout
                  (journey.ts), and snapshot/, a copy of the backend's code taken from one commit
  demo/           The demo flows the left side plays on the phone: each page's flows (flows/), how
                  their images are made with the app's own reducer (reel.ts), the player, the
                  rhythm they play to (rhythm.ts, reveal.ts), the finger, and the layer that shows
                  an image on the phone to look at only
docs/architecture/     How the frontend and the backend work
docs/guides/           How to run the app, test it and host the backend
scripts/phase3_walkthrough.py   Drives the app in a browser through every persona, place and decline
scripts/snapshot-backend-code.mjs   Renews the backend page's copy of the code (npm run snapshot:backend)
render.yaml            Render setup for hosting the backend
```

## Next steps

See [docs/architecture/overview.md](docs/architecture/overview.md) for how the frontend and the backend work,
and [CONTRIBUTING.md](CONTRIBUTING.md) for how we work in this repo.

## Disclaimer

Research prototype for demonstration only. Not medical advice.
