"""
Changing a setting from the Chat tab: what Jev is asked, how its answers are read, how the
values are checked, and the fixed sentences the user gets.

Three settings can be changed from Chat, and nothing else:

    a category    👍 or 👎 on one of the activity table's nine categories, or back to no preference
    no vigorous   "avoid vigorous exercise" (Health condition in Preferences). Chat can turn it
                  on. It never turns it off: that one is safety, and the user does it by hand
    weekly goal   1 to 30 MET-hours, in steps of 0.5, as on the Settings tab

There is one way a change gets made, and every step of it is code or the user:

    Jev answers ──► read() ──► propose(): values checked, ──► the user taps ──► the app does what its
    QUESTIONS       READ_AT    what is already so dropped     "Yes, save"       Settings page does

    1. Jev is asked the eleven QUESTIONS below in the same request as the three safety
       questions (chat_gate.py), so a message still costs one Jev call. Each is a choice
       with "not said" among its options.
    2. An answer counts when Jev's favourite option is at least READ_AT likely.
    3. The number of a weekly goal is read from the user's own words, here (goal_in).
    4. propose() keeps only what is one of the three settings with a value it may have.
    5. reply() writes the sentence that lists the changes, from the same list the app is
       given to save, so what the user reads is what will be saved.
    6. Nothing is saved here. The app saves, when the user says yes, by taking the same
       steps as its Settings tab and Preferences (src/services/chatChanges.ts).

The model that writes (ChatGPT) has no part in this: a message that asks for a change is
answered with the fixed sentence and never reaches it.

Open question for the team: the wording of the questions and READ_AT are a first draft and
have not been tried on real messages.
"""
import math
import re
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple

from . import chat_gate, chat_wording

# An answer counts when Jev's favourite option is at least this likely (as on Today, today_read.py).
READ_AT = 0.6
NOT_SAID = "not_said"

# The weekly goal people may set (clampGoal in src/lib/goalNote.ts).
GOAL_MIN, GOAL_MAX, GOAL_STEP = 1.0, 30.0, 0.5

# The nine categories people can mark 👍 / 👎 (CATEGORIES in src/lib/categories.ts: the activity table's
# major headings that hold recommended exercise), each with what people usually call the things in it,
# so "swimming" is read as Water Activities.
CATEGORIES: Dict[str, str] = {
    "Bicycling": "cycling, biking, a stationary bike, spinning",
    "Conditioning Exercise": (
        "gym and home workouts: strength training, weights, HIIT, circuits, yoga, pilates, stretching, "
        "a rowing machine, an elliptical, a stair climber"
    ),
    "Dancing": "any kind of dancing, a dance class",
    "Running": "running, jogging",
    "Sports": "ball and racket sports, martial arts, climbing, golf and other sports",
    "Walking": "walking, hiking, walking the dog",
    "Water Activities": "swimming, water aerobics, kayaking, paddling, surfing",
    "Winter Activities": "skiing, snowboarding, ice skating, snowshoeing",
    "Video Games": "active video games, VR fitness games",
}

# What a category can be set to, by Jev's option.
PREFS: Dict[str, Optional[str]] = {"like": "like", "dislike": "dislike", "no_preference": None}


def question_of(category: str) -> str:
    """The name of a category's question: "Water Activities" → "category_water_activities"."""
    return "category_" + re.sub(r"[^a-z]+", "_", category.lower()).strip("_")


def _choice(instructions: str, criteria: Dict[str, str]) -> Dict[str, Any]:
    return {"type": "choice", "instructions": instructions, "criteria": criteria}


QUESTIONS: Dict[str, Dict[str, Any]] = {
    "avoid_vigorous": _choice(
        "Does the user say whether they want to avoid vigorous (hard, high-intensity) exercise from now on?",
        {
            "avoid": "They want to avoid vigorous or intense exercise, or to keep to light or moderate exercise, from now on.",
            "no_longer": "They say they can do vigorous exercise again, or no longer need to avoid it.",
            NOT_SAID: "The message doesn't say. Being tired today, or turning down one hard workout, is not this.",
        },
    ),
    "change_goal": _choice(
        "Does the user want to change their weekly goal, the MET-hours they aim for each week?",
        {
            "change": "They want to raise, lower or set their weekly goal, or they give a new number for it.",
            NOT_SAID: (
                "The message doesn't ask to change the weekly goal. Asking what the goal is, or how they are "
                "doing against it, is not a change."
            ),
        },
    ),
    **{
        question_of(category): _choice(
            f"Does the user say whether they like or dislike {category} ({examples}) as exercise for themselves?",
            {
                "like": "They like, love or enjoy it, or want more of it.",
                "dislike": "They dislike or hate it, or don't want it suggested.",
                "no_preference": "They take back an earlier like or dislike: it is fine to suggest again, or they no longer mind either way.",
                NOT_SAID: "The message doesn't say how they feel about it. Having done it, planning it or asking about it is not a preference.",
            },
        )
        for category, examples in CATEGORIES.items()
    },
}


