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
a time, and under 760px the app fills the screen without the phone frame (see *Phones and tablets* below).
To try it on your phone, connect to the same Wi-Fi and open the "Network" URL Vite prints.

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Typecheck and build to `dist/` |
| `npm run preview` | Serve the built app locally |
| `npm test` | Run the unit tests for the MET-hour math, targets, streaks and trophies, goal rules, equipment, ranker and Today flow |
| `npm run typecheck` | TypeScript check only |

**With the Python backend (Jev + SQLite):** start it on port 8000 as described in
[docs/architecture.md](docs/architecture.md#run-it), then run `npm run dev` as usual. Suggestions then come from Jev
and the app's data is saved in SQLite. Without the backend, the app works exactly as the demo above.

**With a real Fitbit:** add a Google OAuth client to `backend/.env` as described in
[docs/architecture.md](docs/architecture.md#done-real-fitbit-data), then connect it in onboarding or Preferences. The
app then shows your own workouts and VO2 max from the Google Health API, which replaced the Fitbit Web API on
Nov 2, 2026. Without the client, Fitbit stays simulated.

**Suggestions from the activity table:** with the backend running, Today picks from the activity table by
itself; *Suggestions from* in the demo controls says where picks come from. **Testing it and hosting the backend for the online demo:**
[docs/testing-and-hosting.md](docs/testing-and-hosting.md).

## What's in the demo

The app has five tabs: **Today · Progress · Chat · Summary · Showcase** (labelled *Settings*). Onboarding
runs once before them, and Preferences opens as a sheet from Today.

**Tabs as of Nov 21, 2026:** **Today · Progress · Chat · Settings**. *Settings* is now its own screen with two
sections: *Tell us what you love doing* (the same like/dislike chips as onboarding) and the *Weekly plan*.
Summary and the old Settings screen (Showcase) are hidden until they're polished: their links (`#summary`,
`#showcase`) open Today, the *Open Summary* buttons in Preferences and the demo panel are hidden, and Chat points
to Preferences for saved clinician notes. The code stays; remove a screen from `HIDDEN_SCREENS` in
`src/state/screens.ts` to bring it back.
*Changed on Dec 9, 2026: the Summary page is removed (see **Summary** below); `HIDDEN_SCREENS` holds only `showcase`.*

**Tell us what you love doing** (onboarding and Settings, `src/components/CategoryChips.tsx`). One chip per
category of the activity table: Bicycling, Conditioning Exercise, Dancing, Running, Sports, Walking, Water
Activities, Winter Activities and Video Games (the table's major headings that hold recommended exercise).
Tap once for like (the chip turns green), twice for dislike (rose), a third time to clear. A line thumbs-up or thumbs-down, green or rose, sits in a badge on the chip's corner, so chips never change size or move.
A disliked category is never suggested
(the ranker filters it, the verifier checks it, the coach is told); a liked one ranks higher and the card says
"You like walking". An activity's category comes from its Compendium code (`src/lib/categories.ts`), so
Zumba counts as Conditioning Exercise, as in the Compendium. Winter Activities and Video Games have no
activities in the app's built-in list yet; they'll matter once suggestions come from the full table.

### The mission: VO2 max

The app is pitched around raising **VO2 max**, the most oxygen the body can use during hard exercise and one
of the best single measures of cardio fitness. It's better known than MET-hours, so it leads: on the welcome
screen, at the top of Progress and on the Today card.

MET-hours stay the weekly unit, because they're what the guideline is written in and what the app can count
from each workout. The app is careful about how the two connect:

- **MET-hours are the training, VO2 max is the result.** VO2 max rises over weeks to months of regular
  activity; the app never says a workout "adds" VO2 max.
- **One MET is 3.5 mL of oxygen per kg per minute**, so a VO2 max of 41 mL/kg/min reads as about 11.7 METs at
  the user's peak. That's the one number that ties the two together.
- **The VO2 max number is Fitbit's estimate** (it was called the Cardio Fitness Score), shown once a month
  with its trend. In the demo it's simulated. Fitbit currently estimates it from outdoor runs with GPS, so a
  user who never runs may not get a reading; the card says so when there's none yet.

Code: `src/components/Vo2Card.tsx`, `src/services/context.ts` (`vo2Of`), `src/services/answers.ts` (`vo2`)

### Onboarding (runs once)

**Four pages**: connect Fitbit, read a disclaimer and agree to it, *Tell us what you
love doing* (optional: like or dislike the activity table's categories, see above), and plan the first week (every
day starts at 10 min). Every page has *Back*. Connecting Fitbit can wait: *Skip for now* goes on without it,
and it can be connected later in Preferences.

The disclaimer page (*Before you start*) shows one fixed text. *Agree and continue* goes on; *Disagree and exit*
shows a page that says the app can't be used without agreeing, with *Back to the disclaimer*. Nothing is asked
about health conditions: a new user starts with *Health condition* off, and the switch stays in Preferences.

The demo opens as *Fresh start*, at the welcome page. Picking one of the named demo users in the demo
controls skips onboarding and goes straight to Today.

Nothing else is asked up front: no observing week, no equipment. Every activity not in a disliked category
starts as available and isn't limited by equipment, and the agent also **learns from feedback**: accepting a
suggestion adds that activity to the user's likes (it ranks higher), and *Not in the mood* or *Can't access it*
steer away from it. Category likes and the weekly plan can be changed on the Settings tab; equipment in
Preferences.

**Equipment photos (no longer in onboarding).** The photo analysis below was built for the equipment pages
onboarding used to have. The component is kept for reuse; Preferences sets equipment with chips and a text box.

**Photo analysis (demo).** *Upload a photo* loads a built-in sample photo for that place (a living-room
corner, or a small gym) instead of opening the camera. The agent then analyzes it: the photo dims while a
scan line runs over it, boxes with labels appear around each piece of equipment it found, and the agent
reports in a message what it identified and what it left out (a plant, a water bottle; a mirror, a clock),
ending with "Did I get it right? Tell me anything I missed or got wrong." A **text box** below takes the
user's feedback in their own words: "no kettlebell, but I also have a jump rope" removes the kettlebell
(its box disappears) and adds a jump rope, and the agent replies with what changed and the updated list.
"Looks right" confirms it. **Equipment that isn't in the app's list becomes the user's own tag**: "I also
have a foam roller and a battle rope" adds *Foam roller* and *Battle rope* tags (shown with a #), and the
agent says it kept them as the user's own tags. Common misspellings are read too ("dumbell" is dumbbells),
and amounts are ignored ("dumbbells 5kg"). The chips under the thread always show the current list,
including the user's own tags, and can be tapped to fix it. Preferences has the same chips plus a box to
add equipment the same way.

Code: `src/components/GearPicker.tsx`, `src/data/samplePhotos.ts` (the sample photos and their analysis),
`src/assets/samples/`, `src/lib/equipment.ts` (`parseEquipment`, `parseEquipmentFeedback`)

### Today

The daily loop, and the screen the app opens on.

- **Summary card:** a bar for the week's MET-hours and one for today's target, with a legend (*Done* green,
  *Left for today* amber, *Upcoming days* gray). Below them, three rewards at a glance: the **streak**
  (days in a row the app was opened), what's left to **this week's trophy**, and **VO2 max** with its trend.
  Each opens Progress.
- **"AI can make mistakes. It isn't medical advice; check anything important with your clinician."** sits
  at the top of the conversation behind a "!" badge, as it does in Chat.
- **Check-in:** the coach opens with one short line, by name ("Ready to move today, Maya?"), then confirms
  today's time and says where it came from: "Your plan has 30 min for today. Keep as is, or try something
  different?" (or "You changed today's block on your calendar to 10 min. …"). *Keep 30 min* keeps it; *Pick a different time* opens the time bubbles (*Off*, 0, 5, 10, 30, 45+ min),
  and a new pick replaces today's time and its calendar block. Then where they'll exercise (**Home, Gym**,
  Office, Outside) and how they feel. *Gym* is hidden for someone who said they don't use one. *Off* makes
  today a day off; *0 min* offers desk moves. A day off is a day off: Today says "Today is a day off, Maya.
  Rest up; see you tomorrow." and stops, with no suggestion and no text box.
- **Today ring:** a ring around the Today tab icon, always there once onboarded. It fills with today's MET-hours
  against today's target, closes with a green check when the target is reached, and on a day off is closed in
  yellow (#D1B806) with a line beach umbrella, in deep gold, where the check would be.
- **Edit an answer:** tap any answer you sent for its time and a pencil, which goes back to that question.
- **Suggestion:** one pick, three buttons: *Let's start*, *Remind me later* (the agent asks when) and
  *Give me another option*. The pick only uses equipment that's where the user is today ("Uses the
  stationary bike at your gym"). Strength and interval picks list a **circuit built from that equipment**
  (dumbbells → goblet squats and dumbbell rows; nothing → bodyweight squats and incline push-ups).
- **Show me how:** a chip under the pick (and typing "how do I…") makes the agent share a **short how-to
  video**, one move at a time: setting up a spin bike, the salsa basic step, rowing technique, goblet squats
  and so on. The video plays in the conversation (YouTube's privacy-enhanced player, loaded on tap).
- **Questions:** typed in the box under the pick ("what's a MET?") or asked in Chat. Today has no question chips (removed Nov 21, 2026).
- **Workout:** *Sync Fitbit* logs it, asks to confirm if unsure, and nudges *keep going*. Reaching the
  weekly goal brings the **trophy moment**.
- **Clinician feedback shows up in the pick:** when the user has told Chat their clinician advised
  moderate exercise, picks stay under 6 MET; when the advice mentions strength, strength picks come first and
  say "Your clinician suggested it".
- The settings button opens **Preferences**: ranked activities with access, **equipment at home and at the
  gym**, **feedback from your clinician** (readable and removable), what the agent remembers (declines and
  notes), the health flag and Fitbit.

Code: `src/screens/TodayScreen.tsx`, `src/state/today.ts`, `src/lib/moves.ts`, `src/components/VideoCard.tsx`,
`src/screens/PreferencesSheet.tsx`

### Progress

One tab for how activity adds up. **Your VO2 max (estimated with Fitbit data)** stays on top: the latest estimate and a chart of the
monthly estimates, each month's value on its point. Under it a *Week | Month* switch shows one view at a time, and the tab opens on
*Month*, at the latest month, every time. In both views ‹ and › step to an earlier or later week or month; there is
nothing later than now, and nothing earlier than the first week on record.

- **This week:** a card with the week's total against the goal (*5.3 of 10 MET-hours*), the same colors as
  the Today card, and a **bar for each day** with its value above it (done so far, or planned for a coming day;
  none on a day off). A tap on a day's bar shows that day's target and workouts; *Update my goals* sets each day to *Off*
  or 0, 5, 10, 30 or 45+ min and re-splits what's left. Then two reward cards: **this week's trophy**
  (earned, or how much is left) with the trophy count, and the **streak** with the best run so far. The line
  under the heading says where the goal came from (guideline, raised, or stepping stone). *Log a workout
  Fitbit missed* adds one by hand, and the page ends with how MET-hours are counted.
- **Last week and earlier** (one step back with ‹): the week's total and bars, then the recap: total, the trophy if
  earned (a gold card), which days were active, a line of praise and the activity with the most time. Last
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

### Chat

A chat for free-form questions (the old Coach tab), answered from scripts with the user's real numbers.
It opens with one of ten short greetings, by name, and four question chips under it. The notice on top
reads "AI can make mistakes. It isn't medical advice; check anything important with your clinician." It answers
VO2 max questions and keeps the guardrail for pain or dizziness. Tap a message you sent to edit it
(*Cancel* / *Save*); saving asks again and replaces the reply. Old `#coach` links open Chat.

**Feedback from the user's clinician comes in here.** There's no clinician mode in the app; after a visit,
the user tells the agent what the clinician said:

- **Guided:** *Add feedback from my clinician* (typed) makes the
  agent ask "What did your clinician say?" The next message is saved as a note; "never mind" saves nothing.
  *(Dec 7, 2026: its chip among the starters is hidden for now, with the other clinician buttons.)*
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

### Summary

Removed on Dec 9, 2026. The page for the user and their clinician is gone, with every way to it: the tab
(hidden since Nov 21, 2026), the *Open Summary* buttons and the shortcut in Preferences. Old `#summary` and
`#clinician` links open Today. The numbers it drew (the last four weeks, in plain and clinical forms) are still
worked out in `src/services/summary.ts` and by the backend, but no page shows them.

### Showcase

The **demo moment** from the one-pager. It works without onboarding. Pick two or three activities, see
what 30 minutes of each is worth, and compare three weeks: *too little*, *overdid it* and *with the agent*,
with the agent's plan expandable. Each week shows its active days and a trophy if it reached the goal.

Code: `src/screens/ShowcaseScreen.tsx`

**Typing is always an option.** Every question that offers buttons or bubbles also has an *Other* text box
below them. Typed answers are read into the same choices (`src/lib/freeText.ts`): "25 min", "at the gym",
"my knee is sore" (takes the safety path), "pickleball", "two dumbbells and a mat". Anything the app can't
place is kept as a note the agent remembers (shown in Preferences), and an activity outside the list keeps
the user's name for it and counts at the bottom of the effort band Fitbit measured.

**Demo controls** (right side on desktop; their own part on phones and tablets): switch demo user (*Fresh start*, the default: a new user at the
welcome page; and five from the team's persona sheet, who skip onboarding: *Maya* getting started → goal cut,
*Alex* short windows, *Jordan* two long days → goal raised on Sunday, *Sam* rotating shifts, *Priya* trains
regularly → goal raise). With the backend each demo user has a Memory of their own, so switching away and
back finds a named user's chat and settings as they were; *Fresh start* starts over each time. The controls
come in four blocks under small titles. *Setup* says which user and which day: *Persona* lists
*Fresh start – New user* first and then the five demo users, each with the kind of user after the name
(*Maya – Time-starved starter*), and *Pretend today is* picks the day. *Shortcuts* are the buttons that jump
somewhere: *Skip onboarding* (a new user straight to Today; after that *Back to onboarding* takes its place,
and starts *Fresh start* over at the welcome page), *Restart check-in* and *Reset demo* (every demo user,
back to *Fresh start*). The last two blocks are to read. *Suggestions from* says where Today's picks come
from: the activity table with the backend, the app's own list of activities without it. *Backend status* is
a box with a line each for the backend, Jev (live or mock), Chat's replies (ChatGPT or the placeholder) and
Fitbit (real or simulated); without the backend it has one line, *Not running*. Under the box,
*See the backend →* opens the backend page. Under the four blocks is the small print: Fitbit data and VO2
max readings are simulated unless a real Fitbit is connected through the backend. At the right end of the
*Demo controls* heading a small QR-code button opens *Try the live demo*: a large QR code of the live demo with its
address under it (`jarvistseca.github.io/personal-health-agent`). *Close*, a click outside the box or Escape
closes it. Code: `src/components/QrDialog.tsx`, `src/assets/live-demo-qr.svg`. How a feature works in
use is shown by the demo flows on the left side; while one plays, the controls are dimmed and can't be used.

**The backend page** (*See the backend →* in the demo controls): the whole website gives way to
*How the backend works*. On the left is a diagram, read from left to right: the app, the backend's three
parts with a box for each thing it does (*Connect*: *Fitbit sync*; *Suggest*: *Daily suggestion* and *Chat*;
*Memory*: *Save user data*), and what the backend talks to (*Fitbit*, *Jev*, *ChatGPT*, *Database*). A click
on a box opens its card on the right: what the box does, where the demo uses it, and how it works, as
pseudocode in numbered steps. *See the real code →*, or a click on a step, puts the backend's own code for
that step in the diagram's place: the lines that do the step are lit, every line has its real number in the
file, and *See on GitHub ↗* opens the same lines. The cards of *Fitbit sync* and *Fitbit* also show
*One workout's journey*: one example walk as Google sends it, as the backend passes it on, and as the row
Memory stores. *VO₂ Max Pal* in the diagram, or the browser's Back button, leads back to the demo, which is
as it was left: opening and closing the page changes nothing about the user and writes nothing to Memory.
On phones and tablets the page is one column, with a *← Back to the demo* button above its title; on a phone the
diagram is shown large and moved sideways on its sheet. The page asks nothing of the backend, so it is the same on the hosted demo. The code it shows is a copy
kept in the frontend, taken from one commit; it does not follow later changes to the backend until
`npm run snapshot:backend` renews it ([docs/architecture.md](docs/architecture.md#done-the-backend-page)).

**The left side** (on desktop) follows the page the phone is on. Its heading is the page's name (First
steps, Today, Progress, Chat or Settings), with two or three sentences on that page under it, and then the
page's **demo flows**, twenty-four in all. Each flow is a light purple tile, two to a row, in groups,
each under a title with a small line icon (there is no "Demo flows" title):

- *First steps*, Getting started: A new user's first visit
- *Today*, Full sequence: A new week, check-in and Fitbit sync (the whole loop, every button tapped, the first
  pick turned down as too tired and an easier one taken, in about 24 seconds). Check-in (before a workout): A new user's first day · Check-in and suggestion · The calendar
  block changed · A new week begins · A day off. Fitbit sync (after one): Sync Fitbit after a workout · An
  unplanned workout from Fitbit
- *Progress*, Actions: How a workout shows up here · Log a workout Fitbit missed · Last week and next
  week's goal · Earn this week's trophy. Views: Month by month · VO2 max and your training
- *Chat*, Questions: Ask a question · Change settings in Chat · A day without data · Questions the agent won't answer. Charts: Chart: this
  week · Chart: the last four weeks · Chart: VO2 max · Table: recent workouts
- *Settings*, Changes: Change a setting, get a different suggestion

The left side is as tall as the phone: the list scrolls inside it.

Clicking a tile turns it dark, unfolds the flow's steps as a chart under its row and plays it on the phone
from the first step to the last, with the current step lit in the chart. While it plays the tile shows a
pause sign and clicking it stops the flow; once it stops or is over, a play sign, and clicking it plays on. It plays to one steady rhythm: each
of the app's messages shows typing dots for about a second and then floats in, each answer floats in, and
every beat is followed by a pause of about 1.2 seconds. An orange finger glides to each button it taps (0.8 s)
and presses it with an orange ripple (0.4 s); in Chat it presses the message box and the question is typed in
letter by letter before it taps Send. A number that changes counts to its new value in a green ring once it is
in view; a part of the page the flow points at flashes a light green background twice and fades, and the flow
stays on it about three seconds; going through the week, each day is marked about a second and a half; Chat's
charts and the VO2 max line draw in; a new page fades in. Two flows play quicker: *A new user's first visit*
takes about 13 seconds, and in *A new week begins* the step that sets the days goes straight to Friday and takes
under 6 seconds. Everything in them, messages and finger too, plays faster in the same proportions; a tap never
takes less than 0.75 s (`src/demo/rhythm.ts`, `paced`). *Stop* holds the phone where it is and *Play* goes
on from there; clicking a step shows that step. Some steps have more than one way on and list them under the
step: the suggestion on Today (*Let's start*, *Remind me later*, *Give me another option*), "is this the
workout?" after a Fitbit sync (*Yes*, *It was something else*, *Not exercise*) and "Save it?" in Chat (*Yes, save*, *Edit*
and save one of the two, *No*). Playing takes the first; clicking another plays that short piece and stops,
and *Play* then goes on along the main line.

Ten of these ways are about what happens when the user changes plans or asks for what the app can't do, in
five flows: *Take today off*, *Type something urgent*, *Change of plans: no time* and *Change of plans:
something hurts* in *Check-in and suggestion*; *Not exercise* in *An unplanned workout from Fitbit*; *Keep the
goal* in *Last week and next week's goal*; *Turn off avoid vigorous* and *A goal out of range* in *Change
settings in Chat*; and *Yes, sync* and *No thanks* in *A day without data*. *Chart: this week* and *Chart: VO2
max* end with a follow-up question under the chart. *Questions the agent won't answer* shows three examples,
*Urgent*, *Medical advice* and *Off topic*, chosen by a row of buttons above its steps; picking one plays it from
its start, and its last step says which check stopped the question.

Everything in a flow is written ahead: the same demo user, day of the week and replies every time. A flow
asks nothing of the backend, Jev, ChatGPT or a Fitbit and saves nothing, with or without the backend. While
a flow is on the phone, the phone is to look at only, the left side stays on that flow even when it opens
another page, and *Back to the app* gives the phone back as it was: the same demo user, page and content.

**Phones and tablets** (under 1080px wide, also a narrow window on a laptop): a bar at the top, *Demo flows* ·
*App* · *Demo controls*, shows one part at a time and opens on *App*. The parts not shown stay as they were left.
Choosing *Demo flows* or *Demo controls* stops a flow that is playing where it is. *Demo flows* starts with five
page buttons (*Onboarding*, *Today*, *Progress*, *Chat*, *Settings*) that pick whose flows are listed, then the
same tiles as the left side. A flow is not closed when the window becomes narrower or wider. Pressing a tile, a
step, an answer or *Play* brings *App* back, with a play bar at the top (on a phone a card that lies over the top of the app, whose page starts below it; on a tablet above the phone frame): the flow's title with *Stop* or
*Play* and *Back to the app*, a numbered dot for each step, the name of the step the phone is on, the example
buttons of a flow that has them, and the current step's answers. Under 760px the app fills the screen without the
phone frame; from 760px to 1080px the phone frame stays.

## Design guidelines

The app is built from the team's design brief and the *PHA App Workflow* doc, including the decisions the
team made on its open questions. The one-line goal behind every feature: **take away decision fatigue by
telling the user what exercise to do.** It's for people with little time, or who don't want to think about
what to do, and once they start moving it encourages them to keep going.

The Workflow subsection shows how the features fit together. Each feature subsection after it gives the
instruction, then how the app follows it.

### Workflow

The app runs on three loops: onboarding once, planning every week, and a check-in every day.

```mermaid
flowchart TD
    A["Onboarding (once)<br/>Fitbit, disclaimer,<br/>first week's plan"] --> B["Weekly planning (Sunday)<br/>mark off days, split the goal"]
    B --> C["1. Check in<br/>time, place, energy"]
    C --> D["2. Suggest<br/>1 pick"]
    D --> E{Let's start?}
    E -- "Give me another option" --> D
    E -- "Remind me later" --> F["Ask when,<br/>remind then"]
    F -- "reminder" --> D
    Q["3. Ask a question<br/>e.g. What's a MET?"] -. "any time" .-> D
    E -- yes --> G["4. Work out<br/>Fitbit sync, confirm if unsure"]
    G --> H["Credit and trophy<br/>MET-hours toward the week"]
    H -- "next day" --> C
    H -- "end of week" --> R["Weekly review<br/>recap, goal offer"]
    R --> B
```

1. **Onboarding (once).** The user connects Fitbit, agrees to a disclaimer and plans the first week.
   What they like is learned afterwards, from their feedback on suggestions.
2. **Weekly planning (every Sunday).** The user enters how much free time they have on each day (or marks it
   off), and the app takes those numbers as true. The weekly goal is split over the days by how much time
   each one has. Each day's time goes on the user's own calendar as an exercise block, next to their other
   events. If the user edits a block there, that day's time follows it. Empty calendar space never counts as
   free time. The plan can change mid-week, and what's left is re-split.
3. **The daily loop.**
   1. *Check in:* the coach confirms today's time and its source (weekly plan or calendar) and asks if they
      want more or less, then where they'll exercise and how they feel.
   2. *Suggest:* the coach gives one pick with three buttons: *Let's start*, *Remind me later* or *Give me
      another option*. A reason for turning it down can still be typed, and the coach saves it.
   3. *Ask:* at any point the user can tap or type a question, such as *What's a MET?*
   4. *Work out:* Fitbit syncs the workout and the user confirms it if the app isn't sure. It's converted to
      MET-hours, progress updates, and if the user got partway to today's target the coach nudges them to keep
      going. The rest of the week's targets adjust.
4. **Weekly review (end of week).** Last week on Progress (one step back in *Week*) shows last week's total and trophy,
   then offers to raise, lower or keep the goal. Planning the next week happens in the same tab.

Outside these loops, after a visit, the user tells the agent in Chat what their clinician said, and the agent
uses it as context from then on. Goals stay the user's to set.

### Onboarding

*Changed on Dec 9, 2026: the second page is now a disclaimer (**Agree and continue** or **Disagree and exit**) in place of the health question, and a new user starts with Health condition off.*

**Instruction:** Get the user to their first suggestion quickly. Ask only what can't be learned later:
Fitbit, anything the coach should know about their health, and the first week's plan.

- Four pages after the welcome: *Connect your Fitbit*, *Anything we should know?*, *Tell us what you love
  doing* and *Plan this week*. Every page has *Back* at the top, which returns to the page the user came from.
- *Tell us what you love doing* (added back Nov 21, 2026) shows the activity table's categories: tap once to
  like (thumbs-up), twice to dislike (thumbs-down), a third time to clear. It can be skipped, and changed later on Settings.
- No observing week, no liked-activities page and no equipment pages (changed Nov 19, 2026). Preferences are
  learned from feedback: an accepted suggestion joins the user's likes and ranks higher afterwards, while
  *Not in the mood* and *Can't access it* steer away from an activity. Every activity can be suggested from
  day one, and suggestions aren't limited by equipment until the user sets it in Preferences.
- The plan page starts every day at 10 min; the user changes the days that differ (*Off*, 0, 5, 10, 30 or
  45+ min).
- There's no access page and no "how much time most weeks" page. Everything starts as available; if the user
  can't do something, typing so when turning a pick down ("can't, my bike is broken") or setting it in Preferences
  rules it out from then on.
- The health page starts with a large text box for anything the coach should know (a condition, an
  injury, medication, something to avoid), with *No health conditions* and *Prefer not to say* below it.
  What's typed is kept as a note the coach remembers. Typing something without picking *No health
  conditions*, or picking *Prefer not to say*, turns off vigorous suggestions and suggests checking with a
  clinician first.

Code: `src/screens/Onboarding.tsx`

### Weekly planning and daily targets

**Instruction:** Split the weekly goal across the days the user can exercise. Let them mark days they can't
exercise at all, and let them change the plan mid-week, with the remaining goal split over the remaining days.

- Each day is *Off* or 0, 5, 10, 30 or 45+ min, the same list as Today's time question. *0 min* means desk
  moves only, so it has no target but isn't a day off.
- The weekly goal never drops because of off days; their share moves to the other days, weighted by minutes.
- A day's target stays within its planned time: at most its minutes at 6 MET (5 min → 0.5, 10 min → 1.0,
  30 min → 3.0 MET-hours; 45+ min has no limit). What a day can't hold goes to the days with room. What no day
  can hold doesn't fit in the plan: Today's opener says "Your plan doesn't have time for 2.5 of this week's
  MET-hours." and Progress suggests adding time or a day.
- *Update my goals* works at any point; so does tapping *Off* at Today's time question. Every change, and every Fitbit sync, re-splits what's left.
- Today's target is fixed at the start of the day, so it doesn't move during a workout.
- **Calendar blocks.** Each day's time is an exercise block on the user's calendar (one calendar, so they see
  exercise next to everything else). `planSource` records whether a day's time came from the weekly plan or
  from the user editing its block on the calendar; the check-in names that source. The calendar is
  simulated in the demo: the left side's flow *The calendar block changed* shortens today's block to the next
  shorter time.
- Free time only comes from what the user said or from their edited blocks, never from gaps in the calendar.

Code: `src/lib/plan.ts` (`DaySource`, `shorterSlot`, `applyCalendarEdit`), `src/screens/ProgressScreen.tsx`

### Daily check-in

**Instruction:** Ask for the user's preferences and availability each day.

- The time isn't asked from scratch. The coach confirms the time the user already gave and names its source:
  "Your plan has 30 min for today. Keep as is, or try something different?" *Keep 30 min* keeps it. *Pick a different time* opens the time list (*Off*, or 0, 5, 10, 30 or 45+ min); a different pick
  replaces today's time and its calendar block, and the coach says the new target. Typed minutes ("25 min")
  count for today's suggestion only.
- Then two quick questions, each answered with one tap: where they'll exercise (indoors, private; indoors, with others, which includes the gym; or outside),
  and how they feel (*Up for a challenge* or *Normal*).
- There's no "what are you in the mood for?" question: the coach picks, to avoid decision fatigue.
- Feeling tired isn't a button, to nudge toward moving, but typing it works and the pick gets easier.
- *Up for a challenge* aims for 1.5× today's target, through a harder pace rather than a longer session;
  *Normal* aims for today's target.
- Answering *0 min* skips the rest and offers desk moves.

Code: `src/state/today.ts`, `src/screens/TodayScreen.tsx`

### Exercise suggestions

**Instruction:** Suggest an exercise for the day that fits the user's preferences, what they can access, their
time and their goal. Avoid repetition. Use their past feedback. If they have no time, suggest something they
can do at their desk.

- One pick on screen. The ranker keeps four backups (each of a kind not yet in the set where possible) for
  *Give me another option*, which shows them in turn. After the fifth option the button reads *None of these
  work*, and the agent asks for the user's own exercise, which is matched to the activity table.
- *Remind me later* asks when (in 30 min, in 1 hour, this evening, or a typed time) and brings the same pick
  back then.
- The ranker considers every activity the user can access and has time for, that their health settings
  allow, and whose equipment is where they'll exercise today when the user has said (at the gym, indoor
  activities only). It then scores them on what they've liked before (learned from accepted suggestions),
  fit to today's target, how recently each was done, past declines and today's energy. Liked activities
  rank higher but don't limit the options, so new ones get tried.
- Each card says why it was picked ("Your favorite", "Not done in the last few days").
- Strength and interval picks come with a circuit built from the equipment on hand, and *Show me how*
  shares a short how-to video for each move (`src/lib/moves.ts`).
- With 0 minutes, it offers desk moves with a resistance band.

Code: `src/lib/suggest.ts`

### Declining a suggestion

**Instruction:** The user can turn a suggestion down and say why. The coach remembers the reason and uses it
for later suggestions.

- There's no *Not today* button on the pick: typing a reason in the Other box ("my knee hurts", "no time")
  starts it. *Change of plans* on an accepted workout still offers the reasons as bubbles: no time, too tired,
  not in the mood, did this recently, can't access it, weather, something hurts.
- *Can't access it* on a pick from the activity table leaves out, at that place, every activity whose
  description starts with the same word: on swimming laps, every "Swimming, …" row (water walking and water
  aerobics stay).
- Each reason changes the next pick right away (shorter, lighter, indoors, a different type) and is saved.
  Preferences shows what the coach remembers, and the user can delete any of it.
- *Something hurts* always takes the safety path: gentle options only, vigorous suggestions off, and a
  prompt to check with a clinician.

Code: `src/state/today.ts`, `src/screens/PreferencesSheet.tsx`

### Clarification questions

**Instruction:** The user can ask questions (for example, "What is MET?") at any point.

- On Today, questions are typed in the box under the pick, after *Let's start* or at the end of the day;
  the coach answers anything it doesn't read as an answer to the current step. Today has no one-tap question
  chips (removed Nov 21, 2026): only *Show me how* remains under the pick, when there's a how-to video.
- Chat's starter chips (*What's VO2 max?*, *What's a MET?*, …) stay.
- Answers come from a fixed glossary, the ranker's real reasons and the calculator's real numbers, never
  numbers the coach makes up.
- The Chat tab takes questions in the user's own words.

Code: `src/services/answers.ts`, `src/services/mockResponses.ts`

### Workout detection

**Instruction:** Use Fitbit data to infer what the user did, and ask them to confirm.

- A workout that matches the accepted plan is logged automatically.
- Otherwise the coach asks: "Looks like 32 min of cycling at 6:10 pm. Right?"
- Until it's confirmed, a workout counts conservatively, at the bottom of the effort band Fitbit measured
  (3.0 or 6.0 MET).

Code: `src/state/today.ts`, `src/data/mockFitbit.ts`

### Keeping going and doing more

**Instruction:** Once a user starts, encourage them to keep going. If they want to do more today, suggest a
bigger session and ask less of another day.

- When a workout gets at least halfway to today's target, the coach sends one nudge: "8 more minutes
  finishes it."
- *Up for a challenge* at check-in offers a harder session (aiming for 1.5× today's target), and the rest of
  the week's targets drop to match. The extra comes from intensity, not time: the session stays at its usual
  length and the pace goes up.

Code: `src/state/today.ts`

### Streaks and trophies

**Instruction (Oct 28):** A simpler reward design than daily medals. A streak for signing in, and a reward for
finishing each weekly goal. Only reward users; never penalize them.

- **Streak (flame):** days in a row the user opened the app. Today counts as soon as the app is open.
- A missed day quietly starts a new run. The app doesn't say the streak was lost, ask why, or show a
  warning; the agent just says "Welcome back." The best run stays on Progress so it still counts for something.
- **Trophy:** one for each week the weekly goal is reached, kept for good. Reaching it brings the trophy
  moment on Today.
- Bronze, silver and gold daily medals are gone.
- The Today card shows the streak and what's left to the trophy; Progress shows both, and its *Month* view
  shows past streaks as flame bands and past trophies at the end of each week.

Code: `src/lib/rewards.ts`, `src/components/Rewards.tsx`, `src/screens/ProgressScreen.tsx`

### Goal setting and adjustment

**Instruction:** The default weekly goal is 7.5 MET-hours. Adjust it up or down based on the user's past
weeks.

- 7.5 MET-hours equals the activity guideline: 150 min at 3 MET or 75 min at 6 MET.
- **Raise:** take the lower of the last 2 weeks and round it down to a multiple of 2.5. If that's above the
  current goal, offer it.
- **Lower:** if the user is under half the goal 3 weeks in a row, offer half the goal.
- The same rules apply at every goal level, including below 7.5. A goal below 7.5 is labeled a stepping stone.
- Last week on Progress (one step back in *Week*) makes the offer and the user accepts, keeps or types their own goal.
  The user always makes the final call: nothing changes until they tap, and clinician feedback never
  changes the goal.

Code: `src/lib/goal.ts`, `src/screens/ProgressScreen.tsx`

### Summary tab and clinician feedback

*Changed on Dec 9, 2026: the Summary page is removed; clinician feedback still comes in through Chat, and its notes are listed in Preferences.*

**Instruction (Nov 2):** Call the tab "Summary". Its visualizations should be interpretable by both users
(with relatively low health literacy) and clinicians. Clinicians use the insights to give additional
feedback, which the agent uses as context to give suggestions. No hand-over for now: the user enters the
clinician's feedback through Chat.

- One page for both readers: a plain sentence and a simple picture per card, with *Details for clinicians*
  for the clinical numbers.
- Plain units (brisk minutes, days, "higher is better"); no red; encouraging wording at every level.
- Clinician feedback is typed in Chat (guided by *Add feedback from my clinician*, or directly as "My doctor
  said…"), saved as a list of notes, and sent to the agent as `clinician_notes`.
- Feedback only makes picks more cautious (moderate only) or favors strength; it never changes the goal.
- Notes are listed on Summary and in Preferences and can be removed, which undoes their effect.
- *Replaces the Oct 28 Clinician tab* (hand-over with consent, summary, and notes typed by the clinician).

Code: `src/screens/SummaryScreen.tsx`, `src/services/summary.ts`, `src/services/clinicianChat.ts`,
`src/lib/clinicianNotes.ts`

### Tap first, type anytime

**Instruction:** Show option bubbles so users rarely have to type, but always let them type their own answer.

- Every question offers bubbles or buttons, with an *Other* text box below them.
- Typed answers become the same choices the bubbles make ("25 min", "Thursday off, Saturday long", "my knee
  hurts").
- Anything the app can't place is saved as a note the coach remembers. An activity that isn't in the list
  keeps the user's name for it.
- Tapping any answer the user sent shows when it was sent and a pencil, as in Claude's chat. On Today, the
  pencil goes back to that question, with the options and the old answer in the Other box; *Cancel* undoes
  it. On Chat, the message turns into an edit box with *Cancel* and *Save*, and Save resends it.

Code: `src/lib/freeText.ts`, `src/components/OtherInput.tsx`, `src/components/UserMessage.tsx`

### Two agents and guardrails

**Instruction:** Use two agents in the back end to check each other's work, while the user talks to only one.
Add a guardrail to check calculation outputs. Describe each agent's task in natural language.

- The coach talks to the user. A verifier checks each suggestion before the user sees it.
- All numbers come from plain code (the calculator), never from a language model.
- The verifier checks the MET source, the arithmetic, the time fit, preferences, repetition, the health
  flag or clinician advice to keep it moderate, equipment where the user is, and session length. The tests run it on the app's picks.
- The agent's brief says it's a machine learning model that can make mistakes, and that it must never point
  out a missed day or a broken streak.
- Each agent's task is written as a short plain-English brief that anyone on the team can edit.

Code: `src/lib/verify.ts`, `src/services/prompts.ts`

## How the numbers work

- **MET-hours = MET × minutes ÷ 60**, with MET values from the [2024 Adult Compendium of Physical Activities](https://pacompendium.com/adult-compendium/) (`src/lib/activities.ts`).
- **Weekly goal: 7.5 MET-hours** = 150 min at 3 MET = 75 min at 6 MET. Only activity ≥ 3 MET counts by default (`LIGHT_COUNTS_TOWARD_GOAL` in `src/lib/met.ts`). Unconfirmed Fitbit bouts count at 3.0 or 6.0 MET, the bottom of their band.
- **Daily targets** (`src/lib/plan.ts`): what's left, split over the remaining available days by their time. Off days never lower the weekly goal. Today's target is fixed at the start of the day.
- **Rewards** (`src/lib/rewards.ts`): the streak is days in a row the app was opened, ending today; a trophy is earned when a week's MET-hours reach its goal.
- **VO2 max** (`src/services/context.ts`): Fitbit's monthly estimate in mL/kg/min. Peak METs = VO2 max ÷ 3.5.
- **Goal rules** (`src/lib/goal.ts`): raise to the lower of the last 2 weeks rounded down to a multiple of 2.5 (if higher); after 3 weeks under 50%, offer half. Only the user changes the goal. `WEEKLY_UPPER_LIMIT` is `null`, so a raise has no upper limit.
- **Suggestions** (`src/lib/suggest.ts`): filter (enjoyed, accessible, fits time, safe, equipment where the user is) → score (preference, goal fit, variety, past declines, energy) → one lead and four backups, each of a different type where possible. Every suggestion passes the checks in `src/lib/verify.ts`.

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
docs/architecture.md   How to add the LLM and database
docs/testing-and-hosting.md   How the team tests the app and hosts the backend
scripts/phase3_walkthrough.py   Drives the app in a browser through every persona, place and decline
scripts/snapshot-backend-code.mjs   Renews the backend page's copy of the code (npm run snapshot:backend)
render.yaml            Render setup for hosting the backend
```

## Next steps

See [docs/architecture.md](docs/architecture.md) for the plan to connect a real LLM and a database,
and [CONTRIBUTING.md](CONTRIBUTING.md) for how we work in this repo.

## Disclaimer

Research prototype for demonstration only. Not medical advice.
