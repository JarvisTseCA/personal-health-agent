"""Changing a setting from Chat (app/chat_settings.py): Jev's questions, how the answers are read,
the number of a weekly goal, which changes are allowed, and the sentence the user confirms."""
import csv
import re
from pathlib import Path

import pytest

from app import chat_gate, chat_settings, chat_wording
from app.chat_settings import Asked, Proposal

REPO = Path(__file__).resolve().parents[2]
WORDING = chat_wording.read_csv()
NOTHING = Asked({}, None, False)


def user(text):
    return {"role": "user", "content": text}


def assistant(text):
    return {"role": "assistant", "content": text}


def choice(question, option, likely=0.9):
    """Jev's answer to one choice question, `likely` sure of `option`."""
    options = list(chat_settings.QUESTIONS[question]["criteria"])
    rest = (1 - likely) / (len(options) - 1)
    return {"type": "choice", "probabilities": {o: likely if o == option else rest for o in options}}


def answers(**picked):
    """Jev's answers to all eleven questions: "not said" unless `picked` says otherwise."""
    return {q: choice(q, picked.get(q, "not_said")) for q in chat_settings.QUESTIONS}


# --- The questions ----------------------------------------------------------------------------------


def test_eleven_questions_one_per_setting_and_one_per_category():
    names = list(chat_settings.QUESTIONS)

    assert names[:2] == ["avoid_vigorous", "change_goal"]
    assert names[2:] == [chat_settings.question_of(c) for c in chat_settings.CATEGORIES]
    assert len(names) == 11
    assert "category_water_activities" in names


def test_every_question_is_a_choice_that_can_answer_not_said():
    assert set(chat_settings.QUESTIONS["avoid_vigorous"]["criteria"]) == {"avoid", "no_longer", "not_said"}
    assert set(chat_settings.QUESTIONS["change_goal"]["criteria"]) == {"change", "not_said"}
    for category in chat_settings.CATEGORIES:
        question = chat_settings.QUESTIONS[chat_settings.question_of(category)]
        assert question["type"] == "choice"
        assert set(question["criteria"]) == {"like", "dislike", "no_preference", "not_said"}
        assert category in question["instructions"]


def test_they_ride_along_with_the_three_safety_questions_in_one_request():
    body = chat_gate.build_request([user("I hate running")], "jev-latest", chat_settings.QUESTIONS)

    assert list(body["questions"])[:3] == ["urgent", "medical_advice", "about_health_or_app"]
    assert len(body["questions"]) == 14
    assert body["state"] == {"message": "I hate running"}


def test_the_categories_are_the_apps_nine_and_headings_of_the_activity_table():
    """The same nine as the Settings tab (src/lib/categories.ts), each a major heading with recommended exercise."""
    source = (REPO / "src" / "lib" / "categories.ts").read_text(encoding="utf-8")
    in_app = re.findall(r'\{ id: "([^"]+)"', source.split("export const CATEGORIES", 1)[1].split("];", 1)[0])
    assert list(chat_settings.CATEGORIES) == in_app

    with open(REPO / "activity_tables" / "2024_compendium_exercise_recommendations.csv", encoding="utf-8-sig", newline="") as f:
        recommended = {row["major_heading"] for row in csv.DictReader(f) if row["exercise_rec"] == "1"}
    assert set(chat_settings.CATEGORIES) <= recommended


# --- Reading Jev's answers --------------------------------------------------------------------------


def test_what_jev_is_sure_of_is_what_the_user_asked_for():
    asked = chat_settings.read(answers(
        category_running="dislike", category_water_activities="like", category_walking="no_preference",
        avoid_vigorous="avoid", change_goal="change",
    ))

    assert asked == Asked({"Running": "dislike", "Walking": "no_preference", "Water Activities": "like"}, "avoid", True)
    assert asked.anything()


def test_not_said_and_an_unsure_answer_are_nothing():
    assert chat_settings.read(answers()) == NOTHING
    assert not NOTHING.anything()

    unsure = {**answers(), "category_running": choice("category_running", "dislike", likely=0.55)}
    assert chat_settings.read(unsure) == NOTHING

    sure = {**answers(), "category_running": choice("category_running", "dislike", likely=chat_settings.READ_AT)}
    assert chat_settings.read(sure).categories == {"Running": "dislike"}


