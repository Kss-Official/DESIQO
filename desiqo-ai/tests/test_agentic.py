"""Tests for the Hybrid Agentic Orchestrator, crypto, scheduler, stop-all-posts, and analytics."""
import json
from pathlib import Path

from PIL import Image
import pytest

from app.ai import client
from app.ai.crypto import decrypt_token, encrypt_token
from app.ai.store import db, is_stop_all_posts, set_stop_all_posts
from app.analytics.agent import compute_analytics_report, record_metric
from app.config import settings
from app.main import (
    SocialAccountRequest,
    StopAllRequest,
    get_stop_controls,
    save_social_account,
    update_stop_controls,
)
from app.orchestrator.agentic import approve_campaign, reject_campaign, run_agentic_campaign
from app.publishing.scheduler import process_due_posts, schedule_campaign_posts


@pytest.fixture(autouse=True)
def isolate_env(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "db_path", str(tmp_path / "agentic.db"))
    monkeypatch.setattr(settings, "workspace_id", "ws_test")
    monkeypatch.setattr(settings, "token_encryption_key", "unit-test-secret-key")
    monkeypatch.setattr(client.time, "sleep", lambda s: None)


def _setup_workspace(tmp_path: Path) -> Path:
    (tmp_path / "config").mkdir(parents=True)
    (tmp_path / "brand").mkdir(parents=True)
    (tmp_path / "calendar").mkdir(parents=True)
    (tmp_path / "jobs").mkdir(parents=True)

    (tmp_path / "config" / "models.json").write_text(json.dumps({
        "models": {
            "research": "gemini-3.1-flash-lite",
            "content": "gemini-3.1-flash-lite",
            "design_brief": "gemini-3.1-flash-lite",
            "quality": "gemini-3.1-flash-lite",
        },
        "image_generation": {"generate_all_enabled": False, "min_width": 512, "min_height": 512},
        "image_routes": [{"name": "flux", "target": "black-forest-labs/FLUX.1-schnell", "enabled": True, "max_attempts": 1}],
    }), encoding="utf-8")

    (tmp_path / "brand" / "brand.json").write_text(json.dumps({
        "company_name": "Kalpanaaa Software Solutions",
        "tone": "warm, professional",
        "approved_phrases": [],
        "prohibited_claims": ["discount", "guaranteed"],
        "references_approved": False,
    }), encoding="utf-8")

    (tmp_path / "calendar" / "events.csv").write_text(
        "id,name,date,region,type,note\n"
        "republic-day,Republic Day,2027-01-26,India,national,Republic Day is celebrated on 26 January.\n",
        encoding="utf-8",
    )
    return tmp_path


def test_token_encryption_roundtrip_and_tamper():
    blob = encrypt_token("secret-oauth-token-123")
    assert "secret-oauth-token-123" not in blob
    assert decrypt_token(blob) == "secret-oauth-token-123"
    with pytest.raises(ValueError):
        decrypt_token(blob[:-4] + "AAAA")


