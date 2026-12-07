"""
From Memory to what the Chat model is told about the user: what POST /api/chat/memory
adds once a message has passed both checks.

The app sends the conversation and nothing about the user's progress. This module reads
the user from Memory (memory.py), takes the numbers as the backend works them out
(memory_numbers.py: the same numbers the screens show), and lays both out as one small
piece of JSON. chat_prompt.py puts it after the brief.

Where each part comes from:

    Memory: who, preferences   the name, if the user gave one; 👍 / 👎 categories; equipment;
                               no vigorous exercise
    Memory: daily              today's check-in; what the user turned down today, and why
    the numbers                today (target, done, still needed); this week (goal, done, left, each
                               day, the workouts); streak; trophies; the last few weeks; VO2 max
    Memory: daily, health      recent_workouts: each workout of the last two weeks, with its average
                               heart rate and where it came from (Fitbit, or logged by the user)
    Memory: chat               charts_shown_earlier: the charts the app showed with earlier replies
                               of this conversation, as they were then (chat_show.py)
    sent with the request      clinician_notes: what the user saved in Chat as their clinician's
                               feedback. The app keeps those itself (Memory's "other", which the
                               backend doesn't read), so it sends them along.

The numbers are the ones chat_data.py puts on the charts Chat can show: both come from one
read (chat_data.read), so what the model says and what the chart shows agree.

MET-hours are given the way the screens write them (fmt and fmtGoal in src/lib/met.ts): what is
done to one decimal, a goal as it is, with no ".0" on a whole one. So a number the model repeats
reads the same as the one on screen: "1.0 of 7.5", not "0.95 of 7.5"; "3.1 of 10", not "of 10.0".

Before a weekly goal and plan are saved there are no numbers to give. The model is then
told who the user is and which day it is, and that their progress isn't known yet.
"""
from datetime import date
from typing import Any, Dict, List, Optional, Sequence

from . import chat_data, memory
from .chat_data import DAYS, PAST_WEEKS, VO2_READINGS  # the same weeks and readings the charts show

SOURCES = {"fitbit": "Fitbit", "manual": "logged by the user"}


