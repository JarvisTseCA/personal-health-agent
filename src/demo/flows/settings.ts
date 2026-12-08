/**
 * Settings' demo flow: liking a kind of activity in Settings changes what Today suggests next.
 * The steps are the app's own (demo/reel.ts).
 */
import { keepTimeLabel } from "../../state/today";
import { opened, Reel, tapped, type FlowScript } from "../reel";

/** The kind of activity the flow marks as liked. */
export const LIKED = "Dancing";

const changeSetting: FlowScript = {
  id: "settings-change",
  page: "settings",
  group: "changes",
  title: "Change a setting, get a different suggestion",
  user: "priya",
  day: 1,
  film: (start) => {
    const r = new Reel(opened(start), "today");
    const checkIn = () => r.act(tapped.place("indoors_private"), tapped.energy("normal"));
    r.act(tapped.keepTime());
    checkIn();
    r.step("Today's suggestion before the change");
    // The chip as it is called before the tap (components/CategoryChips.tsx).
    r.go("settings").step(`Like ${LIKED.toLowerCase()} in Settings`, { focus: ".cat-chips" }).tap(`${LIKED}: no preference. Tap to like.`);
    r.act({ type: "setCategoryPref", category: LIKED, pref: "like" });
    r.shot({ focus: ".cat-chips" });
    // Today's check-in from the start, with the same answers as before.
    r.act({ type: "restartDay" });
    r.go("today").step("Back on Today, the check-in starts over").tap(keepTimeLabel(r.state));
    r.act(tapped.keepTime());
    checkIn();
    r.step("The new suggestion is different");
    return r;
  },
};

export const SETTINGS_FLOWS: FlowScript[] = [changeSetting];
