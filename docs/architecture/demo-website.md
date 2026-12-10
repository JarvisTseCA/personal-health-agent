# The demo website

The website around the app: the left side with its demo flows, the layout on phones and tablets,
and the backend page. What a visitor sees is in [The demo website](../product/demo-website.md);
this page is how it is built. All of it is frontend only, the same with or without the backend.

## The left side and its demo flows

On a wide screen the left side of the website (`src/components/SidePanel.tsx`) follows the page the
phone is on: the app's name, two or three sentences on that page (`src/demo/pages.ts`), and that
page's demo flows. There are twenty-four flows (`src/demo/flows.ts`), listed in
[The demo website](../product/demo-website.md#the-demo-flows).

### A flow is a film made ahead of time

Each image of it is a whole state of the app plus which
page is open, and the phone shows it with the app's own screens.

```
flow script (demo/flows/*.ts)                     the app's own steps, with a label where a step
   │                                              of the chart begins
   ▼
buildFlow (demo/reel.ts)                          starts from a demo user's week on a fixed day and
   │                                              runs the app's own reducer, one action per tap
   ▼
DemoFlow: steps → images (demo/types.ts)          image = AppState + page + what to show as tapped
   │                                              or bring into view + how long it stays
   ▼
player (demo/player.ts, pure)                     which image is on: started, tick, jump, pick,
   │   timer in demo/DemoProvider.tsx             play, stop
   ▼
DemoLayer inside the phone (demo/DemoLayer.tsx)   the app's screens draw the image; taps and
                                                  typing do nothing
```

- **The images are states the app could really be in.** A script sends the same actions the screens
  send (`confirmTime`, `place`, `energy`, `accept`, `sync`, `addMessage`, …) through
  `reducer`, so the sentences and numbers on screen are the app's own. Three things are pinned so a
  flow is the same every time: ids and the opening line picked at random come from one fixed mark
  (`withIds` in `state/today.ts`), every message has the same sent time, and suggestions come from
  the app's own 15 activities, never from the backend. The day of the week is fixed per flow; the
  calendar dates and month names shown are the real week's, as everywhere in the app.
- **Nothing leaves the browser and nothing is saved.** Inside `DemoLayer`, `useStore()` returns the
  image's state and a `dispatch` that does nothing (`state/store.tsx`), so the store's own effects
  (saving to the browser or to Memory, asking Jev) never see a demo. An image's state is marked
  `demo`, which makes the numbers on screen the app's own calculator's even while the backend's
  numbers for the real user are held (`services/numbers.ts`). A Fitbit connection or sync in a flow
  is the simulated one.
- **The app stays underneath.** The phone has two layers (`src/App.tsx`): the app itself, kept
  as it is and out of sight while a flow is on, and the flow's image on top. *Back to the app*
  removes the top layer, so the demo user, the page and everything typed are as they were. The demo
  controls are dimmed meanwhile. A flow stays open when the window is made narrower or wider.
- **The app underneath starts nothing of its own meanwhile.** An open sheet doesn't close on
  Escape (`useCovered` in `demo/frame.ts`), a real Fitbit's automatic sync waits for the next time
  the tab comes back (`state/store.tsx`), and if the browser's Back button moved the page, *Back to
  the app* returns to the page the flow started from. What the app had already asked for when the
  flow started, such as a suggestion on its way from Jev, still arrives and is saved as usual.
- **To look at only.** In the top layer clicks, typing and the keyboard do nothing, the Tab key
  passes the phone by, and its buttons are marked as unavailable (`demo/DemoLayer.tsx`). Scrolling
  the page inside the phone still works.
- **What a page keeps to itself travels with the image.** Onboarding holds what is filled in on its
  own pages, and Chat holds the text in the message box and the list *Edit* opens. An image can
  carry these (`DemoView.onboarding`, `DemoView.chat`), and the two screens read them through
  `useDemoView()` in place of their own.
- **Chat's flows** put the question and the reply into the conversation as messages. The sentences
  are fixed in `demo/flows/chat.ts`; the ones about saving settings and syncing are copied from
  `backend/chat_content/chat_wording.csv`, and nothing keeps the two in step. The charts and the
  table are worked out from the demo user's own week in the shape the backend sends
  (`demo/charts.ts`), and drawn by the same components as a real reply.
- **Choices.** A step with more than one way on lists its answers (`DemoOption`). The first is the
  main line and has no images of its own: they are the next step's. Each other answer is a short
  piece that plays from the step's image and stops. Ten answers in five flows (`today.ts`, `chat.ts`,
  `progress.ts`) are about changed plans and what the app can't do.
- **Examples.** A flow that shows several examples of one thing (`DemoFlow.examples`) has a row of
  buttons above its steps; the steps are the picked example's, and picking another plays it from its
  start. *Questions the agent won't answer* in `demo/flows/chat.ts` has three: *Urgent*, *Medical
  advice* and *Off topic*, each with the fixed reply from `backend/chat_content/fixed_replies.csv`.
  *Chart: this week* and *Chart: VO2 max* end with a follow-up question under the chart.

### Adding or changing a flow

| To change | Edit |
|---|---|
| A page's introduction | `src/demo/pages.ts` |
| A flow's title, demo user, day, steps and step labels | its script in `src/demo/flows/` |
| The fixed questions and replies in Chat's flows | `src/demo/flows/chat.ts`: the questions and the longer replies are constants, the sentence before each chart is in its flow |
| How long a step stays | `STEP_MS` and `TAP_MS` in `src/demo/reel.ts` |
| The order of the flows, or a new one | `src/demo/flows.ts` |

