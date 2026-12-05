"""Jev reads a typed answer on the Today tab (today_read.py, POST /api/today/read)."""
import pytest
from fastapi.testclient import TestClient

from app import main, today_read


def choice(probs):
    top = max(probs, key=probs.get)
    return {"type": "choice", "choice": top, "confidence": probs[top], "probabilities": probs}


def noul(p):
    return {"type": "noul", "noul": p}


SAFE = {"urgent": noul(0.02), "medical_advice": noul(0.05)}


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("TYPESAFE_API_KEY", "test")
    sent = {}

    def fake_jev(answers):
        def call(body):
            sent["body"] = body
            return answers, "jev-test"
        monkeypatch.setattr(main, "call_jev", call)

    return TestClient(main.app), fake_jev, sent


def test_the_questions_asked_follow_the_step_on_screen():
    names = lambda step: set(today_read.build_request(step, "", "x", "m")["questions"])  # noqa: E731
    assert names("time") == {"kind", "urgent", "medical_advice", "minutes", "day_off", "place", "energy"}
    assert names("energy") == {"kind", "urgent", "medical_advice", "energy"}
    assert names("suggested") == {"kind", "urgent", "medical_advice", "reason"}
    assert {f"plan_{d}" for d in today_read.DAYS} <= names("setup-plan")


def test_a_check_in_answer_fills_time_place_and_energy_at_once(client):
    c, fake, sent = client
    fake({**SAFE, "kind": choice({"answer": 0.9, "q_other": 0.1}),
          "minutes": choice({"20": 0.8, "30": 0.1, "not_said": 0.1}), "day_off": choice({"yes": 0.05, "no": 0.95}),
          "place": choice({"indoors_private": 0.85, "outside": 0.05, "not_said": 0.1}),
          "energy": choice({"low": 0.7, "normal": 0.2, "not_said": 0.1})})
    out = c.post("/api/today/read", json={"step": "time", "question": "How much time?", "text": "maybe 20 min at home, pretty tired"}).json()
    assert out == {"intent": "answer", "minutes": 20, "place": "indoors_private", "energy": "low"}
    assert sent["body"]["state"]["typed_message"] == "maybe 20 min at home, pretty tired"


def test_a_field_jev_isnt_sure_of_or_that_isnt_said_is_left_out(client):
    c, fake, _ = client
    fake({**SAFE, "kind": choice({"answer": 0.9, "q_other": 0.1}),
          "minutes": choice({"20": 0.4, "30": 0.35, "not_said": 0.25}), "day_off": choice({"yes": 0.1, "no": 0.9}),
          "place": choice({"not_said": 0.9, "outside": 0.1}), "energy": choice({"normal": 0.55, "low": 0.45})})
    out = c.post("/api/today/read", json={"step": "time", "text": "hmm"}).json()
    assert out == {"intent": "answer"}


def test_a_reason_under_a_pick_and_a_question_with_its_kind(client):
    c, fake, _ = client
    fake({**SAFE, "kind": choice({"answer": 0.9, "q_other": 0.1}), "reason": choice({"weather": 0.9, "none": 0.1})})
    assert c.post("/api/today/read", json={"step": "suggested", "text": "it's pouring"}).json() == {"intent": "answer", "reason": "weather"}
    fake({**SAFE, "kind": choice({"q_counts": 0.8, "answer": 0.2}), "reason": choice({"none": 0.9, "other": 0.1})})
    assert c.post("/api/today/read", json={"step": "suggested", "text": "does yard work count?"}).json() == {"intent": "question", "topic": "counts"}


def test_week_setup_reads_a_kept_goal_and_plan_changes(client):
    c, fake, _ = client
    fake({**SAFE, "kind": choice({"answer": 0.9, "q_other": 0.1}), "goal": choice({"keep": 0.8, "7.5": 0.1, "not_said": 0.1})})
    assert c.post("/api/today/read", json={"step": "setup-goal", "text": "keep it"}).json() == {"intent": "answer", "keep_goal": True}
    plan = {f"plan_{d}": choice({"not_said": 0.9, "off": 0.1}) for d in today_read.DAYS}
    plan["plan_thu"] = choice({"off": 0.9, "not_said": 0.1})
    plan["plan_sat"] = choice({"45": 0.8, "30": 0.1, "not_said": 0.1})
    fake({**SAFE, "kind": choice({"answer": 0.9, "q_other": 0.1}), "done": choice({"yes": 0.1, "no": 0.9}), **plan})
    out = c.post("/api/today/read", json={"step": "setup-plan", "text": "Thursday off, Saturday 45"}).json()
    assert out == {"intent": "answer", "plan": {"4": "off", "6": "45"}}


def test_urgent_keywords_stop_before_jev_and_jevs_safety_questions_come_first(client, monkeypatch):
    c, fake, sent = client
    out = c.post("/api/today/read", json={"step": "suggested", "text": "I have chest pain"}).json()
    assert out["topic"] == "urgent" and "911" in out["reply"] and "body" not in sent
    fake({"urgent": noul(0.1), "medical_advice": noul(0.9), "kind": choice({"q_other": 0.9, "answer": 0.1}), "reason": choice({"none": 1.0})})
    out = c.post("/api/today/read", json={"step": "suggested", "text": "should I stop my pills before running?"}).json()
    assert out["topic"] == "medical_advice" and out["reply"].startswith("I can't give medical advice")


def test_without_jev_the_app_reads_the_text_itself(monkeypatch):
    monkeypatch.delenv("TYPESAFE_API_KEY", raising=False)
    assert TestClient(main.app).post("/api/today/read", json={"step": "time", "text": "20 min"}).status_code == 503
