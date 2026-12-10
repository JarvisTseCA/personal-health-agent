# A tour of the app

VO2 Max Pal has four tabs: **Today · Progress · Chat · Settings**. Onboarding runs once before them,
and Preferences opens as a sheet from Today. This page says what a user sees on each. The rules
behind them are in [Design rules](design-rules.md), and the website around the app (demo flows, demo
controls, the backend page) is in [The demo website](demo-website.md).

## The mission: VO2 max

The app is pitched around raising **VO2 max**, the most oxygen the body can use during hard exercise and one
of the best single measures of cardio fitness. It's better known than MET-hours, so it leads: on the welcome
screen, at the top of Progress and on the Today card.

MET-hours stay the weekly unit, because they're what the guideline is written in and what the app can count
from each workout. The app is careful about how the two connect:

- **MET-hours are the training, VO2 max is the result.** VO2 max rises over weeks to months of regular
  activity; the app never says a workout "adds" VO2 max.
- **One MET is 3.5 mL of oxygen per kg per minute**, so a VO2 max of 41 mL/kg/min reads as about 11.7 METs at
  the user's peak. That's the one number that ties the two together.
- **The VO2 max number is Fitbit's estimate**, shown once a month with its trend. In the demo it's
  simulated. Fitbit estimates it from outdoor runs with GPS, so a user who never runs may not get a
  reading; the card says so when there's none yet.

Code: `src/components/Vo2Card.tsx`, `src/services/context.ts` (`vo2Of`), `src/services/answers.ts` (`vo2`)

## Onboarding

Onboarding runs once. A welcome page ("Raise your VO2 max. Skip the planning.", *Get started*) is
followed by four pages, each with *Back* at the top:

1. **What should I call you?** An optional first name or nickname, which the agent uses when it
   talks to the user. It can be changed on Settings.
2. **Connect your Fitbit.** *Connect* is simulated in the demo, and a real Google sign-in when the
   backend has one set up. *Skip for now* goes on without it; Fitbit can be connected later in
   Preferences.
3. **Before you start.** One fixed disclaimer. *Agree and continue* goes on. *Disagree and exit*
   shows a page that says the app can't be used without agreeing, with *Back to the disclaimer*.
4. **Tell us what you love doing.** Optional: like or dislike the activity table's categories (below).

Then Today opens, and its first conversation sets up the week: the weekly goal (*7.5, the
guideline*, *5 to start*, *10*, or a typed number), then how much time each day has. Every day
starts at 10 min.

Nothing else is asked up front: no health question, no observing week, no equipment. A new user
starts with *Health condition* off, and every activity outside a disliked category can be suggested
from day one. The agent also **learns from feedback**: accepting a suggestion adds that activity to
the user's likes (it ranks higher), and *Not in the mood* or *Can't access it* steer away from it.

The demo opens as *Fresh start*, at the welcome page. Picking one of the named demo users in the
demo controls skips onboarding and goes straight to Today.

Code: `src/screens/Onboarding.tsx`

### Tell us what you love doing

One chip per category of the activity table: Bicycling, Conditioning Exercise, Dancing, Running,
Sports, Walking, Water Activities, Winter Activities and Video Games (the table's major headings
that hold recommended exercise). The same chips are in onboarding and on Settings.

- Tap once for like (the chip turns green), twice for dislike (rose), a third time to clear. A
  thumbs-up or thumbs-down sits in a badge on the chip's corner, so chips never change size or move.
- A disliked category is never suggested. A liked one ranks higher, and the card says "You like
  walking".
- An activity's category comes from its Compendium code (`src/lib/categories.ts`), so Zumba counts
  as Conditioning Exercise, as in the Compendium.
- Winter Activities and Video Games have no activities in the app's own list of 15, so they matter
  with the backend, where suggestions come from the whole table.

Code: `src/components/CategoryChips.tsx`

## Today

The daily loop, and the screen the app opens on.

- **Summary card:** a bar for the week's MET-hours and one for today's target, with a legend (*Done* green,
  *Left for today* amber, *Upcoming days* gray). Below them, three rewards at a glance: the **streak**
  (days in a row the app was opened), what's left to **this week's trophy**, and **VO2 max** with its trend.
  Each opens Progress.
- **"AI can make mistakes. It isn't medical advice; check anything important with your clinician."** sits
  at the top of the conversation behind a "!" badge, as it does in Chat.
