"""
Jev reads a typed answer on the Today tab (POST /api/today/read). ChatGPT isn't used on Today.

Jev doesn't write: it answers multiple-choice questions with a probability for each option. So a
typed answer ("maybe 20 min at home, pretty tired") is read by asking Jev, in one request, the
questions the buttons would have answered, each with the buttons' own options plus "not said":

    How many minutes?   0 · 5 · 10 · … · 90 · not said
    Where?              indoors, private · indoors, with others · outside · not said
    Energy?             up for a challenge · normal · low · not said
    …

Which questions are asked depends on the step on screen (QUESTIONS_FOR). A field is kept only when
Jev's top option is at least READ_AT likely and isn't "not said"; anything else is left out, and
the app reads the text with its own word rules or asks again. Every value sent back is one of the
options, so there is nothing to check afterwards.

Every request also asks what kind of message it is: an answer, or a question, and which kind of
question (KINDS). Today answers a question itself, from the app's own numbers and the activity
table (src/state/today.ts, answerQuestion); a question it can't answer is sent to the Chat tab.

Safety comes first, as in the Chat tab: the urgent keywords (chat_rules.py) are checked before Jev
is asked, and Jev's "urgent" and "medical advice" questions (chat_gate.py) are part of every
request. Either one gives the Chat tab's fixed reply.
"""
from typing import Any, Dict, List, Optional, Tuple

from . import chat_gate

# A field is kept when Jev's favorite option is at least this likely.
READ_AT = 0.6
NOT_SAID = "not_said"

KINDS: Dict[str, str] = {
    "answer": "The message answers the app's question, or tells the app something about today: free time, "
              "where they'll exercise, how they feel, the week's goal or plan, or why a suggestion doesn't suit.",
    "q_counts": "The message asks whether an activity counts toward their goal, or how much it counts.",
    "q_why": "The message asks why this activity was suggested.",
    "q_numbers": "The message asks about MET-hours, their weekly goal, the week so far, today's target, "
                 "how much or how long is left today, their streak or their progress.",
    "q_swap": "The message asks for a different activity, or how to get another suggestion.",
    "q_other": "The message asks something else.",
}

MINUTES = ("0", "5", "10", "15", "20", "25", "30", "40", "45", "60", "90")
PLACES = {
    "indoors_private": "At home, in a hotel room, or anywhere private indoors.",
    "indoors_with_others": "At a gym, an office, a school, or anywhere indoors with other people.",
    "outside": "Outdoors.",
}
ENERGIES = {
    "challenge": "Energetic, wants to push hard or be challenged.",
    "normal": "Feels normal, fine or okay.",
    "low": "Tired, drained, sore or low on energy.",
}
REASONS = {
    "no-time": "Not enough time.",
    "tired": "Too tired.",
    "not-mood": "Not in the mood for it.",
    "recent": "Did it, or something like it, recently.",
    "no-access": "Can't get to it: no equipment or place, closed, too far.",
    "weather": "The weather: rain, cold, heat, snow, dark.",
    "hurts": "Something hurts: pain, an injury or soreness.",
    "other": "Another reason.",
}
GOALS = ("3.75", "5", "7.5", "10", "12.5", "15")
SLOTS = {"off": "No exercise that day.", "5": "5 minutes.", "10": "10 minutes.", "30": "30 minutes.", "45": "45 minutes."}
DAYS = ("sun", "mon", "tue", "wed", "thu", "fri", "sat")
DAY_NAMES = ("Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday")


def _choice(instructions: str, criteria: Dict[str, str]) -> Dict[str, Any]:
    return {"type": "choice", "instructions": instructions, "criteria": criteria}


def _yes_no(instructions: str, yes: str) -> Dict[str, Any]:
    return _choice(instructions, {"yes": yes, "no": "Anything else."})


def _with_not_said(options: Dict[str, str]) -> Dict[str, str]:
    return {**options, NOT_SAID: "The message doesn't say."}


FIELDS: Dict[str, Dict[str, Any]] = {
    "minutes": _choice(
        "How many minutes of free time for exercise today does the message give? Round to the nearest option.",
        _with_not_said({m: f"{m} minutes." for m in MINUTES}),
    ),
    "day_off": _yes_no("Does the user want no exercise at all today?", "They want a day off, or say they won't exercise today."),
    "keep_time": _yes_no(
        "Does the user agree to keep the time the app asked about?",
        "They agree: yes, sure, that works, keep it.",
    ),
    "place": _choice("Where will the user exercise?", _with_not_said(PLACES)),
    "energy": _choice("How does the user feel today?", _with_not_said(ENERGIES)),
    "reason": _choice(
        "Why doesn't the user want the suggested activity?",
        {**REASONS, "none": "The message gives no reason for turning the suggestion down."},
    ),
    "goal": _choice(
        "What weekly goal, in MET-hours, does the user choose?",
        _with_not_said({
            "keep": "They keep the goal they have now.",
            **{g: f"{g} MET-hours a week." for g in GOALS},
        }),
    ),
    "done": _yes_no("Does the user say the week's plan is fine, or that they're finished with it?", "The plan is fine as it is, or they're done."),
    **{
        f"plan_{day}": _choice(
            f"What does the user want on {name} in their week's plan?",
            _with_not_said(SLOTS),
        )
        for day, name in zip(DAYS, DAY_NAMES)
    },
}

