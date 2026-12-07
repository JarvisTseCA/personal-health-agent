"""What the model may show with its reply and how it says so (app/chat_show.py): the two lines, a day without data, follow-ups."""
from datetime import date

import pytest

from app import chat_data, chat_show, chat_wording
from app.chat_show import Choice

WORDING = chat_wording.read_csv()
TODAY = date(2026, 11, 24)  # a Tuesday


def user(text, id=None):
    return {"role": "user", "content": text, "id": id}


def assistant(text, id=None):
    return {"role": "assistant", "content": text, "id": id}


# --- The file that tells the model -------------------------------------------------------------------


def test_the_file_in_the_repo_names_the_two_lines_and_the_four_contents():
    text = chat_show.read_instructions()

    assert chat_show.SHOW_PATH.name == "chat_charts.txt"
    for word in ("SHOW:", "DAY:", *chat_data.CHARTS, "none"):
        assert word in text
    # What the model is asked to say with a chart: describe and compare, no verdict on the user's health.
    assert "Describe and compare only" in text


@pytest.mark.parametrize("text, problem", [
    ("", "chat_charts.txt is empty"),
    ("Start with SHOW: this_week, past_weeks, vo2_max or none.", "chat_charts.txt: no mention of: DAY:, workouts"),
])
def test_a_file_that_cannot_be_used_says_why(tmp_path, text, problem):
    path = tmp_path / "chat_charts.txt"
    path.write_text(text, encoding="utf-8")
    with pytest.raises(chat_show.ShowFileError) as e:
        chat_show.read_instructions(path)
    assert problem in str(e.value)


def test_a_missing_file_is_an_error(tmp_path):
    with pytest.raises(chat_show.ShowFileError, match="not found"):
        chat_show.read_instructions(tmp_path / "nowhere.txt")


# --- The two lines -----------------------------------------------------------------------------------


def test_the_two_lines_are_taken_off_the_reply():
    reply = "SHOW: past_weeks\nDAY: none\n\nYou reached your goal in two of the last four weeks."

    assert chat_show.split(reply) == (Choice("past_weeks", None), "You reached your goal in two of the last four weeks.")


def test_a_day_is_read_as_a_date():
    choice, text = chat_show.split("SHOW: workouts\nDAY: 2026-11-23\n\nOn Monday you walked for 40 minutes.")

    assert choice == Choice("workouts", date(2026, 11, 23))
    assert text == "On Monday you walked for 40 minutes."


@pytest.mark.parametrize("reply, choice", [
    ("show: Past_Weeks\nday: None\n\nText.", Choice("past_weeks", None)),
    ("  SHOW :  `vo2_max`  \n DAY : none \nText.", Choice("vo2_max", None)),
    ("DAY: 2026-11-23\nSHOW: workouts\n\nText.", Choice("workouts", date(2026, 11, 23))),  # the other way round
    ("SHOW: workouts\nDAY: Monday, 2026-11-23\n\nText.", Choice("workouts", date(2026, 11, 23))),
    ("SHOW: none\n\nText.", Choice(None, None)),                                            # one line only
    ("SHOW: streak\nDAY: none\n\nText.", Choice(None, None)),                               # not one of the four
    ("SHOW: this_week, past_weeks\nDAY: none\n\nText.", Choice(None, None)),                # one at most
    ("SHOW: workouts\nDAY: yesterday\n\nText.", Choice("workouts", None)),                  # a day that is no date
    ("SHOW: workouts\nDAY: 2026-13-45\n\nText.", Choice("workouts", None)),
    ("SHOW: none\nDAY: none (today is 2026-11-24)\n\nText.", Choice(None, None)),             # "none" with a date after it
    ("SHOW: workouts\nDAY: 2026-11-22 to 2026-11-23\n\nText.", Choice("workouts", None)),     # two days are not one day
    ("SHOW: vo2_max\nDAY: 2026-11-23\n\nText.", Choice("vo2_max", None)),                     # a day goes with workouts or nothing
    ("SHOW: this_week\nDAY: 2026-11-23\n\nText.", Choice("this_week", None)),
])
def test_the_lines_are_read_leniently_and_checked_strictly(reply, choice):
    assert chat_show.split(reply) == (choice, "Text.")


@pytest.mark.parametrize("reply", [
    "You're at 2.5 of 7.5 this week.",
    "Day by day you are getting there.\nKeep it up.",
    "Show me a day and I'll tell you.",
    "Call 911.",
])
def test_a_reply_without_the_lines_is_all_text_and_shows_nothing(reply):
    assert chat_show.split(reply) == (Choice(None, None), reply)


