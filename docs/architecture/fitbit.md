# Fitbit data

The backend reads the user's own Fitbit through the **Google Health API**, which replaced the Fitbit
Web API. Without a Google OAuth client in `backend/.env`, or without the backend, Fitbit is simulated
(`src/data/mockFitbit.ts`), and the demo controls' small print says so.

To set a real Fitbit up: [Run the app on your computer](../guides/run-locally.md#a-real-fitbit).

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
- **Past weeks are shown against the current goal and plan**, since Fitbit doesn't know what they
  were at the time.
- **After a pick from the activity table, a real workout is asked about.** A real workout is matched
  to the app's own activities, and a pick from the table is not one of them. So the agent asks
  *Right?* where it would log a workout that matches the plan. The simulated sync logs it directly.

The five routes (`/api/fitbit/status`, `connect`, `callback`, `sync` and `DELETE /api/fitbit`) are
in [API and settings](api.md#fitbit). Tokens are kept in the `fitbit_tokens` table of the SQLite
file, one set per user.
