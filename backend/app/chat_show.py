"""
What the model that writes may show with its reply, and how it says so.

The model does two things in its one call: it picks one of the four contents of
chat_data.py to show (or none), and it writes the text. It has no other way to act.
Its reply starts with two lines the user never sees:

    SHOW: past_weeks
    DAY: none

    You reached your goal in two of the last four weeks…

`split` takes those two lines off as the reply comes in. SHOW is checked against the four
names: anything else is "none". DAY is the one day the user asked about, when they asked
about one.

How the model is told all this is a text file in the repo, added to its system prompt
after the brief, for the route that reads Memory only (edit the file, restart the backend):

    backend/chat_content/chat_charts.txt

A day without data. When the model names a DAY and Memory has no workout on it:

  - a Fitbit is connected: the user is asked whether to get the latest from it. The app
    then does what the Sync Fitbit button on Today does, and asks again
  - no Fitbit, or the user was just asked: one fixed sentence says there is no data

Both are fixed sentences (chat_wording.py). What the model wrote is not used.

Follow-up questions. The app keeps each chart with its message, in Memory's chat group.
`conversation` puts the two lines back in front of the model's earlier replies, so it
reads its own replies in the form it writes them, and lists the charts they came with so
it can answer from the numbers the user saw.
"""
import re
from dataclasses import dataclass
from datetime import date, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple, Union

from . import chat_data

SHOW_PATH = Path(__file__).resolve().parents[1] / "chat_content" / "chat_charts.txt"

SHOWN_EARLIER = 3  # how many earlier charts the model is told about, the latest ones


class ShowFileError(ValueError):
    """The file that tells the model what it can show can't be used as it is. The message says why."""


def read_instructions(path: Optional[Union[str, Path]] = None) -> str:
    """The text (from SHOW_PATH unless another file is given), checked: the two lines and the four names are in it."""
    path = Path(path or SHOW_PATH)
    try:
        text = path.read_text(encoding="utf-8-sig").strip()
    except FileNotFoundError:
        raise ShowFileError(f"What Chat can show not found: {path}") from None
    if not text:
        raise ShowFileError(f"{path.name} is empty")
    absent = [word for word in ("SHOW:", "DAY:", *chat_data.CHARTS) if word not in text]
    if absent:
        raise ShowFileError(f"{path.name}: no mention of: {', '.join(absent)}")
    return text


# --- The two lines a reply starts with ----------------------------------------------------------


@dataclass
class Choice:
    """What the model chose to show: one of chat_data.CHARTS or None, and the one day the user asked about, or None."""

    show: Optional[str] = None
    day: Optional[date] = None


_LINE = re.compile(r"^\s*(SHOW|DAY)\s*:(.*)$", re.IGNORECASE)
_DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
_NO_DAY = re.compile(r"^\W*(none|no|null|n/a)\b", re.IGNORECASE)


def header(show: Optional[str], day: Optional[Union[date, str]]) -> str:
    """The two lines, and the empty line after them."""
    return f"SHOW: {show or 'none'}\nDAY: {day or 'none'}\n\n"


def _may_become_a_line(partial: str) -> bool:
    """Could this start of a line still turn out to be "SHOW: …" or "DAY: …"?"""
    p = partial.strip().upper()
    return any(key.startswith(p) for key in ("SHOW", "DAY")) or re.match(r"^(SHOW|DAY)\s*(:.*)?$", p) is not None


def _choice(found: Dict[str, str]) -> Choice:
    show: Optional[str] = re.sub(r"[^a-z0-9_]", "", found.get("SHOW", "").lower())
    show = show if show in chat_data.CHARTS else None
    day: Optional[date] = None
    # One date names the day ("Monday, 2026-11-23"). "none (today is 2026-12-07)" names none, and
    # neither do two dates. A day goes with the workouts table or with nothing shown: next to
    # another chart it is left out, so "no data" never replaces that chart.
    said = found.get("DAY", "")
    dates = set(_DATE.findall(said))
    if len(dates) == 1 and not _NO_DAY.search(said) and show in (None, "workouts"):
        try:
            day = date.fromisoformat(dates.pop())
        except ValueError:
            day = None
    return Choice(show, day)


def split(reply: str, final: bool = False) -> Optional[Tuple[Choice, str]]:
    """A reply as far as it has arrived, split into what the model chose and its text.

    None while the two lines may still be arriving. `final`: the reply is whole, so what is there
    is all there is. A reply without the lines is all text, and shows nothing.
    """
    rest = reply
    found: Dict[str, str] = {}
    while len(found) < 2:
        line_start = rest.lstrip()
        if not line_start:
            if not final:
                return None
            rest = ""
            break
        end = line_start.find("\n")
        line = line_start if end < 0 else line_start[:end]
        if end < 0 and not final and _may_become_a_line(line):
            return None
        match = _LINE.match(line)
        if not match or match.group(1).upper() in found:
            break
        found[match.group(1).upper()] = match.group(2)
        rest = "" if end < 0 else line_start[end + 1:]
    text = rest.lstrip()
    if not text and not final:
        return None  # the lines are in; the first words of the text are not
    return _choice(found), text


# --- A day without data ---------------------------------------------------------------------------


def _previous_assistant(messages: List[Dict[str, Any]]) -> str:
    """What the assistant said just before the user's latest message."""
    seen_latest = False
    for message in reversed(messages):
        if message["role"] == "user":
            if seen_latest:
                return ""
            seen_latest = True
        elif seen_latest:
            return message["content"].strip()
    return ""