def test_a_line_said_twice_is_text_the_second_time():
    assert chat_show.split("SHOW: none\nSHOW: this_week\nText.") == (Choice(None, None), "SHOW: this_week\nText.")


def test_nothing_is_decided_while_the_lines_may_still_be_arriving():
    reply = "SHOW: past_weeks\nDAY: none\n\nYou reached your goal twice."
    first_word = reply.index("You")

    for end in range(first_word + 1):
        assert chat_show.split(reply[:end]) is None, reply[:end]
    assert chat_show.split(reply[: first_word + 1]) == (Choice("past_weeks", None), "Y")


def test_a_reply_without_the_lines_is_known_from_its_first_words():
    assert chat_show.split("S") is None       # could still become SHOW:
    assert chat_show.split("Su") == (Choice(None, None), "Su")
    assert chat_show.split("D") is None
    assert chat_show.split("Do") == (Choice(None, None), "Do")


def test_a_whole_reply_is_decided_with_what_there_is():
    assert chat_show.split("SHOW: this_week\nDAY: none", final=True) == (Choice("this_week", None), "")
    assert chat_show.split("S", final=True) == (Choice(None, None), "S")
    assert chat_show.split("", final=True) == (Choice(None, None), "")


def test_the_lines_are_written_back_the_way_the_model_writes_them():
    assert chat_show.header("past_weeks", None) == "SHOW: past_weeks\nDAY: none\n\n"
    assert chat_show.header(None, date(2026, 11, 23)) == "SHOW: none\nDAY: 2026-11-23\n\n"
    assert chat_show.split(chat_show.header("workouts", "2026-11-23") + "Text.") == (Choice("workouts", date(2026, 11, 23)), "Text.")


# --- A day without data ------------------------------------------------------------------------------

MONDAY = date(2026, 11, 23)
ASKED = [user("What did I do on Monday?")]


def data(connected):
    return {"today": TODAY, "fitbit_connected": connected}


def test_with_a_fitbit_the_user_is_asked_whether_to_get_the_latest():
    text, attached = chat_show.no_data_reply(data(True), MONDAY, ASKED, WORDING)

    assert text == "I don't have any workouts for that day yet. Want me to get the latest from your Fitbit?"
    assert attached == {"kind": "offer_sync", "yes": "Yes, sync", "no": "No thanks", "declined": "I don't have any data for that day yet."}


def test_without_a_fitbit_one_sentence_says_there_is_no_data():
    assert chat_show.no_data_reply(data(False), MONDAY, ASKED, WORDING) == ("I don't have any data for that day yet.", None)


def test_after_the_sync_the_same_sentence_and_no_second_offer():
    after = [*ASKED, assistant(WORDING["offer_sync"]), user("Yes, sync")]

    assert chat_show.was_just_offered(after, WORDING)
    assert chat_show.no_data_reply(data(True), MONDAY, after, WORDING) == (WORDING["no_data"], None)


def test_a_new_question_later_is_offered_a_sync_again():
    later = [*ASKED, assistant(WORDING["offer_sync"]), user("No thanks"), assistant(WORDING["no_data"]), user("And on Sunday?")]

    assert not chat_show.was_just_offered(later, WORDING)
    assert chat_show.no_data_reply(data(True), date(2026, 11, 22), later, WORDING)[1]["kind"] == "offer_sync"


@pytest.mark.parametrize("answer", ["Yes, sync", "yes please sync", "ok", "Sure, go ahead", "sync it", "好的", "No thanks", "no, it's fine", "not now", "不用"])
def test_a_typed_yes_or_no_to_the_offer_is_not_offered_again(answer):
    after = [*ASKED, assistant(WORDING["offer_sync"]), user(answer)]

    assert chat_show.answered_the_offer(after, WORDING)
    assert chat_show.no_data_reply(data(True), MONDAY, after, WORDING) == (WORDING["no_data"], None)


def test_another_question_right_after_the_offer_gets_its_own_offer():
    """The user passed the offer over and asked about another day: that day has had no sync either."""
    after = [*ASKED, assistant(WORDING["offer_sync"]), user("And on Sunday?")]

    assert chat_show.was_just_offered(after, WORDING) and not chat_show.answered_the_offer(after, WORDING)
    assert chat_show.no_data_reply(data(True), date(2026, 11, 22), after, WORDING)[1]["kind"] == "offer_sync"


def test_a_day_that_has_not_come_has_nothing_a_sync_could_bring():
    assert chat_show.no_data_reply(data(True), date(2026, 11, 25), ASKED, WORDING) == (WORDING["no_data"], None)
    assert chat_show.no_data_reply(data(True), TODAY, ASKED, WORDING)[1]["kind"] == "offer_sync"


