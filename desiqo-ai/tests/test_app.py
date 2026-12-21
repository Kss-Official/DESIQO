import json
import pathlib
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from google.genai import errors

from app.ai import client, privacy, queue
from app.config import settings
from app.main import app

SAMPLES = pathlib.Path(__file__).parent.parent / "samples"


def load(name):
    return json.loads((SAMPLES / f"{name}.json").read_text(encoding="utf-8"))


@pytest.fixture(autouse=True)
def isolate(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "db_path", str(tmp_path / "t.db"))
    monkeypatch.setattr(client.time, "sleep", lambda s: None)


def fake(monkeypatch, behaviour):
    calls = []

    def generate_content(**kw):
        calls.append(kw["model"])
        return behaviour()

    monkeypatch.setattr(client, "_client",
                        SimpleNamespace(models=SimpleNamespace(generate_content=generate_content)))
    return calls


def response(data):
    usage = SimpleNamespace(prompt_token_count=10, candidates_token_count=5, total_token_count=15)
    return SimpleNamespace(text=json.dumps(data), usage_metadata=usage)


def quota():
    raise errors.APIError(429, {"error": {"status": "RESOURCE_EXHAUSTED", "message": "x"}})


RESEARCH = {"status": "OK", "event_type": "NATIONAL_DAY", "summary": "s",
            "date_found_in_sources": "2027-01-26", "date_source_id": "S1", "region": "x",
            "time_zone": "x", "facts": [{"id": "F1", "text": "t", "source_id": "S1"}],
            "content_required": True, "content_required_reason": "r", "warnings": []}


def test_success_logs_usage(monkeypatch):
    fake(monkeypatch, lambda: response(RESEARCH))
    c = TestClient(app)
    r = c.post("/agents/research", json=load("research_1_republic_day"))
    assert r.status_code == 200 and r.json()["status"] == "OK"
    assert r.json()["region"] == "India"
    assert c.get("/usage").json()[0]["total_tokens"] == 15


def test_date_conflict_is_flagged(monkeypatch):
    fake(monkeypatch, lambda: response({**RESEARCH, "date_found_in_sources": "2027-01-27"}))
    r = TestClient(app).post("/agents/research", json=load("research_1_republic_day"))
    assert r.json()["status"] == "NEEDS_REVIEW"


def test_quota_queues_without_switching_model_then_stops(monkeypatch):
    calls = fake(monkeypatch, quota)
    c = TestClient(app)
    r = c.post("/agents/research", json=load("research_1_republic_day"))
    assert r.status_code == 202
    assert calls == [settings.gemini_model] * settings.inline_attempts
    for i in range(1, settings.max_queue_attempts + 1):
        queue.process_due(now=10**10 + i * 10**6)
    assert c.get(f"/jobs/{r.json()['job_id']}").json()["status"] == "FAILED"


def test_queued_job_completes_when_quota_returns(monkeypatch):
    fake(monkeypatch, quota)
    c = TestClient(app)
    job = c.post("/agents/research", json=load("research_1_republic_day")).json()["job_id"]
    fake(monkeypatch, lambda: response(RESEARCH))
    queue.process_due(now=10**10)
    assert c.get(f"/jobs/{job}").json()["status"] == "DONE"


def test_sensitive_input_is_never_sent(monkeypatch):
    calls = fake(monkeypatch, lambda: response(RESEARCH))
    body = load("research_1_republic_day")
    body["sources"][0]["text"] = "write to someone@example.com"
    assert TestClient(app).post("/agents/research", json=body).status_code == 422
    assert calls == []
    assert privacy.find_sensitive("call 9876543210")


def test_prohibited_wording_is_flagged(monkeypatch):
    fake(monkeypatch, lambda: response({
        "status": "OK", "poster_headline": "Big discount", "poster_subtext": "x",
        "variants": [], "used_fact_ids": ["F9"], "warnings": []}))
    out = TestClient(app).post("/agents/content", json=load("content_1_republic_day")).json()
    assert out["status"] == "NEEDS_REVIEW"
    assert any("discount" in w for w in out["warnings"])


def test_all_samples_match_schemas():
    from app.agents.service import AGENTS
    for p in SAMPLES.glob("*.json"):
        data = load(p.stem)
        AGENTS[p.name.split("_")[0]][0].model_validate(data)
        assert privacy.find_sensitive(json.dumps(data)) == [], p.name