def user_data(
    user_id: str, today: date, clinician_notes: Sequence[Dict[str, Any]] = (),
    shown: Optional[Dict[str, Any]] = None, charts_shown_earlier: Sequence[Dict[str, Any]] = (),
) -> Dict[str, Any]:
    """What the model that writes is told about this user on this day.

    `shown` is chat_data.read() for the same user and day, when the route has read it already.
    """
    shown = shown if shown is not None else chat_data.read(user_id, today)
    mem = memory.read(user_id, ["who", "preferences", "daily"])
    preferences = mem["preferences"]
    equipment = preferences["equipment"]
    data: Dict[str, Any] = {
        "user": {
            # None: the user gave no name (it is optional), and the brief tells the model not to use one.
            "name": (mem["who"]["name"] or "").strip() or None,
            "categories_they_like": [c for c, pref in preferences["categories"].items() if pref == "like"],
            "categories_they_dislike": [c for c, pref in preferences["categories"].items() if pref == "dislike"],
            "equipment_at_home": equipment["home"] if equipment["home"] is not None else "not listed",
            "equipment_at_gym": equipment["gym"] if equipment["gym"] is not None else "not listed",
            "no_vigorous_exercise": bool(preferences["no_vigorous"]),
        },
    }
    day = today.isoformat()
    numbers: Optional[Dict[str, Any]] = shown["numbers"]

    if numbers is None:
        data["today"] = {"date": day, "day": today.strftime("%A")}
        data["progress"] = "not known yet: no weekly goal and plan are saved for this user"
    else:
        now, week = numbers["day"], numbers["this_week"]
        check_in = next((c for c in mem["daily"]["check_ins"] if c["date"] == day), None)
        data["today"] = {
            "date": day,
            "day": now["name"],
            "check_in": {k: check_in[k] for k in ("minutes", "place", "energy", "mood")} if check_in else None,
            "target_met_hours": _shown(now["target_met_hours"]),
            "done_met_hours": _shown(now["done_met_hours"]),
            "still_needed_met_hours": _shown(now["needed_met_hours"]),
            # What the user turned down on the Today tab today, and why. Accepted picks are left out: Memory
            # keeps one per place, under the day it was first accepted, so "accepted today" can't be told from it.
            "declined_today": [
                {"activity": s["activity_name"], **({"reason": s["reason"]} if s["reason"] else {})}
                for s in mem["daily"]["suggestions"] if s["outcome"] == "declined" and s["date"] == day
            ],
        }
        data["this_week"] = {
            "goal_met_hours": _goal(week["goal_met_hours"]),
            "done_met_hours": _shown(week["done_met_hours"]),
            "left_met_hours": _shown(week["left_met_hours"]),
            "trophy_earned": week["trophy"],
            "days": [
                {"day": DAYS[i], "planned": _planned(week["plan"][i]), "target_met_hours": _shown(week["targets"][i]),
                 "done_met_hours": _shown(week["done_by_day"][i])}
                for i in range(7)
            ],
            "workouts": [
                {"day": DAYS[w["day"]], "activity": w["activity_name"], "minutes": w["duration_min"], "met_hours": _shown(w["met_hours"])}
                for w in week["workouts"]
            ],
        }
        data["streak_days"] = numbers["streak"]
        data["trophies_so_far"] = numbers["trophies"]
        data["past_weeks"] = [  # oldest first; the last one is last week
            {"week_start": w["week_start"], "goal_met_hours": _goal(w["goal_met_hours"]), "done_met_hours": _shown(w["done_met_hours"]),
             "trophy_earned": w["trophy"]}
            for w in numbers["past_weeks"][-PAST_WEEKS:]
        ]
        vo2 = numbers["vo2"]
        data["vo2_max"] = {
            "latest_ml_kg_min": vo2["latest"],
            "change_since_first_reading": _shown(vo2["change"]),
            "monthly": [f'{r["month"]} {r["ml_kg_min"]}' for r in vo2["series"][-VO2_READINGS:]],
        } if vo2 else None

    # Each workout of the last two weeks, newest first: the rows of the "workouts" table.
    data["recent_workouts"] = [_workout(row) for row in chat_data.workout_rows(shown)]
    if charts_shown_earlier:
        data["charts_shown_earlier"] = list(charts_shown_earlier)

    notes = [{"text": n["text"].strip()} for n in clinician_notes if (n.get("text") or "").strip()]
    data["clinician_notes"] = notes or None
    return data


def summary(data: Dict[str, Any]) -> str:
    """One line for the backend terminal: who the model was told about, and how much."""
    parts: List[str] = [data["user"]["name"] or "no name"]
    week = data.get("this_week")
    parts.append(f'{week["done_met_hours"]} of {week["goal_met_hours"]} MET-hours this week' if week else "no weekly goal yet")
    notes = data.get("clinician_notes") or []
    if notes:
        parts.append(f'{len(notes)} clinician note{"s" if len(notes) != 1 else ""}')
    return " · ".join(parts)


def _workout(row: Dict[str, Any]) -> Dict[str, Any]:
    """One row of chat_data.workout_rows() as the model reads it."""
    told = {
        "date": row["date"], "day": row["day"], "activity": row["activity"], "minutes": row["minutes"],
        "met_hours": row["met_hours"], "avg_heart_rate": row["avg_heart_rate"], "source": SOURCES.get(row["source"], row["source"]),
    }
    if row["unconfirmed"]:
        told["unconfirmed"] = f'counted at {row["counted_met"]} MET until the user confirms it on the Today tab'
    return told


def _planned(slot: str) -> str:
    """A day of the weekly plan in words: "off", or the minutes planned for it."""
    return "off" if slot == "off" else f"{slot} min"


_goal = chat_data.goal_shown  # a weekly goal as the screens write it
_shown = chat_data.shown      # a number to one decimal, as the screens write MET-hours
