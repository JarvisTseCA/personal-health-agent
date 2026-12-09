"""
The four things Chat can show from the user's data, each in one fixed form:

    this_week    a bar for each day of this week, with the day's target
    past_weeks   a bar for each of the last four full weeks, with the week's goal
    vo2_max      a line: the last six monthly VO2 max readings
    workouts     a table: the workouts of the last two weeks (date, activity, minutes,
                 MET-hours, average heart rate, where it came from), or of one day

The model that writes picks one of the four, or none (chat_show.py). It gets no say in
what is on it: the numbers here are worked out from Memory by the same code as the Today
and Progress tabs (memory_numbers.py), and the app draws each content one fixed way.
The model is told the same numbers (memory_chat.py), so its words and the chart agree.

What goes to the app is the chart as data, attached to the reply:

    {"kind": "chart", "chart": "past_weeks", "day": None, "weeks": [...]}

The app keeps that with the message, so the chart looks the same when Chat is opened
again, whatever has changed since.

MET-hours are written as on the screens: what is done to one decimal, a goal as it is.

A Fitbit workout the user hasn't confirmed yet counts at the bottom of its Fitbit band
(calculator.counted_met). Here it is only marked: "unconfirmed", with the MET it counts
at. Confirming it is done on the Today tab.
"""
import math
from datetime import date, timedelta
from typing import Any, Dict, List, Optional

from . import calculator, memory, memory_numbers
from .memory_suggest import NotEnoughMemory

CHARTS = ("this_week", "past_weeks", "vo2_max", "workouts")

PAST_WEEKS = 4     # full weeks in "past_weeks", ending with last week
VO2_READINGS = 6   # monthly readings in "vo2_max", ending with the latest
WORKOUT_DAYS = 14  # days in "workouts", ending today

DAYS = ("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat")
MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")


def shown(value: float) -> float:
    """A number to one decimal, halves rounded up, as the screens write MET-hours (fmt in src/lib/met.ts)."""
    return math.floor(value * 10 + 0.5) / 10


def goal_shown(value: float) -> float:
    """A weekly goal as the screens write it: up to two decimals, a whole one without ".0" (fmtGoal in src/lib/met.ts)."""
    rounded = math.floor(value * 100 + 0.5) / 100
    return int(rounded) if rounded == int(rounded) else rounded


def short_date(day: date) -> str:
    """ "Nov 24" """
    return f"{MONTHS[day.month - 1]} {day.day}"


def read(user_id: str, today: date) -> Dict[str, Any]:
    """What the four contents are made from, read once for a message: Memory and the numbers that follow from it.

    "numbers" is None before a weekly goal and plan are saved; the two bar charts need them.
    """
    mem = memory.read(user_id, ["who", "daily", "health"])
    try:
        numbers: Optional[Dict[str, Any]] = memory_numbers.for_user(user_id, today)
    except NotEnoughMemory:
        numbers = None
    return {
        "today": today,
        "numbers": numbers,
        "workouts": [w for w in mem["daily"]["workouts"] if w["date"] <= today.isoformat()],
        "heart_rates": {r["workout_id"]: r["avg_bpm"] for r in mem["health"]["heart_rates"]},
        "vo2": memory_numbers.vo2_of(mem["health"]["vo2_max"], today),
        "fitbit_connected": bool(mem["who"]["fitbit_connected"]),
    }


def workout_rows(data: Dict[str, Any], day: Optional[date] = None) -> List[Dict[str, Any]]:
    """The workouts of the last WORKOUT_DAYS days, newest first; with `day`, the workouts of that one day.

    Each row is what the table shows and what the model is told: the same numbers the Progress tab lists.
    """
    today: date = data["today"]
    first = (today - timedelta(days=WORKOUT_DAYS - 1)).isoformat()
    rows: List[Dict[str, Any]] = []
    for workout in data["workouts"]:
        if (workout["date"] != day.isoformat()) if day else (workout["date"] < first):
            continue
        on = date.fromisoformat(workout["date"])
        met = calculator.counted_met(workout)
        bpm = data["heart_rates"].get(workout.get("id"))
        unconfirmed = not workout.get("confirmed", True)
        rows.append({
            "date": workout["date"],
            "day": DAYS[calculator.day_index(on)],
            "activity": workout["activity_name"],
            "minutes": workout["duration_min"],
            "met_hours": shown(calculator.credit(met, workout["duration_min"])),  # nothing for light activity
            "avg_heart_rate": round(bpm) if bpm is not None else None,
            "source": workout.get("source") or "manual",  # fitbit | manual
            "unconfirmed": unconfirmed,
            # While unconfirmed: the MET it counts at for now, the bottom of its Fitbit band.
            "counted_met": goal_shown(met) if unconfirmed else None,
        })
    # Newest day first; within a day, in Memory's order.
    rows.sort(key=lambda row: row["date"], reverse=True)
    return rows