# --- Reading Jev's answers ------------------------------------------------------------------------


@dataclass(frozen=True)
class Asked:
    """What Jev read in the message: which settings the user wants changed."""

    categories: Dict[str, str]  # category → "like", "dislike" or "no_preference"; only the ones the message is about
    vigorous: Optional[str]     # "avoid" or "no_longer"; None: not said
    goal: bool                  # they want another weekly goal

    def anything(self) -> bool:
        return bool(self.categories or self.vigorous or self.goal)


def _sure(answers: Dict[str, dict], name: str) -> Optional[str]:
    """The option Jev is sure enough of, or None: not sure, "not said", or the question wasn't answered."""
    probabilities = (answers.get(name) or {}).get("probabilities") or {}
    try:
        best = max(probabilities, key=lambda option: float(probabilities[option]))
        likely = float(probabilities[best])
    except (TypeError, ValueError):
        return None
    return best if best != NOT_SAID and likely >= READ_AT else None


def read(answers: Dict[str, dict]) -> Asked:
    """Jev's answers to QUESTIONS → what the user asked for. An option that isn't one of a question's own counts as not said."""
    categories = {}
    for category in CATEGORIES:
        option = _sure(answers, question_of(category))
        if option in PREFS:
            categories[category] = option
    vigorous = _sure(answers, "avoid_vigorous")
    return Asked(
        categories=categories,
        vigorous=vigorous if vigorous in ("avoid", "no_longer") else None,
        goal=_sure(answers, "change_goal") == "change",
    )


# --- The number of a weekly goal, from the user's own words -----------------------------------------

# Number words are read only right after "to", "by" and the like ("raise it to ten"). "one" is left out:
# it is rarely a number in a sentence ("the one I have").
_WORDS = {
    "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    "eleven": 11, "twelve": 12, "thirteen": 13, "fourteen": 14, "fifteen": 15, "sixteen": 16, "seventeen": 17,
    "eighteen": 18, "nineteen": 19, "twenty": 20, "thirty": 30,
}
_HALF = r"(?:\s+and\s+a\s+half)?"
# Digits that stand on their own: "10", "7.5". Not part of a word, a time or a date ("vo2", "6:30", "12/6").
# The edges are spelled out in ASCII, so a number written against other script ("提到10") is still read.
# Nor a piece of a number written with a comma ("1,000"): that one is left unread, and Chat asks.
_DIGITS = r"(?<![A-Za-z0-9_.:/])(?<!\d,)\d+(?:\.\d+)?(?![A-Za-z0-9_/]|\.\d|,\d)"
# A number that is plainly about something else: minutes, a distance, days, a time of day, a count.
_OTHER_UNIT = (
    r"(?!\s*(?:%|:\d|(?:min|mins|minute|minutes|km|kms|kilometers?|kilometres?|mi|miles?|meters?|metres?|days?|weeks?|months?|"
    r"times?|x|bpm|am|pm|kg|kgs|lb|lbs|pounds?|steps?|reps?|sets?|k)\b))"
)
_FOUND = re.compile(rf"({_DIGITS}{_HALF}){_OTHER_UNIT}", re.IGNORECASE)
_SAID = rf"((?:{_DIGITS}|\b(?:{'|'.join(_WORDS)})\b){_HALF}){_OTHER_UNIT}"
_ANY = re.compile(_SAID, re.IGNORECASE)
_BY = re.compile(rf"\bby\s+{_SAID}", re.IGNORECASE)
# The number that follows the word "goal" in the same part of the sentence: "my goal at 12", "goal 9".
_AFTER_GOAL = re.compile(rf"\bgoal\b[^.,;!?\d]{{0,25}}?{_SAID}", re.IGNORECASE)
_TO = re.compile(rf"\b(?:to|at|of|be|is|as)\s+{_SAID}", re.IGNORECASE)
# The number the user wants it to become: "from 10 to 12", "of 10 is too easy, make it 12", "should be 9".
_BECOME = re.compile(rf"\b(?:to|be|into|make\s+it)\s+{_SAID}", re.IGNORECASE)
# A message that starts like a question isn't an answer to Chat's "What would you like your weekly goal to be?".
_QUESTION = re.compile(r"^\W*(?:what|when|where|which|who|why|how|did|do|does|is|are|was|were|can|could|show|tell)\b", re.IGNORECASE)
_UP = re.compile(r"\b(raise|increase|up|higher|more|bump|add)\b", re.IGNORECASE)
_DOWN = re.compile(r"\b(lower|decrease|reduce|down|less|drop|cut)\b", re.IGNORECASE)


