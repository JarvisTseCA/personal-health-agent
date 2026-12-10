# Chat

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

The checks decide on the last user message alone. Jev is also given the two messages before it as
context (`EARLIER_MESSAGES`). What the model writes is passed on to the user as written; code reads
only the two lines its reply starts with (below).

## The user's data comes from Memory

The backend reads it (`memory_chat.py`), as it does for a suggestion. The app sends
who the user is, which day it is for them and the recent conversation; a request that carries a
prompt or numbers of its own is refused. For a message that passed both checks, the backend reads
the user from Memory and takes the numbers as it works them out for the screens: name, 👍 / 👎
categories, equipment, no vigorous exercise; today's check-in, target, done and still needed, and
what the user turned down today; this week day by day with its workouts; the streak, the trophies,
the last four weeks, VO2 max. MET-hours are given to one decimal, as the screens write them, so a number the
model repeats reads the same as the one on screen. Nothing is read for a message that is stopped.

## Clinician feedback stays with the app

A message that gives the clinician's feedback ("My doctor
said…") is taken in by the app's own script (`src/services/clinicianChat.ts`), with or without the
backend, and doesn't reach the route. The saved notes are in the app's own part of Memory ("other"),
which the backend doesn't read. So the app sends them along with each chat message
(`clinician_notes`), and the model gets them as context: the brief tells it not to treat a note as
a goal. Suggestions made by the backend don't look at the notes.

## Changing a preference or the weekly goal

The code is in `chat_settings.py`. Three settings can be changed
from Chat: 👍 / 👎 on one of the nine categories (or clearing it), "avoid vigorous exercise" (it can
be turned on, and is turned off only in Preferences), and the weekly goal, from 1 to 30 MET-hours in
steps of 0.5. A change takes these steps, and there is no other way:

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

The route itself stores nothing, and the model can't change anything: its brief tells it so,
and nothing it writes is read as a change. A preference Chat can't save (a time of day, a place)
reaches the model, which says sorry and that the app can't save it yet.

## The user's own data, as one of four contents

The code is in `chat_show.py` and `chat_data.py`.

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

## A day without workouts

When the model names a day and Memory has no workout on it, code answers in place of the model's
text. (A day named together with one of the three charts is ignored, and the chart is shown.) With
a Fitbit connected, and the day being today or earlier, Chat offers to get the latest ("Yes, sync" /
"No thanks"); on yes the frontend syncs, waits for it to be saved, and asks again. A typed
message that starts with a yes or a no counts as the button, by the same rule in the frontend and
the backend; anything else is a new question. After
"No thanks", when the sync brought nothing for that day, or with no Fitbit connected, Chat says
"I don't have any data for that day yet."

## The user's name

The user gives a name in onboarding, or later on the Settings tab (a demo
persona has its own). It is kept in Memory with who the user is, and the model is told it with the
rest of the user's data. With no name, nothing addresses the user by one.

## What comes back

Plain text, sent piece by piece as the model writes it. A fixed reply arrives
in one piece. Three response headers say what happened:

| Header | Values |
|---|---|
| `X-Chat-Stopped-By` | `keywords`, `jev` or `none` |
| `X-Chat-Reply` | `urgent`, `medical_advice`, `off_topic`; `model` when the model wrote the reply; `settings` when code wrote it about a change to a setting; `data` when code wrote it about a day without workouts |
| `X-Chat-Attached` | `none`, or what comes with the reply: `confirm_changes`, `chart` or `offer_sync` |

With something attached, the first line of the body is that thing as JSON, and the text starts on
the next line. The frontend checks it field by field; a reply whose attachment it can't read is
shown as a reply that didn't arrive (below).

The app doesn't show which check stopped a message; the fixed reply says what the user needs. It
keeps `X-Chat-Reply` with the message it saves. The backend terminal prints each step, [1] to [5],
and for a message that reached the model, whose data was read.

## In the frontend

The code is in `src/services/agent.ts` and `src/screens/ChatScreen.tsx`. The Chat tab follows the
app's one switch: `agentFor(session)` gives `MemoryAgent` when the app opened with the backend and
`MockAgent` when it didn't.

- `MemoryAgent` first waits until every step taken so far is saved, so the backend reads Memory as
  it is now. It sends the latest 20 messages (`RECENT_MESSAGES`); Memory keeps all of them.
- The conversation is saved in Memory's "chat" group by the app, message by message, the same way
  every other step is saved. The route itself stores nothing.
- A reply from the backend has no quick replies under it, except the buttons of a
  confirmation or of the Fitbit offer while it is the last message. The greeting and the app's own
  scripted replies keep theirs.
- What comes with a reply (the changes to confirm and their answer, a chart, the Fitbit offer) is
  saved with the message, and checked again when it is read back from Memory.
- Each message is sent with its id, which is how the backend finds the charts shown earlier.
- If the backend can't answer (it stopped, or Jev or the model failed), the reply says "I couldn't
  reach the agent just now. Check your connection and try again." That line is kept with the conversation and isn't sent on to the model
  with later messages.

## The wording is in five files

They are in `backend/chat_content/`, so the wording can change without touching
code: edit a file, restart the backend. A file that can't be read stops the backend when it starts
and names the line.

| File | What it holds |
|---|---|
| `urgent_keywords.csv` | One keyword per line: `group, text, together_with`. With `together_with` empty the line is a phrase. With it filled, a word from `text` and a word from `together_with` have to be in the same sentence |
| `fixed_replies.csv` | The three fixed replies: `reply, text` |
| `chat_brief.txt` | The brief for the model that writes. `[urgent reply]`, `[medical_advice reply]` and `[off_topic reply]` mark where the fixed replies go |
| `chat_charts.txt` | What the model is told about the four contents and the two lines its reply starts with |
| `chat_wording.csv` | The fixed sentences code puts together: `name, text`. The confirmation and its buttons, "Done…", the question about the goal, the Fitbit offer, "no data". `{changes}`, `{category}` and `{goal}` mark what code fills in; in a `change_…` phrase, the part between two `**` is shown in bold |

## Settings

In `backend/.env`:

- `OPENAI_API_KEY`: the key for ChatGPT. Without it the route still runs, and a message that passes
  both checks gets a placeholder reply.
- `CHAT_MODEL`: which model writes. The default is `gpt-6-luna`.
- `OPENAI_BASE_URL`: only for a key that goes through another address than OpenAI's.
- `TYPESAFE_API_KEY`: the same Jev key as for suggestions. Without it a local mock answers the
  three questions and the eleven about settings, from a few words in the message.

With both keys, a chat message that isn't stopped by a keyword makes one Jev call, and one ChatGPT
call if Jev lets it through and it doesn't ask for a change to a setting. So with the backend running and both keys in `.env`, typing in the
Chat tab costs a little each time. The user's data (name, progress, clinician notes; simulated
in the demo) goes to OpenAI together with the conversation.

## Try the route by hand

With the backend running (`demo.alex` is the demo user Alex in
development; pick one whose Memory the app has opened once):

```bash
curl -s -i -X POST http://localhost:8000/api/chat/memory -H 'Content-Type: application/json' -d '{"user_id":"demo.alex","messages":[{"role":"user","content":"How am I doing this week?"}]}'
```

`POST /api/chat` is the same route without Memory: the caller sends what the model is told about
the user as `system`. The app doesn't use it.