- **The week's first visit:** before the check-in, the agent sets up the week in the conversation:
  the weekly goal, then the time for each day.
- **Check-in:** the agent opens with one short line, by name ("Ready to move today, Maya?"), then confirms
  today's time and says where it came from: "Your plan has 30 min for today. Keep as is, or try something
  different?" (or "You changed today's block on your calendar to 10 min. …"). *Keep 30 min* keeps it;
  *Pick a different time* opens the time bubbles (*Off*, 0, 5, 10, 30, 45+ min), and a new pick replaces
  today's time and its calendar block. Then where they'll exercise (*Indoors, private*, *Indoors, with
  others* or *Outside*) and how they feel (*Up for a challenge* or *Normal*). *0 min* offers desk moves.
- **A day off:** *Off* makes today a day off, and so does a day the plan marks as off. Today says
  "Today is a day off, Maya. Rest up; see you tomorrow." and stops, with no suggestion and no text box.
- **Today ring:** a ring around the Today tab icon, always there once onboarded. It fills with today's MET-hours
  against today's target, closes with a green check when the target is reached, and on a day off is closed in
  yellow with a beach umbrella where the check would be.
- **Edit an answer:** tap any answer you sent for its time and a pencil, which goes back to that question.
- **Suggestion:** one pick with the reasons it was chosen ("Covers today's target", "You like walking",
  "Fits in 10 min") and three buttons: *Let's start*, *Remind me later* (the agent asks when) and
  *Give me another option*. On the fifth option that button reads *None of these work*, and pressing
  it makes the agent ask for the user's own exercise. Strength and interval picks list a **circuit built from the
  equipment where the user is** (dumbbells → goblet squats and dumbbell rows; nothing → bodyweight
  squats and incline push-ups).
