# Test the app

This guide covers the automated tests and the rules to check on each pick.
For example inputs to try the app by hand, see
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

## A day of real use

To judge whether a pick suits the person, use the app for a full day with the backend running
so that picks come from the activity table (*Suggestions from* in
the demo controls says so). Note anything odd, with the time and a screenshot, in a GitHub issue:

- a pick that doesn't fit the place, time or energy
- a wait that feels long
- a decline that didn't change the next pick
- wording that's unclear
- an error toast
