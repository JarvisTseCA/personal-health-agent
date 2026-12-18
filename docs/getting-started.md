# Getting started

A first walk through the app, about fifteen minutes. You run it on your computer, go through a new
user's first day, and then start the backend and watch what changes. Each step says what to do and
what you should see.

You need Node 18 or newer. The last step also needs Python 3.9 or newer. No API key is needed
anywhere on this page.

## 1. Run the app

From the repo root:

```bash
npm install
npm run dev
```

Open http://localhost:5173.

You should see three parts side by side:

- **in the middle**, the app in a phone frame, on its welcome page: "Raise your VO2 max. Skip the
  planning."
- **on the left**, the heading *First steps*, a few sentences, and one tile, *A new user's first
  visit*
- **on the right**, *Demo controls*. *Persona* says *Fresh start – New user*, *Pretend today is* says
  *Wednesday*, and the *Backend status* box says *Not running. The app runs on its own in this
  browser.*

If the phone shows another page, someone used the app in this browser before: press *Reset demo* in
the demo controls.

## 2. Go through onboarding

In the phone:

1. Press *Get started*.
2. **What should I call you?** Type a first name and press *Continue*.
3. **Connect your Fitbit.** Press *Connect*. The card says *Connected*; in the demo the Fitbit is
   simulated. Press *Continue*.
4. **Before you start.** Read the disclaimer and press *Agree and continue*.
5. **Tell us what you love doing.** Tap *Walking* once. The chip turns green with a thumbs-up. Press
   *Continue*.

The app opens on **Today**. At the top, two bars read *This week 0.0/7.5* and *Today 0.0/1.0*.

## 3. Set up the week

Today's first conversation sets up the week before the first check-in.

1. The agent asks "What weekly goal do you want?" Press *7.5, the guideline*.
2. It asks how much time you have each day. Every day starts at 10 min. Press *Looks good*.

The agent answers "Your week is set: 7.5 MET-hours over 7 days. Now, today."

## 4. Check in and get a suggestion

1. The agent greets you by name and says "Your plan has 10 min for today. Keep as is, or try
   something different?" Press *Keep 10 min*.
2. "Where will you be exercising?" Press *Outside*.
3. "How do you feel?" Press *Normal*.

The agent says "Here's my pick for today." and shows one card: an activity, its minutes, what it
earns in MET-hours, and why it was picked. For example *Hiking, 10 min, 1.0 MET-hours*, with "Covers
today's target", "You like walking" and "Fits in 10 min". Under the card are three buttons: *Let's
start*, *Remind me later* and *Give me another option*.

## 5. Do the workout

1. Press *Let's start*. The agent says it will watch for the workout on your Fitbit, and a card says
   *Waiting for your Fitbit to sync*.
2. Press *Sync Fitbit (demo)*. This stands in for a real workout arriving from Fitbit.

The agent says the workout matched your plan and was logged, and adds what it earned: "+1.0
MET-hours from hiking" for the example above. The bars at the top now read *This week 1.0/7.5* and
*Today 1.0/1.0*, and the ring around the Today tab icon is closed with a green check.

## 6. Look at Progress

Press *See my progress*.

Progress opens on *Month*, which says "Nothing here yet. Check back after your first full week."
Press *Week*:

- the card says *1.0 of 7.5 MET-hours*, with a bar for each day
- *6.5 MET-hours to this week's trophy*, and *1 day in a row*
- a line says that 3.5 MET-hours don't fit in the time your plan has left this week

That last line is a rule at work. A day's target stays within its planned time: 10 minutes at
6 MET earn at most 1.0 MET-hours. The demo's day is a Wednesday, so four days of 10 minutes hold
4.0 of the 7.5. *Update my goals* gives the days more time.

## 7. Ask a question in Chat

Press the *Chat* tab. The agent greets you, with four question chips under the greeting. Press
*What's a MET?*

The answer comes from the app's script, with your own activity in it. Everything so far happened in
your browser: without the backend, the app works on its own.

## 8. Start the backend

Leave `npm run dev` running. In a second terminal, from the repo root:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate                    # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Reload the page in the browser. The app asks once, when it opens, whether the backend answers.

In the demo controls you should now see:

- *Suggestions from*: *The activity table (backend)*
- *Backend status*: *Backend: Connected*, *Jev: Mock*, *Chat replies: Placeholder*, *Fitbit:
  Simulated*

*Mock* and *Placeholder* mean no key is set: a local mock answers in Jev's place, and Chat replies
with a placeholder. That is enough to see how the backend works.

The phone is back on the welcome page. With the backend, the app reads the user from Memory, the
backend's database, and Memory holds nobody yet.

1. Press *Skip onboarding* in the demo controls. It takes a new user straight to Today, with a goal
   and a plan already in place.
2. Check in as before: *Keep 30 min*, *Outside*, *Normal*.

The pick now comes from the activity table. With the mock it is usually *Bicycling*, and under the
card a line says what it is based on: "Based on your 30 free minutes and exercising outside, 30 min
earns 2.2 of today's 2.6 MET-hours."

Look at the backend's terminal. It printed every step of that suggestion (shortened here):

```
── POST /api/suggest/memory  user=demo.fresh  Wednesday 2026-12-09 ──
[0] From Memory: goal 7.50 MET-h · done this week 0.00 · today's target 2.65, still needed 2.65
── POST /api/suggest/table  user=demo.fresh  (Jev: mock) ──
[1] Check-in: 30 min · outside · energy=normal · mood=surprise
    282 candidates in the table: Bicycling 28 · Conditioning Exercise 1 · Running 60 · …
[2] Ask Jev #1 (which heading)… 0.0s
[3] Ask Jev #2 (which activity in each heading)… 0.0s
[4] Ask Jev #3 (how long)… 0.0s
[5] Sent to app: lead 01015 (Bicycling, self-selected easy pace) 30 min; backups 02214, 12027, 15255, 17088
```

In this example, the frontend sent only the check-in. The backend read the rest from Memory,
filtered the activity table, asked Jev three questions and returned one pick with all four
backups. Fewer activities may qualify for a different check-in.

## Where to go next

- Press *See the backend →* in the demo controls for a diagram of the backend with its real code.
- Click a tile on the left side to watch a demo flow play on the phone.
- [Run the app on your computer](guides/run-locally.md): the keys that turn the real Jev, ChatGPT
  and a real Fitbit on.
- [A tour of the app](product/app-tour.md): every page, in full.
- [Architecture overview](architecture/overview.md): how the frontend and the backend fit together.