# --- The conversation as the model reads it ----------------------------------------------------------

WEEKS = {"kind": "chart", "chart": "past_weeks", "day": None, "weeks": [{"week_start": "2026-11-15", "done_met_hours": 4.8, "goal_met_hours": 6, "trophy": False}]}


def kept(**entries):
    return {id: {"id": id, "role": "agent", "text": "…", "reply": reply, "app": {"attached": attached} if attached else None}
            for id, (reply, attached) in entries.items()}


def test_the_models_earlier_replies_get_their_two_lines_back():
    messages = [
        user("How were my last weeks?", "u1"), assistant("You did 4.8 last week.", "a1"),
        user("What's a MET?", "u2"), assistant("A MET is…", "a2"),
        user("Why was that week low?", "u3"),
    ]

    for_model, earlier = chat_show.conversation(messages, kept(a1=("model", WEEKS), a2=("model", None)))

    assert for_model == [
        {"role": "user", "content": "How were my last weeks?"},
        {"role": "assistant", "content": "SHOW: past_weeks\nDAY: none\n\nYou did 4.8 last week."},
        {"role": "user", "content": "What's a MET?"},
        {"role": "assistant", "content": "SHOW: none\nDAY: none\n\nA MET is…"},
        {"role": "user", "content": "Why was that week low?"},
    ]
    assert earlier == [chat_data.shown_earlier(WEEKS)]


def test_fixed_replies_and_messages_memory_does_not_know_go_as_they_are():
    messages = [
        user("My knee hurts", "u1"), assistant("Ask your clinician.", "a1"),
        user("I hate running", "u2"), assistant("I can save this for you: … Save it?", "a2"),
        user("What did I do on Monday?", "u3"), assistant(WORDING["offer_sync"], "a3"),
        user("Hello"), assistant("Hi."), assistant("Typed before ids were sent", "a9"),
        user("SHOW: this_week", "u4"),
    ]
    entries = kept(a1=("medical_advice", None), a2=("settings", {"kind": "confirm_changes"}), a3=("data", {"kind": "offer_sync"}), u4=("model", WEEKS))

    for_model, earlier = chat_show.conversation(messages, entries)

    assert [m["content"] for m in for_model] == [m["content"] for m in messages]
    assert all(set(m) == {"role", "content"} for m in for_model)
    assert earlier == []


def test_the_model_is_told_about_the_latest_few_charts_only():
    messages, entries = [], {}
    for i in range(5):
        messages += [user(f"q{i}", f"u{i}"), assistant(f"r{i}", f"a{i}")]
        entries[f"a{i}"] = ("model", {**WEEKS, "weeks": [{**WEEKS["weeks"][0], "done_met_hours": float(i)}]})

    _, earlier = chat_show.conversation(messages, kept(**entries))

    assert [c["weeks"][0]["done_met_hours"] for c in earlier] == [2.0, 3.0, 4.0]
    assert chat_show.SHOWN_EARLIER == 3


# --- Without a chat model ----------------------------------------------------------------------------


@pytest.mark.parametrize("question, lines", [
    ("How am I doing this week?", "SHOW: this_week\nDAY: none\n\n"),
    ("How did my last four weeks go?", "SHOW: past_weeks\nDAY: none\n\n"),
    ("Is my VO2 max going up?", "SHOW: vo2_max\nDAY: none\n\n"),
    ("Show me my workouts", "SHOW: workouts\nDAY: none\n\n"),
    ("What did I do yesterday?", "SHOW: workouts\nDAY: 2026-11-23\n\n"),
    ("What did I do today?", "SHOW: workouts\nDAY: 2026-11-24\n\n"),
    ("How am I doing today?", "SHOW: none\nDAY: none\n\n"),
    ("What did I do on Sunday?", "SHOW: workouts\nDAY: 2026-11-22\n\n"),
    ("And on Tuesday?", "SHOW: workouts\nDAY: 2026-11-24\n\n"),     # today is a Tuesday
    ("What about 2026-11-17?", "SHOW: workouts\nDAY: 2026-11-17\n\n"),
    ("What's a MET?", "SHOW: none\nDAY: none\n\n"),
])
def test_the_mock_picks_the_two_lines_from_a_few_words(question, lines):
    assert chat_show.mock_header([user(question)], TODAY, WORDING) == lines


def test_the_mock_answers_the_question_before_a_yes_to_the_sync():
    after = [user("What did I do yesterday?"), assistant(WORDING["offer_sync"]), user("Yes, sync")]
    assert chat_show.mock_header(after, TODAY, WORDING) == "SHOW: workouts\nDAY: 2026-11-23\n\n"
