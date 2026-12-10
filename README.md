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

## Changes on Oct 28, 2026

Eight changes requested for the web app demo, what was built for each, and why. The tab-by-tab details
are above in *What's in the demo*; the short form of each decision is also in the *Design decisions* log
below. Merged in pull request #13.

### 1. Clinician tab: a summary to check, notes for the agent, goals stay with the user

*Replaced on Nov 2, 2026: the tab is now **Summary**, and there's no hand-over; see
[Changes on Nov 2, 2026](#changes-on-nov-2-2026).*

**What changed:** The tab now opens (after consent) on a digestible summary of the user's data: a few
plain sentences (average MET-hours over the last 4 weeks, as a share of the guideline and as minutes of
moderate activity; weeks at goal; active days; main activities and share of vigorous minutes; VO2 max
trend; the current goal and who set it), four key numbers, things to discuss (health condition, pain
reports, health-related notes the user typed, the longest stretch without activity, why workouts get
skipped), the weekly MET-hour chart and the activity mix. Below it is an optional notes box (name, role,
free-text suggestions, with one-tap starters). The goal template (MET-hours, intensity, session length,
review date, precautions) is gone, and nothing the clinician enters changes the goal or any limit.
After hand-back, the agent mentions once on Today that it has read the notes, uses them in Chat replies
when they're relevant, and gets them in its context as `clinician_notes`. The user can read and remove
the notes in Preferences.

**Why:** The clinician's job is to check the summary and suggest; the user makes the final decisions about
their goals. After the visit the user and clinician talk directly, so the app doesn't need to turn the
clinician's input into settings. Keeping the notes as agent context means the suggestions still shape
what the agent says without overriding the user. The summary leads with sentences and a handful of
numbers because a clinician has minutes, not a dashboard's worth of time, during a visit. The notes are
visible to the user because they're about the user, and the user should know what the agent is using.

### 2. "Coach" is now "Chat", with a machine-learning notice

*Shortened on Dec 7, 2026: the notice now reads "AI can make mistakes. It isn't medical advice; check
anything important with your clinician.", behind a "!" badge.*

**What changed:** The tab is renamed Chat (old `#coach` links still open it). The top of every
conversation, on Chat and on Today, says: "This agent is a machine learning model and may make mistakes.
It isn't medical advice; check anything important with your clinician." The agent's brief says the same.

**Why:** "Chat" says what the tab is. Users should know they're talking to a model that can be wrong,
before they read anything it says. Today is also a conversation with the agent, so it gets the notice too.

### 3. A how-to video in the Today conversation

**What changed:** Under a pick (and after *Let's start*), a *Show me how* chip makes the agent share a short
how-to video in the conversation, one move at a time: setting up a spin bike, the salsa basic step,
rowing technique, goblet squats, dumbbell rows, band rows, kettlebell swings, bodyweight squats, incline
push-ups, lunges, planks, beginner burpees. Typing "how do I…" does the same. The video shows as a
thumbnail and loads YouTube's privacy-enhanced player only when tapped. The demo panel's *Show the how-to
video example* button replays the example conversation: 30 min, at the gym, normal energy, a stationary
bike pick, then *Show me how* and the bike-setup video. *(The button was removed Dec 8, 2026; Show me how
stays.)*

**Why:** Some picks are easier to start once you've seen them done, and not knowing how to do a move is a
reason to skip it. Showing one move at a time keeps the conversation short. Loading the player on tap
keeps the page fast and doesn't contact YouTube until the user asks.

### 4. Gym as a place

**What changed:** Check-in's place question offers Home, **Gym**, Office and Outside. Typing "at the gym"
(or "YMCA", "fitness center") works too. Gym is always offered (since Nov 21, 2026 there's no "no gym" setting). At the gym
the agent suggests indoor activities only.

**Why:** A gym day has different options than a home day, and the user needs to be able to say so in one tap.

### 5. Equipment in onboarding, by photo or text, one place at a time

**What changed:** After the activities page, onboarding asks *What do you have at home?*, then *Do you go
to a gym?* and, if yes, *What does your gym have?* On each page the user can upload a photo, type a list
("two dumbbells and a mat") or tap chips. In the demo, *Upload a photo* loads a built-in sample photo; the
agent analyzes it, draws labeled boxes around the equipment it found, reports the list in a message, and
takes the user's corrections in a text box ("no kettlebell, but I also have a jump rope"), replying with
what changed. Anything typed that isn't in the app's equipment list is added as the user's own tag
("foam roller"). Equipment can be changed later in Preferences.

**Why:** Asking about each place separately keeps each question small and matches how people think about
it ("at home I have…"). A photo is quicker than a list for most people; text and chips are there for
everyone else. A built-in sample photo makes the demo work the same every time, with no camera and no
upload, and the boxes and the agent's report show what a real analysis would look like. Corrections are
typed rather than only tapped because people describe mistakes naturally ("that's not a band, it's a jump
rope"), and the agent answering back confirms it understood. Unknown equipment becomes a tag instead of a
"couldn't match that" reply, because the user knows what they own better than the app's list does; the tag
is kept and visible, and the agent sees it in its context, even though the ranker can't plan around it yet.

### 6. Suggestions based on the equipment where the user is

**What changed:** The ranker only suggests an activity that needs equipment when that equipment is where
the user will exercise today, and it prefers the variant that uses it ("Uses the stationary bike at your
gym"). Strength and interval picks list a circuit built from the equipment on hand: dumbbells give goblet
squats and dumbbell rows, bands give band rows, nothing gives bodyweight squats and incline push-ups. New
Compendium entries make this possible: stationary bike (01216), treadmill walk (17358), superset circuit
(02055), kettlebell circuit (02040) and elliptical (02048, 02049). The verifier has a new equipment check.

**Why:** Modeled on Volt Athletics, which builds workouts from the equipment a user has. A pick the user
can't do with what's there is a wasted decision, which works against the app's purpose of removing
decision fatigue.

### 7. Simpler rewards: a sign-in streak and weekly trophies

**What changed:** Bronze, silver and gold daily medals are gone. There are two rewards. The **streak**
(a flame) counts days in a row the user opened the app. The **trophy** is earned for each week that
reaches its goal, and trophies are kept for good. Today shows the streak and what's left to this week's
trophy; reaching the goal brings a trophy moment. Progress shows both, with the best streak so far.
The *Month* view was redesigned to match: a flame on each day the app was opened, days in a row joined
into one band so past streaks read at a glance, and a trophy (on a gold row) for each week that reached
its goal. Days the app wasn't opened are plain dots.

**Why:** Three medal types per day were hard to read; one streak and one weekly trophy are easier to
follow. The app should only reward users and never penalize them. A missed day does end the streak, but
the app doesn't emphasize it: there's no "streak lost" message, no question about why, and the agent just
says "Welcome back." Showing the best streak means a past run still counts for something. Missed days in
the calendar are neutral dots rather than empty or crossed-out markers.

### 8. Rebranding around VO2 max

**What changed:** The app's pitch is now "raise your VO2 max." The welcome screen leads with it, Progress
opens with a VO2 max card (Fitbit's monthly estimate, its trend and what it means in METs), the Today card
shows it next to the streak and trophy, and the agent can answer *What's VO2 max?* MET-hours stay the
weekly unit and are explained as the training that raises VO2 max.

**Why:** VO2 max is better known than MET-hours and is one of the best single measures of cardio fitness,
so it makes a clearer goal to sell. It isn't the same thing as MET-hours, though: MET-hours measure the
work done, VO2 max is the fitness that work builds over weeks to months. The app keeps them separate so
the claims stay accurate. The one bridge it uses is that 1 MET is 3.5 mL of oxygen per kg per minute, so a
VO2 max of 41 mL/kg/min is about 11.7 METs at the user's peak. MET-hours stay the unit because the activity
guideline is written in them and they're what the app can count from each workout.

### Also added

- **Simulate a clinician visit** in the demo panel: adds sample notes from "Dr. Rivera" so the notes flow
  can be shown without filling in the tab. *(Replaced Nov 2 by "Tell Chat what the clinician said".)*
- The backend (Jev) understands "gym" as a place.

### Things to know

- **VO2 max data.** Fitbit (now Google) estimates VO2 max only from outdoor runs with GPS on. A user who
  doesn't run, like the one-pager's user who cycles and dances, may never get a reading. The demo's numbers
  are simulated, and the VO2 max card says "no estimate yet" when there isn't one. Before real use, decide
  what the app shows for non-runners. Source: [Google Fitbit Help: VO2 max](https://support.google.com/fitbit/answer/14237924).
- **Videos.** The how-to videos are public YouTube tutorials picked for being short and beginner-friendly,
  from channels such as IU Health, NASM, Concept2, Children's Hospital Colorado and Spinning. All allow
  embedding. They should get a clinical review (Sarah), or be replaced by the team's own clips, before real
  users see them. The list is in `src/lib/moves.ts`.
- **Photo recognition.** It's simulated: *Upload a photo* loads a built-in sample photo (drawn for the
  app, in `src/assets/samples/`), and the agent's analysis is scripted to match it (`src/data/samplePhotos.ts`).
  Nothing is uploaded. The user's typed corrections are read for real (`parseEquipmentFeedback`), and
equipment the user names that isn't in the list is kept as a custom tag (`custom:` ids). Custom tags don't
yet map to activities, so the ranker can't build workouts around them. A real
  version needs a vision model returning the same shape (equipment, a box for each, a description) and a
  decision about where photos are processed.
- **New MET values.** The new entries (01216, 17358, 02055, 02040, 02048, 02049) were transcribed from the
  [2024 Adult Compendium](https://pacompendium.com/adult-compendium/) on Oct 28, 2026. Like the rest of
  `src/lib/activities.ts`, they should be re-checked before anything beyond the demo.

## Changes on Nov 2, 2026

One change to the Clinician page, what was built and why. The short form of each decision is also in the
*Design decisions* log below.

### The Clinician tab becomes Summary, and clinician feedback comes in through Chat

*Changed on Dec 9, 2026: the Summary page is removed; clinician feedback still comes in through Chat, and its notes are listed in Preferences.*

**Requested:** Call the tab "Summary". Its visualizations should be interpretable by both users (with
relatively low health literacy) and clinicians. Clinicians should be able to use insights from the tab to
give additional feedback, which the agent then uses as context for its suggestions. For now, remove handing
the phone to the clinician; if needed, the user enters the clinician's feedback through the Chat tab.

**What changed:**
- **Renamed and opened up.** The tab is *Summary*, with a summary icon. There's no consent pop-up, no
  hand-over and no clinician form: it's an ordinary tab with the tab bar, like the others.
- **One page, two reading levels.** Every card leads with one plain sentence and one simple picture: brisk
  minutes a week against the recommended 150, week-by-week bars with a goal line, a dot calendar of active
  days, a light / moderate / vigorous bar explained in everyday terms, minutes per activity, the fitness score
  trend, and things worth mentioning at a visit. A *Details for clinicians* switch adds the clinical numbers
  under each card (MET-hours, percent of guideline, MET bands, sources).
- **Feedback through Chat.** *Add feedback from my clinician* (a Chat starter, and a button on Summary) makes
  the agent ask what the clinician said and save the answer. A message like "My doctor said…" is saved
  directly. The agent says what it will do with it.
- **The agent uses it for suggestions.** Saved feedback goes into the agent's context. Two kinds also shape
  the picks, always toward caution: "moderate" (or blood pressure / heart) keeps picks under 6 MET, and
  strength advice favors strength picks (with an offer to add strength to the list). Picks influenced by it
  say "Your clinician suggested it". The goal is never changed; the agent points to Progress instead.
- **Visible and removable.** Saved feedback is listed on Summary and in Preferences. Removing a note undoes
  its effect.
- Removed: the consent pop-up, the clinician's notes form and its one-tap starters, the clinician's name and
  role fields, *Save notes and hand back*, and the one-time "I've read your clinician's notes" message on Today
  (the agent now confirms in Chat, where the user typed it). Saves with old notes keep them as the first entry.

**Why:**
- **One page for both readers** means the user and clinician look at the same thing during a visit, and
  the user isn't shown a page they can't read. Leading with plain words and familiar units (minutes, days,
  "higher is better") follows plain-language health communication practice; the clinical numbers are one
  tap away rather than mixed in.
- **Brisk minutes** match the guideline people are most likely to have heard ("150 minutes a week") and
  avoid MET-hours, which most users won't know. Counting vigorous minutes double keeps the number faithful to
  the guideline.
- **No red, encouraging wording** keeps the "reward, never penalize" rule from Oct 28 on this page too.
- **No hand-over for now** removes a consent step and a clinician-facing mode that would need its own design
  and testing. The user stays in control of their phone and what's recorded, and the clinician needs no
  account or training.
- **Chat as the way in** keeps one place to talk to the agent. Feedback in the user's own words is natural,
  and the guided chip helps people who aren't sure how to phrase it.
- **Only cautious effects** (moderate only, favor strength) because the app is reading a user's paraphrase of
  medical advice. Making picks gentler is safe if the parsing is wrong; changing the goal is not, so that stays
  with the user.

### Things to know (Nov 2)

- **The feedback is the user's paraphrase.** The app can't verify it came from a clinician or that it was
  understood correctly. That's why it only ever makes picks gentler, and why the agent repeats back what it
  saved.
- **Reading the feedback is keyword-based in the demo** (`src/lib/clinicianNotes.ts`): "moderate", "go easy",
  "blood pressure" and "heart" turn on moderate-only; "strength", "weights" and "resistance" favor strength. A
  real model would read it better, but the rule (only cautious effects) should stay.
- **Plain-language claims need review.** The everyday descriptions of light, moderate and vigorous activity,
  "brisk minutes", and calling VO2 max a "fitness score" should get Sarah's review, and ideally testing with a
  few users with low health literacy, before real use.
- **Removed for now, not forever.** A clinician-facing mode (hand-over or a separate clinician login) could
  come back later; the summary's *Details* view is the starting point for it.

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
  length and the pace goes up (see Design decisions below).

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

### Design decisions

A running log of what we decided for the Today page and the pages around it (Progress, Chat, onboarding)
and why, so the reasoning doesn't get lost. Add new decisions at the bottom with the date and the page. When a
later decision changes an earlier one, the earlier row says so instead of being deleted.

| Date | Page | Decision | Why |
|---|---|---|---|
| Oct 26, 2026 | Today | The summary card has a legend: *Done* (green), *Left for today* (amber), *Upcoming days* (gray). | The bar's colors weren't explained anywhere. |
| Oct 26, 2026 | Today | The *This week* bar reads left to right: past days done, a gap, today (done + left), a gap, then what the coming days still need. The *Today* bar uses the same green and amber. | Today stands on its own, so it's clear how much is left now versus later in the week. Activity colors stay on the Progress tab (until Oct 27, below). Past days are one block (Oct 27, below). |
| Oct 26, 2026 | Today | Time options are 0, 5, 10, 30 and 45+ min (*Off* added on Oct 27, below). | 5 minutes still counts and is an easy yes on a busy day; 20 was dropped to keep five buttons. |
| Oct 26, 2026 | Today | The place question reads "Where will you be exercising?" with Home, Office and Outside. *Traveling* was removed. | Outside covers it. Typing "hotel" or "airport" still works. |
| Oct 26, 2026 | Today | "How do you feel?" offers only *Up for a challenge* and *Normal*. Feeling tired can be typed but isn't a button. | We don't want to make skipping the easy tap. Typing "tired" still gives a lighter pick. |
| Oct 26, 2026 | Today | *Normal* aims for today's target; *Up for a challenge* aims for 1.5× it, counting anything already done today. | Gives users a clear way to bank extra on a good day, which lowers the rest of the week. |
| Oct 26, 2026 | Today | No "What are you in the mood for?" question. After the check-in, the coach shows one pick. | Avoid decision fatigue: the user answers how they feel, the coach decides. |
| Oct 26, 2026 | Today | The pick has three buttons: *Let's start*, *Remind me later*, *Give me another option*. *Not today*, *Show other options* and *I want more today* were removed from the card. | One decision on screen. *Up for a challenge* replaces *I want more today*. |
| Oct 26, 2026 | Today | *Remind me later* asks when (in 30 min, in 1 hour, this evening, or a typed time), then brings the same pick back. | Keeps the plan instead of losing the day. In the demo, *Remind me now (demo)* stands in for the notification. |
| Oct 26, 2026 | Today | *Give me another option* swaps in the next pick without asking why, and cycles back to the first. | Asking for a reason every time is friction. A reason can still be typed, and is remembered. |
| Oct 27, 2026 | Today, agent | A challenge earns its extra MET-hours with **intensity, not time**. The session keeps its usual length (the shortest that covers today's need at the activity's easiest pace) and uses the gentlest harder pace that reaches 1.5×. It gets shorter if that pace gets there sooner. It gets longer only if the activity has no pace hard enough. The app's ranker and the agent (Jev, `backend/app/challenge.py`) follow the same rule. | The aim is MET-hours, and a harder pace is the challenge the user asked for. Example (target 1.3): dancing goes from 20 min salsa (4.8 MET) to 20 min ballroom (6.0 MET), 154% of the target. Paces are steps, so some land above 1.5×: cycling has nothing between easy (4.3) and commute (6.8), so it lands at 174%. Yoga, Zumba and hiking have no pace hard enough, so they run longer. |
| Oct 27, 2026 | Today, Coach | Tapping an answer you sent shows when you sent it and a pencil, modeled on Claude's chat. On Today, the pencil goes back to that question as things were then: later messages are dropped, along with anything they changed (a decline, a health flag, a synced workout). The options come back with the old answer in the Other box, and *Cancel* restores everything. On Coach, the message is edited in place (*Cancel* / *Save*) and the reply is regenerated. | People mis-tap, change their mind, or answer before they've thought about it. Going back should be one tap, not a restart of the day. Today goes back to the question, not an edit box, because most answers there are taps. Answers saved before this change can't be edited. |
| Oct 27, 2026 | Progress | Progress uses the same legend and *This week* / *Today* bars as the Today card, replacing the activity-colored goal strip. | One way to read progress across the app. Each workout's activity and color are still listed under *Day by day*. |
| Oct 27, 2026 | Today, Progress, onboarding | The day options are the same everywhere: *Off*, 0, 5, 10, 30 and 45+ min, shown as three rows (*Off* / 0, 5, 10, 30 min / 45+ min) on Today, Progress and onboarding. On Progress the button reads *Update my goals*. Saved plans convert Short → 10, Medium → 30, Long → 45 min. | One vocabulary for time, so planning a day and checking in on it use the same words. Targets are now split by the actual minutes. *Off* (can't exercise) and *0 min* (desk moves) are different: only *Off* is a day off. |
| Oct 27, 2026 | Today | *Off* at Today's time question makes today a day off: its target moves to the rest of the week and the coach wraps up. Typing "sick" or "day off" does the same. Editing that answer puts the day back. | A sick day shouldn't need a trip to Progress. Whether an off day keeps the streak is still open (see Project Questions, "Off days"). |
| Oct 27, 2026 | Onboarding | Onboarding is shorter: the access page ("Which can you actually do this month?") and the usual-time page ("Most weeks, how much time do you have?") are gone. The plan page starts every day at 10 min. Every page has *Back*. The health page leads with a large text box, with *No health conditions* and *Prefer not to say* below it. | Fewer choices before the first suggestion. Access is better learned as the user goes (a typed "can't access it"), and a flat 10 min a day is an easy starting point to adjust. A free-text box catches things the three buttons couldn't, like an injury or medication. |
| Oct 27, 2026 | Today, Progress | In the *This week* bar, all past days' MET-hours form one solid green block, with no line between days. | Lines between days read as extra gaps and made the bar hard to follow. The bar now has exactly three parts (done so far / today / coming days) separated by the two gaps. The day-by-day split is on Progress. |
| Oct 27, 2026 | Progress | *(Replaced below by a single month view.)* *Earlier weeks* can be viewed by week, month or quarter. A quarter is 4 months (Jan–Apr, May–Aug, Sep–Dec). Each month or quarter is one card: total against the summed goals, gold weeks, active days, a bar per week, medal counts. A week belongs to the month its Thursday falls in. The demo history grew from 4 weeks to about 6 months (same days of the week as before, so streaks and goal offers are unchanged). | Weeks alone get long and hide the trend; months and quarters show whether things are building up or slipping. Counting a week in its Thursday's month keeps every week whole. |
| Oct 27, 2026 | Progress | *(Replaced Oct 28, below: no more medals.)* All three *Earlier weeks* views are a medal calendar: one row per week, a medal or an empty circle for each day, the week's MET-hours at the end, and a gold row for each week that reached its goal. Monthly shows day numbers and dims days from the next or previous month; Quarterly labels each month. This replaces the bar per week in the month and quarter cards. | A calendar shows the pattern at a glance (which days, which weeks) and the empty circles make missed days visible without scolding. Gold rows tie straight back to the medal rule: reach the weekly goal and the whole week turns gold. |
| Oct 27, 2026 | Progress | *(Calendar replaced Oct 28, below.)* Past weeks are shown one month at a time, picked with *Year* and *Month* dropdowns, instead of a Weekly / Monthly / Quarterly switch. It opens on the latest month; only months with data are listed. The section is called *Month by month*. | One view is simpler than three, and a month is the right size for a calendar: big enough to see a pattern, small enough to read. The dropdowns jump straight to any month instead of scrolling through all of them. |
| Oct 28, 2026 | All | **Rebrand around VO2 max.** The welcome screen, Progress and the Today card lead with VO2 max (Fitbit's estimate and its monthly trend). MET-hours stay the weekly unit, explained as the training that raises VO2 max; 1 MET = 3.5 mL/kg/min ties the two. | VO2 max is better known than MET-hours. It's not the same thing, though: MET-hours measure the work, VO2 max is fitness, so the app never equates them. |
| Oct 28, 2026 | Today, Progress, Showcase | **Rewards simplified:** a sign-in streak (flame) and a trophy for each week that reaches its goal. Bronze, silver and gold daily medals are gone. A missed day quietly resets the streak; no message mentions it. *Month by month* shows flame bands for past streaks and a trophy per goal week. | Fewer reward types are easier to read. Rewards should only add up; pointing out a miss feels like a penalty. |
| Oct 28, 2026 | Clinician | *(Replaced Nov 2, below.)* The clinician reviews a **summary** and leaves **optional notes for the agent**; the goal template is gone. The user decides on goals after talking with the clinician. | The user owns their goals. The clinician's input still shapes what the agent says, as context. |
| Oct 28, 2026 | Chat | The Coach tab is renamed **Chat**. The top of every conversation (Chat and Today) says the agent is a machine learning model and may make mistakes. (The wording was shortened on Dec 7, 2026: see *Short openers*, below.) | Clearer name; users should know they're talking to a model that can be wrong. |
| Oct 28, 2026 | Today, onboarding | **Gym** is a place option. Onboarding asks for equipment at home, then at the gym (onboarding part changed Nov 19, 2026: equipment is no longer asked), by photo, typed list or chips. Suggestions only use equipment where the user is, and strength or interval picks list a circuit built from it. | Equipment-aware plans, like Volt Athletics: a pick the user can't do with what's there is a wasted decision. |
| Oct 28, 2026 | Today | *Show me how* shares a short how-to video in the conversation, one move at a time. | Some picks (a spin bike, a goblet squat, the salsa basic step) are easier to start once you've seen them done. |
| Oct 28, 2026 | Onboarding | In the demo, *Upload a photo* loads a built-in sample photo for that place. The agent analyzes it (scan, then labeled boxes), reports what it found and what it left out, and asks if it got it right. The user replies in a text box ("no kettlebell, but I have a jump rope"); the agent updates the list and says what changed. | Works the same in every demo, with no camera or upload. The boxes and the report show what the analysis would do; a typed reply lets people correct it the way they'd say it. |
| Oct 28, 2026 | Onboarding, Preferences | Equipment the user types that isn't in the app's list is added as their own tag (shown with a #), not saved as a note. Misspellings like "dumbell" match, amounts like "5kg" are ignored, and a generic word with a modifier ("battle rope", "foam mat") becomes a tag rather than matching a listed item. | The user's answer shouldn't hit a dead end. A tag keeps what they said, visibly, and they can tap it off. |
| Oct 28, 2026 | All | VO2 max is shown as **Fitbit's monthly estimate** in mL/kg/min with its trend, never computed from MET-hours. The one bridge is 1 MET = 3.5 mL/kg/min, shown as "about 11.7 METs at your peak". With no reading the card says "no estimate yet" and still explains that weekly MET-hours are the training. | MET-hours measure work done and VO2 max measures fitness, so equating them would be inaccurate (Sarah's likely objection). A real device estimate keeps the claim honest; the empty state covers users Fitbit can't estimate. |
| Oct 28, 2026 | Today, Progress | The streak counts **days the app was opened**, not days with activity, and today counts as soon as the app opens. Progress shows the best streak next to the current one. | Matches the request (streak by sign-in). Counting today on open means the number never shows a "pending" or at-risk state, and the best run keeps a past streak worth something after a reset. |
| Oct 28, 2026 | Today, Progress | **Nothing marks a miss.** After a missed day the agent opens with "Welcome back." instead of the streak count. On Progress, days with activity get a green check and other days a plain circle; in *Month by month*, days without a sign-in are small neutral dots. There's no "streak lost" message and no "why did you miss?" question. | The team asked to only reward and never penalize. A visible gap or a question about the miss reads as blame. |
| Oct 28, 2026 | Progress | *Month by month* joins consecutive sign-in days into one flame band, ends each goal week with a trophy on a gold row, and lists the month's trophies, best streak and days with the app. | One calendar shows both rewards: streaks read as unbroken bands, trophies as gold rows, at a glance. |
| Oct 28, 2026 | Clinician | *(Replaced Nov 2, below.)* The summary leads with **plain sentences**, then four numbers (MET-hours a week, weeks at goal, active days, VO2 max), then *To discuss* (health condition, pain reports, health-related notes the user typed, longest gap, skip reasons), then the weekly chart and activity mix. | A clinician has minutes during a visit. Sentences answer "how is this person doing?" first; the detail is there if they want it. |
| Oct 28, 2026 | Clinician | *(Replaced Nov 2, below.)* Notes are **optional** free text with one-tap starters (*Build up gradually*, *Moderate intensity only for now*, *Add two strength days a week*, *Stop and call if…*). The consent pop-up now says the clinician will "review your activity" and "leave notes for the agent", and that goals are decided together. | Starters save typing for the common suggestions without turning them into settings. The consent text has to match what the clinician can now do. |
| Oct 28, 2026 | Clinician, Today, Chat, Preferences | *(Replaced Nov 2, below.)* After a visit the agent says **once** on Today that it read the notes and that goals stay the user's; Chat quotes them when relevant (*What did my clinician suggest?*, today's pick, the goal). The user can read and remove the notes in Preferences. Nothing in the notes changes the goal, intensity or session length. | The notes are about the user, so the user should see what the agent is using. Mentioning them once avoids repeating it every day. |
| Oct 28, 2026 | Chat, Today | The machine-learning notice sits **at the top of the conversation** on both Chat and Today, and the agent's brief tells it the same. | Today is also a conversation with the agent. Putting the notice before the first message means it's read before anything the agent says. |
| Oct 28, 2026 | Today | At the **gym**, only indoor activities are suggested. *Gym* is hidden at check-in for someone who said they don't use one; if they type "gym" anyway, the agent assumes a typical gym. | Suggesting a hike to someone standing in a gym is a wasted decision. Hiding an option that doesn't apply keeps the check-in short. |
| Oct 28, 2026 | Today | Strength and interval picks list a **circuit built from the equipment on hand** (dumbbells → goblet squat and dumbbell row; bands → band row; nothing → bodyweight squat and incline push-up). New Compendium entries back the equipment-based picks: 01216, 17358, 02055, 02040, 02048, 02049. | Like Volt Athletics, the user gets a workout they can do with what's there, not just an activity name. Every option still maps to a Compendium code, so the MET math stays checkable. |
| Oct 28, 2026 | Today | How-to videos show a **thumbnail first** and load YouTube's privacy-enhanced player only when tapped. *Show me how* steps through the moves of a circuit one video at a time. The demo panel's *Show the how-to video example* replays the example conversation (30 min, gym, a stationary bike, the bike-setup video). | Loading on tap keeps the page fast and doesn't contact YouTube until the user asks. One video at a time keeps the conversation short. The demo button makes the requested example repeatable for presentations. |
| Oct 28, 2026 | Onboarding | The sample photos (a living-room corner, a small gym) were **drawn for the app**, and the analysis is scripted to match them. The agent's report also names what it left out (a plant, a water bottle; a mirror, a clock). Removing an item in the reply also removes its box. | Drawn pictures avoid licensing questions and make the boxes line up exactly. Naming what it ignored shows the analysis looked at the whole photo, as a real one would. |
| Oct 28, 2026 | Onboarding | The reply box reads feedback **clause by clause**: an item in a clause with "no", "not", "don't have", "isn't there" or "wrong" is removed; any other item is added. "Looks right" confirms; small talk ("thanks, that's all") changes nothing. | People correct in one sentence ("no kettlebell, but I also have a jump rope"). Splitting on "but", "also", "plus" and commas handles that without making them use the chips. |
| Oct 28, 2026 | Onboarding, Preferences | A generic one-word name (rope, mat, band, bench, rack) only matches a listed item when nothing but filler comes before it, so "battle rope" becomes a tag instead of a jump rope. Custom tags are saved and sent to the agent, but don't drive the ranker yet. | Matching "rope" inside "battle rope" would silently record the wrong equipment. Keeping the tag out of the ranker avoids suggesting workouts the app can't calculate. |
| Oct 28, 2026 | All | Old links and saves keep working: `#coach` opens Chat, `#week` and `#medals` open Progress, and saves from before the change get sign-in days, VO2 max readings and empty clinician notes filled in, with old medal messages dropped. A *Simulate a clinician visit* demo button adds sample notes from "Dr. Rivera". | Testers' bookmarks and saved demo states shouldn't break. The demo button lets the notes flow be shown without filling in the tab during a presentation. |
| Nov 2, 2026 | Summary | The Clinician tab is renamed **Summary** and becomes an ordinary tab: no consent pop-up, no hand-over, no clinician form. Old `#clinician` links open it. | Requested. Removes a mode that needs its own design and testing, and keeps the user in control of their phone. |
| Nov 2, 2026 | Summary | **One page, two reading levels:** each card has one plain sentence and one simple picture; a *Details for clinicians* switch adds the clinical numbers (MET-hours, percent of guideline, MET bands, sources) in a grey box under each card. | Both readers look at the same page at a visit. Plain-language first, with detail one tap away, rather than mixing jargon into the user's view. |
| Nov 2, 2026 | Summary | Activity is shown as **brisk minutes a week** (MET-hours ÷ 3 × 60) against "the recommended 150". Effort levels are explained in everyday terms; VO2 max is a "fitness score" where "higher is better". | People know "150 minutes a week" far better than MET-hours. Moderate-equivalent minutes keep the number true to the guideline (vigorous counts double). |
| Nov 2, 2026 | Summary | Seven cards in a fixed order: how much, week by week, how often, how hard, what you do, heart and lung fitness, worth mentioning, then feedback from your clinician. Each card answers one question. | One idea per card is easier to follow, and the order goes from the headline to the detail, then to what to discuss. |
| Nov 2, 2026 | Summary | **No red.** Weeks short of the goal are a neutral blue, reached weeks green with a trophy, and the headline is encouraging at every level. | The Oct 28 rule (reward, never penalize) applies here too; red reads as failure, especially to a user showing the page to their clinician. |
| Nov 2, 2026 | Chat | Clinician feedback is entered in **Chat**: the *Add feedback from my clinician* chip (and Summary's button) makes the agent ask; "My doctor said…" is saved directly; questions about the clinician are answered, not saved; "never mind" cancels. | Requested. One place to talk to the agent; the guided prompt helps people unsure how to phrase it. |
| Nov 2, 2026 | Chat, Today | Saved feedback is agent context. Only **cautious** effects are automatic: "moderate" / blood pressure / heart keeps picks under 6 MET, strength advice favors strength picks (with an offer to add strength to the list). The agent repeats what it saved and says what it will do; it never changes the goal. | The note is the user's paraphrase of medical advice. Making picks gentler is safe even if it's misread; changing the goal isn't, so that stays with the user. |
| Nov 2, 2026 | Summary, Preferences | Saved feedback is a **list of notes**, shown with dates on Summary and in Preferences, each removable; removing one undoes its effect. Older saves keep their single note as the first entry. | The user should always see, and be able to undo, what the agent is acting on. |
| Nov 8, 2026 | Today, Progress | The check-in confirms today's time instead of asking for it, names where it came from (the weekly plan, or the user's edit to that day's calendar block) and asks "Keep it, or do you want to exercise more or less?" (since Dec 7, 2026: "Keep as is, or try something different?"; see *Short openers*, below). *Keep 30 min* keeps it; *Pick a different time* opens the time list, and a new pick replaces the day's time and its calendar block. The buttons name the planned time rather than saying Yes/No, which read as ambiguous. Each day's time is an exercise block on the user's own calendar; empty calendar space never counts as free time. | Proposal feedback: the user already gave their time in the weekly session, so asking again is redundant. Naming the source builds trust, and the question nudges toward more exercise. One calendar lets users see exercise next to everything else. |
| Nov 19, 2026 | Onboarding, Today | Onboarding is three pages: Fitbit, the health question and the first week's plan. The observing week, the confirm page, the liked-activities page and the equipment pages are gone. Every activity can be suggested; liked ones rank higher, and an accepted suggestion becomes a like. Equipment doesn't limit suggestions until it's set in Preferences. | Requested: get to the first suggestion fast, and learn preferences from what users do with suggestions rather than asking up front. A week of waiting and a ranked list are a lot to ask before the app has helped. |
| Nov 21, 2026 | Today, Preferences | **Gym is always a check-in option.** The *I use a gym* switch is gone from Preferences, and a gym with no equipment listed is treated as a typical one (treadmill, stationary bike, elliptical, dumbbells, weight machines). Older saves and personas that said "no gym" are read the same way. | Requested. People use hotel, work or friends' gyms, so "no gym" shouldn't remove the option. |
| Nov 21, 2026 | All | **Summary and Settings are hidden** (Settings came back the same day as its own screen, see the next row) from the tab bar until they're polished. Old links open Today; nothing else in the app points to them; Chat says saved clinician notes are in Preferences. One list, `HIDDEN_SCREENS`, brings them back. | Requested: they aren't ready for testers, and a half-finished tab distracts from Today. |
| Nov 21, 2026 | Onboarding, Settings, Today | *Tell us what you love doing* is back, in onboarding (before the plan) and on a new **Settings** tab that holds only that and the **Weekly plan**. The choices are the activity table's nine exercise categories, each tapped through 👍 like, 👎 dislike and no preference. Disliked categories are never suggested; liked ones rank higher. Preferences loses its ranked activity list and links to Settings. | Requested. Users can say up front what they like and don't, in the table's own terms, and change it in one place. One list of likes avoids two places that could disagree. |
| Dec 5, 2026 | Tab bar | **A progress ring on the Today icon instead of the red dot.** The ring fills with today's MET-hours against today's target (the same numbers as Today's bar), closes with a green check when the target is reached, and isn't shown on a day off (changed the same day: see the next row). | Requested: a red dot at every first log-in of the day felt stressful. The ring shows progress without flagging an unfinished day, like the recap, which never mentions a missed goal. |
| Dec 5, 2026 | Tab bar, Today | **The Today ring is always there.** On a day with no target left it shows the faint track alone, or closes with a check if a workout was done anyway. (Days off: see *A day off is a day off*, below.) After an urgent message on Today ("chest pain when I run") the pick on screen is taken away and vigorous suggestions are turned off, as after *Something hurts*. Today answers "how long do I need today?" with the minutes of the pick on screen, and the chips under a new option say which activity they're about ("Why not tai chi, qi gong?"). | Found in testing: the ring vanished on 11 of the 42 persona-days (every day off), which looked like a bug. A "Let's start" button under "talk to a clinician before you exercise again" contradicted the reply. The reason chips read as being about the new pick. |
| Dec 5, 2026 | Today, Progress, targets | **A day's target stays within its planned time.** A day can hold at most its minutes at 6 MET (where vigorous starts): 10 min → 1.0, 30 min → 3.0 MET-hours; a 45+ min day has no limit. What a day can't hold goes to the days with room; what no day can hold is shown as not fitting in the plan (Today's opener and Progress). Both copies of the calculation (src/lib/plan.ts, backend/app/calculator.py) changed, with two new shared examples. | Requested after testing: Maya's opener said "Today's target is 2.3" next to "Your weekly plan has 10 min for today", which no activity can meet. The goal itself doesn't drop; the user is told the plan is short of it. |
| Dec 5, 2026 | Today, tab bar | **A day off is a day off.** Today says "Today is a day off, so there's no target and nothing to log. Rest up; see you tomorrow." (since Dec 7, 2026: "Today is a day off, Maya. Rest up; see you tomorrow."; see *Short openers*, below) and stops there: no suggestion, no text box, and the demo's Fitbit sync logs nothing. *Off* at the time question ends the same way. The Today ring is closed in yellow (#D1B806) with 🏖️ where the check would be. | Requested: no suggestions on a day off, so nothing can be logged, and a ring that says so at a glance. |
| Dec 5, 2026 | Suggestions from the table | **"Can't access it" leaves out every row starting with the same word, at that place.** On swimming laps, every "Swimming, …" row goes; water walking and water aerobics stay. Access marked "no" in the older activity library (e.g. Sam's swimming) is sent as that activity's Compendium codes, so it isn't lost. New request field `no_access_codes`; the backend works out the words (activities.main_word). | Before, only the one row was left out and older "no access" didn't reach the table at all. The first word is simple and catches the other variants; whole categories would be too broad (no pool shouldn't rule out kayaking). |
| Dec 7, 2026 | Demo users, onboarding | **The demo opens as *Fresh start*, and a named demo user skips onboarding.** *Fresh start* is the default and begins at the welcome page, every time it is picked. Maya, Alex, Jordan, Sam and Priya go straight to Today. Connecting Fitbit in onboarding can be skipped (*Skip for now*) and done later in Preferences. With the backend, a state saved before this change is left where it is and not shown. | A visitor should meet the app as a new user does; a named demo user is there to show a week already under way. |
| Dec 7, 2026 | Demo users, Memory | **Each demo user has a Memory of their own.** With the backend, a demo user's chat, settings and numbers are kept under the user id plus the demo user's id (`demo.maya`); which one is on screen is kept under the base user. Switching back to a named demo user finds everything as it was. *Reset demo* clears all of them. Without the backend, switching clears Chat. No change to the tables. | Before, every demo user wrote into the same Memory, so one user's chat showed up under the next. |
| Dec 7, 2026 | Today, Chat | **Short openers.** Today opens with one of ten one-line questions, by name, followed by today's planned time; a restart brings a different one, and the day's conversation keeps the one it has. A trophy week and a day off have their own fixed line. Chat opens with one of ten short greetings. The AI notice is one sentence with a "!" badge. | The old openers were long and repeated the numbers the card above already shows. |
| Dec 7, 2026 | Chat, demo controls | **Clinician buttons are hidden for now.** The *Tell Chat what the clinician said* demo button and the two clinician chips in Chat are gone; the code and the typed "My doctor said…" stay. | The team is not showing this part yet. |
| Dec 7, 2026 | Preferences, sheets | **An open sheet no longer moves the page.** The phone frame can't be scrolled, by hand or by code. | Focusing a sheet while it slid up scrolled the whole frame once Today's conversation was long, and it stayed there after closing. |
| Dec 7, 2026 | Progress | *(Replaced by Week \| Month the same day, below.)* **One page at a time:** *This week*, *Day by day*, *Last week*, *Month by month*, with the VO2 max card above the buttons and *How rewards work* at the end of *This week*. | The page had grown too long to scroll. |
| Dec 7, 2026 | Progress | **Week \| Month, stepped with arrows.** *Day by day* became a bar for each day in *Week*; a tap on a bar shows that day. ‹ steps back to last week (the recap and the goal offer) and earlier weeks. *Month* steps month by month with arrows instead of the *Year* and *Month* dropdowns. | Four buttons inside a tab, under the tab bar, was one row of switching too many. A week, a day and a month now read the same way. |
| Dec 7, 2026 | Progress | **The week's total sits on its bars card, and each bar shows its value.** The 64px number under the heading is gone; the bars card opens with *5.3 of 10 MET-hours*, and each day's value is written above its bar. The VO2 max card shows the monthly estimates as a full-width chart with each month's value, and its note is one line: "Rises with weeks of regular activity. Monthly Fitbit estimate (simulated)." | The big number outweighed the VO2 max, which is the app's aim. A total with labelled day bars reads faster than a lone number. |
| Dec 7, 2026 | Tab bar, Settings, onboarding | **Line icons in place of emoji.** The day-off Today ring keeps its yellow ring and shows a line beach umbrella in deep gold (#A87A0C) instead of 🏖️. Like and dislike on the category chips, and in the sentence that explains them, are a line thumbs-up in green and a line thumbs-down in rose instead of 👍 / 👎. Icons from Tabler Icons (MIT). | Emoji look different on every phone and didn't match the app's line icons. |
| Dec 7, 2026 | Frontend | **Motion across the frontend.** A new page fades in (0.2 s) while its cards rise one after another and its bars grow; a message that comes while a page is open floats in; a number that changes counts to its new value in a green ring, once it is in view; a pressed button gives a little. None of it under reduced motion. In real use there are no pauses added and the typing dots show only while a reply is really awaited. | Page changes felt abrupt and messages and numbers jumped in. |
| Dec 7, 2026 | Left side, demo | **Demo flows play to one rhythm, with a finger.** Typing dots about a second before each of the app's messages, a 0.3 s float-in, a 1.2 s pause after each beat; an orange line finger with a white outline glides to what it taps and presses with an orange ripple; in Chat the question is typed letter by letter; a new flow starts on a fresh phone. An image lasts as long as its beats, instead of two seconds a step. | Things appeared too suddenly in the demos to follow, and the pace changed from one step to the next. |
| Dec 7, 2026 | Chat | **Confirming changes: bold, and pick which to save.** In "I can save this for you: …" what would change is in bold. With two changes or more, *Edit* lists them with checkboxes; *Save selected* saves only the picked ones and leaves "Save: …" in the conversation; a typed yes while the list is open does the same. | A user who asked for three changes could only take all or none. |
| Dec 7, 2026 | Left side | **The left side follows the phone's page.** Under *VO2 Max Pal* it introduces the page the phone is on in two or three sentences, in place of one text about the whole app. The small print no longer says the agent's replies are scripted. | One text for every page said little about the page in view, and with the backend Chat's replies are written by a model. |
| Dec 7, 2026 | Left side, demo | **Eighteen demo flows, written ahead, play on the phone.** Each page lists its flows; one unfolds into a chart of its steps and plays by itself, about two seconds a step. *Stop*, *Play*, a click on any step, and the listed answers of the three steps with a choice let a visitor look around. A flow uses a fixed demo user, day and replies, asks nothing of the backend, Jev, ChatGPT or a Fitbit, and saves nothing. The phone is view-only meanwhile, and *Back to the app* returns it as it was. | A visitor should see a whole flow step by step with one click, and see the same thing every time. Real answers are for trying the app by hand. |
| Dec 8, 2026 | Left side, demo | **The left side shows flows as tiles, grouped.** The heading is the page's name; each flow is a light purple tile, two to a row, dark while open, with its steps unfolding under its row; its sign is pause while the flow plays and play otherwise, and clicking it stops or plays. Every page groups its flows under titles with line icons, in place of "Demo flows": Getting started, Check-in and Fitbit sync on Today, Actions and Views on Progress, Questions and Charts on Chat, Changes on Settings. *Back to the app* has a back arrow. The left side is as tall as the phone, with its list scrolling and the small print at the bottom. | One long list of lines was hard to scan once Progress and Chat had several flows each. |
| Dec 8, 2026 | Progress, demo | **Five more Progress flows, and flows that follow the numbers.** Log a workout Fitbit missed · Last week and next week's goal · Earn this week's trophy · Month by month · VO2 max and your training. A flow keeps the old numbers on screen a moment before they count to the new ones; the week's first day, and a new week, go through the days one by one; Chat's charts and the VO2 max line draw in; a flashed part of the page stays about three seconds. | Progress had one flow, and in the others the numbers changed before a visitor could see what changed them. |
| Dec 8, 2026 | Chat | **A long message wraps in the message box.** The box grows with what is typed, up to four lines, and scrolls after that; Enter sends and Shift+Enter starts a new line. In a demo the blinking cursor follows the letters onto the next line. | A demo question ran past the box's right edge, so its end couldn't be read. |
| Dec 8, 2026 | Demo controls | **The demo controls only control; how a feature works is shown on the left.** Five buttons are gone: *First log-in: plan the week*, *Open Progress*, *Simulate a calendar edit*, *Simulate a Fitbit sync* and *Show the how-to video example*. *Start today's check-in over* is now *Restart check-in*. What is left sits in four blocks under small titles: *User and day*, *Start over*, *Suggestions from* and *Backend status*. *Back to onboarding* is new: it takes *Skip onboarding*'s place once *Fresh start* is past onboarding. *Suggestions from* is no longer a choice: it says where picks come from. *Jev prompt*, *Verifier checks* and *What the agent sees* are gone from the backend's block; a status box says what the backend is running on (Jev live or mock, who writes Chat's replies, Fitbit real or simulated). The small print (*Demo build. Fitbit data and VO2 max readings are simulated…*) moved from the bottom of the left side to under these blocks. | The left side's demo flows show the same things, and some of what the panel showed no longer matched the app. How the backend is shown will be redone as a whole. After *Skip onboarding* the only ways back were resetting the whole demo, or picking another demo user and then *Fresh start* again. |
| Dec 8, 2026 | Demo controls, backend page | **A page about the backend, and the first two blocks of the demo controls renamed.** *See the backend →*, under the status box, opens *How the backend works* in the website's place: a diagram of the backend's parts, a card for each box with pseudocode in numbered steps, the real code of each step with its lines lit and a link to the same lines on GitHub, and one example walk followed from Fitbit's JSON to Memory's row. The real code is a copy taken from one commit and kept in the frontend (`npm run snapshot:backend` renews it), so the page needs no backend. In the demo controls the first block is now *Setup* (*Scenario*, *Pretend today is*) and the second *Shortcuts* (the onboarding button, *Restart check-in*, *Reset demo*); *Scenario* lists *Fresh start* first and says after each name what kind of user it is. | Someone watching the demo had nowhere to see what the backend looks like; the status box only says what it is running on. The page had to work on the hosted demo too, where there may be no backend to ask. In the demo controls, where the onboarding button sat, the two titles, and the order and names in *Scenario* were not clear enough. |
| Dec 9, 2026 | Left side, demo | **Two flows play quicker.** *A new user's first visit* takes about 15 seconds instead of 29 (about 13 once the disclaimer took the place of the health question's page, the same day). In *A new week begins*, *Set each day's time again* goes straight to Friday's *Off* instead of through every day, and takes under 6 seconds instead of 17; its other steps keep the steady rhythm. A flow can now set a pace for its images (`Reel.at`), and the finger's glide and press shorten with a quicker tap, never under 0.75 s. | The two flows were too long to watch: onboarding is a row of simple pages, and a new week's days repeated what *A new user's first day* already shows. |
| Dec 9, 2026 | Progress | **Progress opens on Month, and *How rewards work* moved there.** The tab opens on *Month* instead of *Week*. *How rewards work* is shown only under *Month*, after the calendar, also before the first full week. The MET-hours note (*MET-hours = MET value × minutes ÷ 60…*) ends both views, and in *Week* every week, not only this one. The VO2 max card's label reads *Your VO2 max (estimated with Fitbit data)*. The demo flows still show *Week*, since they are about the week on show. | The month's calendar of flames and trophies is where streaks and trophies show, so the rules belong next to it. The MET-hours note explains the numbers in both views. The VO2 max number is Fitbit's estimate, not a measurement. |
| Dec 9, 2026 | Left side, demo | **Full sequence on Today.** One tile above *Check-in*, in no group, plays a whole loop for Sam on a Sunday: last week's recap and *Keep 7.5*, Friday *Off* and *Looks good*, *Keep 30 min*, *Outside*, *Normal*, *Let's start*, then *Sync Fitbit (demo)*, the workout logged and the week's numbers updated. Every button is tapped. It plays at 0.4 of the steady rhythm (`FULL_SEQUENCE_PACE`), about 23 seconds, under the 25-second limit. | One tile that shows the whole daily loop, a new week through a synced workout, for someone who has only a moment. |
| Dec 9, 2026 | Left side, demo | ***Full sequence* is a group of its own.** It has a title with a route icon (Tabler `route`) above its tile, like *Check-in* and *Fitbit sync*, and comes first on Today. Its tile is now called *A new week, check-in and Fitbit sync*. (An icon inside the tile, tried the same day, was dropped.) | Every other section has its icon and name above its tiles; the tile names what the flow goes through. |
| Dec 9, 2026 | Left side, demo | **In the full sequence the first pick is turned down.** The finger presses Today's *Other* box, *Not today, I'm too tired* is typed in letter by letter and sent; the coach answers *Let's take it easier* with a lighter pick (30 min of easy cycling, 4.3 MET, gives way to a walk, 3.8 MET), which is started and synced. The decline is saved with its reason. Demo flows can now type into Today's *Other* box as well as Chat's (`Reel.typeToday(text)`; at first `Reel.type(text, "today")`, which did the same and was dropped the same day). The flow plays at 0.28 of the steady rhythm to stay under 25 seconds (about 24). | To show that the coach listens: a no with a reason changes what it suggests next. *I'm too tired* alone doesn't read as a no, so the line starts with *Not today*. |
| Dec 9, 2026 | Demo controls | ***Scenario* is now *Persona*.** The first choice under *Setup* picks which demo user the app shows. | Each choice is a person (Fresh start, Maya, Alex…), so *Persona* says what is picked. |
| Dec 9, 2026 | Onboarding, demo flows | **A disclaimer in place of the health question.** The page after Fitbit shows *Before you start* and one fixed text. *Agree and continue* goes on to *Tell us what you love doing*; *Disagree and exit* shows a page that says the app can't be used without agreeing, with *Back to the disclaimer*. Onboarding no longer asks about or saves health conditions: a new user starts with *Health condition* off, and the switch stays in Preferences. The demo flow *What a health condition changes* is gone, and *A new user's first visit* shows the disclaimer page. | Onboarding no longer asks about conditions; the user reads a disclaimer and decides whether to go on. |
| Dec 9, 2026 | Summary, Preferences, Chat | **The Summary page is removed**, with the tab, the *Open Summary* buttons and the shortcut in Preferences. Old `#summary` and `#clinician` links open Today, and `HIDDEN_SCREENS` holds only `showcase`. The numbers it drew are still worked out, but no page shows them. The fixed reply in Chat for a medical-advice question no longer says the user can show their Summary tab to their clinician. | The page had been hidden since Nov 21; nothing points to it now. |
| Dec 9, 2026 | Demo controls | **A QR code of the live demo.** A small QR-code button at the right end of the *Demo controls* heading opens *Try the live demo*: a large QR code with the address under it. | So a room can scan it and open the hosted demo on their phones. |
| Dec 9, 2026 | Left side, demo | **Chat's blocked questions, follow-ups after charts, and ten branches.** A new Chat flow, *Questions the agent won't answer*, shows three examples (*Urgent*, *Medical advice*, *Off topic*) chosen by a row of buttons. *Chart: this week* and *Chart: VO2 max* end with a follow-up question. Ten branches in five existing flows show a day taken off, an urgent message, a change of plans, a Fitbit workout that wasn't exercise, keeping the goal, two Chat settings the agent won't change as asked, and the sync offer answered yes or no. | The flows showed only the smooth cases; the checks that stop a message and what the app does when plans change were not visible. |
| Dec 9, 2026 | Phones and tablets | **One part at a time under 1080px.** A bar at the top switches between *Demo flows*, *App* and *Demo controls*. Under 760px the app fills the screen without the phone frame; from 760px to 1080px the phone frame stays. A flow that is playing shows in a play bar at the top (a card over the app on a phone, above the phone frame on a tablet), and the *Demo flows* part starts with five page buttons. A flow is no longer closed when the window becomes narrower. On the backend page, phones and tablets get one column and a *← Back to the demo* button above the title, and a phone shows the diagram large and moved sideways. | On a phone the left side was out of sight and the demo controls were far below the app; the demo is opened on phones from the QR code. |

Still open:

- With *Not today* gone, a reason for turning a pick down has to be typed. That includes "something hurts",
  which takes the safety path. Should *Something hurts* come back as a small one-tap option?
- ~~Should the question chips (*What's a MET?*, *Why this activity?*) stay under the pick?~~ Decided Nov 21,
  2026: removed from Today. Only *Show me how* stays.
- Changing a day's plan re-splits every day's target, including past days. Should past days keep the target
  they had?
- The how-to videos, simulated photo recognition and Fitbit's VO2 max for non-runners: see *Things to know*
  under *Changes on Oct 28, 2026*.
- Should custom equipment tags ("foam roller") map to activities so the ranker can plan around them, and
  who reviews the MET values for those activities?
- Unconfirmed bug: one test session showed home equipment (yoga mat, kettlebell, resistance bands) in the
  gym list. It couldn't be reproduced by going straight through onboarding or by leaving the home page
  mid-analysis. If it happens again, note the steps.

Code: `src/state/today.ts`, `src/lib/suggest.ts` (`challengePlan`), `src/lib/plan.ts`,
`src/components/WeekBar.tsx`, `src/components/TimeOptions.tsx`, `src/components/UserMessage.tsx`,
`src/screens/TodayScreen.tsx`, `src/screens/ProgressScreen.tsx`, `src/screens/ChatScreen.tsx`,
`src/screens/Onboarding.tsx`, `src/lib/periods.ts`, `src/components/Rewards.tsx`,
`backend/app/challenge.py`

### Not built yet

These are in the brief but not in the demo: importing the user's schedule, using location to know which
activities are nearby, and using weather to swap in indoor options. *Remind me later* doesn't send a real
notification yet.

### Questions for clinical review

These need clinical input before the app is used with real users. Until they're answered, the app takes the
cautious option shown for each one.

| Question | Why it matters | What the app does for now |
|---|---|---|
| **Light activity and the goal.** Should activity under 3 MET (a slow walk, desk band sets) count toward the weekly MET-hour goal, or only be logged? | The activity guideline counts only moderate (3+ MET) and vigorous (6+ MET) activity, but desk moves are the only option on 0-minute days. | Light activity is logged and shown, but adds nothing to the goal. Setting: `LIGHT_COUNTS_TOWARD_GOAL` in `src/lib/met.ts` (off). |
| **Weekly upper limit.** Is there an evidence-based upper limit on weekly MET-hours? | It sets when the coach stops "keep going" nudges and suggests rest, which weeks get flagged on the Summary tab, and how high an automatic goal raise can go. | No limit is set. Raises follow the rounding rule only, and nothing is flagged until it is. Setting: `WEEKLY_UPPER_LIMIT` in `src/lib/goal.ts` (`null`). |
| **Floor for goal cuts.** Halving after 3 low weeks can repeat. Below what goal should the app stop cutting and suggest talking with a clinician instead? | Repeated halving could take the goal far below anything meaningful without anyone reviewing it. | No floor. Each cut is only an offer the user must accept, and any goal below 7.5 is labeled a stepping stone back to the guideline. |

The same list is at the end of the *PHA App Workflow* doc.

## How the numbers work

- **MET-hours = MET × minutes ÷ 60**, with MET values from the [2024 Adult Compendium of Physical Activities](https://pacompendium.com/adult-compendium/) (`src/lib/activities.ts`).
- **Weekly goal: 7.5 MET-hours** = 150 min at 3 MET = 75 min at 6 MET. Only activity ≥ 3 MET counts by default (`LIGHT_COUNTS_TOWARD_GOAL` in `src/lib/met.ts`, an open clinical question). Unconfirmed Fitbit bouts count at 3.0 or 6.0 MET, the bottom of their band.
- **Daily targets** (`src/lib/plan.ts`): what's left, split over the remaining available days by their time. Off days never lower the weekly goal. Today's target is fixed at the start of the day.
- **Rewards** (`src/lib/rewards.ts`): the streak is days in a row the app was opened, ending today; a trophy is earned when a week's MET-hours reach its goal.
- **VO2 max** (`src/services/context.ts`): Fitbit's monthly estimate in mL/kg/min. Peak METs = VO2 max ÷ 3.5.
- **Goal rules** (`src/lib/goal.ts`): raise to the lower of the last 2 weeks rounded down to a multiple of 2.5 (if higher); after 3 weeks under 50%, offer half. Only the user changes the goal. `WEEKLY_UPPER_LIMIT` is `null` until the clinical question is answered.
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