def test_agentic_loop_revises_on_needs_review_and_publishes_dry_run(tmp_path, monkeypatch):
    base = _setup_workspace(tmp_path)
    quality_calls = {"n": 0}

    def fake_generate(system_prompt, user_text, schema, purpose, data_category):
        if purpose == "agentic_supervisor":
            state = json.loads(user_text)
            if not state["has_research"]:
                return schema(next_action="RUN_RESEARCH", reasoning="Start research")
            if not state["has_content"]:
                return schema(next_action="RUN_CONTENT", reasoning="Draft content")
            if not state["has_design_brief"]:
                return schema(next_action="RUN_DESIGN_BRIEF", reasoning="Create design brief")
            if not state["has_images"]:
                return schema(next_action="GENERATE_IMAGE", reasoning="Generate background")
            if not state["has_posters"]:
                return schema(next_action="RENDER_POSTER", reasoning="Render poster")
            if not state["has_quality"] or not state["has_critic"]:
                return schema(next_action="RUN_CRITIC_AND_QUALITY", reasoning="Validate")
            if state["quality_status"] == "NEEDS_REVIEW" and state["revision_count"] < state["max_revisions"]:
                return schema(next_action="REVISE_CONTENT", reasoning="Fix quality issue", feedback_for_agent="Remove prohibited wording")
            return schema(next_action="READY_FOR_HUMAN_APPROVAL", reasoning="Ready for admin")

        if purpose == "research":
            return schema(
                status="OK", event_type="NATIONAL_DAY", summary="Republic Day summary",
                date_found_in_sources="2027-01-26", date_source_id="S1",
                region="India", time_zone="Asia/Kolkata",
                facts=[{"id": "F1", "text": "Republic Day is observed on 26 January.", "source_id": "S1"}],
                content_required=True, content_required_reason="National celebration", warnings=[],
            )
        if purpose == "content":
            return schema(
                status="OK", poster_headline="Happy Republic Day", poster_subtext="Celebrating unity and progress.",
                variants=[
                    {"platform": "LINKEDIN", "hook": "Celebrating 26 January.", "caption": " ".join(["word"] * 45), "hashtags": ["#RepublicDay", "#India", "#Unity"], "call_to_action": "Share your wishes."},
                    {"platform": "INSTAGRAM", "hook": "Happy Republic Day!", "caption": " ".join(["word"] * 25), "hashtags": ["#RepublicDay", "#India", "#Unity"], "call_to_action": ""},
                    {"platform": "FACEBOOK", "hook": "Warm Republic Day wishes.", "caption": " ".join(["word"] * 35), "hashtags": ["#RepublicDay", "#India", "#Unity"], "call_to_action": ""},
                ],
                used_fact_ids=["F1"], warnings=[],
            )
        if purpose == "design_brief":
            return schema(
                visual_concept="Warm saffron and green festive backdrop",
                palette=["#FF9933", "#FFFFFF", "#138808"],
                mood="Respectful", composition="Centered",
                image_prompt="Respectful festive abstract backdrop. No text, no logos.",
                empty_space_at_bottom=True, recommended_theme="dark_banner",
            )
        if purpose == "quality":
            quality_calls["n"] += 1
            if quality_calls["n"] == 1:
                return schema(status="NEEDS_REVIEW", issues=["Tone slightly generic"])
            return schema(status="OK", issues=[])
        if purpose == "analytics_summary":
            return schema(headline="2 posts published", summary="Dry run OK", recommendations=["Keep monitoring"])
        raise AssertionError(f"Unexpected purpose: {purpose}")

    def fake_generate_images(base_dir, event_id, prompt, cfg, on_record=None):
        img_dir = base_dir / "jobs" / event_id / "images"
        img_dir.mkdir(parents=True, exist_ok=True)
        out = img_dir / "flux_api.png"
        Image.new("RGB", (1080, 1080), (30, 40, 80)).save(out)
        return [out], [{"provider": "flux", "model": "FLUX.1-schnell", "result": "success", "output_path": str(out.relative_to(base_dir))}]

    monkeypatch.setattr(client, "generate", fake_generate)
    monkeypatch.setattr("app.orchestrator.agentic.generate_images_for_event", fake_generate_images)

    job = run_agentic_campaign("republic-day", base, max_revisions=2, use_vision_critic=False)
    assert job["state"] == "AWAITING_APPROVAL"
    assert job["revision_count"] == 1
    assert quality_calls["n"] == 2

    # Owner rejects -> auto-regenerates higher version (version_num 2)
    reject_campaign("republic-day", "Make headline punchier", base, approver="alice")
    job_v2 = run_agentic_campaign(
        "republic-day", base, max_revisions=2, use_vision_critic=False, revision_feedback="Make headline punchier"
    )
    assert job_v2["state"] == "AWAITING_APPROVAL"
    assert job_v2["revision_count"] == 2
    assert job_v2["rejection_reason"] == "Make headline punchier"
    with db() as con:
        vers = [r["version_num"] for r in con.execute("SELECT version_num FROM post_versions ORDER BY version_num").fetchall()]
        assert vers == [1, 2]

    # Cannot schedule before approval
    with pytest.raises(ValueError):
        schedule_campaign_posts(event_id="republic-day", platforms=["LINKEDIN"], base_dir=base)

    # Approve and schedule
    approved = approve_campaign("republic-day", base, approver="alice")
    assert approved["state"] == "APPROVED"

    scheduled = schedule_campaign_posts(
        event_id="republic-day", platforms=["LINKEDIN", "INSTAGRAM"], base_dir=base, scheduled_for=0
    )
    assert len(scheduled) == 2

    # Stop-all-posts blocks publishing
    set_stop_all_posts(True, actor="alice")
    assert is_stop_all_posts()[0] is True
    assert process_due_posts(base, dry_run=True) == []

    # Resume and publish dry-run
    set_stop_all_posts(False, actor="alice")
    pub_res = process_due_posts(base, dry_run=True)
    assert len(pub_res) == 2
    assert all(r["status"] == "PUBLISHED" for r in pub_res)

    # Idempotency: running again does not republish
    assert process_due_posts(base, dry_run=True) == []

    # Analytics
    record_metric(campaign_id="ws_test:republic-day", platform="LINKEDIN", metric_name="impressions", metric_value=120)
    report = compute_analytics_report(include_ai_summary=True)
    assert report["metrics_available"] is True
    assert report["ai_summary"]["headline"] == "2 posts published"


def test_stop_all_posts_and_social_account_endpoints():
    res = update_stop_controls(StopAllRequest(stop=True, paused_platforms=["instagram"], actor="admin"))
    assert res["stop_all_posts"] is True
    assert res["paused_platforms"] == ["INSTAGRAM"]
    assert get_stop_controls()["stop_all_posts"] is True

    acc = save_social_account(
        SocialAccountRequest(
            platform="linkedin",
            account_ref="urn:li:organization:12345",
            access_token="tok_abc",
        )
    )
    assert acc["platform"] == "LINKEDIN"
    with db() as con:
        row = con.execute(
            "SELECT encrypted_token FROM social_accounts WHERE id=?",
            (acc["id"],),
        ).fetchone()
        assert row["encrypted_token"] != "tok_abc"
        assert decrypt_token(row["encrypted_token"]) == "tok_abc"