# A message that starts with one of these is a yes, or a no, to the offer. The app reads a typed
# answer by the same rule (answerToOffer in src/services/chatCharts.ts): on a yes it syncs first.
_YES = re.compile(r"^\W*(?:(?:yes|y|ok|okay|sure|yep|yeah|sync|please do|go ahead)\b|好|是|同步)", re.IGNORECASE)
_NO = re.compile(r"^\W*(?:(?:no|n|nope|nah|not now|don['’]?t|never ?mind|cancel)\b|不|取消|算了)", re.IGNORECASE)


def was_just_offered(messages: List[Dict[str, Any]], wording: Dict[str, str]) -> bool:
    """Does the user's latest message come right after "Want me to get the latest from your Fitbit?"."""
    return _previous_assistant(messages) == wording["offer_sync"]


def answered_the_offer(messages: List[Dict[str, Any]], wording: Dict[str, str]) -> bool:
    """Is the user's latest message a yes or a no to the offer made just before it.

    After a yes the app has synced, and after a no the user doesn't want it: the offer isn't made
    again. Anything else the user says next is a new question with its own answer, which is the
    offer again when it asks about another day without workouts.
    """
    if not was_just_offered(messages, wording):
        return False
    latest = next((m["content"] for m in reversed(messages) if m["role"] == "user"), "").strip()
    return latest in (wording["sync_yes"], wording["sync_no"]) or bool(_YES.search(latest) or _NO.search(latest))


def no_data_reply(data: Dict[str, Any], day: date, messages: List[Dict[str, Any]], wording: Dict[str, str]) -> Tuple[str, Optional[Dict[str, Any]]]:
    """What the user reads when Memory has no workout on the day they asked about, and what the app gets with it.

    The offer comes with its two buttons and the sentence for "No thanks". After a yes the app
    syncs and asks again; if the day is still empty then, the answer is the fixed sentence.
    A day that hasn't come yet has nothing a sync could bring.
    """
    if data["fitbit_connected"] and day <= data["today"] and not answered_the_offer(messages, wording):
        attached = {"kind": "offer_sync", "yes": wording["sync_yes"], "no": wording["sync_no"], "declined": wording["no_data"]}
        return wording["offer_sync"], attached
    return wording["no_data"], None


# --- The conversation as the model reads it -------------------------------------------------------


def conversation(messages: List[Dict[str, Any]], kept: Dict[str, Dict[str, Any]]) -> Tuple[List[Dict[str, str]], List[Dict[str, Any]]]:
    """(the conversation for the model, the charts its earlier replies came with).

    `messages` are the request's, each with the id the app gave it; `kept` is Memory's chat
    group by id. A reply the model wrote gets its two lines back in front, from the chart kept
    with it. Everything else (the user's messages, the fixed replies) goes as it is.
    """
    out: List[Dict[str, str]] = []
    earlier: List[Dict[str, Any]] = []
    for message in messages:
        content = message["content"]
        entry = kept.get(message.get("id") or "") if message["role"] == "assistant" else None
        if entry and entry.get("reply") == "model":
            chart = chat_data.shown_earlier((entry.get("app") or {}).get("attached"))
            content = header(chart["chart"] if chart else None, chart["day"] if chart else None) + content
            if chart:
                earlier.append(chart)
        out.append({"role": message["role"], "content": content})
    return out, earlier[-SHOWN_EARLIER:]


# --- Without a chat model ---------------------------------------------------------------------------

_MOCK_SHOW = (
    ("vo2_max", re.compile(r"\bvo2\b|\bcardio fitness\b")),
    ("workouts", re.compile(r"\bworkouts?\b|\bwhat did i do\b|\bheart rate\b|\blogged\b|\bhistory\b|\bsessions?\b|\bride\b|\brun\b|\bwalk\b|\bswim\b")),
    ("past_weeks", re.compile(r"\b(last|past|recent|previous) (few |four |4 |couple of )?(weeks|month)\b|\blately\b|\brecently\b|\bweeks\b")),
    ("this_week", re.compile(r"\bthis week\b|\bday by day\b|\beach day\b")),
)
_WEEKDAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")


def _mock_day(text: str, today: date) -> Optional[date]:
    match = _DATE.search(text)
    if match:
        try:
            return date.fromisoformat(match.group())
        except ValueError:
            return None
    if "day before yesterday" in text:
        return today - timedelta(days=2)
    if "yesterday" in text:
        return today - timedelta(days=1)
    if re.search(r"\b(do|did|done|workouts?) today\b", text):
        return today
    for index, name in enumerate(_WEEKDAYS):
        if re.search(rf"\b{name}\b", text):
            return today - timedelta(days=(today.weekday() - index) % 7)  # the latest one, today included
    return None


def mock_header(messages: List[Dict[str, Any]], today: date, wording: Optional[Dict[str, str]] = None) -> str:
    """Without a chat model: the two lines, from a few words in the user's question, so the charts can be tried offline.

    A yes to "Want me to get the latest from your Fitbit?" answers the question before it.
    """
    asked = [m["content"] for m in messages if m["role"] == "user"]
    question = asked[-1] if asked else ""
    if wording and len(asked) > 1 and was_just_offered(messages, wording) and _YES.search(question):
        question = asked[-2]
    text = question.lower()
    day = _mock_day(text, today)
    show = next((name for name, words in _MOCK_SHOW if words.search(text)), None)
    return header(show or ("workouts" if day else None), day)