def _value(text: str) -> float:
    """ "10" → 10.0, "ten" → 10.0, "seven and a half" → 7.5 """
    words = text.lower().split()
    base = _WORDS[words[0]] if words[0] in _WORDS else float(words[0])
    return base + (0.5 if len(words) > 1 else 0.0)


def _to_step(value: float) -> float:
    """The nearest goal people can set, halves rounded up, as the Settings tab rounds what is typed there."""
    return math.floor(value / GOAL_STEP + 0.5) * GOAL_STEP


def goal_in(text: str, current: Optional[float] = None, answering: bool = False) -> Tuple[Optional[float], str]:
    """The weekly goal the message names: (the goal, "") or (None, why).

    why is "none" (no number), "several" (more than one, so it isn't clear which) or
    "out_of_range" (under GOAL_MIN or over GOAL_MAX). "Raise it by 2" counts from `current`,
    the goal the user has now. A number is rounded to the nearest half, as on the Settings tab.

    Which number, when the message has more than one: the one it is to become ("from 10 to 12",
    "make it 12"), if there is one such; else the one after the word "goal"; else the one after
    "at", "of" and the like, if there is one such; else it isn't clear. `answering`:
    the message answers Chat's "What would you like your weekly goal to be?", so a number
    written as a word ("ten") is read on its own too.
    """
    goal: Optional[float] = None
    by = _BY.findall(text)
    if len(by) == 1 and current is not None and bool(_UP.search(text)) != bool(_DOWN.search(text)):
        goal = current + _value(by[0]) * (1 if _UP.search(text) else -1)
    elif not by:
        become, after_goal, to = _BECOME.findall(text), _AFTER_GOAL.findall(text), _TO.findall(text)
        found = (become if len(become) == 1 else []) or after_goal[:1] or (to if len(to) == 1 else (_ANY if answering else _FOUND).findall(text))
        if len(found) > 1:
            return None, "several"
        if found:
            goal = _value(found[0])
    if goal is None:
        return None, "none"
    goal = _to_step(goal)
    return (goal, "") if GOAL_MIN <= goal <= GOAL_MAX else (None, "out_of_range")


def shown(goal: float) -> str:
    """A weekly goal as the screens write it: "10", "7.5" (fmtGoal in src/lib/met.ts)."""
    return str(int(goal)) if goal == int(goal) else str(goal)


# --- What to ask the user to confirm ----------------------------------------------------------------


@dataclass(frozen=True)
class Proposal:
    """What Chat does about a message that asks for a change."""

    # What the user is asked to confirm, in the shape the app saves it from:
    #   {"setting": "category", "category": "Running", "to": "dislike"}   to: "like", "dislike" or None (no preference)
    #   {"setting": "no_vigorous", "to": True}
    #   {"setting": "weekly_goal", "to": 10.0}
    changes: List[Dict[str, Any]]
    # The user wants another weekly goal and the number isn't clear: "none", "several" or "out_of_range". "": not so
    ask_goal: str = ""
    # The user asked to turn "avoid vigorous exercise" off. Chat doesn't; it says where they can
    vigorous_stays_on: bool = False

    def anything(self) -> bool:
        return bool(self.changes or self.ask_goal or self.vigorous_stays_on)


def answers_the_goal_question(messages: List[Dict[str, str]], wording: Dict[str, str]) -> bool:
    """True when the latest user message comes right after Chat's own "What would you like your weekly goal to be?"."""
    last = max((i for i, m in enumerate(messages) if m.get("role") == "user" and (m.get("content") or "").strip()), default=-1)
    if last < 1 or messages[last - 1].get("role") != "assistant":
        return False
    before = messages[last - 1].get("content") or ""
    return wording["ask_goal"] in before or wording["ask_goal_in_range"] in before


