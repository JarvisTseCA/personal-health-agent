"""
The fixed sentences of the Chat tab that code puts together, as opposed to the three
fixed replies a stopped message gets (chat_replies.py) and the text a model writes.

They are used in two places. When the user changes a setting from Chat (chat_settings.py):
the sentence that lists the changes and asks the user to confirm, the buttons under it,
what Chat says once they are saved, and the question about the weekly goal. And when the
user asks about a day Memory has no workouts for (chat_show.py): the offer to get the latest
from their Fitbit, its two buttons, and the sentence that says there is no data.

The wording is in one CSV in the repo:

    backend/chat_content/chat_wording.csv

So it can change without touching code: edit the file, restart the backend. One line per
sentence, the text in double quotes when it has a comma in it:

    name,text
    confirm,"I can save this for you: {changes}. Save it?"

`{changes}`, `{category}` and `{goal}` mark where the code fills something in. A text must
keep the marks listed for it in NAMES, and may not have others.

A `change_…` phrase can put one part between two `**`: the app shows that part in bold, in
the sentence and in the list of changes the user picks from.

    change_dislike,"stop suggesting **{category}**"
"""
import csv
import re
from pathlib import Path
from typing import Dict, Optional, Tuple, Union

CSV_PATH = Path(__file__).resolve().parents[1] / "chat_content" / "chat_wording.csv"
COLUMNS = ["name", "text"]

# Every sentence the code asks for, with the marks its text has to have. The file must have each of them, once.
NAMES: Dict[str, Tuple[str, ...]] = {
    # Changing a setting (chat_settings.py)
    "confirm": ("changes",),          # the changes, each as one of the change_… phrases below, joined with "; "
    "confirm_yes": (),                # the two buttons under it
    "confirm_no": (),
    "confirm_edit": (),               # the button between them, with two changes or more: pick which ones to save
    "confirm_save_selected": (),      # the two buttons under the changes to pick from
    "confirm_cancel": (),
    "confirm_selected": ("changes",), # what the user is shown to have answered with "Save selected": the picked changes, joined with "; "
    "change_like": ("category",),
    "change_dislike": ("category",),
    "change_no_preference": ("category",),
    "change_avoid_vigorous": (),
    "change_weekly_goal": ("goal",),
    "saved_in_settings": (),          # after "Yes, save": where the user can change it by hand
    "saved_in_preferences": (),
    "saved_in_both": (),
    "not_saved": (),                  # after "No"
    "ask_goal": (),                   # the user wants another weekly goal and gave no number
    "ask_goal_in_range": (),          # the number they gave is under 1 or over 30
    "vigorous_stays_on": (),          # the user asked to turn "avoid vigorous exercise" off: not from Chat
    # A day without data (chat_show.py)
    "offer_sync": (),                 # no workouts that day and a Fitbit is connected: get the latest?
    "sync_yes": (),                   # the two buttons under it
    "sync_no": (),
    "no_data": (),                    # no Fitbit, the user said no, or still nothing after the sync
}

_MARK = re.compile(r"\{(\w*)\}")

# The part of a change_… phrase the app shows in bold stands between two of these.
BOLD = "**"
_BOLD_PART = re.compile(r"\*\*(.+?)\*\*")


def plain(text: str) -> str:
    """A phrase as it is read: without the marks around its bold part."""
    return text.replace(BOLD, "")


def bold_part(text: str) -> str:
    """The part of a phrase between its two bold marks; "" when it has none."""
    found = _BOLD_PART.search(text)
    return found.group(1) if found else ""


class WordingFileError(ValueError):
    """The wording CSV can't be used as it is. The message says which line and why."""


def read_csv(path: Optional[Union[str, Path]] = None) -> Dict[str, str]:
    """The text of each sentence (from CSV_PATH unless another file is given), checked: {"confirm": "...", ...}."""
    path = Path(path or CSV_PATH)
    try:
        # utf-8-sig: a CSV saved from Excel starts with a hidden mark; this drops it.
        f = open(path, encoding="utf-8-sig", newline="")
    except FileNotFoundError:
        raise WordingFileError(f"Chat wording not found: {path}") from None
    with f:
        reader = csv.DictReader(f)
        missing = [c for c in COLUMNS if c not in (reader.fieldnames or [])]
        if missing:
            raise WordingFileError(f"{path.name}: missing column(s): {', '.join(missing)}")
        wording: Dict[str, str] = {}
        for raw in reader:
            name, text = ((raw.get(c) or "").strip() for c in COLUMNS)
            if not name and not text:
                continue  # a line of empty cells, as Excel can leave at the end
            where = f"{path.name} line {reader.line_num}"
            if name not in NAMES:
                raise WordingFileError(f"{where}: name is {name!r}, expected one of: {', '.join(NAMES)}")
            if name in wording:
                raise WordingFileError(f"{where}: {name!r} is already in the file")
            if not text:
                raise WordingFileError(f"{where}: the text of {name!r} is empty")
            marks = sorted(set(_MARK.findall(text)))
            if marks != sorted(NAMES[name]):
                expected = ", ".join("{" + m + "}" for m in NAMES[name]) or "no marks"
                raise WordingFileError(f"{where}: the text of {name!r} should have {expected}")
            if BOLD in text:
                if not name.startswith("change_"):
                    raise WordingFileError(f"{where}: only the change_… phrases can mark a part in bold; {name!r} has {BOLD}")
                if text.count(BOLD) != 2 or not bold_part(text).strip():
                    raise WordingFileError(f"{where}: the text of {name!r} should have one part between two {BOLD}, or none")
            wording[name] = text
    absent = [name for name in NAMES if name not in wording]
    if absent:
        raise WordingFileError(f"{path.name}: no text for: {', '.join(absent)}")
    return wording
