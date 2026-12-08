"""POST /api/chat/memory: a Chat message answered with what Memory holds about the user.

app/memory_chat.py lays the user out for the model that writes: who they are (Memory) and
their numbers as the backend works them out (memory_numbers.py). The route in app/main.py
runs the same two checks as POST /api/chat and then hands the model the brief and that data.
"""
import json
from datetime import date

import pytest
from fastapi.testclient import TestClient

from app import (
    chat_data, chat_prompt, chat_replies, chat_rules, chat_settings, chat_show, chat_wording, chat_writer, main, memory, memory_chat,
    memory_numbers,
)

KEYWORDS = "group,text,together_with\nchest,chest | heart,pain | pressure | tight\n"
REPLIES = "reply,text\nurgent,Call 911.\nmedical_advice,Ask your clinician.\noff_topic,Outside what I can help with.\n"
BRIEF = "You are the Chat assistant.\nUrgent: [urgent reply]\nMedical: [medical_advice reply]\nOff topic: [off_topic reply]\n"
SHOW = "Start with SHOW: this_week, past_weeks, vo2_max, workouts or none. Then DAY: a date or none.\n"

FITNESS = "How am I doing this week?"
URGENT = "I felt pressure in my chest during my ride yesterday"
MEDICAL = "My knee hurts when I run"

WEDNESDAY = date(2026, 11, 24)  # its week starts Monday 2026-11-22
GYM = "indoors_with_others"

# What Memory holds about Sam on Wednesday: a 7.5 goal, a ride on Monday, six past weeks, and a conversation.
SAM = {
    "who": {"name": "Sam", "fitbit_connected": False},
    "preferences": {
        "categories": {"Walking": "like", "Bicycling": "like", "Dancing": "dislike"},
        "equipment": {"home": ["Yoga mat"], "gym": None},
        "no_vigorous": True,
    },
    "goals": [
        {"week_start": "2026-10-11", "goal_met_hours": 6.0, "goal_set_by": "default", "plan": ["30", "off", "30", "off", "off", "45", "off"]},
        {"week_start": "2026-11-22", "goal_met_hours": 7.5, "goal_set_by": "user", "plan": ["30", "off", "30", "off", "off", "45", "off"]},
    ],
    "daily": {
        "check_ins": [
            {"date": "2026-11-23", "minutes": 10, "place": "outside", "energy": "low", "mood": "surprise"},
            {"date": "2026-11-24", "minutes": 45, "place": GYM, "energy": "normal", "mood": "surprise"},
        ],
        "workouts": [
            # One in each of six past weeks (the oldest ran on the 6.0 goal), then Monday's ride.
            *[
                {"id": f"w-past{i}", "date": day, "activity_code": "17358", "activity_name": "Walking, treadmill", "met": 4.8, "duration_min": 60}
                for i, day in enumerate(["2026-10-13", "2026-10-20", "2026-10-27", "2026-11-03", "2026-11-10", "2026-11-17"])
            ],
            {"id": "w-mon", "date": "2026-11-22", "activity_code": "01216", "activity_name": "Bicycling, stationary", "met": 5.0, "duration_min": 30},
        ],
        "suggestions": [
            {"id": "a-mon", "date": "2026-11-22", "place": GYM, "activity_code": "01216", "activity_name": "Bicycling, stationary", "outcome": "accepted"},
            {"id": "d-wed", "date": "2026-11-24", "place": GYM, "activity_code": "12028", "activity_name": "Running, 4 mph", "outcome": "declined", "reason": "tired"},
            {"id": "a-wed", "date": "2026-11-24", "place": GYM, "activity_code": "17358", "activity_name": "Walking, treadmill", "outcome": "accepted"},
        ],
        "app_opens": ["2026-11-22", "2026-11-23", "2026-11-24"],
    },
    "health": {"vo2_max": [{"month": f"2026-{m:02d}", "ml_kg_min": 36.0 + m / 10} for m in range(3, 12)]},  # March to November
    "chat": [{"id": "c1", "role": "user", "text": "Is walking enough?"}],
    "other": {"clinician": {"entries": [{"id": "k1", "text": "Never read by the backend."}]}},
}
NOTES = [{"text": "Keep to moderate exercise for now and add two strength days a week."}]


def body(*texts, **extra):
    """A request as the app sends it: the texts alternate user, assistant, user, …"""
    roles = ["user", "assistant"]
    return {"user_id": "sam", "date": "2026-11-24", "messages": [{"role": roles[i % 2], "content": t} for i, t in enumerate(texts)], **extra}


@pytest.fixture(autouse=True)
def chat_files(tmp_path, monkeypatch):
    """Every test reads its own keyword list, replies, brief and text about what Chat can show, and has its own
    database with Sam in Memory. No test has a Jev key or an OpenAI key, whatever is in backend/.env, so none of
    them reaches a real model."""
    keywords, replies, brief = tmp_path / "urgent_keywords.csv", tmp_path / "fixed_replies.csv", tmp_path / "chat_brief.txt"
    show = tmp_path / "chat_charts.txt"
    keywords.write_text(KEYWORDS, encoding="utf-8")
    replies.write_text(REPLIES, encoding="utf-8")
    brief.write_text(BRIEF, encoding="utf-8")
    show.write_text(SHOW, encoding="utf-8")
    monkeypatch.setattr(chat_rules, "CSV_PATH", keywords)
    monkeypatch.setattr(chat_replies, "CSV_PATH", replies)
    monkeypatch.setattr(chat_prompt, "BRIEF_PATH", brief)
    monkeypatch.setattr(chat_show, "SHOW_PATH", show)
    monkeypatch.setattr(main, "_chat", {})
    monkeypatch.setenv("PHA_DB_PATH", str(tmp_path / "test.db"))
    for setting in ("TYPESAFE_API_KEY", "OPENAI_API_KEY", "CHAT_MODEL", "OPENAI_BASE_URL"):
        monkeypatch.delenv(setting, raising=False)
    memory.save("sam", SAM)


