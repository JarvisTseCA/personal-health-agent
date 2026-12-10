# Documentation

New here? Start with [Getting started](getting-started.md): run the app, go through a new user's
first day, then start the backend and watch what changes.

Testing the app by hand? [Testing instructions](testing-instructions.md) has example inputs for each
feature, with what you should see. Most of it works on the live demo.

The rest is in three folders, by what you want to know.

## What the app does: `product/`

| Page | What it covers |
|---|---|
| [A tour of the app](product/app-tour.md) | What the user sees on each page: onboarding, Today, Progress, Chat, Settings |
| [Design rules](product/design-rules.md) | The instruction behind each feature, how the app follows it, and how the numbers work |
| [The demo website](product/demo-website.md) | The demo flows, the demo controls, phones and tablets, and the backend page |

## How it is built: `architecture/`

| Page | What it covers |
|---|---|
| [Overview](architecture/overview.md) | The parts, the two ways to run, the rules the code keeps, and a map of the code |
| [Today](architecture/today.md) | How a pick is made, with and without the backend; typed answers; the ring and a day off |
| [Memory and the numbers](architecture/memory.md) | What the backend remembers, how a step is saved, and the rules the numbers follow |
| [Chat](architecture/chat.md) | The two checks, the model that writes, changing a setting, showing the user's data |
| [Fitbit data](architecture/fitbit.md) | From the Google Health API to workouts, weeks and VO2 max |
| [The demo website](architecture/demo-website.md) | How the demo flows, the layout on phones and the backend page are built |
| [API and settings](architecture/api.md) | Every route, every setting, and the database's tables |

## How to do something: `guides/`

| Page | What it covers |
|---|---|
| [Run the app on your computer](guides/run-locally.md) | The frontend, the backend and its keys, and a real Fitbit |
| [Test the app](guides/testing.md) | The automated tests, what to check by hand, and the walkthrough script |
| [Host the backend for the live demo](guides/hosting.md) | Putting the backend on Render and pointing the live demo at it |

How the team works in this repo is in [CONTRIBUTING.md](../CONTRIBUTING.md).
