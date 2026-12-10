# Test the app

This guide is for working on the code: the automated tests, the rules to check on a pick, and the
walkthrough script. For example inputs to try the app by hand, see
[Testing instructions](../testing-instructions.md).

## Automated tests

```bash
npm test && npm run typecheck && npm run build     # the frontend, from the repo root
cd backend && python3 -m pytest -q                 # the backend, inside its virtual environment
```

CI (`.github/workflows/ci.yml`) runs the frontend tests, the build and the backend tests on every pull
request and on every push to `main`. The tests never call Jev or ChatGPT, with or without keys in
`backend/.env`.

What they cover:

- **The math and the rules** (`src/lib`): MET-hours, daily targets, streaks and trophies, the goal
  rules, equipment, the in-app ranker, and the checks in `src/lib/verify.ts` run on the ranker's picks.
- **The Today flow** (`src/state`) and the screens.
- **The demo flows and the backend page** (`src/demo`, `src/backendPage`): every flow builds twice into
  the same images, and every step of the backend page finds its code.
- **The backend** (`backend/tests`): the routes, the activity table's filter, Memory, the calculator
  and Chat's checks.
- **The two calculators agree.** The frontend's and the backend's are held to the same examples in
  `shared_examples/`, each by a test of its own.

The frontend tests draw pages to text, so what needs a browser is checked by hand. The lists are in
[The demo website's architecture](../architecture/demo-website.md): one under the demo flows and one
under the backend page.

## Rules to check by hand on any pick

- never from a 👎 category
- nothing at 6 MET or more with *Health condition* on
- under 3.5 MET after *Something hurts*
- indoors after *Weather*

## The walkthrough script

`scripts/phase3_walkthrough.py` drives the real app in a browser, with the backend running and Jev
mocked or live.

**It needs updating before it can run again.** The app has changed since the script was written:

- It presses *Verifier checks* and *Start today's check-in over* in the demo controls. The first
  button no longer exists, and the second is now *Restart check-in*.
- It reads the verifier's results from the page, and the page no longer shows them.
- It reads what the backend saved under the browser's id. The app now keeps each demo user's Memory
  under that id followed by the demo user's id.

What it does:

- **Who and where:** seven runs (the five demo users from the persona sheet: Maya, Alex, Jordan, Sam
  and Priya; Fresh start; and Alex with a health flag) × three places × three energy levels ("Up for
  a challenge", "Normal", and "pretty tired" typed in).
- **Declines:** each decline reason once per demo user.
- **Dislikes:** Running is marked 👎 for everyone.

For every pick it checks that:

- the pick came from the table and has up to four backups
- the verifier passes
- nothing comes from a 👎 category
- nothing outdoor-only is suggested indoors
- nothing vigorous (6 MET or more) is suggested with a health flag
- the next pick follows each decline

Its last run was on Nov 22, 2026, with the backend on a laptop and Jev mocked: **80 picks, 0 problems,
0 page errors, 0 fallbacks.**

| Check | Result |
|---|---|
| 45 check-ins | All from the table, each with 2 backups, verifier all pass |
| Energy | Challenge 5.8 to 7 MET · Normal 4 to 4.8 · Low 3.5 |
| Health flag | Highest pick 5.8 MET |
| 👎 Running | Never suggested |
| "No time" | Time drops to 10 min |
| "Too tired" | Lighter (4 → 3.5 MET) |
| "Not in the mood", "Can't access it" | A different activity |
| "Did this recently" | A different category |
| "Weather" at Outside | An indoor pick, with `indoor_only` sent |
| "Something hurts" | Gentle desk moves (2.3 MET) |

The mock isn't a test of pick quality: with no likes it always starts from the first category, so
most first picks were Bicycling. Variety and fit are what a run with the real Jev shows.

**To run it, once it is updated:**

```bash
pip install playwright && python -m playwright install chromium   # first time only
# with the backend running:
npm run build && npm run preview                                    # http://localhost:4173
python scripts/phase3_walkthrough.py                                # --headed to watch it
```

It uses a fresh browser profile, so your own saved state isn't touched. It prints a summary and
writes every pick to `walkthrough.json` (git-ignored). It exits with an error if anything failed.

### With the real Jev

1. Put `TYPESAFE_API_KEY` in `backend/.env`, restart the backend, and check that `/api/health` says
   `"jev": "live"`.
2. Set a spending limit on the TypeSafe AI account first. One walkthrough is 80 picks, and each pick
   is up to 3 Jev calls.
3. Run the walkthrough. Write down from its summary the problems, if any, and the median and slowest
   wait. Today waits 10 seconds for a pick (`TABLE_WAIT_MS` in `src/state/suggestSource.ts`).
4. For a few picks, read Jev's answers in the backend's terminal (the whole prompt and answer with
   `LOG_LEVEL=DEBUG` in `.env`). Do they make sense for the demo user, the place and the energy?

## A day of real use

The tests and the script don't judge whether a pick suits the person. For that, use the app for a
full day with the backend running, so that picks come from the activity table (*Suggestions from* in
the demo controls says so). Note anything odd, with the time and a screenshot, in a GitHub issue:

- a pick that doesn't fit the place, time or energy
- a wait that feels long
- a decline that didn't change the next pick
- wording that's unclear
- an error toast