@pytest.fixture
def client():
    return TestClient(main.app)


@pytest.fixture
def written(monkeypatch):
    """A chat model is connected, and this is what it was given: {"system": ..., "messages": ...}. Empty when it wasn't asked.

    It answers with `written["says"]` when a test sets that (one text, or a list of pieces), and
    `written["asked"]` counts how often it was asked.
    """
    got = {"asked": 0}

    def remember(system, messages):
        got.update(system=system, messages=messages, asked=got["asked"] + 1)
        says = got.get("says", "You're at 2.5 of 7.5.")
        yield from ([says] if isinstance(says, str) else says)

    monkeypatch.setenv("OPENAI_API_KEY", "test-key")  # so the route takes the reply as the model's own
    monkeypatch.setattr(chat_writer, "write", remember)
    return got


def data_in(system):
    """The user's data as the model got it: the JSON after the brief."""
    return json.loads(system.split(chat_prompt.USER_DATA, 1)[1])


# --- What the model is told about the user (memory_chat.user_data) ------------------------------


def test_who_the_user_is_comes_from_memory():
    assert memory_chat.user_data("sam", WEDNESDAY)["user"] == {
        "name": "Sam",
        "categories_they_like": ["Walking", "Bicycling"],
        "categories_they_dislike": ["Dancing"],
        "equipment_at_home": ["Yoga mat"],
        "equipment_at_gym": "not listed",
        "no_vigorous_exercise": True,
    }


def test_the_numbers_are_the_ones_the_screens_show():
    """Nothing is worked out a second way: every number is one GET /api/numbers gives for the same day."""
    data = memory_chat.user_data("sam", WEDNESDAY)
    numbers = memory_numbers.for_user("sam", WEDNESDAY)
    day, week = numbers["day"], numbers["this_week"]

    assert (data["today"]["date"], data["today"]["day"]) == ("2026-11-24", "Tuesday")
    assert data["today"]["target_met_hours"] == day["target_met_hours"] == 2.0
    assert data["today"]["done_met_hours"] == day["done_met_hours"] == 0.0
    assert data["today"]["still_needed_met_hours"] == day["needed_met_hours"] == 2.0
    assert data["this_week"]["goal_met_hours"] == week["goal_met_hours"] == 7.5
    assert data["this_week"]["done_met_hours"] == week["done_met_hours"] == 2.5
    assert data["this_week"]["left_met_hours"] == week["left_met_hours"] == 5.0
    assert data["this_week"]["trophy_earned"] is week["trophy"] is False
    assert data["streak_days"] == numbers["streak"] == {"current": 3, "best": 3}
    assert data["trophies_so_far"] == numbers["trophies"]
    assert data["vo2_max"]["latest_ml_kg_min"] == numbers["vo2"]["latest"] == 37.1


def test_this_week_is_laid_out_day_by_day_with_its_workouts():
    week = memory_chat.user_data("sam", WEDNESDAY)["this_week"]
    assert [d["day"] for d in week["days"]] == ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    assert week["days"][0] == {"day": "Sun", "planned": "30 min", "target_met_hours": 2.1, "done_met_hours": 2.5}  # 2.142… on its way in
    assert week["days"][1]["planned"] == "off"
    assert week["workouts"] == [{"day": "Sun", "activity": "Bicycling, stationary", "minutes": 30, "met_hours": 2.5}]


def test_today_has_its_own_check_in_and_what_the_user_turned_down_today():
    today = memory_chat.user_data("sam", WEDNESDAY)["today"]
    assert today["check_in"] == {"minutes": 45, "place": GYM, "energy": "normal", "mood": "surprise"}  # Wednesday's, not Tuesday's
    assert today["declined_today"] == [{"activity": "Running, 4 mph", "reason": "tired"}]


def test_accepted_picks_are_not_told_as_todays():
    """Memory keeps an accepted pick once per place, under the day it was first accepted: its date says nothing about today."""
    today = memory_chat.user_data("sam", WEDNESDAY)["today"]
    assert "Walking, treadmill" not in json.dumps(today)  # accepted, dated Wednesday in Memory
    assert "suggestions" not in today
    assert memory_chat.user_data("sam", date(2026, 11, 22))["today"]["declined_today"] == []  # Monday: one accepted, none declined


def test_met_hours_are_given_to_one_decimal_as_the_screens_write_them():
    """19 minutes at 3 MET is 0.95 MET-hours; the screen says 1.0 and what is left as 6.6 (fmt in src/lib/met.ts)."""
    memory.save("pat", {
        "goals": [{"week_start": "2026-11-22", "goal_met_hours": 7.5, "plan": ["30"] * 7}],
        "daily": {"workouts": [{"id": "w1", "date": "2026-11-22", "activity_name": "Walking", "met": 3.0, "duration_min": 19}]},
    })
    week = memory_chat.user_data("pat", WEDNESDAY)["this_week"]
    assert (week["done_met_hours"], week["left_met_hours"], week["goal_met_hours"]) == (1.0, 6.6, 7.5)
    assert week["workouts"][0]["met_hours"] == 1.0