### Tests of the flows

In `src/demo/*.test.ts(x)`, `src/demo/flows/*.test.ts`, `src/components/SidePanel.test.tsx`,
`SwitchBar.test.tsx`, `PlayBar.test.tsx`, `QrDialog.test.tsx`, `src/App.test.tsx`:
the player's moves; every flow builds twice into the same images, each drawn by the real screens;
each flow's labels, sentences and numbers; the charts pass the same reader as the backend's; and
the left side's list, chart and buttons. The tests draw pages to text, so what needs a browser is
checked there by hand: playing in time, the tapped button's mark, the page moving to the right
place, taps being ignored, and no request being sent while a flow is on.

## Phones and tablets

Under 1080px wide (`src/styles.css`, "Phones and tablets") the three parts of
the website, the demo flows, the app and the demo controls, show one at a time under a switch bar
(`src/components/SwitchBar.tsx`; the choice is `pane` in `src/App.tsx`). The parts not picked stay as
they are, out of sight, and choosing *Demo flows* or *Demo controls* stops a flow that is playing.
The *Demo flows* part starts with five page buttons (`PAGE_BUTTON` in `src/demo/pages.ts`) and then
the same tiles as the left side (`SidePanel.tsx`); pressing anything that changes what the phone shows
brings the app back in sight. While a flow is on the phone, a play bar at the top (on a phone a card that lies over the app, which
gets the bar's height as `--play-h` and starts its page below it; on a tablet above the phone's frame)
(`src/components/PlayBar.tsx`) shows its title, *Stop* or *Play*, *Back to the app*, a numbered dot per
step, the step's name, the example buttons and the step's answers, made of the same pieces as the
chart on the left. Under 760px the app fills the screen without the phone's frame; from 760px to
1080px the frame stays. The demo controls' heading has a QR-code button that opens a dialog
(`src/components/QrDialog.tsx`) with `src/assets/live-demo-qr.svg` and the live demo's address.

## The backend page

*See the backend →* in the demo controls opens *How the backend works* in the website's place
(`src/backendPage/`): a diagram of the backend, a card for each box with pseudocode in numbered
steps, the real code of each step, one example workout followed from Fitbit to Memory, and one
example user's Memory. The page is frontend only: it asks nothing of the backend, so it
is the same with the backend, without it, and on the hosted demo. Under 1100px wide it is one
column; on phones and tablets a *← Back to the demo* button is above the title, and on a phone the diagram is shown large
and moved sideways on its sheet (`.bp-*` in `src/styles.css`).

### Opening and closing change nothing

`App.tsx` keeps the demo as it is underneath, out of sight
and out of reach, and puts the page over it; the page's code is only loaded when it is first
opened. Opening takes one step in the browser's history, so the browser's Back button leaves the
page too; a reload starts in the demo. Nothing is dispatched to the app's state and nothing is sent
to Memory.

### The real code is a copy, taken from one commit

`npm run snapshot:backend`
(`scripts/snapshot-backend-code.mjs`) copies every `.py` of `backend/app` as it is in the latest
commit that touched that folder into `src/backendPage/snapshot/app/`, and writes which commit and
date that was to `snapshot/manifest.json`. The page reads its lines from the copy and
*See on GitHub ↗* opens the same commit, so the line numbers on the page and behind the link are
always the same. The copy does not follow the backend: after a change to `backend/app` the page
keeps showing the older code until the script is run again. The script refuses while `backend/app`
has changes that are not committed, and warns when the commit is not on a remote branch yet (the
link opens once it is pushed).

### A step finds its code by text, not by line number

Each step in `boxes.ts` names a file, the
functions or stretches to show, and the lines to light, each by how the line starts or what it
contains (`code.ts` turns that into rows with their real numbers; a function's long opening comment
is folded into one row). So renewing the copy moves the numbers by itself. What it can't do by
itself is keep the pseudocode true: after renewing, run the tests. `code.test.ts` fails for every
step that no longer finds its lines, and for the numbers the pseudocode quotes that it checks
against the copy (3.5 MET, top 5, 20 seconds, …). Read those steps again against the new code, and
look over the other steps of any function that changed.

### Changing the page

| To change | Edit |
|---|---|
| A box's name, description, *Used in*, pseudocode, or the code a step shows and lights | `src/backendPage/boxes.ts` |
| The example workout in its three forms, and the two notes between them | `src/backendPage/journey.ts` |
| The example user's Memory. It is made for the page, and no test keeps it in step with the backend | `src/backendPage/memoryExample.ts` |
| The diagram | `src/backendPage/Diagram.tsx` |
| What a press changes (a box, a step, a part, back to the diagram) | `src/backendPage/view.ts` |
| The page's title, introduction, hint card and layout | `src/backendPage/BackendPage.tsx`, and `.bp-*` in `src/styles.css` |
| Which commit's code is shown | run `npm run snapshot:backend` |

### Tests of the backend page

In `src/backendPage/*.test.ts(x)`: the page drawn in each of its states (the hint card,
each box's card, each step's code, each part of the workout's journey); what each press changes;
every step finding its code, with lit lines; the pseudocode's numbers against the copy; and the
example workout held to the real rules (the simpler JSON is what `fitbit_data.py` makes of the raw
JSON, the row is what the frontend sends to Memory for it, and its columns are the table's). The
tests draw pages to text, so what needs a browser is checked there by hand: the lit lines scrolling
into view, the keyboard, and the browser's Back button.
