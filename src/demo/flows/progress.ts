/**
 * Progress's demo flow: one workout, from the Fitbit sync on Today to the week's total and bars
 * on Progress. The steps are the app's own (demo/reel.ts).
 */
import { opened, Reel, tapped, type FlowScript } from "../reel";

/** Where Progress shows the week: its bars, with the total above them and the trophy below. */
const THE_WEEK = ".pg-bars";

const workout: FlowScript = {
  id: "progress-workout",
  page: "progress",
  group: "actions",
  title: "How a workout shows up here",
  user: "sam",
  day: 5,
  film: (start) => {
    // Today's suggestion is accepted already; the workout itself hasn't come in yet.
    const r = new Reel(opened(start), "progress");
    r.act(tapped.keepTime(), tapped.place("outside"), tapped.energy("normal"));
    r.act(tapped.start(r.state));
    r.step("Progress before the workout", { focus: THE_WEEK });
    r.go("today").step("Sync a workout on Today").tap("Sync Fitbit (demo)");
    r.act({ type: "sync" });
    r.shot({ focus: "text:Fitbit synced" }).tap("Progress");
    r.go("progress").step("Open Progress: the week's total and bars changed", { focus: THE_WEEK });
    return r;
  },
};

export const PROGRESS_FLOWS: FlowScript[] = [workout];