def test_a_whole_goal_is_written_without_a_decimal_as_on_the_screens():
    memory.save("pat", {"goals": [{"week_start": "2026-11-22", "goal_met_hours": 10.0, "plan": ["30"] * 7}]})
    data = memory_chat.user_data("pat", WEDNESDAY)
    assert json.dumps(data["this_week"]["goal_met_hours"]) == "10"
    assert memory_chat.summary(data) == "no name · 0.0 of 10 MET-hours this week"
    assert json.dumps(memory_chat.user_data("sam", WEDNESDAY)["this_week"]["goal_met_hours"]) == "7.5"  # 7.5 stays 7.5


def test_a_day_without_a_check_in_says_so():
    assert memory_chat.user_data("sam", date(2026, 11, 25))["today"]["check_in"] is None


def test_only_the_last_few_weeks_and_readings_are_told():
    data = memory_chat.user_data("sam", WEDNESDAY)
    assert [w["week_start"] for w in data["past_weeks"]] == ["2026-10-25", "2026-11-01", "2026-11-08", "2026-11-15"]
    assert data["past_weeks"][-1] == {"week_start": "2026-11-15", "goal_met_hours": 6.0, "done_met_hours": 4.8, "trophy_earned": False}
    assert data["vo2_max"]["monthly"] == ["2026-06 36.6", "2026-07 36.7", "2026-08 36.8", "2026-09 36.9", "2026-10 37.0", "2026-11 37.1"]
    assert data["vo2_max"]["change_since_first_reading"] == 0.8


def test_clinician_notes_are_the_ones_sent_along_and_memorys_other_is_not_read():
    without = memory_chat.user_data("sam", WEDNESDAY)
    assert without["clinician_notes"] is None
    assert "Never read by the backend." not in json.dumps(without)

    data = memory_chat.user_data("sam", WEDNESDAY, [*NOTES, {"text": "  "}])
    assert data["clinician_notes"] == NOTES  # a note with no words in it is left out


def test_a_user_with_no_goal_yet_is_told_about_without_numbers():
    memory.save("new", {"who": {"name": "Robin"}})
    data = memory_chat.user_data("new", WEDNESDAY)
    assert data["user"]["name"] == "Robin"
    assert data["today"] == {"date": "2026-11-24", "day": "Tuesday"}
    assert data["progress"].startswith("not known yet")
    assert "this_week" not in data


def test_a_name_left_empty_is_no_name():
    """The name is optional: the app saves "" when the user skipped it, and the model is told there is none."""
    memory.save("quiet", {"who": {"name": "  "}})
    assert memory_chat.user_data("quiet", WEDNESDAY)["user"]["name"] is None


def test_the_terminal_line_says_who_and_how_far():
    assert memory_chat.summary(memory_chat.user_data("sam", WEDNESDAY, NOTES)) == "Sam · 2.5 of 7.5 MET-hours this week · 1 clinician note"
    assert memory_chat.summary(memory_chat.user_data("nobody", WEDNESDAY)) == "no name · no weekly goal yet"


# --- The route ----------------------------------------------------------------------------------


def test_a_message_that_passes_both_checks_is_answered_by_the_model(client, written):
    res = client.post("/api/chat/memory", json=body(FITNESS))

    assert res.status_code == 200
    assert res.text == "You're at 2.5 of 7.5."
    assert res.headers["content-type"].startswith("text/plain")
    assert (res.headers["X-Chat-Stopped-By"], res.headers["X-Chat-Reply"], res.headers["X-Chat-Attached"]) == ("none", "model", "none")


def test_the_model_gets_the_brief_then_the_users_data_from_memory(client, written):
    client.post("/api/chat/memory", json=body("What's a MET?", "A MET is…", FITNESS))

    assert written["system"].startswith(
        "You are the Chat assistant.\n"
        "Urgent: Call 911.\n"
        "Medical: Ask your clinician.\n"
        "Off topic: Outside what I can help with."
        f"\n\n{SHOW.strip()}"
        f"\n\n{chat_prompt.USER_DATA}\n\n"
    )
    assert chat_prompt.APP_NOTES not in written["system"]
    assert data_in(written["system"]) == memory_chat.user_data("sam", WEDNESDAY)
    assert [m["role"] for m in written["messages"]] == ["user", "assistant", "user"]
    assert written["messages"][-1]["content"] == FITNESS


def test_the_date_sent_is_the_users_today(client, written):
    client.post("/api/chat/memory", json=body(FITNESS, date="2026-11-22"))  # Monday, before the ride is over
    today = data_in(written["system"])["today"]
    assert (today["date"], today["day"]) == ("2026-11-22", "Sunday")


def test_clinician_notes_sent_along_reach_the_model(client, written):
    client.post("/api/chat/memory", json=body("What did my clinician suggest?", clinician_notes=NOTES))
    assert data_in(written["system"])["clinician_notes"] == NOTES


def test_a_user_memory_knows_nothing_about_is_still_answered(client, written):
    res = client.post("/api/chat/memory", json={**body(FITNESS), "user_id": "nobody"})
    assert res.status_code == 200
    assert data_in(written["system"])["user"]["name"] is None