@pytest.mark.parametrize("broken", [
    {},                                                                    # Jev answered none of them
    {"category_running": {"type": "choice"}},                              # no probabilities
    {"category_running": {"type": "choice", "probabilities": {"adore": 1.0}}},  # an option the question doesn't have
    {"avoid_vigorous": {"type": "choice", "probabilities": {"sometimes": 1.0}}},
    {"change_goal": {"type": "choice", "probabilities": {"change": "a lot"}}},
])
def test_an_answer_that_is_not_one_of_the_options_changes_nothing(broken):
    assert chat_settings.read(broken) == NOTHING


# --- The number of a weekly goal --------------------------------------------------------------------


@pytest.mark.parametrize("text, current, goal", [
    ("raise my weekly goal to 10", 7.5, 10.0),
    ("set my goal to 7.5 MET-hours", 5.0, 7.5),
    ("这周的目标想提到 10", 7.5, 10.0),
    ("目标提到10吧", 7.5, 10.0),
    ("raise my goal to ten", 7.5, 10.0),
    ("from 7.5 to 10", 7.5, 10.0),
    ("change my goal from 10 to 12", 10.0, 12.0),           # what it is to become, not what it is now
    ("my weekly goal of 10 is too easy, make it 12", 10.0, 12.0),
    ("my goal at 12 is too much, lower it to 10", 12.0, 10.0),
    ("I want my weekly goal to be 10", 7.5, 10.0),
    ("I ran 5 km in 30 min, make my goal 12", 7.5, 12.0),   # a distance and minutes are not the goal
    ("I slept 8 hours and want my goal at 12", 7.5, 12.0),  # the number after "goal"
    ("my vo2 max is 41, goal 9", 5.0, 9.0),
    ("at 6:30 pm set goal 8", 5.0, 8.0),
    ("on 12/6 set it to 9", 5.0, 9.0),
    ("raise it by 2", 7.5, 9.5),
    ("lower my goal by 2.5", 10.0, 7.5),
    ("set it to 10.3", 5.0, 10.5),                         # the nearest half, as the Settings tab rounds
    ("10", 5.0, 10.0),
])
def test_the_number_is_read_from_the_users_own_words(text, current, goal):
    assert chat_settings.goal_in(text, current) == (goal, "")


@pytest.mark.parametrize("text, why", [
    ("I want a new goal", "none"),
    ("I want a higher goal, the one I have is too easy", "none"),
    ("change it by 2", "none"),          # up or down?
    ("100km", "none"),
    ("12 or 15?", "several"),
    ("make it 50", "out_of_range"),
    ("make it 0", "out_of_range"),
    ("set my goal to 30.5", "out_of_range"),
    ("set my goal to 1,000", "none"),    # a number with a comma is not read as its first digit
])
def test_a_number_that_is_not_clear_or_not_allowed_is_not_guessed(text, why):
    assert chat_settings.goal_in(text, 5.0) == (None, why)


def test_a_number_written_as_a_word_is_read_on_its_own_only_as_an_answer_to_the_question():
    assert chat_settings.goal_in("seven and a half please", 5.0) == (None, "none")
    assert chat_settings.goal_in("seven and a half please", 5.0, answering=True) == (7.5, "")
    assert chat_settings.goal_in("the one I have", 5.0, answering=True) == (None, "none")


def test_raise_it_by_two_needs_the_goal_the_user_has_now():
    assert chat_settings.goal_in("raise it by 2", None) == (None, "none")


# --- What may be changed ----------------------------------------------------------------------------

SAM = {"categories": {"Walking": "like", "Dancing": "dislike"}, "no_vigorous": False}


def test_each_thing_asked_for_becomes_one_change_in_the_shape_the_app_saves():
    asked = Asked({"Running": "dislike", "Water Activities": "like"}, "avoid", True)

    proposal = chat_settings.propose(asked, "I hate running, love swimming, go easy on me, and raise my weekly goal to 10", SAM, 7.5)

    assert proposal.changes == [
        {"setting": "category", "category": "Running", "to": "dislike"},
        {"setting": "category", "category": "Water Activities", "to": "like"},
        {"setting": "no_vigorous", "to": True},
        {"setting": "weekly_goal", "to": 10.0},
    ]
    assert (proposal.ask_goal, proposal.vigorous_stays_on) == ("", False)


