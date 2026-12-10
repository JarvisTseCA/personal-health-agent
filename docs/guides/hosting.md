# Host the backend for the live demo

The live demo (https://jarvistseca.github.io/personal-health-agent/) is the frontend on GitHub Pages.
`.github/workflows/deploy.yml` builds and publishes it on every push to `main`. It runs without a
backend: the app remembers the user in the browser, picks with its own ranker, answers Chat from its
script and simulates Fitbit.

This guide puts the backend online and points the live demo at it. The backend is not hosted yet.
The repo is ready for it, and the steps below need someone with the accounts and the keys. No key
ever goes in chat, in git or in a GitHub variable.

## What the repo already has

| What | Where |
|---|---|
| The backend lets the Pages site call it, from a setting: `ALLOWED_ORIGINS=https://jarvistseca.github.io` (comma-separated for more). Localhost always may | `backend/app/main.py` |
| One user per browser. The built app sends its own id, kept in the browser, with every request, and each demo user's Memory is kept under that id followed by the demo user's id. So visitors don't overwrite each other. `npm run dev` uses the shared id `demo` | `src/services/userId.ts` |
| The demo build reads the GitHub variable `API_BASE`, the address of the hosted backend | `.github/workflows/deploy.yml` |
| A Render setup file (a "Blueprint"): Python, the start command, the health check, and every setting, with the secret ones left for the dashboard | `render.yaml` |

## 1. Choose a plan

Render's Free web services cost nothing, with two catches:

- **They sleep.** A Free service sleeps after 15 minutes without traffic, and the first request
  after that can take up to a minute.
- **Saved data is lost.** Its files, including the SQLite database, are lost on every redeploy,
  restart or sleep.

For a class demo, Free is usually enough:

- open the backend's `/api/health` a minute before presenting, to wake it
- expect saved progress to reset now and then

For progress that lasts, move the service to a paid plan and attach a disk. `render.yaml` has the
disk lines ready to uncomment; set `PHA_DB_PATH=/var/data/pha.db` too. That costs money, so it is
the team's call.

Other hosts (Railway, Fly.io, Cloud Run) work too: start from `backend/` with
`uvicorn app.main:app --host 0.0.0.0 --port $PORT`, deploy the whole repo (the backend reads
`activity_tables/`), and set the same settings as in `render.yaml`.

## 2. Create the service

1. Sign in at render.com with GitHub and allow it to see `JarvisTseCA/personal-health-agent`.
2. **New → Blueprint**, pick the repo and the `main` branch. Render reads `render.yaml` and shows
   one web service, `pha-backend`.
3. Render asks for each secret setting. Enter:
   - `TYPESAFE_API_KEY`: the Jev key
   - `OPENAI_API_KEY`: the OpenAI key, or leave it empty
   - leave the three `GOOGLE_HEALTH_…` settings empty unless you do step 5
4. **Apply.** The first build takes a few minutes. Note the address Render gives the service, for
   example `https://pha-backend.onrender.com`.
5. In each API provider's billing settings, set a monthly spending limit.

## 3. Check the backend

Open `https://<your service>/api/health`. It should say `"ok": true` and `"jev": "live"`. If it
says `"mock"`, the key didn't reach Render: check **Environment** on the service and redeploy.

## 4. Point the demo at it

1. GitHub → the repo → **Settings → Secrets and variables → Actions → Variables** →
   **New repository variable**: `API_BASE` = `https://<your service>/api`.

   This is a variable, not a secret: it ends up in the published JavaScript. Never put a key here.
2. **Actions → Deploy demo → Run workflow** (it also runs on every push to `main`).

The workflow also reads a variable `SUGGEST_SOURCE`. It can stay unset: when the app runs with the
backend, Today's picks come from the activity table either way.

## 5. A real Fitbit on the hosted backend (optional)

1. In the Google Cloud console, on the team's OAuth client
   ([how it is set up](run-locally.md#a-real-fitbit)), add the authorized redirect URI
   `https://<your service>/api/fitbit/callback`.
2. On Render, set `GOOGLE_HEALTH_CLIENT_ID` and `GOOGLE_HEALTH_CLIENT_SECRET`, and set
   `GOOGLE_HEALTH_REDIRECT_URI` to that same address.
3. Only test users on the Google project can connect, and each sign-in lasts 7 days (Google's
   Testing mode).

## 6. Smoke test on the live demo

- [ ] `https://<your service>/api/health` says `"jev": "live"`.
- [ ] In the demo controls, *Backend status* says *Backend: Connected* and *Jev: Live*, and
      *Suggestions from* says *The activity table (backend)*.
- [ ] One check-in at each place (*Indoors, private*; *Indoors, with others*; *Outside*) shows
      "Finding one for you…" and then a pick.
- [ ] A second browser (or a private window) starts fresh, and the first browser's progress is
      still there after a reload.
- [ ] No red errors in the browser console.

## Take the demo off the backend

Delete the variable `API_BASE` and run **Deploy demo**. The live demo then runs on its own in the
browser again, and the backend can stay up or be stopped.

## What to watch

- **Errors:** Render → the service → **Logs**. Look for "No activity in the table fits today" and
  Jev errors.
- **Wait:** each suggestion prints its steps with timings in the same log.
- **Suggestions:** `GET https://<your service>/api/suggestions/log` lists recent prompts and Jev's
  answers. Which picks were accepted and declined is in each user's Memory.
- **Spend:** the TypeSafe AI and OpenAI dashboards, against the limits from step 2.

## Good to know

- **Chat costs a little per message.** With `OPENAI_API_KEY` set on the hosted backend, each message
  a visitor sends can make one Jev call and one ChatGPT call. Without the key, a message that passes
  the checks gets a placeholder reply.
- **Saved data on Render's Free plan** resets now and then (step 1).