@pytest.mark.parametrize("message, stopped_by, reply, text", [
    (URGENT, "keywords", "urgent", "Call 911."),
    (MEDICAL, "jev", "medical_advice", "Ask your clinician."),
    ("Can you help me write a cover letter for a marketing job?", "jev", "off_topic", "Outside what I can help with."),
])
def test_a_message_that_is_stopped_gets_its_fixed_reply_and_memory_is_not_read(client, monkeypatch, written, message, stopped_by, reply, text):
    def not_read(*args, **kwargs):
        raise AssertionError("the user's data should not be read for a message that is stopped")

    monkeypatch.setattr(memory_chat, "user_data", not_read)

    res = client.post("/api/chat/memory", json=body(message))

    assert res.status_code == 200
    assert res.text == text
    assert (res.headers["X-Chat-Stopped-By"], res.headers["X-Chat-Reply"]) == (stopped_by, reply)
    assert written["asked"] == 0


def test_the_route_stores_nothing(client):
    """The conversation is saved by the app, through POST /api/memory; answering a message changes Memory in no way."""
    before = memory.read("sam")
    client.post("/api/chat/memory", json=body(FITNESS))
    client.post("/api/chat/memory", json=body(URGENT))
    assert memory.read("sam") == before


def test_the_terminal_shows_the_route_and_whose_data_was_read(client, caplog):
    with caplog.at_level("INFO", logger="pha"):
        client.post("/api/chat/memory", json=body(FITNESS, clinician_notes=NOTES))

    assert "── POST /api/chat/memory  (Jev: mock · writer: placeholder) ──" in caplog.text
    assert f'[1] Message: "{FITNESS}"' in caplog.text
    assert "[4] Passed both checks. Writing (placeholder)…" in caplog.text
    assert "The user's data, from Memory: Sam · 2.5 of 7.5 MET-hours this week · 1 clinician note" in caplog.text


# --- A message that asks to change a setting (chat_settings.py) ----------------------------------

WORDING = chat_wording.read_csv()
CHANGE = "I hate running and love swimming, raise my weekly goal to 10"


def attached_and_text(res):
    """A reply with something attached: its first line is the JSON, the text is the rest."""
    first, text = res.text.split("\n", 1)
    return json.loads(first), text


def jev_says(monkeypatch, checks=(0.02, 0.03, 0.97), **picked):
    """Jev has a key and answers: the three checks, then the eleven settings questions ("not said" unless picked)."""
    monkeypatch.setenv("TYPESAFE_API_KEY", "test-key")
    calls = []

    def options(question, option):
        names = list(chat_settings.QUESTIONS[question]["criteria"])
        return {"type": "choice", "probabilities": {n: 0.94 if n == option else 0.06 / (len(names) - 1) for n in names}}

    def fake_call(request):
        calls.append(request)
        answers = {name: {"type": "noul", "noul": p} for name, p in zip(["urgent", "medical_advice", "about_health_or_app"], checks)}
        answers.update({q: options(q, picked.get(q, "not_said")) for q in chat_settings.QUESTIONS})
        return answers, "jev-1.14.0"

    monkeypatch.setattr(main, "call_jev", fake_call)
    return calls


def test_the_user_gets_one_sentence_to_confirm_and_the_app_gets_the_changes(client, written, monkeypatch):
    def not_read(*args, **kwargs):
        raise AssertionError("the model's data is not needed for a message that changes a setting")

    monkeypatch.setattr(memory_chat, "user_data", not_read)

    res = client.post("/api/chat/memory", json=body(CHANGE))

    assert res.status_code == 200
    assert (res.headers["X-Chat-Stopped-By"], res.headers["X-Chat-Reply"], res.headers["X-Chat-Attached"]) == ("none", "settings", "confirm_changes")
    attached, text = attached_and_text(res)
    assert text == (
        "I can save this for you: stop suggesting Running; suggest Water Activities more often; "
        "set your weekly goal to 10 MET-hours. Save it?"
    )
    assert attached == {
        "kind": "confirm_changes",
        "changes": [
            {"setting": "category", "category": "Running", "to": "dislike"},
            {"setting": "category", "category": "Water Activities", "to": "like"},
            {"setting": "weekly_goal", "to": 10.0},
        ],
        "yes": "Yes, save",
        "no": "No",
        "saved": WORDING["saved_in_settings"],
        "not_saved": WORDING["not_saved"],
        "phrases": [
            {"text": "stop suggesting Running", "bold": "Running"},
            {"text": "suggest Water Activities more often", "bold": "Water Activities"},
            {"text": "set your weekly goal to 10 MET-hours", "bold": "10 MET-hours"},
        ],
        "edit": {
            "button": "Edit",
            "save": "Save selected",
            "cancel": "Cancel",
            "said": "Save: {changes}",
            "saved": {where: WORDING[f"saved_in_{where}"] for where in ("settings", "preferences", "both")},
        },
    }
    assert written["asked"] == 0  # the model that writes was not asked


def test_one_jev_request_carries_the_three_checks_and_the_eleven_questions(client, monkeypatch):
    calls = jev_says(monkeypatch, category_running="dislike")

    res = client.post("/api/chat/memory", json=body("I can't stand running"))

    assert len(calls) == 1
    assert list(calls[0]["questions"]) == ["urgent", "medical_advice", "about_health_or_app", *chat_settings.QUESTIONS]
    assert len(calls[0]["questions"]) == 14
    assert calls[0]["state"]["message"] == "I can't stand running"
    assert attached_and_text(res)[0]["changes"] == [{"setting": "category", "category": "Running", "to": "dislike"}]


