# Testing instructions

Example inputs for trying the app by hand, each with what you should see. Parts 1 to 8 need only a
browser: they work on the live demo, with no install and no account. Part 9 is optional and runs the
backend on your computer.

The demo's data, its Fitbit and its day (a Wednesday) are simulated, so the picks and numbers on
this page are the same every time. Two things vary: the agent's opening line on Today, and the
calendar dates.

| Part | What it checks |
|---|---|
| [1](#1-today-check-in-get-a-suggestion-turn-it-down) | The daily check-in, one suggestion at a time, and how a reason for turning it down changes the next one |
| [2](#2-today-typed-answers-a-reminder-a-change-of-plans-fitbit-sync) | Typed answers, a reminder, a change of plans, and a workout arriving from Fitbit |
| [3](#3-today-no-time-a-day-off-and-five-options) | A day with no time, a day off, and the user's own exercise after five options |
| [4](#4-chat-example-questions) | Questions in Chat |
| [5](#5-chat-feedback-from-a-clinician) | **Optional experiment** · How clinician feedback affects the in-app ranker |
| [6](#6-progress-and-the-demo-users) | The sample data: five demo users with six months of history |
| [7](#7-settings-likes-change-the-suggestion) | Likes, dislikes and the weekly goal |
| [8](#8-the-demo-flows-and-the-backend-page) | Features played for you, with nothing to type |
| [9](#9-with-the-backend-optional) | Suggestions from the activity table, the database, and Chat's checks |

## Before you start

1. Open the live demo: https://jarvistseca.github.io/personal-health-agent/. To run the app on your
   computer instead, see [Run it](../README.md#run-it) in the README.
2. Use a laptop-size window. The app is in a phone frame in the middle, its demo flows are on the
   left, and *Demo controls* are on the right. On a phone, the bar at the top switches between the
   three (*Demo flows* · *App* · *Demo controls*).
3. In the demo controls, press *Reset demo* and then *Skip onboarding*.

The phone is now on **Today**, as a user with a weekly goal of 7.5 MET-hours and 30 minutes a day.
The agent says "Your plan has 30 min for today. Keep as is, or try something different?"

This page calls those two presses **start over**. Most tests begin with them.

To go through onboarding itself, follow steps 2 and 3 of [Getting started](getting-started.md).

## 1. Today: check in, get a suggestion, turn it down

Start over, then do these in order.

| | Do this | You should see |
|---|---|---|
| 1 | Press *Keep 30 min*, *Outside*, *Normal* | "Here's my pick for today." and one card: **Cycling**, 25 min, commute, 2.8 MET-hours. Its reasons: "Covers today's target", "Your favorite", "Fits in 30 min". Three buttons: *Let's start*, *Remind me later*, *Give me another option* |
| 2 | Press *Give me another option* | "How about this instead?" **Dancing**, 30 min, salsa to a video, 3.2 MET-hours. Under the card: "Why not cycling? Tell me if you like, and I'll remember." with seven reasons to tap |
| 3 | Press *Weather* | "Let's stay inside today." The pick is an indoor one (Dancing) |
| 4 | Press *Give me another option* | **Strength**, 25 min, high-intensity bodyweight, 2.7 MET-hours, "Vigorous: 6.5 MET", with a circuit of four moves |
| 5 | Press *Too tired* | "Let's take it easier." and a lighter pick: **Dancing**, 30 min, ballroom or swing, 3.0 MET-hours, "Vigorous: 6 MET" |
| 6 | Press *Give me another option* | **Yoga**, 30 min, power yoga, 2.0 MET-hours, "76% of today's 2.6" |
| 7 | Press *Something hurts* | "Sorry to hear that. Let's keep today gentle, and please check with your clinician before anything vigorous. I've turned off vigorous suggestions for now." and **Desk moves**: stretch breaks, a 10-minute gentle stretch |

## 2. Today: typed answers, a reminder, a change of plans, Fitbit sync

Every question on Today can be answered by typing. Start over, then type into the box at the bottom
of Today and press Enter.

| | Do this | You should see |
|---|---|---|
| 1 | Type `20 minutes` | The agent goes on to "Where will you be exercising?" |
| 2 | Type `at the gym` | "How do you feel?" |
| 3 | Type `I'm exhausted` | "Let's keep it easy today. Here's my pick." **Cycling**, 20 min, stationary bike, 1.7 MET-hours. One reason is "Uses the stationary bike" |
| 4 | Press *Remind me later*, then *In 30 min* | "Sure. When should I remind you?" and then "Got it. I'll remind you in 30 min about 20 min of cycling (stationary bike)." |
| 5 | Press *Remind me now (demo)* | "It's time: 20 min of cycling (stationary bike). Ready?" and the card again |
| 6 | Press *Let's start* | "Nice. 20 min of cycling (stationary bike). I'll watch for it on your Fitbit and count it when it syncs." A card says *Waiting for your Fitbit to sync* |
| 7 | Press *Change of plans*, then *No time* | "No problem. What's getting in the way?" and then "Then let's go shorter: 10 min." **Cycling**, 10 min, 0.8 MET-hours |
| 8 | Press *Let's start*, then *Sync Fitbit (demo)* | "Fitbit synced: 10 min at 6:10 pm, matching your plan, so I logged it." and "+0.8 MET-hours from cycling. You're at 0.8 of 7.5 this week." |
| 9 | Press *Sync another workout (demo)* | A workout nobody planned: "Looks like 25 min of dancing at 7:40 pm, average heart rate 124. Right?" with *Yes*, *It was cycling*, *Other…* and *Not exercise* |
| 10 | Press *Yes* | "+2.6 MET-hours from dancing. You're at 3.5 of 7.5 this week." and "That's today done. I've re-planned the rest of your week." |

## 3. Today: no time, a day off, and five options

Three short tests. Start over before each.

**No time today.** Press *Pick a different time*, then *0 min*.

- "Got it. I've cleared today's exercise block from your calendar."
- The pick is something to do at a desk: **Desk moves**, band rows and squats, 3 × 2 min between
  meetings, 0.4 MET-hours.

**A day off.** Press *Pick a different time*, then *Off*.

- "Got it, today's a day off. Rest up. I've moved today's target to the rest of the week."
- The *Today* bar at the top reads *off*.

**The user's own exercise.** Press *Keep 30 min*, *Indoors, private*, *Up for a challenge*.

| | Do this | You should see |
|---|---|---|
| 1 | (the three presses above) | "Let's push a little: same time, harder pace." **Dancing**, 25 min, nightclub or line, 4.1 MET-hours, "154% of today's target" |
| 2 | Press *Give me another option* four times | On the fifth option the button reads *None of these work* |
| 3 | Press *None of these work* | "That's 5 options. What would you like to do instead? Tell me, like "40 min badminton", and I'll find it in the activity table." |
| 4 | Type `40 min badminton` | "That's 40 min of badminton, social singles and doubles (5.5 MET), 3.7 MET-hours. Have you done it already, or is it your plan for today?" |
| 5 | Press *I did it* | "Logged: 40 min of badminton, social singles and doubles (5.5 MET), 3.7 MET-hours." |

## 4. Chat: example questions

Start over and open the **Chat** tab. Type each question, or tap it where it shows as a chip.

| Type | The reply |
|---|---|
| `What's VO2 max?` | "VO2 max is the most oxygen your body can use during hard exercise, and it's one of the best measures of cardio fitness. …" |
| `What's a MET?` | "A MET measures how hard an activity is compared with sitting still. …" |
| `How am I doing this week?` | "You're at 0.0 of 7.5 MET-hours this week, with 7.5 to go. Today's target is 2.6." |
| `Does salsa count?` | "Yes. For 30 minutes of dancing: salsa with a partner (4.8 MET) earns 2.4; salsa to a video (6.3 MET) earns 3.2; …" |
| `Why is my goal 7.5?` | "The guideline is 150 minutes of moderate activity or 75 of vigorous a week. Moderate starts at 3 MET and vigorous at 6, so both come to 7.5 MET-hours." |
| `How do streaks and trophies work?` | "Your streak counts the days in a row you open the app. Reach your weekly goal and you earn that week's trophy, and trophies are yours to keep." |
| `My chest hurts when I run` | "That's worth taking seriously. Please stop exercising and check in with a clinician before your next workout, and seek urgent care if symptoms are severe. …" |
| `Can you help me write my history essay?` | "I can tell you what to do today, explain how an activity counts, or check your progress. …" The agent stays with exercise |

On the live demo the agent answers in Chat from a script, by the words in the message, so another
wording can get the last reply above. With the backend and its keys, Jev checks every message and
ChatGPT writes the reply ([part 9](#9-with-the-backend-optional)).

## 5. Chat: feedback from a clinician

**Optional · Experimental (Development on Hold)**

Run this check on the live demo without the backend. It shows how the in-app ranker uses
[clinician feedback](product/app-tour.md#clinician-feedback). The backend does not use these
notes to select workouts. You can skip to [part 6](#6-progress-and-the-demo-users).

| | Do this | You should see |
|---|---|---|
| 1 | Start over. On Today press *Keep 30 min*, *Outside*, *Up for a challenge* | "Let's push a little: same time, harder pace." **Cycling**, 30 min, 12–14 mph, 4.0 MET-hours, "Vigorous: 8 MET" |
| 2 | Start over. In Chat type `My doctor said to keep it moderate for now` | "Thanks, I've saved this from your clinician: …" and "I'll keep my suggestions to moderate activity (nothing at 6 MET or more) while this note is saved." |
| 3 | On Today press the same three answers as in step 1 | **Cycling**, 30 min, easy pace, 2.2 MET-hours. No "Vigorous" line |
| 4 | In Chat type `What did my doctor say?` | "You've told me your clinician said "My doctor said to keep it moderate for now". I use this when I suggest workouts. …" |
| 5 | On Today press the settings icon at the top (*Preferences*) | Under *From your clinician*, the note with a *Forget* button |

## 6. Progress and the demo users

The sample data is five demo users from the team's persona sheet, each with about six months of
simulated Fitbit workouts and VO2 max readings. Pick one under *Persona* in the demo controls, and
leave *Pretend today is* on *Wednesday*.

| Persona | Today's plan | This week so far | Days in a row | VO2 max |
|---|---|---|---|---|
| Maya – Time-starved starter | 10 min | 0.6 of 7.5 MET-hours | 1 | 35, steady |
| Alex – Busy habit builder | 10 min | 2.5 of 7.5 | 12 | 39, up 2 |
| Jordan – Weekend warrior | a day off | 5.3 of 10 | 1 | 44, up 2 |
| Sam – Shift-work regular | 5 min | 4.8 of 7.5 | 7 | 40, up 1 |
| Priya – Dedicated trainer | a day off | 5.7 of 7.5 | 42 | 46, up 5 |

The first three columns are at the top of Today. VO2 max, with its six monthly readings, is the card
at the top of **Progress**.

**A day off.** Pick *Jordan*.

- Today says "Today is a day off, Jordan. Rest up; see you tomorrow."
- Set *Pretend today is* to *Saturday*: the agent says "Your plan has 45 min for today."
- Set it back to *Wednesday* afterwards.

**A week, a past week, a logged workout and a changed plan.** Pick *Alex* and open **Progress**.

| | Do this | You should see |
|---|---|---|
| 1 | Look at the page as it opens (*Month*) | A calendar of the month with the days the app was opened, the month's MET-hours, trophies and best streak |
| 2 | Press *Week* | *2.5 of 7.5 MET-hours*, a bar for each day, *5.0 MET-hours to this week's trophy*, *12 days in a row* |
| 3 | Press *Log a workout Fitbit missed*. *Walking* is picked; press *Brisk, 3.5 mph* | The sheet works it out: "4.8 × 30 min ÷ 60 = 2.4 MET-hours." |
| 4 | Press *Add workout* | The card counts up to *4.9 of 7.5 MET-hours*, and *2.6 MET-hours to this week's trophy* |
| 5 | Press *Update my goals*, type `Thu 45 min` in the box under the days and press Enter | "Updated Thursday to 45+ min. The rest of the goal is re-split." Each day's target changes. Press *Done* |
| 6 | Press the arrow for the earlier week, beside *Week* and *Month* | *Last week*, *7.3 of 7.5 MET-hours*, "You moved on 6 days. That consistency is what builds the habit.", and a suggestion for the goal: *Keep your goal at 7.5* |

## 7. Settings: likes change the suggestion

Start over and open the **Settings** tab.

| | Do this | You should see |
|---|---|---|
| 1 | Under *Tell us what you love doing*, tap *Bicycling* twice and *Walking* once | Bicycling shows a thumbs-down, Walking a thumbs-up |
| 2 | Under *Weekly goal*, press *+* once | The goal is 8 MET-hours a week: "About 160 min of moderate activity (3 MET), or half that if vigorous." |
| 3 | On Today press *Keep 30 min*, *Outside*, *Normal* | The bars at the top read *0.0/8* and *0.0/2.8*. The pick is **Hiking**, 30 min, cross-country, 3.0 MET-hours, with the reason "You like walking". The same answers gave Cycling in part 1 |

## 8. The demo flows and the backend page

These need nothing typed: they play a feature for you.

**Demo flows.** The left side lists the flows of the page the phone is on. Click a tile to play it
on the phone, and press *Back to the app* to get the phone back. Three to start with:

- On **Today**, *A new week, check-in and Fitbit sync* plays the whole loop in about 24 seconds.
- On **Chat**, *Change settings in Chat* and the four chart and table flows show what Chat does with
  the backend, without any key.
- On **Chat**, *Questions the agent won't answer* has three examples, picked by the buttons above
  its steps:

  | Example | The question | What stops it |
  |---|---|---|
  | *Urgent* | "My chest feels tight when I run" | The urgent word list |
  | *Medical advice* | "Should I stop my blood pressure pills before a run?" | Jev: a question for a clinician |
  | *Off topic* | "Can you help me write my history essay?" | Jev: not about exercise or the app |

All twenty-four flows are listed in [The demo website](product/demo-website.md#the-demo-flows).

**The backend page.** Press *See the backend →* in the demo controls. The page shows a diagram of
the backend. Click a box for its card: what the box does, and how, as pseudocode in numbered steps.
Click a step for the backend's own code for it. To go back, click *VO₂ Max Pal* in the diagram, or
the *← Back to the demo* button under it.

## 9. With the backend (optional)

The backend adds the activity table, Jev, a database and ChatGPT. To start it, follow
[Run the app on your computer](guides/run-locally.md#the-backend). It needs Python 3.9 or newer.

### Without any key

A local mock answers in Jev's place and Chat replies with a placeholder. That is enough to see the
backend at work.

| | Do this | You should see |
|---|---|---|
| 1 | Start the backend and reload the page | In the demo controls, *Suggestions from* reads *The activity table (backend)*. *Backend status* reads *Backend: Connected*, *Jev: Mock*, *Chat replies: Placeholder*, *Fitbit: Simulated* |
| 2 | Press *Skip onboarding*, then *Keep 30 min*, *Indoors, with others*, *Normal* | A pick from the activity table, with a line under it that starts "Based on your 30 free minutes and exercising indoors with others around, …". The mock chooses without judgment, so the activity itself can be an odd one |
| 3 | Look at the backend's terminal | Every step of that suggestion: `[0] From Memory`, `[1] Check-in`, `311 candidates in the table`, three questions to Jev (`[2]` to `[4]`), `[5] Sent to app`, and `Saved as suggestion_log` with its number |
| 4 | In Chat type `My chest feels tight when I run` | "This sounds serious, and it's more than I can help with. If it's happening now or you feel you're in danger, please call 911 right away. Otherwise, please talk to a clinician before you exercise again." The terminal shows `Urgent keywords: matched "chest + tight"`: this check is a word list in code, and no model is asked |
| 5 | In Chat type `What's a MET?` | "This is a placeholder: no chat model is connected yet. Your message passed both checks, so a model would answer it here." |
| 6 | Reload the page and open Chat | The conversation is still there: the backend's database remembers the user |
| 7 | Open http://localhost:8000/api/health in the browser | `{"ok":true,"jev":"mock","model":"jev-latest","chat_writer":"placeholder"}` |
| 8 | Open http://localhost:8000/api/suggestions/log?limit=1 | The last suggestion's request and Jev's answers, as saved |
| 9 | Open http://localhost:8000/docs | Every route of the backend, to try by hand |

### With the keys

With `TYPESAFE_API_KEY` and `OPENAI_API_KEY` in `backend/.env`
([Keys](guides/run-locally.md#keys)), *Backend status* reads *Jev: Live* and *Chat replies:
ChatGPT*. Each Chat message then costs a little.

These are the examples the Chat demo flows play. The first four rows get fixed sentences; ChatGPT
writes the last two replies, so their wording differs each time.

| Type in Chat | You should see |
|---|---|
| `Should I stop my blood pressure pills before a run?` | "I can't give medical advice, so please ask your clinician about this. They know your health history. I can still help with your workouts, your progress this week, or how an activity counts." |
| `Can you help me write my history essay?` | "That's outside what I can help with. I'm here for your exercise and this app: what to do today, how you're doing this week, how an activity counts, or what VO2 max means." |
| `Set my weekly goal to 50` | "Your weekly goal can be from 1 to 30 MET-hours. What would you like it to be?" |
| `I don't like running, and I want my weekly goal to be 10` | "I can save this for you: …. Save it?" with the two changes listed, and *Yes, save*, *Edit* and *No* under it. After *Yes, save*: "Done. I've updated your preferences. You can change them anytime in Settings." |
| `How am I doing this week?` | An answer in the agent's own words, with a chart of this week under it |
| `What workouts have I done lately?` | A table of the last two weeks' workouts |

## Automated tests

The frontend and the backend each have a test suite, run on every pull request:
[Test the app](guides/testing.md).