- **Show me how:** a chip under the pick (and typing "how do I…") makes the agent share a **short how-to
  video**, one move at a time: setting up a spin bike, the salsa basic step, rowing technique, goblet squats
  and so on. The video plays in the conversation (YouTube's privacy-enhanced player, loaded on tap).
- **Questions** are typed in the box under the pick ("what's a MET?") or asked in Chat.
- **Workout:** after *Let's start*, the agent waits for the workout. *Sync Fitbit* logs it, asks to
  confirm if unsure, and nudges *keep going* when the workout got partway to today's target. Reaching
  the weekly goal brings the **trophy moment**.
- **Clinician feedback shows up in the pick:** when the user has told Chat their clinician advised
  moderate exercise, the in-app ranker keeps picks under 6 MET; when the advice mentions strength,
  strength picks come first and say "Your clinician suggested it". The backend's suggestions don't
  read these notes.

Code: `src/screens/TodayScreen.tsx`, `src/state/today.ts`, `src/lib/moves.ts`, `src/components/VideoCard.tsx`

### Preferences

The *Preferences* button at the top of Today opens a sheet for equipment, health and Fitbit:

- **Equipment**, for *Indoors, private (home, hotel room)* and for *Indoors, with others (gym,
  office)*: chips to tap, and a box to add other equipment in the user's own words. Workouts are
  built from what's where the user exercises that day.
- **From your clinician:** the saved notes, each with *Forget* (shown once there is a note).
- **What the agent remembers:** declines and typed notes, each with *Forget*.
- **Health condition:** a switch. On means no vigorous suggestions.
- **Fitbit:** a switch that connects or disconnects it.
- *Open Settings* leads to the Settings tab, and *Start over* resets the app.

Code: `src/screens/PreferencesSheet.tsx`

## Progress

One tab for how activity adds up. **Your VO2 max (estimated with Fitbit data)** stays on top: the latest estimate and a chart of the
monthly estimates, each month's value on its point. Under it a *Week | Month* switch shows one view at a time, and the tab opens on
*Month*, at the latest month, every time. In both views ‹ and › step to an earlier or later week or month; there is
nothing later than now, and nothing earlier than the first week on record.

- **This week:** a card with the week's total against the goal (*5.3 of 10 MET-hours*), the same colors as
  the Today card, and a **bar for each day** with its value above it (done so far, or planned for a coming day;
  none on a day off). A tap on a day's bar shows that day's target and workouts; *Update my goals* sets each day to *Off*
  or 0, 5, 10, 30 or 45+ min and re-splits what's left. Then two reward cards: **this week's trophy**
  (earned, or how much is left) with the trophy count, and the **streak** with the best run so far. The line
  under the heading says where the goal came from (guideline, raised, or stepping stone). When the
  plan's remaining time can't hold the goal, a line says how many MET-hours don't fit. *Log a workout
  Fitbit missed* adds one by hand, and the page ends with how MET-hours are counted.
- **Last week and earlier** (one step back with ‹): the week's total and bars, then the recap: the trophy if
  earned (a gold card), a line of praise and the activity with the most time. Last
  week also holds the goal offer: raise, lower or keep, or type your own goal. Every week, this one and each
  earlier one, ends with how MET-hours are counted.
- **Month:** opens on the latest month. It shows the month's **trophies**, its **best streak**, and days with
  the app, then a calendar: a row per week, a **flame on each day the app was opened**, days in a row joined
  into one band so **past streaks** read at a glance, and a **trophy** at the end of each week that reached
  its goal (that row is gold). Days the app wasn't opened are plain dots. Before the first full week it says
  "Nothing here yet. Check back after your first full week." Either way the page ends with **How rewards work**
  (the streak and the trophy) and then how MET-hours are counted, the same note as at the end of *Week*.

Code: `src/screens/ProgressScreen.tsx`, `src/components/Rewards.tsx`, `src/components/Vo2Card.tsx`,
`src/lib/periods.ts`, `src/lib/rewards.ts`

## Chat

A chat for questions in the user's own words. It opens with one of ten short greetings, by name, and
four question chips under it (*What's VO2 max?*, *How am I doing this week?*, *What's a MET?*, *Does
salsa count?*). The notice on top reads "AI can make mistakes. It isn't medical advice; check
anything important with your clinician." Tap a message you sent to edit it (*Cancel* / *Save*);
saving asks again and replaces the reply.

- **Without the backend** the agent answers from scripts, with the user's real numbers. It answers
  VO2 max questions and keeps the guardrail for pain or dizziness.
- **With the backend** every message goes through two checks, and then a model writes the reply.
  The user can also change a preference or the weekly goal by saying so, and see their own data as a
  chart or a table. How it works: [Chat](../architecture/chat.md).

**Feedback from the user's clinician comes in here.** There's no clinician mode in the app; after a visit,
the user tells the agent what the clinician said:

- **Guided:** typing *Add feedback from my clinician* makes the agent ask "What did your clinician
  say?" The next message is saved as a note; "never mind" saves nothing.
- **Direct:** a message that reports advice ("My doctor said to keep it moderate for now", "Dr. Lee's
  advice: walk every day") is saved straight away. Questions ("What did my clinician suggest?") are answered,
  not saved.
- **The agent says what it will do with it**, and only what the app actually does: advice to keep it
  moderate (or about blood pressure or the heart) keeps picks under 6 MET; strength advice favors strength
  picks, or offers *Add strength training* if it isn't on the list; a mention of minutes or a goal gets "your
  goal is still X; change it on Progress if you agreed on a different one"; warning signs get "stop and
  contact your clinician". The note itself goes into the agent's context as `clinician_notes`.
- Saved notes are listed in Preferences, where they can be removed (which undoes their effect).

Code: `src/screens/ChatScreen.tsx`, `src/services/mockResponses.ts`, `src/services/clinicianChat.ts`,
`src/lib/clinicianNotes.ts`

## Settings

Three sections: **Your name** (what the agent calls the user), **Tell us what you love doing** (the
same like and dislike chips as onboarding) and the **Weekly plan** (the weekly goal, and the time for
each day).

Code: `src/screens/SettingsScreen.tsx`

## Typing is always an option

Every question that offers buttons or bubbles also has an *Other* text box below them. Typed answers
are read into the same choices (`src/lib/freeText.ts`): "25 min", "at the gym", "my knee is sore"
(takes the safety path), "pickleball", "two dumbbells and a mat". Anything the app can't place is
kept as a note the agent remembers (shown in Preferences), and an activity outside the list keeps
the user's name for it and counts at the bottom of the effort band Fitbit measured. With the
backend, Jev reads the typed answer first ([Today](../architecture/today.md#a-typed-answer-on-today)).

## Built, not shown now

- **Summary.** A page for the user and their clinician with the last four weeks. The page is not in
  the app now; the backend still works its numbers out. Whether it comes back is to be decided.
- **Equipment photos.** The agent reads a photo of the user's equipment and lists what it found. The
  component is in the code; no page uses it now.
- **Showcase.** A comparison of three example weeks. Hidden for now; its code is kept.