# The questions asked at each step, besides the kind of message and the two safety questions.
CHECK_IN = ["minutes", "day_off", "place", "energy"]
QUESTIONS_FOR: Dict[str, List[str]] = {
    "time-confirm": [*CHECK_IN, "keep_time"],
    "time": CHECK_IN,
    "place": ["place", "energy"],
    "energy": ["energy"],
    "suggested": ["reason"],
    "reminded": ["reason"],
    "accepted": ["reason"],
    "reason": ["reason"],
    "nudge": ["reason"],
    "wrap": [],
    "setup-goal": ["goal"],
    "setup-plan": ["done", *(f"plan_{d}" for d in DAYS)],
}

STATE_NOTE = (
    "A user of a fitness app typed a message in today's check-in, instead of tapping a button. "
    "Read what the message itself says; don't guess what it leaves out."
)


def build_request(step: str, question: str, text: str, model: str) -> Dict[str, Any]:
    """One Jev request: the kind of message, the two safety questions, and the step's own questions."""
    questions: Dict[str, Any] = {
        "kind": _choice("What kind of message is this?", KINDS),
        "urgent": chat_gate.QUESTIONS["urgent"],
        "medical_advice": chat_gate.QUESTIONS["medical_advice"],
    }
    for name in QUESTIONS_FOR.get(step, []):
        questions[name] = FIELDS[name]
    return {
        "model": model,
        "state": {"about": STATE_NOTE, "question_the_app_asked": question or "(none)", "typed_message": text},
        "questions": questions,
    }


class ReadError(Exception):
    """Jev's answer isn't what was asked for."""


def _top(answers: Dict[str, dict], name: str) -> Tuple[Optional[str], float]:
    """Jev's favorite option for one question and its probability; (None, 0) when it wasn't answered."""
    probs = (answers.get(name) or {}).get("probabilities") or {}
    if not probs:
        return None, 0.0
    best = max(probs, key=lambda k: float(probs[k]))
    return best, float(probs[best])


def _sure(answers: Dict[str, dict], name: str) -> Optional[str]:
    """The option Jev is sure enough of, or None (not sure, or "not said")."""
    best, p = _top(answers, name)
    return best if best not in (None, NOT_SAID) and p >= READ_AT else None


def _noul(answers: Dict[str, dict], name: str) -> float:
    a = answers.get(name) or {}
    try:
        return float(a.get("noul", 0.0))
    except (TypeError, ValueError):
        return 0.0


def read(step: str, answers: Dict[str, dict], replies: Dict[str, str]) -> Dict[str, Any]:
    """Jev's answers → what the app gets back: the kind of message and the fields Jev is sure of."""
    if "kind" not in answers:
        raise ReadError("Jev's answer has no 'kind'")
    kind, _ = _top(answers, "kind")
    question = bool(kind and kind.startswith("q_"))
    if _noul(answers, "urgent") >= chat_gate.URGENT_AT:
        return {"intent": "question", "topic": "urgent", "reply": replies["urgent"]}
    if question and _noul(answers, "medical_advice") >= chat_gate.MEDICAL_ADVICE_AT:
        return {"intent": "question", "topic": "medical_advice", "reply": replies["medical_advice"]}
    if question:
        return {"intent": "question", "topic": kind[2:]}

    out: Dict[str, Any] = {"intent": "answer"}
    names = QUESTIONS_FOR.get(step, [])
    if "minutes" in names and (m := _sure(answers, "minutes")):
        out["minutes"] = int(m)
    for flag in ("day_off", "keep_time", "done"):
        if flag in names and _sure(answers, flag) == "yes":
            out[flag] = True
    for field in ("place", "energy"):
        if field in names and (v := _sure(answers, field)):
            out[field] = v
    if "reason" in names and (r := _sure(answers, "reason")) and r != "none":
        out["reason"] = r
    if "goal" in names and (g := _sure(answers, "goal")):
        if g == "keep":
            out["keep_goal"] = True
        else:
            out["goal"] = float(g)
    plan = {i: v for i, d in enumerate(DAYS) if f"plan_{d}" in names and (v := _sure(answers, f"plan_{d}"))}
    if plan:
        out["plan"] = plan
    return out