def propose(
    asked: Asked, message: str, preferences: Dict[str, Any], current_goal: Optional[float], answering_goal: bool = False,
) -> Proposal:
    """What Jev read, checked against what may be changed and what Memory already holds.

    `preferences` is Memory's (memory.read), `current_goal` this week's goal, None when none is
    saved. `answering_goal`: the message answers Chat's question about the weekly goal, so a
    number in it is the goal even if Jev didn't read it as a change.
    A change to what is already so is left out; if nothing is left, there is nothing to confirm.
    """
    changes: List[Dict[str, Any]] = []
    now = preferences.get("categories") or {}
    for category in CATEGORIES:  # only these nine, in the table's order
        if category in asked.categories:
            to = PREFS[asked.categories[category]]
            if now.get(category) != to:
                changes.append({"setting": "category", "category": category, "to": to})

    vigorous_stays_on = False
    if asked.vigorous == "avoid" and not preferences.get("no_vigorous"):
        changes.append({"setting": "no_vigorous", "to": True})
    elif asked.vigorous == "no_longer" and preferences.get("no_vigorous"):
        vigorous_stays_on = True

    ask_goal = ""
    answering_goal = answering_goal and not _QUESTION.search(message)
    goal, problem = goal_in(message, current_goal, answering_goal)
    if asked.goal or (answering_goal and (goal is not None or problem == "out_of_range")):
        if goal is None:
            ask_goal = problem
        elif current_goal is None or abs(goal - current_goal) > 1e-9:
            changes.append({"setting": "weekly_goal", "to": goal})
    return Proposal(changes, ask_goal, vigorous_stays_on)


def _marked(change: Dict[str, Any], wording: Dict[str, str]) -> str:
    """One change in words, as the wording file has it: with the marks around the part shown in bold."""
    if change["setting"] == "category":
        name = {"like": "change_like", "dislike": "change_dislike", None: "change_no_preference"}[change["to"]]
        return wording[name].format(category=change["category"])
    if change["setting"] == "no_vigorous":
        return wording["change_avoid_vigorous"]
    return wording["change_weekly_goal"].format(goal=shown(change["to"]))


def phrase(change: Dict[str, Any], wording: Dict[str, str]) -> str:
    """One change in words: "stop suggesting Running". The category is named, since that is what is saved."""
    return chat_wording.plain(_marked(change, wording))


def bold_of(change: Dict[str, Any], wording: Dict[str, str]) -> str:
    """The part of a change's phrase the app shows in bold: "Running", "10 MET-hours". "": none."""
    return chat_wording.bold_part(_marked(change, wording))


def reply(proposal: Proposal, wording: Dict[str, str]) -> Tuple[str, Optional[Dict[str, Any]]]:
    """What Chat says, and what goes to the app with it.

    With changes to confirm, the second is {"kind": "confirm_changes", ...}: the changes, the two
    buttons, and what Chat says after each. The app shows the buttons, saves the changes on yes,
    and then says the "saved" text; all the words are from here, so they stay in one place.
    "phrases" has each change in words with the part to show in bold, in the order of "changes".
    With two changes or more there is "edit" too: the words for picking which ones to save, and
    what Chat says after that, by where the saved ones can be changed by hand.
    Without changes it is None, and the text is all there is: the question about the goal, or
    where "avoid vigorous exercise" is switched off.
    """
    ask = wording["ask_goal_in_range" if proposal.ask_goal == "out_of_range" else "ask_goal"] if proposal.ask_goal else ""
    parts = [wording["vigorous_stays_on"]] if proposal.vigorous_stays_on else []
    if not proposal.changes:
        return "\n\n".join(parts + ([ask] if ask else [])), None

    parts.append(wording["confirm"].format(changes="; ".join(phrase(c, wording) for c in proposal.changes)))
    by_hand = {"preferences" if c["setting"] == "no_vigorous" else "settings" for c in proposal.changes}
    saved = wording["saved_in_both" if len(by_hand) == 2 else f"saved_in_{by_hand.pop()}"]
    # The question about the goal comes after the user has answered this one, so it is the last thing they read.
    then = f"\n\n{ask}" if ask else ""
    attached: Dict[str, Any] = {
        "kind": "confirm_changes",
        "changes": proposal.changes,
        "yes": wording["confirm_yes"],
        "no": wording["confirm_no"],
        "saved": saved + then,
        "not_saved": wording["not_saved"] + then,
        "phrases": [{"text": phrase(c, wording), "bold": bold_of(c, wording)} for c in proposal.changes],
    }
    if len(proposal.changes) > 1:
        attached["edit"] = {
            "button": wording["confirm_edit"],
            "save": wording["confirm_save_selected"],
            "cancel": wording["confirm_cancel"],
            "said": wording["confirm_selected"],
            "saved": {where: wording[f"saved_in_{where}"] + then for where in ("settings", "preferences", "both")},
        }
    return "\n\n".join(parts), attached