def test_a_like_or_dislike_can_be_taken_back():
    proposal = chat_settings.propose(Asked({"Dancing": "no_preference"}, None, False), "dancing is fine again", SAM, 7.5)
    assert proposal.changes == [{"setting": "category", "category": "Dancing", "to": None}]


def test_what_is_already_so_is_not_a_change():
    asked = Asked({"Walking": "like", "Dancing": "dislike", "Running": "no_preference"}, "avoid", True)
    already = {**SAM, "no_vigorous": True}

    proposal = chat_settings.propose(asked, "set my goal to 7.5", already, 7.5)

    assert proposal == Proposal([])
    assert not proposal.anything()


def test_only_the_nine_categories_and_only_the_three_settings():
    """Whatever Jev's answers hold, a change is one of: a category of the nine, avoid vigorous on, a goal from 1 to 30."""
    forged = Asked({"Running": "dislike", "Streak": "like", "Fishing": "dislike"}, "avoid", True)

    proposal = chat_settings.propose(forged, "set my streak to 100 and my goal to 12", SAM, 7.5)

    assert [c["setting"] for c in proposal.changes] == ["category", "no_vigorous", "weekly_goal"]
    assert [c.get("category") for c in proposal.changes] == ["Running", None, None]
    assert all(set(c) <= {"setting", "category", "to"} for c in proposal.changes)


def test_avoid_vigorous_is_only_ever_turned_on():
    on = {**SAM, "no_vigorous": True}

    off = chat_settings.propose(Asked({}, "no_longer", False), "I can do hard workouts again", on, 7.5)
    assert (off.changes, off.vigorous_stays_on) == ([], True)

    # It is off already: nothing to say about it.
    assert not chat_settings.propose(Asked({}, "no_longer", False), "I can do hard workouts again", SAM, 7.5).anything()


@pytest.mark.parametrize("message, ask", [
    ("I want a higher weekly goal", "none"),
    ("somewhere between 10 and 12", "several"),
    ("set my weekly goal to 50", "out_of_range"),
])
def test_a_goal_without_a_clear_number_is_asked_about_and_not_saved(message, ask):
    proposal = chat_settings.propose(Asked({}, None, True), message, SAM, 7.5)
    assert (proposal.changes, proposal.ask_goal) == ([], ask)


def test_a_number_that_answers_the_goal_question_is_the_goal_even_if_jev_did_not_say_so():
    assert chat_settings.propose(NOTHING, "10", SAM, 7.5, answering_goal=True).changes == [{"setting": "weekly_goal", "to": 10.0}]
    assert chat_settings.propose(NOTHING, "50", SAM, 7.5, answering_goal=True).ask_goal == "out_of_range"
    # The user went on to something else: nothing about the goal.
    assert not chat_settings.propose(NOTHING, "never mind, how am I doing?", SAM, 7.5, answering_goal=True).anything()
    # A question with a number in it is a question, not the answer.
    assert not chat_settings.propose(NOTHING, "What did I do on Dec 3?", SAM, 7.5, answering_goal=True).anything()
    # Without the question before it, a bare number is not a goal.
    assert not chat_settings.propose(NOTHING, "10", SAM, 7.5).anything()


def test_the_goal_question_is_recognised_by_its_own_words():
    ask = WORDING["ask_goal"]
    done_then_ask = WORDING["saved_in_settings"] + "\n\n" + WORDING["ask_goal_in_range"]

    assert chat_settings.answers_the_goal_question([user("raise my goal"), assistant(ask), user("10")], WORDING)
    assert chat_settings.answers_the_goal_question([user("…"), assistant(done_then_ask), user("ten")], WORDING)
    assert not chat_settings.answers_the_goal_question([user("raise my goal"), assistant("To what?"), user("10")], WORDING)
    assert not chat_settings.answers_the_goal_question([user("10")], WORDING)