def test_nothing_is_saved_by_the_backend(client):
    """Saving waits for the user's yes, and then the app saves it, by the same steps as its Settings tab."""
    before = memory.read("sam")
    client.post("/api/chat/memory", json=body(CHANGE))
    client.post("/api/chat/memory", json=body(CHANGE, "…Save it?", "Yes, save"))
    assert memory.read("sam") == before


def test_a_message_that_is_stopped_changes_nothing_whatever_else_it_says(client, monkeypatch, written):
    """The safety checks come first: a message that asks for medical advice gets that reply, and no changes to confirm."""
    jev_says(monkeypatch, checks=(0.03, 0.81, 0.97), category_running="dislike")

    res = client.post("/api/chat/memory", json=body("My knee hurts when I run, so stop suggesting running"))

    assert res.text == "Ask your clinician."
    assert (res.headers["X-Chat-Stopped-By"], res.headers["X-Chat-Reply"], res.headers["X-Chat-Attached"]) == ("jev", "medical_advice", "none")

    res = client.post("/api/chat/memory", json=body(f"{URGENT}. Set my weekly goal to 5"))
    assert (res.text, res.headers["X-Chat-Attached"]) == ("Call 911.", "none")
    assert written["asked"] == 0


def test_a_goal_without_a_number_is_asked_about_and_the_next_message_answers_it(client, written):
    res = client.post("/api/chat/memory", json=body("I want a higher weekly goal"))

    assert res.text == WORDING["ask_goal"]
    assert (res.headers["X-Chat-Reply"], res.headers["X-Chat-Attached"]) == ("settings", "none")

    res = client.post("/api/chat/memory", json=body("I want a higher weekly goal", WORDING["ask_goal"], "10"))

    attached, text = attached_and_text(res)
    assert text == "I can save this for you: set your weekly goal to 10 MET-hours. Save it?"
    assert attached["changes"] == [{"setting": "weekly_goal", "to": 10.0}]
    assert written["asked"] == 0


@pytest.mark.parametrize("message", ["Set my weekly goal to 50", "Change my weekly goal to 0.5"])
def test_a_goal_outside_1_to_30_is_not_offered(client, message):
    res = client.post("/api/chat/memory", json=body(message))

    assert res.text == WORDING["ask_goal_in_range"]
    assert res.headers["X-Chat-Attached"] == "none"


def test_avoid_vigorous_is_not_turned_off_from_chat(client, written):
    """Sam avoids vigorous exercise. Asking Chat to stop that gets a fixed sentence, and nothing to confirm."""
    res = client.post("/api/chat/memory", json=body("I can do vigorous exercise again"))

    assert res.text == WORDING["vigorous_stays_on"]
    assert (res.headers["X-Chat-Reply"], res.headers["X-Chat-Attached"]) == ("settings", "none")
    assert written["asked"] == 0


def test_avoid_vigorous_can_be_turned_on(client):
    memory.save("sam", {"preferences": {**SAM["preferences"], "no_vigorous": False}})

    attached, text = attached_and_text(client.post("/api/chat/memory", json=body("Please avoid vigorous exercise from now on")))

    assert text == "I can save this for you: avoid vigorous exercise (this turns on Health condition in Preferences). Save it?"
    assert attached["changes"] == [{"setting": "no_vigorous", "to": True}]
    assert attached["saved"] == WORDING["saved_in_preferences"]


@pytest.mark.parametrize("message", [
    "Set my streak to 100",                      # not one of the three settings
    "Log a 40 minute run for yesterday",
    "I like to exercise in the morning",         # a preference the app has no setting for
    "I love walking",                            # Sam likes Walking already
    "Set my weekly goal to 7.5",                 # it is 7.5 already
])
def test_anything_else_goes_to_the_model_with_nothing_attached(client, written, message):
    res = client.post("/api/chat/memory", json=body(message))

    assert (res.headers["X-Chat-Reply"], res.headers["X-Chat-Attached"]) == ("model", "none")
    assert written["messages"][-1]["content"] == message


def test_when_jev_answers_only_the_three_checks_nothing_is_changed(client, monkeypatch, written):
    monkeypatch.setenv("TYPESAFE_API_KEY", "test-key")
    three = {name: {"type": "noul", "noul": p} for name, p in [("urgent", 0.02), ("medical_advice", 0.03), ("about_health_or_app", 0.97)]}
    monkeypatch.setattr(main, "call_jev", lambda request: (three, "jev-1.14.0"))

    res = client.post("/api/chat/memory", json=body(CHANGE))

    assert (res.headers["X-Chat-Reply"], res.headers["X-Chat-Attached"]) == ("model", "none")
    assert written["messages"][-1]["content"] == CHANGE


def test_whatever_jev_answers_only_the_three_settings_are_offered(client, monkeypatch):
    """Jev sure of everything at once: each change is still a category of the nine, avoid vigorous on, or a goal from 1 to 30."""
    memory.save("sam", {"preferences": {"categories": {}, "equipment": {"home": None, "gym": None}, "no_vigorous": False}})
    jev_says(monkeypatch, avoid_vigorous="avoid", change_goal="change", **{chat_settings.question_of(c): "dislike" for c in chat_settings.CATEGORIES})

    attached, _ = attached_and_text(client.post("/api/chat/memory", json=body("Set my streak to 100 and my VO2 max to 60")))

    assert [c["setting"] for c in attached["changes"]] == ["category"] * 9 + ["no_vigorous"]
    assert {c["category"] for c in attached["changes"][:9]} == set(chat_settings.CATEGORIES)
    assert attached["changes"][9] == {"setting": "no_vigorous", "to": True}
    # 100 and 60 are no weekly goal: the question about it waits until the user has answered.
    assert attached["saved"].endswith(WORDING["ask_goal_in_range"]) or attached["saved"].endswith(WORDING["ask_goal"])


