# The demo website

The live demo is more than the app. On a laptop the website has three parts side by side, and a
fourth page behind a button:

| Part | Where | What it is for |
|---|---|---|
| The left side | left | Two or three sentences on the page the phone is on, and that page's **demo flows** |
| The app | middle, in a phone frame | The app itself, to use ([A tour of the app](app-tour.md)) |
| Demo controls | right | Switch demo user and day, jump somewhere, and see whether the backend is running |
| The backend page | behind *See the backend →* | A diagram of the backend, with pseudocode and the real code |

On phones and tablets the three parts show one at a time ([below](#phones-and-tablets)). How all of
this is built: [The demo website's architecture](../architecture/demo-website.md).

## Demo controls

The controls come in four blocks under small titles.

**Setup** says which user and which day.

- *Persona* lists *Fresh start – New user* first, and then five demo users from the team's persona
  sheet, each with the kind of user after the name:

  | Demo user | Kind of user |
  |---|---|
  | Fresh start | New user, at the welcome page (the default) |
  | Maya | Time-starved starter |
  | Alex | Busy habit builder |
  | Jordan | Weekend warrior |
  | Sam | Shift-work regular |
  | Priya | Dedicated trainer |

  The five named users skip onboarding. With the backend each demo user has a Memory of their own,
  so switching away and back finds a named user's chat and settings as they were; *Fresh start*
  starts over each time.
- *Pretend today is* picks the day of the week.

**Shortcuts** are the buttons that jump somewhere.

- *Skip onboarding* takes a new user straight to Today. After that *Back to onboarding* takes its
  place, and starts *Fresh start* over at the welcome page.
- *Restart check-in* starts today's check-in again.
- *Reset demo* resets every demo user and goes back to *Fresh start*.

**Suggestions from** says where Today's picks come from: *The activity table (backend)* with the
backend, *The app's own list of activities* without it.

**Backend status** is a box with a line each for the backend, Jev (*Live* or *Mock*), Chat's replies
(*ChatGPT* or *Placeholder*) and Fitbit (real or simulated). Without the backend it says
*Not running. The app runs on its own in this browser.* Under the box, *See the backend →* opens the backend page.

Under the four blocks is the small print: Fitbit data and VO2 max readings are simulated unless a
real Fitbit is connected through the backend.

At the right end of the *Demo controls* heading, a small QR-code button opens *Try the live demo*:
a large QR code of the live demo with its address under it. *Close*, a click outside the box or
Escape closes it.

While a demo flow plays, the controls are dimmed and can't be used.

## The demo flows

The left side follows the page the phone is on. Its heading is the page's name (First steps, Today,
Progress, Chat or Settings), with two or three sentences on that page under it, and then the page's
demo flows. Each flow is a light purple tile, two to a row, in groups under small titles. The left
side is as tall as the phone, and the list scrolls inside it.

There are twenty-four flows:

| Page | Group | Flows |
|---|---|---|
| First steps | Getting started | A new user's first visit |
| Today | Full sequence | A new week, check-in and Fitbit sync (the whole loop, every button tapped, the first pick turned down as too tired and an easier one taken) |
| Today | Check-in | A new user's first day · Check-in and suggestion · The calendar block changed · A new week begins · A day off |
| Today | Fitbit sync | Sync Fitbit after a workout · An unplanned workout from Fitbit |
| Progress | Actions | How a workout shows up here · Log a workout Fitbit missed · Last week and next week's goal · Earn this week's trophy |
| Progress | Views | Month by month · VO2 max and your training |
| Chat | Questions | Ask a question · Change settings in Chat · A day without data · Questions the agent won't answer |
| Chat | Charts | Chart: this week · Chart: the last four weeks · Chart: VO2 max · Table: recent workouts |
| Settings | Changes | Change a setting, get a different suggestion |

### Playing a flow

- **Start.** Clicking a tile turns it dark, unfolds the flow's steps as a chart under its row, and
  plays the flow on the phone from the first step to the last, with the current step lit in the
  chart.
- **Stop and go on.** While it plays, the tile shows a pause sign and clicking it stops the flow
  where it is. Once it has stopped or is over, the tile shows a play sign and clicking it plays on.
  Clicking a step shows that step.
- **Back to the app.** While a flow is on the phone, the phone is to look at only, and the left side
  stays on that flow even when the flow opens another page. *Back to the app* gives the phone back
  as it was: the same demo user, page and content.

Everything in a flow is written ahead: the same demo user, day of the week and replies every time.
A flow asks nothing of the backend, Jev, ChatGPT or a Fitbit and saves nothing, with or without the
backend.

### The rhythm

A flow plays to one steady rhythm.

- Each of the app's messages shows typing dots for about a second and then floats in. Each answer
  floats in. Every beat is followed by a pause of about 1.2 seconds.
- An orange finger glides to each button it taps (0.8 s) and presses it with an orange ripple
  (0.4 s). In Chat it presses the message box, and the question is typed in letter by letter before
  it taps Send.
- A number that changes counts to its new value on a light green background, once it is in view.
- A part of the page the flow points at flashes a light green background twice and fades, and the
  flow stays on it about three seconds.
- Going through the week, each day is marked for about a second and a half.
- Chat's charts and the VO2 max line draw in, and a new page fades in.

The full sequence on Today takes about 23 seconds. Some flows play quicker: *A new user's first
visit* takes about 13 seconds; in *A new week begins* the step that sets the days goes straight to
Friday and takes about 6 seconds; on Chat, *Change settings in Chat* takes about 14 seconds and
*Chart: this week* about 12, half as long as at the usual pace. Everything in them, messages and
finger too, plays faster in the same proportions; a tap never takes less than 0.75 s, and a typed
question is never typed more than twice as fast as usual.

### Steps with more than one way on

Some steps list their answers under the step:

- the suggestion on Today: *Let's start*, *Remind me later*, *Give me another option*
- "is this the workout?" after a Fitbit sync: *Yes*, *It was something else*, *Not exercise*
- "Save it?" in Chat: *Yes, save*, *Edit* and save one of the two, *No*

Playing takes the first. Clicking another plays that short piece and stops, and *Play* then goes on
along the main line.

Ten of these answers are about what happens when the user changes plans or asks for what the app
can't do:

| Flow | Answers |
|---|---|
| Check-in and suggestion | *Take today off* · *Type something urgent* · *Change of plans: no time* · *Change of plans: something hurts* |
| An unplanned workout from Fitbit | *Not exercise* |
| Last week and next week's goal | *Keep the goal* |
| Change settings in Chat | *Turn off avoid vigorous* · *A goal out of range* |
| A day without data | *Yes, sync* · *No thanks* |

*Questions the agent won't answer* shows three examples, *Urgent*, *Medical advice* and *Off topic*,
chosen by a row of buttons above its steps. Picking one plays it from its start, and its last step
says which check stopped the question. *Chart: this week* and *Chart: VO2 max* end with a follow-up
question under the chart.

## Phones and tablets

Under 1080px wide (also a narrow window on a laptop), a bar at the top, *Demo flows* · *App* ·
*Demo controls*, shows one part at a time and opens on *App*.

- The parts not shown stay as they were left. Choosing *Demo flows* or *Demo controls* stops a flow
  that is playing, where it is.
- *Demo flows* starts with five page buttons (*Onboarding*, *Today*, *Progress*, *Chat*, *Settings*)
  that pick whose flows are listed, and then the same tiles as the left side.
- Pressing a tile, a step, an answer or *Play* brings *App* back, with a **play bar** at the top:
  the flow's title with *Stop* or *Play* and *Back to the app*, a numbered dot for each step, the
  name of the step the phone is on, the example buttons of a flow that has them, and the current
  step's answers. On a phone the play bar is a card that lies over the top of the app, whose page
  starts below it; on a tablet it is above the phone frame.
- Under 760px the app fills the screen without the phone frame. From 760px to 1080px the phone frame
  stays.
- A flow is not closed when the window becomes narrower or wider.

## The backend page

*See the backend →* in the demo controls makes the whole website give way to *How the backend
works*.

- **The diagram**, on the left, reads from left to right: the app, the backend's three parts with a
  box for each thing it does (*Connect*: *Fitbit sync*; *Suggest*: *Daily suggestion* and *Chat*;
  *Memory*: *Save user data*), and what the backend talks to (*Fitbit*, *Jev*, *ChatGPT*,
  *Database*).
- **A card for each box.** A click on a box opens its card on the right: what the box does, where
  the demo uses it, and how it works, as pseudocode in numbered steps.
- **The real code.** *See the real code →*, or a click on a step, puts the backend's own code for
  that step in the diagram's place. The lines that do the step are lit, every line has its real
  number in the file, and *See on GitHub ↗* opens the same lines.
- **One workout's journey.** The cards of *Fitbit sync* and *Fitbit* also show one example walk as
  Google sends it, as the backend passes it on, and as the row Memory stores.
- **One user's Memory.** On the card of *Save user data*, *See the data →* puts an example user's
  Memory in the diagram's place: its seven groups, as the backend reads them.
- **The way back.** *VO₂ Max Pal* in the diagram with the *← Back to the demo* button under it, or
  the browser's Back button, leads back to the demo, which is as it was left: opening and closing
  the page changes nothing about the user and writes nothing to Memory.

In a narrow window the page is one column. On phones and tablets a *← Back to the demo* button is
above its title, and on a phone the diagram is shown large and moved sideways on its sheet.

The page asks nothing of the backend, so it is the same on the live demo. The code it shows is a
copy kept in the frontend, taken from one commit. It does not follow later changes to the backend
until `npm run snapshot:backend` renews it
([how](../architecture/demo-website.md#the-real-code-is-a-copy-taken-from-one-commit)).
