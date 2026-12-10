# API and settings

Every route of the backend (`backend/app/main.py`), every setting it reads, and the tables of its
database. Request and response shapes are in `backend/app/schemas.py`.

A route that works for one user takes `user_id` (the default is `demo`). The frontend sends `demo` in
development, and the browser's own id in a built app; Memory is kept under that id followed by the
demo user's id (`demo.maya`).

## Routes

### Health

| Route | |
|---|---|
| `GET /api/health` | Is the backend up, is Jev live or mocked, and what writes Chat replies? `{"ok": true, "jev": "live" or "mock", "model": …, "chat_writer": "ChatGPT <model>" or "placeholder"}` |

### Suggestions

| Route | |
|---|---|
| `POST /api/suggest/memory` | Today's check-in in, a pick and four backups out, with their MET-hours and today's numbers. Everything else about the user is read from Memory. **The route the app uses when it runs with the backend** ([Today](today.md#a-pick-with-the-backend)) |
| `POST /api/suggest/table` | The same pick from the activity table, with what the user likes and has ruled out sent by the caller ([Today](today.md#the-two-older-routes)) |
| `POST /api/suggest` | Check-in and options in, a pick and two backups out ([Today](today.md#the-two-older-routes)) |
| `POST /api/today/read` | A typed answer on Today → Jev: what kind of message it is, and the fields the buttons would give. 503 without the Jev key ([Today](today.md#a-typed-answer-on-today)) |
| `GET /api/activities` | The activity table. `?place=gym`, `?heading=Bicycling` (repeatable) and `?recommended=false` narrow or widen it |
| `GET /api/suggestions/log?limit=20` | Recent prompts and Jev's answers |

### Chat

| Route | |
|---|---|
| `POST /api/chat/memory` | A Chat message in, the reply out as streamed plain text; what the model is told about the user is read from Memory. **The route the app uses when it runs with the backend** ([Chat](chat.md)) |
| `POST /api/chat` | The same checks and model, with what the model is told about the user sent by the caller as `system`. For trying the checks and the model on their own; the app doesn't use it |

The reply's three headers (`X-Chat-Stopped-By`, `X-Chat-Reply`, `X-Chat-Attached`) are described in
[Chat](chat.md#what-comes-back).

### Memory and the numbers

| Route | |
|---|---|
| `GET /api/memory` | Read Memory: all seven groups, or only the ones asked for (`?group=preferences&group=daily`). With `?date=`: Memory from this week and the 26 before it, and the numbers too |
| `POST /api/memory` | Add to Memory or update it. Send any part of the seven groups; what is left out stays as it is. With `?date=`, the reply has the numbers as they are after the save |
| `DELETE /api/memory/{kind}/{key}` | Take one entry out: a check-in, a suggestion, a workout, a chat message, or what the app keeps under one name in "other" |
| `DELETE /api/memory` | Forget everything Memory holds about this user |
| `GET /api/numbers?date=` | Every number on the app's screens for one day, worked out from Memory |
| `GET / PUT / DELETE /api/state` | The app's state in one piece. The app uses it only when the backend answers but Memory can't be opened |

More in [Memory and the numbers](memory.md).

### Fitbit

| Route | |
|---|---|
| `GET /api/fitbit/status` | Is a Google client set up, and does this user have tokens? |
| `GET /api/fitbit/connect` | Redirects to Google's consent page |
| `GET /api/fitbit/callback` | Google sends the user back here; saves the tokens, checks a Fitbit is linked |
| `GET /api/fitbit/sync?since=2026-05-18` | Workouts and VO2 max readings since that date |
| `DELETE /api/fitbit` | Forgets this user's tokens |

More in [Fitbit data](fitbit.md).

## Settings

### The backend: `backend/.env`

Copy `backend/.env.example` to `backend/.env` (git-ignored). The backend reads it only when it
starts. On a host, set the same names as environment variables.

| Setting | What it does | Without it |
|---|---|---|
| `TYPESAFE_API_KEY` | The Jev key | A local mock answers in Jev's format |
| `JEV_MODEL` | Which Jev model is asked: `jev-latest` (stable) or `jev-preview` (newest) | `jev-latest` |
| `JEV_URL` | The address of the Jev API | TypeSafe AI's own |
| `OPENAI_API_KEY` | The key for the model that writes Chat replies | A placeholder reply |
| `CHAT_MODEL` | Which model writes Chat replies | `gpt-6-luna` |
| `OPENAI_BASE_URL` | Only for a key that goes through another address than OpenAI's | OpenAI's own |
| `GOOGLE_HEALTH_CLIENT_ID`, `GOOGLE_HEALTH_CLIENT_SECRET` | The Google OAuth client for a real Fitbit | Fitbit stays simulated |
| `GOOGLE_HEALTH_REDIRECT_URI` | Where Google sends the user back; it must match the client's authorized redirect URI exactly | `http://localhost:8000/api/fitbit/callback` |
| `PHA_DB_PATH` | Where the SQLite file is | `backend/data/pha.db` |
| `ALLOWED_ORIGINS` | Other websites that may call the backend, comma-separated (the live demo's address on a host) | Localhost only |
| `LOG_LEVEL` | What the terminal prints: `INFO` is a line or two per step, `DEBUG` adds the full prompts and answers | `INFO` |

### The frontend: build variables

Nothing is required. Every `VITE_` variable ends up in the published JavaScript, so a key never
goes here.

| Setting | What it does | Without it |
|---|---|---|
| `VITE_API_BASE` | The backend's address plus `/api`, when it runs somewhere else. The live demo's build takes it from the GitHub variable `API_BASE` | `/api`, which the dev server forwards to port 8000 |
| `VITE_SUGGEST_SOURCE` | `table` or `library`: which of [the two older routes](today.md#the-two-older-routes) the app asks when the backend answers but Memory can't be opened | `library` |

## The database

One SQLite file. The tables are made when the backend starts.

| Tables | What they hold | Made in |
|---|---|---|
| `memory_who`, `memory_preferences`, `memory_preferences_categories`, `memory_preferences_equipment`, `memory_goals`, `memory_daily_check_ins`, `memory_daily_suggestions`, `memory_daily_workouts`, `memory_daily_app_opens`, `memory_health_vo2_max`, `memory_health_heart_rates`, `memory_chat_messages`, `memory_other` | Memory, in its seven groups ([Memory](memory.md#what-memory-holds)) | `memory.py` |
| `activities` | The activity table, copied from the CSV each time the backend starts | `db.py` |
| `suggestion_log` | Every suggestion's prompts, Jev's answers and the result | `db.py` |
| `fitbit_tokens` | Each user's Google tokens | `db.py` |
| `app_state` | The app's state in one piece, behind `/api/state` | `db.py` |