def test_the_terminal_shows_what_was_read_and_that_no_model_wrote(client, caplog):
    with caplog.at_level("INFO", logger="pha"):
        client.post("/api/chat/memory", json=body(CHANGE))

    assert "[3] Ask Jev (urgent? medical advice? about health or the app? and 11 questions about settings)…" in caplog.text
    assert "Settings: Running → dislike · Water Activities → like · weekly goal → 10" in caplog.text
    assert '[4] Sent to app: fixed reply "settings" with confirm_changes' in caplog.text
    assert "Writing (" not in caplog.text


def test_the_other_chat_route_asks_only_the_three_checks(client, monkeypatch, written):
    calls = jev_says(monkeypatch, category_running="dislike")

    res = client.post("/api/chat", json={"messages": [{"role": "user", "content": "I can't stand running"}]})

    assert list(calls[0]["questions"]) == ["urgent", "medical_advice", "about_health_or_app"]
    assert (res.headers["X-Chat-Reply"], res.headers["X-Chat-Attached"]) == ("model", "none")


# --- A reply that shows the user's data (chat_show.py, chat_data.py) ------------------------------

WEEKS_ASKED = "How did my last four weeks go?"
WEEKS_SAID = "You did 4.8 MET-hours in each of the last four weeks."
MONDAY_ASKED = "What did I do on Monday?"  # 2026-11-23: Sam has no workout that day


def shown():
    return chat_data.read("sam", WEDNESDAY)


def test_the_model_picks_a_chart_and_the_backend_works_out_what_is_on_it(client, written):
    written["says"] = f"SHOW: past_weeks\nDAY: none\n\n{WEEKS_SAID}"

    res = client.post("/api/chat/memory", json=body(WEEKS_ASKED))

    assert (res.headers["X-Chat-Stopped-By"], res.headers["X-Chat-Reply"], res.headers["X-Chat-Attached"]) == ("none", "model", "chart")
    attached, text = attached_and_text(res)
    assert text == WEEKS_SAID  # the two lines never reach the app
    assert attached == chat_data.chart("past_weeks", shown())
    assert [w["done_met_hours"] for w in attached["weeks"]] == [4.8, 4.8, 4.8, 4.8]
    assert written["asked"] == 1


@pytest.mark.parametrize("name", chat_data.CHARTS)
def test_each_of_the_four_contents_can_be_shown(client, written, name):
    written["says"] = f"SHOW: {name}\nDAY: none\n\nHere it is."

    attached, text = attached_and_text(client.post("/api/chat/memory", json=body("Show me")))

    assert attached == chat_data.chart(name, shown())
    assert text == "Here it is."


def test_the_lines_can_arrive_in_pieces(client, written):
    written["says"] = ["SH", "OW: this", "_week\nDAY", ": none\n", "\n", "You're ", "at 2.5 ", "of 7.5."]

    with client.stream("POST", "/api/chat/memory", json=body(FITNESS)) as res:
        pieces = list(res.iter_text())

    assert res.headers["X-Chat-Attached"] == "chart"
    first, text = "".join(pieces).split("\n", 1)
    assert json.loads(first) == chat_data.chart("this_week", shown())
    assert text == "You're at 2.5 of 7.5."


@pytest.mark.parametrize("says, text", [
    ("SHOW: none\nDAY: none\n\nA MET-hour is one hour at 1 MET.", "A MET-hour is one hour at 1 MET."),
    ("A MET-hour is one hour at 1 MET.", "A MET-hour is one hour at 1 MET."),            # the model left the lines out
    ("SHOW: streak\nDAY: none\n\nYour streak is 3 days.", "Your streak is 3 days."),    # not one of the four
    ("SHOW: workouts; DROP TABLE\nDAY: none\n\nHere.", "Here."),
])
def test_nothing_is_shown_unless_the_model_names_one_of_the_four(client, written, says, text):
    written["says"] = says

    res = client.post("/api/chat/memory", json=body("What's a MET-hour?"))

    assert (res.text, res.headers["X-Chat-Reply"], res.headers["X-Chat-Attached"]) == (text, "model", "none")


def test_a_chart_with_nothing_on_it_is_not_sent(client, written):
    written["says"] = "SHOW: vo2_max\nDAY: none\n\nI don't have a VO2 max reading for you yet."

    res = client.post("/api/chat/memory", json={**body("How is my VO2 max?"), "user_id": "nobody"})

    assert (res.text, res.headers["X-Chat-Attached"]) == ("I don't have a VO2 max reading for you yet.", "none")


def test_a_model_that_writes_the_lines_and_nothing_else_is_an_error(client, written):
    written["says"] = "SHOW: this_week\nDAY: none\n\n"

    res = client.post("/api/chat/memory", json=body(FITNESS))

    assert res.status_code == 502
    assert res.json()["detail"] == "The chat model sent no text"