def summary(proposal: Proposal) -> str:
    """One line for the backend terminal: what the user is asked to confirm."""
    parts = [
        f'{c["category"]} → {c["to"] or "no preference"}' if c["setting"] == "category"
        else "avoid vigorous → on" if c["setting"] == "no_vigorous"
        else f'weekly goal → {shown(c["to"])}'
        for c in proposal.changes
    ]
    if proposal.ask_goal:
        parts.append(f"weekly goal: number {proposal.ask_goal.replace('_', ' ')}, asking")
    if proposal.vigorous_stays_on:
        parts.append("avoid vigorous stays on")
    return " · ".join(parts)


# --- Mock -------------------------------------------------------------------------------------------
# Used when TYPESAFE_API_KEY isn't set, so the flow runs locally and in the tests. A few word
# lists that return Jev-shaped answers. It is a stand-in for testing the plumbing, not a model
# of what Jev would answer.

_MOCK_WORDS: Dict[str, str] = {
    "Bicycling": r"cycl\w*|bik\w*|bicycl\w*|spinning",
    "Conditioning Exercise": r"gym|strength|weights?|hiit|yoga|pilates|stretch\w*|rowing|elliptical",
    "Dancing": r"danc\w*",
    "Running": r"run|runs|running|jog\w*",
    "Sports": r"sports?|tennis|basketball|soccer|football|golf|climbing",
    "Walking": r"walk\w*|hik\w*",
    "Water Activities": r"swim\w*|pool|kayak\w*|paddl\w*|surf\w*",
    "Winter Activities": r"ski\w*|snowboard\w*|skat\w*|snowshoe\w*",
    "Video Games": r"video games?|vr",
}
_MOCK_DISLIKE = re.compile(r"\b(hate|dislike|can't stand|cannot stand|don't like|do not like|dont like|not a fan|stop suggesting|no more|sick of)\b")
_MOCK_CLEAR = re.compile(r"\b(no longer mind|don't mind|do not mind|fine again|fine to suggest|ok to suggest|okay to suggest|no preference)\b|\bsuggest\b.*\bagain\b")
_MOCK_LIKE = re.compile(r"\b(like|love|enjoy|prefer|fan of|more of)\b")
_MOCK_VIGOROUS = r"(vigorous|intense|high[- ]intensity)"
_MOCK_AVOID = re.compile(rf"\b(avoid|no|skip|without|stop|nothing)\b.{{0,30}}{_MOCK_VIGOROUS}")
_MOCK_NO_LONGER = re.compile(rf"\b(can do|ok with|okay with|fine with|ready for|cleared for)\b.{{0,30}}{_MOCK_VIGOROUS}|(no longer|don't|do not) need to avoid")
_MOCK_GOAL = re.compile(r"\b(change|raise|lower|set|increase|decrease|reduce|bump|make|update|move|higher|bigger|smaller|easier|harder|different|another|want|to be|should be|up to|down to)\b")


def _mock_choice(question: str, option: str) -> Dict[str, Any]:
    """A Jev-shaped answer that is 0.9 sure of `option`."""
    options = list(QUESTIONS[question]["criteria"])
    rest = 0.1 / (len(options) - 1)
    return {"type": "choice", "probabilities": {o: 0.9 if o == option else rest for o in options}}


def mock_answers(messages: List[Dict[str, str]]) -> Dict[str, dict]:
    """Mock of Jev's answers to QUESTIONS, from the words of the latest user message.

    "I hate running and love swimming": each part of the sentence has its own feeling, and a
    part without one ("… and cycling") takes the feeling of the part before it.
    """
    text = chat_gate.latest_user_message(messages).lower()
    prefs: Dict[str, str] = {}
    feeling: Optional[str] = None
    for part in re.split(r"[,.;!?]|\band\b|\bbut\b", text):
        if _MOCK_DISLIKE.search(part):
            feeling = "dislike"
        elif _MOCK_CLEAR.search(part):
            feeling = "no_preference"
        elif _MOCK_LIKE.search(part):
            feeling = "like"
        if feeling:
            for category, words in _MOCK_WORDS.items():
                if re.search(rf"\b({words})\b", part):
                    prefs[category] = feeling

    vigorous = "no_longer" if _MOCK_NO_LONGER.search(text) else "avoid" if _MOCK_AVOID.search(text) else NOT_SAID
    goal = "change" if re.search(r"\bgoal\b", text) and _MOCK_GOAL.search(text) else NOT_SAID
    return {
        "avoid_vigorous": _mock_choice("avoid_vigorous", vigorous),
        "change_goal": _mock_choice("change_goal", goal),
        **{question_of(c): _mock_choice(question_of(c), prefs.get(c, NOT_SAID)) for c in CATEGORIES},
    }