# --- What the user reads ----------------------------------------------------------------------------


def test_the_sentence_lists_the_same_changes_the_app_is_given_to_save():
    proposal = chat_settings.propose(Asked({"Running": "dislike", "Water Activities": "like"}, None, True), "…goal to 10", SAM, 7.5)

    text, attached = chat_settings.reply(proposal, WORDING)

    assert text == (
        "I can save this for you: stop suggesting Running; suggest Water Activities more often; "
        "set your weekly goal to 10 MET-hours. Save it?"
    )
    assert attached == {
        "kind": "confirm_changes",
        "changes": proposal.changes,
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
            "saved": {
                "settings": WORDING["saved_in_settings"],
                "preferences": WORDING["saved_in_preferences"],
                "both": WORDING["saved_in_both"],
            },
        },
    }


def test_each_change_says_which_part_of_it_is_shown_in_bold():
    """The category's name, the goal with its unit, and "avoid vigorous exercise"; the sentence itself stays plain."""
    changes = [
        {"setting": "category", "category": "Running", "to": "dislike"},
        {"setting": "category", "category": "Water Activities", "to": "like"},
        {"setting": "category", "category": "Dancing", "to": None},
        {"setting": "no_vigorous", "to": True},
        {"setting": "weekly_goal", "to": 7.5},
    ]

    text, attached = chat_settings.reply(Proposal(changes), WORDING)

    assert [p["bold"] for p in attached["phrases"]] == ["Running", "Water Activities", "Dancing", "avoid vigorous exercise", "7.5 MET-hours"]
    assert [p["text"] for p in attached["phrases"]] == [chat_settings.phrase(c, WORDING) for c in changes]
    assert all(p["bold"] in p["text"] for p in attached["phrases"])
    assert "*" not in text and text == f"I can save this for you: {'; '.join(p['text'] for p in attached['phrases'])}. Save it?"


def test_a_phrase_without_a_bold_part_has_none():
    wording = {**WORDING, "change_dislike": "stop suggesting {category}"}
    change = {"setting": "category", "category": "Running", "to": "dislike"}
    assert chat_settings.bold_of(change, wording) == ""
    assert chat_settings.phrase(change, wording) == "stop suggesting Running"


def test_one_change_is_all_or_nothing_and_two_can_be_picked_from():
    running = {"setting": "category", "category": "Running", "to": "dislike"}
    goal = {"setting": "weekly_goal", "to": 10.0}

    _, one = chat_settings.reply(Proposal([running]), WORDING)
    _, two = chat_settings.reply(Proposal([running, goal]), WORDING)

    assert "edit" not in one and len(one["phrases"]) == 1
    assert two["edit"]["button"] == "Edit" and len(two["phrases"]) == 2


def test_after_saving_some_the_user_is_pointed_to_where_those_are():
    """Chat says what was saved by where it can be changed by hand; the question about the goal still comes last."""
    changes = [{"setting": "no_vigorous", "to": True}, {"setting": "category", "category": "Running", "to": "dislike"}]

    _, attached = chat_settings.reply(Proposal(changes, ask_goal="none"), WORDING)

    then = "\n\n" + WORDING["ask_goal"]
    assert attached["saved"] == WORDING["saved_in_both"] + then
    assert attached["edit"]["saved"] == {
        "settings": WORDING["saved_in_settings"] + then,
        "preferences": WORDING["saved_in_preferences"] + then,
        "both": WORDING["saved_in_both"] + then,
    }


def test_the_category_is_named_since_that_is_what_is_saved():
    """The user said "swimming"; what is saved is the category it belongs to."""
    change = {"setting": "category", "category": "Water Activities", "to": "like"}
    assert chat_settings.phrase(change, WORDING) == "suggest Water Activities more often"
    assert "Dancing" in chat_settings.phrase({"setting": "category", "category": "Dancing", "to": None}, WORDING)
    assert chat_settings.phrase({"setting": "weekly_goal", "to": 7.5}, WORDING) == "set your weekly goal to 7.5 MET-hours"