def has_workouts_on(data: Dict[str, Any], day: date) -> bool:
    return any(workout["date"] == day.isoformat() for workout in data["workouts"])


def chart(name: str, data: Dict[str, Any], day: Optional[date] = None) -> Optional[Dict[str, Any]]:
    """One of the four contents as the app is given it, or None when there is nothing to put on it."""
    numbers, today = data["numbers"], data["today"]
    base = {"kind": "chart", "chart": name, "day": day.isoformat() if day else None}

    if name == "this_week" and numbers:
        week = numbers["this_week"]
        sunday = date.fromisoformat(week["week_start"])
        return {
            **base,
            "week_start": week["week_start"],
            "today_index": numbers["today_index"],
            "goal_met_hours": goal_shown(week["goal_met_hours"]),
            "done_met_hours": shown(week["done_met_hours"]),
            "days": [
                {"day": DAYS[i], "date": (sunday + timedelta(days=i)).isoformat(),
                 "done_met_hours": shown(week["done_by_day"][i]), "target_met_hours": shown(week["targets"][i])}
                for i in range(7)
            ],
        }

    if name == "past_weeks" and numbers and numbers["past_weeks"]:
        return {
            **base,
            "weeks": [
                {"week_start": w["week_start"], "label": short_date(date.fromisoformat(w["week_start"])),
                 "done_met_hours": shown(w["done_met_hours"]), "goal_met_hours": goal_shown(w["goal_met_hours"]), "trophy": w["trophy"]}
                for w in numbers["past_weeks"][-PAST_WEEKS:]
            ],
        }

    if name == "vo2_max" and data["vo2"]:
        return {
            **base,
            "readings": [
                {"month": r["month"], "label": MONTHS[int(r["month"][5:7]) - 1], "ml_kg_min": r["ml_kg_min"]}
                for r in data["vo2"]["series"][-VO2_READINGS:]
            ],
        }

    if name == "workouts":
        rows = workout_rows(data, day)
        if not rows:
            return None
        return {
            **base,
            "from": day.isoformat() if day else (today - timedelta(days=WORKOUT_DAYS - 1)).isoformat(),
            "to": day.isoformat() if day else today.isoformat(),
            "rows": rows,
        }

    return None


def summary(attached: Dict[str, Any]) -> str:
    """One line for the backend terminal: what is on the chart."""
    name = attached["chart"]
    if name == "this_week":
        return f'this_week: {attached["done_met_hours"]} of {attached["goal_met_hours"]} MET-hours'
    if name == "past_weeks":
        return f'past_weeks: {len(attached["weeks"])} weeks from {attached["weeks"][0]["week_start"]}'
    if name == "vo2_max":
        return f'vo2_max: {len(attached["readings"])} readings to {attached["readings"][-1]["month"]}'
    rows = attached["rows"]
    unconfirmed = sum(row["unconfirmed"] for row in rows)
    return f'workouts: {len(rows)} from {attached["from"]} to {attached["to"]}' + (f", {unconfirmed} unconfirmed" if unconfirmed else "")


# --- A chart the app showed earlier, as the model is told about it -------------------------------

_KEPT = {
    "this_week": ("days", ("day", "date", "done_met_hours", "target_met_hours"), 7),
    "past_weeks": ("weeks", ("week_start", "done_met_hours", "goal_met_hours", "trophy"), PAST_WEEKS),
    "vo2_max": ("readings", ("month", "ml_kg_min"), VO2_READINGS),
    "workouts": ("rows", ("date", "activity", "minutes", "met_hours", "avg_heart_rate", "source", "unconfirmed", "counted_met"), 60),
}


def shown_earlier(attached: Any) -> Optional[Dict[str, Any]]:
    """A chart the app kept with an earlier reply (Memory's chat group, app.attached), cut down to its numbers.

    The app wrote that entry, so nothing in it is taken on trust: only a chart of the four, only the
    fields a chart has, only numbers, short texts and yes/no in them. None when it isn't one.
    """
    if not isinstance(attached, dict) or attached.get("kind") != "chart" or attached.get("chart") not in _KEPT:
        return None
    field, keys, most = _KEPT[attached["chart"]]
    entries = attached.get(field)
    if not isinstance(entries, list) or not entries:
        return None
    rows = []
    for entry in entries[:most]:
        if not isinstance(entry, dict):
            return None
        row = {}
        for key in keys:
            value = entry.get(key)
            if isinstance(value, bool) or value is None or isinstance(value, (int, float)):
                row[key] = value
            elif isinstance(value, str):
                row[key] = value[:80]
        rows.append(row)
    day = attached.get("day")
    return {"chart": attached["chart"], "day": day if isinstance(day, str) and len(day) == 10 else None, field: rows}
