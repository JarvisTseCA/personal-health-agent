# Run the app on your computer

The app has two parts. The **frontend** is the website: the app in a phone frame, its demo flows and
the demo controls. It runs on its own. The **backend** is optional. With it, suggestions come from the
activity table through Jev, the user is remembered in a database, and a model answers in Chat.

New to the project? [Getting started](../getting-started.md) walks through the app once, step by step.

## The frontend

Requires Node 18 or newer (CI uses 22).

```bash
npm install
npm run dev
```

Open the address Vite prints (usually http://localhost:5173). On a laptop the app is inside a phone
frame, with the page's introduction and its demo flows on the left and the demo controls on the right.
Under 1080px wide (a phone, a tablet or a narrow window) a bar at the top shows one of the three at a
time; see [The demo website](../product/demo-website.md). To try it on a phone, connect to the same
Wi-Fi and open the "Network" address Vite prints.

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Typecheck and build to `dist/` |
| `npm run preview` | Serve the built app locally |
| `npm test` | Run the frontend tests |
| `npm run typecheck` | TypeScript check only |
| `npm run snapshot:backend` | Renew the backend page's copy of the backend's code ([why](../architecture/demo-website.md#the-backend-page)) |

## The backend

Requires Python 3.9 or newer (CI uses 3.12). From the repo root:

```bash
cd backend
python3 -m venv .venv                        # first time only
source .venv/bin/activate                    # Windows: .venv\Scripts\activate
pip install -r requirements.txt              # first time, and after requirements.txt changes
cp .env.example .env                         # first time only; the keys go in this file
uvicorn app.main:app --reload --port 8000
```

In a second terminal, from the repo root, run `npm run dev` as usual. Vite forwards `/api` to the
backend on port 8000. If the app was already open, reload the page: it asks once, when it opens,
whether the backend answers.

### Keys

The backend runs without any key. Each key in `backend/.env` (git-ignored) turns one real service on:

| Setting | With it | Without it |
|---|---|---|
| `TYPESAFE_API_KEY` | Jev answers: Today's suggestions, typed answers on Today, and Chat's checks | A local mock answers in Jev's format, from fixed rules, at no cost |
| `OPENAI_API_KEY` | ChatGPT writes the Chat replies | A message that passes the checks gets a placeholder reply |
| `GOOGLE_HEALTH_CLIENT_ID`, `GOOGLE_HEALTH_CLIENT_SECRET` | A real Fitbit can be connected ([below](#a-real-fitbit)) | Fitbit stays simulated |

The backend reads `.env` only when it starts, so restart it after a change. Every setting is listed
in [API and settings](../architecture/api.md#settings).

With both keys, a Chat message can make one Jev call and one ChatGPT call, so typing in Chat costs a
little each time. The user's data (name, progress, clinician notes; simulated in the demo) goes to
OpenAI together with the conversation. Set a spending limit on each account.

### Check that it is running

Open http://localhost:8000/api/health while the backend runs:

```json
{"ok": true, "jev": "live", "model": "jev-latest", "chat_writer": "ChatGPT gpt-6-luna"}
```

- `"jev"`: `"live"` with the Jev key, `"mock"` without it. If it says `"mock"` with a key in place,
  check the line in `backend/.env` and restart the backend.
- `"model"`: the Jev model the backend asks for (`JEV_MODEL`). It shows even when mocked.
- `"chat_writer"`: the model that writes Chat replies, or `"placeholder"` without `OPENAI_API_KEY`.
- No page at all: the backend isn't running, and the app runs on its own.

The demo controls say the same. *Suggestions from* reads *The activity table (backend)*, and
*Backend status* has four lines:

| Line | Reads |
|---|---|
| Backend | *Connected* |
| Jev | *Live* or *Mock* |
| Chat replies | *ChatGPT* or *Placeholder* |
| Fitbit | *Simulated*, *Real, connected* or *Real, not connected* |

Without the backend the box has one line: *Not running. The app runs on its own in this browser.*

The backend's terminal prints each step of a suggestion and of a Chat message, with how long each
Jev call took. `LOG_LEVEL=DEBUG` in `.env` adds the full prompts and answers.

### What changes with the backend

- **Today** asks the backend for its pick, and the pick comes from the activity table.
- **The user is remembered in Memory**, in the SQLite file `backend/data/pha.db` (git-ignored). Each
  demo user has a Memory of their own. The first time the app opens with the backend it starts as
  *Fresh start*, a new user at the welcome page.
- **Every number on the screens** is worked out by the backend.
- **Chat** takes each message through two checks and then has a model write the reply.

How each of these works: [Architecture overview](../architecture/overview.md).

## A real Fitbit

The backend reads the user's own Fitbit through the Google Health API. You need a Google account
that has a Fitbit linked to it, and a Google OAuth client in `backend/.env`.

### Set up a Google project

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
   Fitbit in onboarding or in Preferences.

While the project is in Testing mode, Google lets in only the test users, and its refresh tokens expire
after 7 days. The app then says the sign-in has expired and the user connects again.

### Or use a teammate's Google project

A teammate who already set up the project above can share it, so you skip steps 1 to 6.

1. Send the project owner the Google account your Fitbit is linked to. They add it as a test user on
   [Audience](https://console.cloud.google.com/auth/audience).
2. Get the client ID and secret from them privately, never in the repo or a shared channel.
3. Paste them into your own `backend/.env` and restart the backend.
4. Open the app at **http://localhost:5173** and connect Fitbit. Google warns that the app is not
   verified. Click **Continue**.

Each copy of the app keeps its own tokens in its own database, so teammates never see each other's
Fitbit. What happens to the data after a sync: [Fitbit data](../architecture/fitbit.md).