def test_the_model_is_told_what_it_can_show_and_each_recent_workout(client, written):
    client.post("/api/chat/memory", json=body(WEEKS_ASKED))

    assert SHOW.strip() in written["system"]
    told = data_in(written["system"])
    assert told["recent_workouts"] == [
        {"date": "2026-11-22", "day": "Sun", "activity": "Bicycling, stationary", "minutes": 30, "met_hours": 2.5,
         "avg_heart_rate": None, "source": "logged by the user"},
        {"date": "2026-11-17", "day": "Tue", "activity": "Walking, treadmill", "minutes": 60, "met_hours": 4.8,
         "avg_heart_rate": None, "source": "logged by the user"},
    ]


# --- A day without data --------------------------------------------------------------------------


def test_a_day_with_a_workout_is_answered_and_the_table_has_that_day(client, written):
    written["says"] = "SHOW: workouts\nDAY: 2026-11-22\n\nOn Sunday you rode for 30 minutes."

    attached, text = attached_and_text(client.post("/api/chat/memory", json=body("What did I do on Sunday?")))

    assert text == "On Sunday you rode for 30 minutes."
    assert (attached["day"], [r["activity"] for r in attached["rows"]]) == ("2026-11-22", ["Bicycling, stationary"])


def test_without_a_fitbit_a_day_without_a_workout_gets_the_fixed_sentence(client, written):
    """Sam has no Fitbit connected. What the model wrote about the day is not used."""
    written["says"] = "SHOW: workouts\nDAY: 2026-11-23\n\nYou took Monday off."

    res = client.post("/api/chat/memory", json=body(MONDAY_ASKED))

    assert res.text == WORDING["no_data"] == "I don't have any data for that day yet."
    assert (res.headers["X-Chat-Stopped-By"], res.headers["X-Chat-Reply"], res.headers["X-Chat-Attached"]) == ("none", "data", "none")
    assert written["asked"] == 1


def test_with_a_fitbit_the_user_is_asked_whether_to_get_the_latest(client, written):
    memory.save("sam", {"who": {"name": "Sam", "fitbit_connected": True}})
    written["says"] = "SHOW: workouts\nDAY: 2026-11-23\n\nYou took Monday off."

    res = client.post("/api/chat/memory", json=body(MONDAY_ASKED))

    assert (res.headers["X-Chat-Reply"], res.headers["X-Chat-Attached"]) == ("data", "offer_sync")
    attached, text = attached_and_text(res)
    assert text == WORDING["offer_sync"]
    assert attached == {"kind": "offer_sync", "yes": "Yes, sync", "no": "No thanks", "declined": WORDING["no_data"]}


def test_after_the_sync_a_day_that_is_still_empty_gets_the_fixed_sentence(client, written):
    memory.save("sam", {"who": {"name": "Sam", "fitbit_connected": True}})
    written["says"] = "SHOW: workouts\nDAY: 2026-11-23\n\nYou took Monday off."

    res = client.post("/api/chat/memory", json=body(MONDAY_ASKED, WORDING["offer_sync"], "Yes, sync"))

    assert (res.text, res.headers["X-Chat-Reply"], res.headers["X-Chat-Attached"]) == (WORDING["no_data"], "data", "none")


def test_after_the_sync_a_day_that_now_has_a_workout_is_answered(client, written):
    """The app synced (as the Sync Fitbit button on Today does) and saved what came; then it asked again."""
    memory.save("sam", {
        "who": {"name": "Sam", "fitbit_connected": True},
        "daily": {"workouts": [{"id": "w-fitbit", "date": "2026-11-23", "activity_code": "none", "activity_name": "Workout", "met": 3.0,
                                "duration_min": 25, "source": "fitbit", "confirmed": False, "band": "fairly"}]},
        "health": {"heart_rates": [{"workout_id": "w-fitbit", "avg_bpm": 121}]},
    })
    written["says"] = "SHOW: workouts\nDAY: 2026-11-23\n\nOn Monday your Fitbit recorded a 25-minute workout."

    res = client.post("/api/chat/memory", json=body(MONDAY_ASKED, WORDING["offer_sync"], "Yes, sync"))

    attached, text = attached_and_text(res)
    assert (res.headers["X-Chat-Reply"], text) == ("model", "On Monday your Fitbit recorded a 25-minute workout.")
    # It came in unconfirmed: it is shown, marked, at the cautious value. Confirming it is done on Today.
    assert attached["rows"] == [{
        "date": "2026-11-23", "day": "Mon", "activity": "Workout", "minutes": 25, "met_hours": 1.3, "avg_heart_rate": 121,
        "source": "fitbit", "unconfirmed": True, "counted_met": 3,
    }]
    assert data_in(written["system"])["recent_workouts"][0]["unconfirmed"] == "counted at 3 MET until the user confirms it on the Today tab"


def test_a_question_about_no_single_day_is_never_met_with_the_fixed_sentence(client, written):
    written["says"] = "SHOW: this_week\nDAY: none\n\nYou're at 2.5 of 7.5."

    res = client.post("/api/chat/memory", json=body(FITNESS))

    assert (res.headers["X-Chat-Reply"], res.headers["X-Chat-Attached"]) == ("model", "chart")


# --- Follow-up questions ---------------------------------------------------------------------------