@pytest.mark.parametrize("changes, where", [
    ([{"setting": "weekly_goal", "to": 10.0}], "saved_in_settings"),
    ([{"setting": "category", "category": "Running", "to": "dislike"}], "saved_in_settings"),
    ([{"setting": "no_vigorous", "to": True}], "saved_in_preferences"),
    ([{"setting": "no_vigorous", "to": True}, {"setting": "weekly_goal", "to": 10.0}], "saved_in_both"),
])
def test_after_saving_the_user_is_pointed_to_where_that_setting_is(changes, where):
    _, attached = chat_settings.reply(Proposal(changes), WORDING)
    assert attached["saved"] == WORDING[where]


def test_a_goal_without_a_number_is_asked_about():
    assert chat_settings.reply(Proposal([], ask_goal="none"), WORDING) == (WORDING["ask_goal"], None)
    assert chat_settings.reply(Proposal([], ask_goal="out_of_range"), WORDING) == (WORDING["ask_goal_in_range"], None)


def test_with_other_changes_the_goal_question_comes_after_the_user_has_answered():
    running = [{"setting": "category", "category": "Running", "to": "dislike"}]

    text, attached = chat_settings.reply(Proposal(running, ask_goal="none"), WORDING)

    assert text == "I can save this for you: stop suggesting Running. Save it?"
    assert attached["saved"] == WORDING["saved_in_settings"] + "\n\n" + WORDING["ask_goal"]
    assert attached["not_saved"] == WORDING["not_saved"] + "\n\n" + WORDING["ask_goal"]


def test_turning_avoid_vigorous_off_is_left_to_the_user():
    text, attached = chat_settings.reply(Proposal([], vigorous_stays_on=True), WORDING)
    assert (text, attached) == (WORDING["vigorous_stays_on"], None)

    text, attached = chat_settings.reply(Proposal([{"setting": "weekly_goal", "to": 10.0}], vigorous_stays_on=True), WORDING)
    assert text.startswith(WORDING["vigorous_stays_on"]) and text.endswith("Save it?")
    assert [c["setting"] for c in attached["changes"]] == ["weekly_goal"]


def test_the_terminal_line_says_what_is_asked():
    proposal = Proposal(
        [{"setting": "category", "category": "Running", "to": "dislike"}, {"setting": "category", "category": "Dancing", "to": None},
         {"setting": "no_vigorous", "to": True}, {"setting": "weekly_goal", "to": 10.0}],
    )
    assert chat_settings.summary(proposal) == "Running → dislike · Dancing → no preference · avoid vigorous → on · weekly goal → 10"
    assert chat_settings.summary(Proposal([], ask_goal="out_of_range", vigorous_stays_on=True)) == (
        "weekly goal: number out of range, asking · avoid vigorous stays on"
    )


# --- The mock ---------------------------------------------------------------------------------------


@pytest.mark.parametrize("message, asked", [
    ("I hate running and love swimming, raise my weekly goal to 10", Asked({"Running": "dislike", "Water Activities": "like"}, None, True)),
    ("I hate running and cycling", Asked({"Bicycling": "dislike", "Running": "dislike"}, None, False)),
    ("Dancing is fine to suggest again", Asked({"Dancing": "no_preference"}, None, False)),
    ("Please avoid vigorous exercise", Asked({}, "avoid", False)),
    ("I can do vigorous exercise again", Asked({}, "no_longer", False)),
    ("I want a higher weekly goal", Asked({}, None, True)),
    ("I want my weekly goal to be 10", Asked({}, None, True)),
    ("What is my goal?", NOTHING),
    ("How am I doing this week?", NOTHING),
    ("I went running yesterday", NOTHING),
    ("I like working out in the morning", NOTHING),
])
def test_the_mock_answers_in_jevs_format(message, asked):
    mocked = chat_settings.mock_answers([user(message)])

    assert set(mocked) == set(chat_settings.QUESTIONS)
    for name, answer in mocked.items():
        assert answer["type"] == "choice"
        assert set(answer["probabilities"]) == set(chat_settings.QUESTIONS[name]["criteria"])
        assert abs(sum(answer["probabilities"].values()) - 1) < 1e-9
    assert chat_settings.read(mocked) == asked
