"""The sentences of the Chat tab that code puts together: the wording in a CSV (app/chat_wording.py)."""
import pytest

from app import chat_wording
from app.chat_wording import WordingFileError


def lines_of(**changed):
    """A whole wording file as lines, each sentence a short stand-in with the marks it needs; `changed` replaces some."""
    texts = {name: " ".join(["x", *("{" + mark + "}" for mark in marks)]) for name, marks in chat_wording.NAMES.items()}
    texts.update(changed)
    return [f'{name},"{text}"' for name, text in texts.items() if text is not None]


def write_csv(tmp_path, lines, header="name,text", newline="\n", encoding="utf-8"):
    path = tmp_path / "chat_wording.csv"
    path.write_bytes((newline.join([header, *lines]) + newline).encode(encoding))
    return path


def test_the_file_gives_the_text_of_each_sentence(tmp_path):
    wording = chat_wording.read_csv(write_csv(tmp_path, lines_of(confirm="I can save this: {changes}. Save it?")))

    assert set(wording) == set(chat_wording.NAMES)
    assert wording["confirm"] == "I can save this: {changes}. Save it?"


def test_the_file_in_the_repo_has_every_sentence():
    """Whatever the wording is today, each sentence the code asks for has a text, with its marks."""
    wording = chat_wording.read_csv()

    assert chat_wording.CSV_PATH.name == "chat_wording.csv"
    assert set(wording) == set(chat_wording.NAMES)
    assert "{changes}" in wording["confirm"] and "{goal}" in wording["change_weekly_goal"]
    for name in ("change_like", "change_dislike", "change_no_preference"):
        assert "{category}" in wording[name]


def test_a_csv_saved_from_excel_loads(tmp_path):
    path = write_csv(tmp_path, [*lines_of(), ","], newline="\r\n", encoding="utf-8-sig")
    assert set(chat_wording.read_csv(path)) == set(chat_wording.NAMES)


@pytest.mark.parametrize("lines, problem", [
    (lines_of() + ["greeting,Hello."], "name is 'greeting', expected one of: confirm, "),
    (lines_of() + ["not_saved,Again."], "'not_saved' is already in the file"),
    (lines_of(not_saved=None) + ["not_saved,"], "the text of 'not_saved' is empty"),
    (lines_of(confirm="Save it?"), "the text of 'confirm' should have {changes}"),
    (lines_of(not_saved="Nothing changed, {name}."), "the text of 'not_saved' should have no marks"),
    (lines_of(ask_goal=None), "chat_wording.csv: no text for: ask_goal"),
])
def test_a_file_that_cannot_be_used_says_why(tmp_path, lines, problem):
    with pytest.raises(WordingFileError) as e:
        chat_wording.read_csv(write_csv(tmp_path, lines))
    assert problem in str(e.value)


def test_a_file_without_its_columns_or_a_missing_file_is_an_error(tmp_path):
    with pytest.raises(WordingFileError, match="missing column"):
        chat_wording.read_csv(write_csv(tmp_path, lines_of(), header="sentence,words"))
    with pytest.raises(WordingFileError, match="Chat wording not found"):
        chat_wording.read_csv(tmp_path / "nowhere.csv")