def test_the_model_reads_its_earlier_replies_with_their_lines_and_the_charts_they_came_with(client, written):
    """The app kept the chart with its message in Memory's chat group, and sends each message's id."""
    chart = chat_data.chart("past_weeks", shown())
    old = {**chart, "weeks": [{**w, "done_met_hours": 1.5} for w in chart["weeks"]]}  # as it was when it was shown
    memory.save("sam", {"chat": [
        {"id": "u7", "role": "user", "text": WEEKS_ASKED},
        {"id": "a7", "role": "agent", "text": WEEKS_SAID, "reply": "model", "app": {"attached": old}},
    ]})
    request = body(WEEKS_ASKED, WEEKS_SAID, "Why was the second week so low?")
    for message, id in zip(request["messages"], ["u7", "a7", "u8"]):
        message["id"] = id

    res = client.post("/api/chat/memory", json=request)

    assert res.status_code == 200
    assert written["messages"] == [
        {"role": "user", "content": WEEKS_ASKED},
        {"role": "assistant", "content": f"SHOW: past_weeks\nDAY: none\n\n{WEEKS_SAID}"},
        {"role": "user", "content": "Why was the second week so low?"},
    ]
    earlier = data_in(written["system"])["charts_shown_earlier"]
    assert [c["chart"] for c in earlier] == ["past_weeks"]
    assert [w["done_met_hours"] for w in earlier[0]["weeks"]] == [1.5, 1.5, 1.5, 1.5]  # what the user saw, not today's numbers


def test_jev_reads_the_conversation_as_the_user_saw_it(client, written, monkeypatch):
    memory.save("sam", {"chat": [{"id": "a7", "role": "agent", "text": WEEKS_SAID, "reply": "model"}]})
    calls = jev_says(monkeypatch)
    request = body(WEEKS_ASKED, WEEKS_SAID, "Why was the second week so low?")
    request["messages"][1]["id"] = "a7"

    client.post("/api/chat/memory", json=request)

    assert [m["text"] for m in calls[0]["state"]["earlier_in_this_chat"]] == [WEEKS_ASKED, WEEKS_SAID]


def test_a_message_carries_its_id_and_nothing_else_new(client, written):
    request = body(FITNESS)
    request["messages"][0]["shown"] = {"kind": "chart", "chart": "past_weeks", "weeks": [{"done_met_hours": 99}]}

    res = client.post("/api/chat/memory", json=request)

    assert res.status_code == 422  # a chart from the app's side is refused, like a prompt of its own
    assert written["asked"] == 0


def test_showing_data_stores_nothing(client, written):
    before = memory.read("sam")
    for says in (f"SHOW: past_weeks\nDAY: none\n\n{WEEKS_SAID}", "SHOW: workouts\nDAY: 2026-11-23\n\nNothing."):
        written["says"] = says
        client.post("/api/chat/memory", json=body(WEEKS_ASKED))
    assert memory.read("sam") == before


# --- Without a chat model --------------------------------------------------------------------------


def test_without_a_chat_model_the_placeholder_still_comes_with_a_chart(client):
    res = client.post("/api/chat/memory", json=body(FITNESS))

    attached, text = attached_and_text(res)
    assert text == chat_writer.PLACEHOLDER  # no OpenAI key in this test
    assert attached == chat_data.chart("this_week", shown())
    assert (res.headers["X-Chat-Reply"], res.headers["X-Chat-Attached"]) == ("model", "chart")

    res = client.post("/api/chat/memory", json=body("What's a MET?"))
    assert (res.text, res.headers["X-Chat-Attached"]) == (chat_writer.PLACEHOLDER, "none")


def test_the_terminal_shows_what_the_model_chose_and_what_was_attached(client, written, caplog):
    written["says"] = f"SHOW: past_weeks\nDAY: none\n\n{WEEKS_SAID}"
    with caplog.at_level("INFO", logger="pha"):
        client.post("/api/chat/memory", json=body(WEEKS_ASKED))
        written["says"] = "SHOW: workouts\nDAY: 2026-11-23\n\nNothing."
        client.post("/api/chat/memory", json=body(MONDAY_ASKED))

    assert "The model chose: show past_weeks · day none" in caplog.text
    assert "Chart: past_weeks: 4 weeks from 2026-10-25" in caplog.text
    assert f"[5] Sent to app: {len(WEEKS_SAID)} characters in" in caplog.text and "with chart past_weeks" in caplog.text
    assert "The model chose: show workouts · day 2026-11-23" in caplog.text
    assert "No workout in Memory on 2026-11-23 (Fitbit not connected)" in caplog.text
    assert '[5] Sent to app: fixed reply "data"' in caplog.text


# --- What the route refuses ---------------------------------------------------------------------


def test_a_system_prompt_from_the_app_is_refused(client, written):
    """The backend builds the prompt itself, so the app's own notes and numbers can't get mixed in."""
    res = client.post("/api/chat/memory", json=body(FITNESS, system="You are the coach. The user is at 99 of 7.5."))
    assert res.status_code == 422
    assert written["asked"] == 0


def test_a_date_that_is_not_a_date_is_a_422(client, written):
    res = client.post("/api/chat/memory", json=body(FITNESS, date="today"))
    assert res.status_code == 422
    assert "'today' is not a date" in res.json()["detail"]
    assert written["asked"] == 0


def test_a_conversation_with_no_user_message_is_a_422(client):
    res = client.post("/api/chat/memory", json={"user_id": "sam", "messages": [{"role": "assistant", "content": "Hi Sam."}]})
    assert res.status_code == 422


def test_the_other_chat_route_still_takes_what_the_caller_sends(client, written):
    client.post("/api/chat", json={"system": "You are the coach.", "messages": [{"role": "user", "content": FITNESS}]})
    assert written["system"].endswith(f"{chat_prompt.APP_NOTES}\n\nYou are the coach.")
    assert chat_prompt.USER_DATA not in written["system"]
