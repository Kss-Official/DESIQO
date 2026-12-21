"""Tests for pipeline.py using a fake Gemini client and fake images (no network)."""
import json
from pathlib import Path
from types import SimpleNamespace

from google.genai import errors
from PIL import Image
import pytest

from app.ai import client
from app.config import settings
import pipeline
from pipeline_lib.calendar_csv import load_calendar
from pipeline_lib.imaging import render_poster
from pipeline_lib.jobs import approve_job, is_approval_valid, load_job


@pytest.fixture(autouse=True)
def isolate_env(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "db_path", str(tmp_path / "pipeline_test.db"))
    monkeypatch.setattr(client.time, "sleep", lambda s: None)


def _setup_workspace(tmp_path: Path, references_approved: bool = False) -> Path:
    (tmp_path / "config").mkdir()
    (tmp_path / "config" / "models.json").write_text(
        json.dumps(
            {
                "models": {
                    "research": "model-r",
                    "content": "model-c",
                    "design_brief": "model-d",
                    "quality": "model-q",
                },
                "image_routes": [],
            }
        ),
        encoding="utf-8",
    )

    (tmp_path / "brand" / "references").mkdir(parents=True)
    (tmp_path / "brand" / "brand.json").write_text(
        json.dumps(
            {
                "company_name": "Kalpanaaa Software Solutions",
                "tone": "warm, simple",
                "prohibited_claims": ["guaranteed"],
                "references_approved": references_approved,
            }
        ),
        encoding="utf-8",
    )
    Image.new("RGBA", (300, 150), (10, 80, 160, 255)).save(tmp_path / "brand" / "logo.png")
    Image.new("RGB", (200, 200), (200, 100, 50)).save(
        tmp_path / "brand" / "references" / "ref1.png"
    )

    (tmp_path / "calendar").mkdir()
    (tmp_path / "calendar" / "events.csv").write_text(
        "id,name,date,region,type,note\n"
        "diwali,Diwali,2026-11-08,India,major,Diwali festival of lights.\n",
        encoding="utf-8",
    )
    return tmp_path


def _fake_response(payload: dict):
    usage = SimpleNamespace(prompt_token_count=12, candidates_token_count=8, total_token_count=20)
    return SimpleNamespace(text=json.dumps(payload), usage_metadata=usage)


def test_invalid_calendar_rows_rejected(tmp_path):
    csv_path = tmp_path / "events.csv"
    csv_path.write_text(
        "id,name,date,region,type,note\n"
        "good,Good Event,2026-12-25,India,major,Valid row\n"
        "missing_date,No Date,,India,major,Missing\n"
        "bad_date,Bad Date,25-12-2026,India,major,Wrong format\n",
        encoding="utf-8",
    )
    events, rejected = load_calendar(csv_path)
    assert [e.id for e in events] == ["good"]
    assert len(rejected) == 2
    assert "missing_date" in rejected[0]
    assert "bad_date" in rejected[1]


def test_calendar_date_used_as_authority_and_refs_not_sent(tmp_path, monkeypatch):
    ws = _setup_workspace(tmp_path, references_approved=False)
    calls = []

    def fake_generate_content(**kw):
        calls.append({"model": kw["model"], "contents": kw["contents"]})
        model = kw["model"]
        if model == "model-r":
            return _fake_response(
                {
                    "status": "OK",
                    "event_type": "FESTIVAL",
                    "summary": "Diwali summary",
                    "date_found_in_sources": "2026-11-09",  # differs from calendar 2026-11-08
                    "date_source_id": "S1",
                    "region": "x",
                    "time_zone": "x",
                    "facts": [{"id": "F1", "text": "Festival of lights", "source_id": "S1"}],
                    "content_required": True,
                    "content_required_reason": "Major festival",
                    "warnings": [],
                }
            )
        if model == "model-c":
            return _fake_response(
                {
                    "status": "OK",
                    "poster_headline": "Happy Diwali",
                    "poster_subtext": "Wishing everyone a joyful Diwali.",
                    "variants": [
                        {
                            "platform": p,
                            "hook": "Warm Diwali wishes",
                            "caption": " ".join(["word"] * 42),
                            "hashtags": ["#Diwali", "#Lights", "#India"],
                            "call_to_action": "Share your celebration.",
                        }
                        for p in ("LINKEDIN", "INSTAGRAM", "FACEBOOK")
                    ],
                    "used_fact_ids": ["F1"],
                    "warnings": [],
                }
            )
        if model == "model-d":
            return _fake_response(
                {
                    "visual_concept": "Warm oil lamps",
                    "palette": ["gold", "amber", "navy"],
                    "mood": "warm festive",
                    "composition": "lamps at top, empty bottom",
                    "image_prompt": "Warm oil lamps, empty space at the bottom.",
                    "empty_space_at_bottom": True,
                }
            )
        return _fake_response({"status": "OK", "issues": []})

    monkeypatch.setattr(
        client,
        "_client",
        SimpleNamespace(models=SimpleNamespace(generate_content=fake_generate_content)),
    )

    # Pre-place a fake image so run proceeds through render & quality
    img_dir = ws / "jobs" / "diwali" / "images"
    img_dir.mkdir(parents=True)
    Image.new("RGB", (512, 512), (40, 20, 60)).save(img_dir / "manual.png")

    rc = pipeline.cmd_run(SimpleNamespace(event_id="diwali"), base_dir=ws)
    assert rc == 0

    job = load_job(ws, "diwali")
    assert job["calendar_date"] == "2026-11-08"
    assert job["research"]["status"] == "NEEDS_REVIEW"
    assert any("differs from calendar date" in w for w in job["research"]["warnings"])
    assert job["quality"]["status"] == "NEEDS_REVIEW"
    assert any("2026-11-09 != calendar date 2026-11-08" in i for i in job["quality"]["issues"])

    # References were NOT sent when references_approved is false
    assert job["references_used"] is False
    design_call = next(c for c in calls if c["model"] == "model-d")
    assert isinstance(design_call["contents"], str)


def test_logo_overlay_within_bounds_and_busy_panel(tmp_path):
    bg = tmp_path / "busy.png"
    busy_img = Image.new("RGB", (1080, 1080), (0, 0, 0))
    # High-contrast checkerboard in top-left corner to trigger busy-background panel
    for x in range(0, 250, 10):
        for y in range(0, 200, 10):
            color = (255, 255, 255) if ((x + y) // 10) % 2 == 0 else (10, 10, 10)
            for dx in range(10):
                for dy in range(10):
                    busy_img.putpixel((x + dx, y + dy), color)
    busy_img.save(bg)

    logo = tmp_path / "logo.png"
    Image.new("RGBA", (400, 200), (20, 90, 200, 255)).save(logo)

    out = tmp_path / "poster.png"
    meta = render_poster(bg, "Happy Diwali", "Warm wishes", "Kalpanaaa", logo, out)

    assert out.is_file()
    assert Image.open(out).size == (1080, 1080)
    assert meta["backing_panel"] is True
    x1, y1, x2, y2 = meta["logo_box"]
    assert (x1, y1) == (30, 30)
    assert x2 <= 210 and y2 <= 150
    assert y2 < 760  # never overlaps bottom banner


def test_approval_hash_changes_when_poster_changes(tmp_path):
    ws = _setup_workspace(tmp_path)
    poster_path = ws / "jobs" / "diwali" / "poster_a.png"
    poster_path.parent.mkdir(parents=True)
    Image.new("RGB", (1080, 1080), (10, 20, 30)).save(poster_path)

    job = {
        "event": "diwali",
        "state": "AWAITING_APPROVAL",
        "content": {"poster_headline": "Happy Diwali", "poster_subtext": "Warm wishes"},
        "posters": {"a": "jobs/diwali/poster_a.png"},
    }
    (ws / "jobs" / "diwali" / "job.json").write_text(json.dumps(job), encoding="utf-8")

    approved = approve_job(ws, "diwali")
    assert approved["state"] == "APPROVED"
    assert is_approval_valid(ws, approved) is True

    # Modify the poster image bytes -> approval hash must become invalid
    Image.new("RGB", (1080, 1080), (99, 88, 77)).save(poster_path)
    assert is_approval_valid(ws, approved) is False


def test_stops_immediately_after_quota_error(tmp_path, monkeypatch):
    ws = _setup_workspace(tmp_path)
    called_models = []

    def fake_generate_content(**kw):
        called_models.append(kw["model"])
        if kw["model"] == "model-r":
            return _fake_response(
                {
                    "status": "OK",
                    "event_type": "FESTIVAL",
                    "summary": "Diwali",
                    "date_found_in_sources": "2026-11-08",
                    "date_source_id": "S1",
                    "region": "India",
                    "time_zone": "Asia/Kolkata",
                    "facts": [{"id": "F1", "text": "Festival of lights", "source_id": "S1"}],
                    "content_required": True,
                    "content_required_reason": "Major festival",
                    "warnings": [],
                }
            )
        raise errors.APIError(429, {"error": {"status": "RESOURCE_EXHAUSTED", "message": "quota"}})

    monkeypatch.setattr(
        client,
        "_client",
        SimpleNamespace(models=SimpleNamespace(generate_content=fake_generate_content)),
    )

    rc = pipeline.cmd_run(SimpleNamespace(event_id="diwali"), base_dir=ws)
    assert rc == 2

    job = load_job(ws, "diwali")
    assert job["state"] == "PAUSED_QUOTA"
    assert "research" in job
    assert "content" not in job
    assert "design_brief" not in job
    assert "quality" not in job
    # Only research and content (which hit 429) were called; design_brief and quality never ran
    assert "model-d" not in called_models
    assert "model-q" not in called_models


def test_image_retries_transient_then_stops_on_quota(tmp_path, monkeypatch):
    from pipeline_lib import imaging

    attempts = {"flux": 0, "cloudflare": 0}

    def fake_flux(target, prompt, out_path, timeout_seconds):
        attempts["flux"] += 1
        if attempts["flux"] == 1:
            raise TimeoutError("transient timeout")
        Image.new("RGB", (600, 600), (10, 20, 30)).save(out_path, format="PNG")

    def fake_cf(target, prompt, out_path, timeout_seconds):
        attempts["cloudflare"] += 1
        raise imaging.NonRetryableImageError("HTTP 429 quota exceeded")

    monkeypatch.setitem(imaging.PROVIDER_RUNNERS, "flux", fake_flux)
    monkeypatch.setitem(imaging.PROVIDER_RUNNERS, "cloudflare", fake_cf)
    monkeypatch.setattr(imaging.time, "sleep", lambda s: None)

    cfg = {
        "image_generation": {"generate_all_enabled": True, "min_width": 512, "min_height": 512},
        "image_routes": [
            {"name": "flux", "target": "flux-m", "enabled": True, "max_attempts": 2, "timeout_seconds": 10},
            {"name": "cloudflare", "target": "cf-m", "enabled": True, "max_attempts": 3, "timeout_seconds": 10},
        ],
    }
    images, records = imaging.generate_images_for_event(tmp_path, "diwali", "test prompt", cfg)
    assert attempts["flux"] == 2
    assert attempts["cloudflare"] == 1  # non-retryable 429 must not retry
    assert len(images) == 1
    assert records[0]["result"] == "success" and records[0]["dimensions"] == "600x600"
    assert records[1]["result"] == "failed" and "429" in records[1]["error"]


def test_image_validation_rejects_corrupt_and_undersized(tmp_path, monkeypatch):
    from pipeline_lib import imaging

    def fake_corrupt(target, prompt, out_path, timeout_seconds):
        out_path.write_bytes(b"not-an-image")

    def fake_small(target, prompt, out_path, timeout_seconds):
        Image.new("RGB", (256, 256), (0, 0, 0)).save(out_path, format="PNG")

    monkeypatch.setitem(imaging.PROVIDER_RUNNERS, "flux", fake_corrupt)
    monkeypatch.setitem(imaging.PROVIDER_RUNNERS, "cloudflare", fake_small)

    cfg = {
        "image_generation": {"generate_all_enabled": True, "min_width": 512, "min_height": 512},
        "image_routes": [
            {"name": "flux", "target": "flux-m", "enabled": True, "max_attempts": 1},
            {"name": "cloudflare", "target": "cf-m", "enabled": True, "max_attempts": 1},
        ],
    }
    images, records = imaging.generate_images_for_event(tmp_path, "diwali", "test prompt", cfg)
    assert images == []
    assert all(r["result"] == "failed" for r in records)
    assert "256x256" in records[1]["error"]


def test_single_variant_stops_after_first_success(tmp_path, monkeypatch):
    from pipeline_lib import imaging

    called = []

    def fake_runner(name):
        def _run(target, prompt, out_path, timeout_seconds):
            called.append(name)
            Image.new("RGB", (600, 600), (20, 40, 60)).save(out_path, format="PNG")
        return _run

    monkeypatch.setitem(imaging.PROVIDER_RUNNERS, "flux", fake_runner("flux"))
    monkeypatch.setitem(imaging.PROVIDER_RUNNERS, "cloudflare", fake_runner("cloudflare"))

    cfg = {
        "image_generation": {"generate_all_enabled": False, "min_width": 512, "min_height": 512},
        "image_routes": [
            {"name": "flux", "target": "flux-m", "enabled": True, "max_attempts": 1},
            {"name": "cloudflare", "target": "cf-m", "enabled": True, "max_attempts": 1},
        ],
    }
    images, records = imaging.generate_images_for_event(tmp_path, "diwali", "test prompt", cfg)
    assert called == ["flux"]
    assert len(images) == 1 and len(records) == 1


def test_all_automated_providers_fail_records_failure_and_manual_resume(tmp_path, monkeypatch):
    from pipeline_lib import imaging

    ws = _setup_workspace(tmp_path)
    (ws / "config" / "models.json").write_text(
        json.dumps(
            {
                "models": {"research": "model-r", "content": "model-c", "design_brief": "model-d", "quality": "model-q"},
                "image_generation": {"generate_all_enabled": False, "min_width": 512, "min_height": 512},
                "image_routes": [{"name": "flux", "target": "flux-m", "enabled": True, "max_attempts": 1}],
            }
        ),
        encoding="utf-8",
    )

    def fake_generate_content(**kw):
        m = kw["model"]
        if m == "model-r":
            return _fake_response({"status": "OK", "event_type": "FESTIVAL", "summary": "s", "date_found_in_sources": "2026-11-08", "date_source_id": "S1", "region": "India", "time_zone": "Asia/Kolkata", "facts": [{"id": "F1", "text": "t", "source_id": "S1"}], "content_required": True, "content_required_reason": "r", "warnings": []})
        if m == "model-c":
            return _fake_response({"status": "OK", "poster_headline": "Happy Diwali", "poster_subtext": "Warm wishes", "variants": [{"platform": p, "hook": "h", "caption": " ".join(["w"] * 42), "hashtags": ["#Diwali", "#Lights", "#India"], "call_to_action": "Share"} for p in ("LINKEDIN", "INSTAGRAM", "FACEBOOK")], "used_fact_ids": ["F1"], "warnings": []})
        if m == "model-d":
            return _fake_response({"visual_concept": "lamps", "palette": ["gold"], "mood": "warm", "composition": "top", "image_prompt": "Diwali lamps, empty space at the bottom.", "empty_space_at_bottom": True})
        return _fake_response({"status": "OK", "issues": []})

    monkeypatch.setattr(client, "_client", SimpleNamespace(models=SimpleNamespace(generate_content=fake_generate_content)))
    monkeypatch.setitem(imaging.PROVIDER_RUNNERS, "flux", lambda *a, **k: (_ for _ in ()).throw(RuntimeError("flux down")))

    rc1 = pipeline.cmd_run(SimpleNamespace(event_id="diwali"), base_dir=ws)
    assert rc1 == 1
    job = load_job(ws, "diwali")
    assert job["state"] == "IMAGE_GENERATION_FAILED"
    assert job["image_generation"][0]["result"] == "failed"

    # Manual image placed -> resume marks it manual (not automated) and completes
    Image.new("RGB", (600, 600), (50, 50, 50)).save(ws / "jobs" / "diwali" / "images" / "manual.png")
    rc2 = pipeline.cmd_run(SimpleNamespace(event_id="diwali"), base_dir=ws)
    assert rc2 == 0
    job2 = load_job(ws, "diwali")
    assert job2["state"] == "AWAITING_APPROVAL"
    assert "jobs\\diwali\\images\\manual.png" in job2["manual_images"] or "jobs/diwali/images/manual.png" in job2["manual_images"]


def test_approved_job_is_never_overwritten(tmp_path):
    ws = _setup_workspace(tmp_path)
    poster = ws / "jobs" / "diwali" / "poster_a.png"
    poster.parent.mkdir(parents=True)
    Image.new("RGB", (1080, 1080), (15, 25, 35)).save(poster)
    original_bytes = poster.read_bytes()

    job = {
        "event": "diwali",
        "state": "AWAITING_APPROVAL",
        "content": {"poster_headline": "Happy Diwali", "poster_subtext": "Warm wishes"},
        "posters": {"a": "jobs/diwali/poster_a.png"},
    }
    (ws / "jobs" / "diwali" / "job.json").write_text(json.dumps(job), encoding="utf-8")
    approve_job(ws, "diwali")

    rc = pipeline.cmd_run(SimpleNamespace(event_id="diwali"), base_dir=ws)
    assert rc == 0
    assert poster.read_bytes() == original_bytes


def test_flux_timeout_cancels_job_and_closes_client(tmp_path, monkeypatch):
    import gradio_client
    from pipeline_lib import imaging

    state = {"cancelled": False, "closed": False}

    class FakeJob:
        def result(self, timeout=None):
            raise TimeoutError("timed out")

        def cancel(self):
            state["cancelled"] = True
            return True

    class FakeClient:
        def __init__(self, *a, **kw):
            assert kw.get("httpx_kwargs") == {"timeout": 5}

        def submit(self, **kw):
            return FakeJob()

        def close(self):
            state["closed"] = True

    monkeypatch.setattr(gradio_client, "Client", FakeClient)
    out = tmp_path / "flux.png"
    with pytest.raises(TimeoutError, match="cancel_requested=True"):
        imaging._run_flux_route("black-forest-labs/FLUX.1-schnell", "prompt", out, 5)
    assert state["cancelled"] is True
    assert state["closed"] is True
    assert not out.exists()


def test_cloudflare_handles_binary_base64_and_error_json(tmp_path, monkeypatch):
    import base64
    import io
    from pipeline_lib import imaging

    buf = io.BytesIO()
    Image.new("RGB", (600, 600), (10, 80, 40)).save(buf, format="PNG")
    png_bytes = buf.getvalue()
    b64_png = base64.b64encode(png_bytes).decode("ascii")

    monkeypatch.setenv("CLOUDFLARE_ACCOUNT_ID", "acct")
    monkeypatch.setenv("CLOUDFLARE_API_TOKEN", "tok")

    # 1. Binary image response
    monkeypatch.setattr(
        imaging.httpx,
        "post",
        lambda *a, **kw: SimpleNamespace(
            status_code=200,
            headers={"content-type": "image/png"},
            content=png_bytes,
            text="",
        ),
    )
    out_bin = tmp_path / "cf_bin.png"
    imaging._run_cloudflare_route("@cf/stabilityai/sdxl", "p", out_bin, 10)
    assert Image.open(out_bin).size == (600, 600)

    # 2. JSON base64 response
    json_body = json.dumps({"result": {"image": b64_png}, "success": True, "errors": []}).encode()
    monkeypatch.setattr(
        imaging.httpx,
        "post",
        lambda *a, **kw: SimpleNamespace(
            status_code=200,
            headers={"content-type": "application/json"},
            content=json_body,
            json=lambda: json.loads(json_body),
            text="",
        ),
    )
    out_b64 = tmp_path / "cf_b64.png"
    imaging._run_cloudflare_route("@cf/black-forest-labs/flux-1-schnell", "p", out_b64, 10)
    assert Image.open(out_b64).size == (600, 600)

    # 3. Error JSON must raise and not write file
    err_body = json.dumps({"success": False, "errors": [{"message": "bad request"}]}).encode()
    monkeypatch.setattr(
        imaging.httpx,
        "post",
        lambda *a, **kw: SimpleNamespace(
            status_code=200,
            headers={"content-type": "application/json"},
            content=err_body,
            json=lambda: json.loads(err_body),
            text="",
        ),
    )
    out_err = tmp_path / "cf_err.png"
    with pytest.raises(RuntimeError, match="Cloudflare API error"):
        imaging._run_cloudflare_route("@cf/black-forest-labs/flux-1-schnell", "p", out_err, 10)
    assert not out_err.exists()


def test_multivariant_resume_preserves_success_and_retries_failed(tmp_path, monkeypatch):
    from pipeline_lib import imaging

    ws = _setup_workspace(tmp_path)
    (ws / "config" / "models.json").write_text(
        json.dumps(
            {
                "models": {"research": "model-r", "content": "model-c", "design_brief": "model-d", "quality": "model-q"},
                "image_generation": {"generate_all_enabled": True, "min_width": 512, "min_height": 512},
                "image_routes": [
                    {"name": "flux", "target": "flux-m", "enabled": True, "max_attempts": 1},
                    {"name": "cloudflare", "target": "cf-m", "enabled": True, "max_attempts": 1},
                ],
            }
        ),
        encoding="utf-8",
    )

    def fake_generate_content(**kw):
        m = kw["model"]
        if m == "model-r":
            return _fake_response({"status": "OK", "event_type": "FESTIVAL", "summary": "s", "date_found_in_sources": "2026-11-08", "date_source_id": "S1", "region": "India", "time_zone": "Asia/Kolkata", "facts": [{"id": "F1", "text": "t", "source_id": "S1"}], "content_required": True, "content_required_reason": "r", "warnings": []})
        if m == "model-c":
            return _fake_response({"status": "OK", "poster_headline": "Happy Diwali", "poster_subtext": "Warm wishes", "variants": [{"platform": p, "hook": "h", "caption": " ".join(["w"] * 42), "hashtags": ["#Diwali", "#Lights", "#India"], "call_to_action": "Share"} for p in ("LINKEDIN", "INSTAGRAM", "FACEBOOK")], "used_fact_ids": ["F1"], "warnings": []})
        if m == "model-d":
            return _fake_response({"visual_concept": "lamps", "palette": ["gold"], "mood": "warm", "composition": "top", "image_prompt": "Diwali lamps, empty space at the bottom.", "empty_space_at_bottom": True})
        return _fake_response({"status": "OK", "issues": []})

    monkeypatch.setattr(client, "_client", SimpleNamespace(models=SimpleNamespace(generate_content=fake_generate_content)))

    calls = {"flux": 0, "cf": 0}

    def fake_flux(target, prompt, out_path, timeout_seconds):
        calls["flux"] += 1
        Image.new("RGB", (600, 600), (10, 20, 30)).save(out_path, format="PNG")

    def fake_cf(target, prompt, out_path, timeout_seconds):
        calls["cf"] += 1
        if calls["cf"] == 1:
            raise RuntimeError("temporary cf error")
        Image.new("RGB", (600, 600), (40, 50, 60)).save(out_path, format="PNG")

    monkeypatch.setitem(imaging.PROVIDER_RUNNERS, "flux", fake_flux)
    monkeypatch.setitem(imaging.PROVIDER_RUNNERS, "cloudflare", fake_cf)

    assert pipeline.cmd_run(SimpleNamespace(event_id="diwali"), base_dir=ws) == 0
    flux_bytes = (ws / "jobs" / "diwali" / "images" / "flux_api.png").read_bytes()
    assert calls == {"flux": 1, "cf": 1}

    # Resume: flux must be skipped (not regenerated), cloudflare retried and succeeds
    assert pipeline.cmd_run(SimpleNamespace(event_id="diwali"), base_dir=ws) == 0
    assert calls == {"flux": 1, "cf": 2}
    assert (ws / "jobs" / "diwali" / "images" / "flux_api.png").read_bytes() == flux_bytes
    assert (ws / "jobs" / "diwali" / "images" / "cloudflare_api.png").is_file()


def test_generate_images_reads_nested_design_brief_prompt(tmp_path, monkeypatch):
    import generate_images

    monkeypatch.setattr(generate_images, "BASE_DIR", tmp_path)
    job_dir = tmp_path / "jobs" / "gita-jayanti"
    job_dir.mkdir(parents=True)
    (job_dir / "job.json").write_text(
        json.dumps({"event": "gita-jayanti", "design_brief": {"image_prompt": "Nested prompt"}}),
        encoding="utf-8",
    )
    _, prompt = generate_images.load_prompt("gita-jayanti")
    assert prompt == "Nested prompt"


def test_pipeline_logging_shows_dynamic_providers_and_models(tmp_path, monkeypatch, capsys):
    from pipeline_lib import imaging

    ws = _setup_workspace(tmp_path)
    (ws / "config" / "models.json").write_text(
        json.dumps(
            {
                "models": {
                    "research": "model-r",
                    "content": "model-c",
                    "design_brief": "model-d",
                    "quality": "model-q",
                },
                "image_generation": {"generate_all_enabled": False, "min_width": 512, "min_height": 512},
                "image_routes": [
                    {"name": "flux", "target": "black-forest-labs/FLUX.1-schnell", "enabled": True, "max_attempts": 1}
                ],
            }
        ),
        encoding="utf-8",
    )

    def fake_generate_content(**kw):
        m = kw["model"]
        if m == "model-r":
            return _fake_response({"status": "OK", "event_type": "FESTIVAL", "summary": "s", "date_found_in_sources": "2026-11-08", "date_source_id": "S1", "region": "India", "time_zone": "Asia/Kolkata", "facts": [{"id": "F1", "text": "t", "source_id": "S1"}], "content_required": True, "content_required_reason": "r", "warnings": []})
        if m == "model-c":
            return _fake_response({"status": "OK", "poster_headline": "Happy Diwali", "poster_subtext": "Warm wishes", "variants": [{"platform": p, "hook": "h", "caption": " ".join(["w"] * 42), "hashtags": ["#Diwali", "#Lights", "#India"], "call_to_action": "Share"} for p in ("LINKEDIN", "INSTAGRAM", "FACEBOOK")], "used_fact_ids": ["F1"], "warnings": []})
        if m == "model-d":
            return _fake_response({"visual_concept": "lamps", "palette": ["gold"], "mood": "warm", "composition": "top", "image_prompt": "Diwali lamps, empty space at the bottom.", "empty_space_at_bottom": True})
        return _fake_response({"status": "OK", "issues": []})

    monkeypatch.setattr(client, "_client", SimpleNamespace(models=SimpleNamespace(generate_content=fake_generate_content)))
    monkeypatch.setitem(
        imaging.PROVIDER_RUNNERS,
        "flux",
        lambda t, p, out, to: Image.new("RGB", (600, 600), (10, 20, 30)).save(out, format="PNG"),
    )

    rc = pipeline.cmd_run(SimpleNamespace(event_id="diwali"), base_dir=ws)
    assert rc == 0
    out = capsys.readouterr().out
    for expected in (
        "[1/6] RESEARCH",
        "Model: model-r",
        "[2/6] CONTENT GENERATION",
        "Model: model-c",
        "[3/6] DESIGN BRIEF",
        "Model: model-d",
        "[4/6] IMAGE GENERATION",
        "Provider: Hugging Face",
        "Model: black-forest-labs/FLUX.1-schnell",
        "[5/6] POSTER RENDERING",
        "Technology: Pillow",
        "[6/6] QUALITY REVIEW",
        "Model: model-q",
    ):
        assert expected in out


def test_reference_profile_generated_when_approved(tmp_path, monkeypatch):
    from pipeline_lib import ai_steps
    from pipeline_lib.calendar_csv import CalendarEvent
    from datetime import date

    ws = _setup_workspace(tmp_path, references_approved=True)
    captured = {}

    def fake_generate_content(**kw):
        captured["contents"] = kw["contents"]
        captured["system_instruction"] = kw["config"].system_instruction
        return _fake_response(
            {
                "visual_concept": "Sunlit editorial scene with marigolds",
                "palette": ["#FDF5E6", "#162A52", "#801E24", "#BC8E3E"],
                "mood": "warm editorial",
                "composition": "framed top motifs with open light center",
                "image_prompt": "Warm sunlit cream editorial background with marigold framing, soft depth of field, clean upper-center space, no text, no logos.",
                "empty_space_at_bottom": False,
                "reference_profile": {
                    "layout_and_composition": "Open editorial frame with centered headline",
                    "subject_placement": "Lower-right or framing edges",
                    "colour_palette": ["#FDF5E6", "#162A52", "#801E24", "#BC8E3E"],
                    "typography_hierarchy": "Large navy serif headline with slim footer",
                    "background_treatment": "Warm sunlit cream backdrop with depth of field",
                    "decorative_elements": "Subtle corner ornaments and thin gold dividers",
                    "logo_placement_and_branding": "Top-left or top-center logo",
                    "spacing_and_negative_space": "Generous open light space in center",
                    "overall_visual_style": "Warm sunlit editorial brand poster",
                },
                "recommended_theme": "light_editorial",
                "headline_alignment": "center",
                "headline_position": "middle",
                "logo_position": "top_left",
            }
        )

    monkeypatch.setattr(
        client,
        "_client",
        SimpleNamespace(models=SimpleNamespace(generate_content=fake_generate_content)),
    )

    ev = CalendarEvent("diwali", "Diwali", date(2026, 11, 8), "India", "major", "Diwali")
    brief, refs_used, _ = ai_steps.run_design_brief_step(
        ws,
        ev,
        {"event_type": "FESTIVAL"},
        {"poster_headline": "Happy Diwali", "poster_subtext": "Warm wishes"},
        {"tone": "warm", "references_approved": True},
        "model-d",
    )
    assert refs_used is True
    assert brief["reference_profile"] is not None
    assert brief["recommended_theme"] == "light_editorial"
    assert "reference_profile" in captured["system_instruction"]
    assert isinstance(captured["contents"], list) and len(captured["contents"]) == 2
    assert "empty space at the bottom" not in brief["image_prompt"].lower()


def test_light_editorial_and_dark_banner_and_logo_positions(tmp_path):
    bg = tmp_path / "bg.png"
    Image.new("RGB", (1080, 1080), (245, 238, 224)).save(bg)
    logo = tmp_path / "logo.png"
    Image.new("RGBA", (300, 150), (20, 40, 80, 255)).save(logo)

    for pos in ("top_left", "top_center", "top_right"):
        out = tmp_path / f"light_{pos}.png"
        meta = render_poster(
            bg,
            "Happy Diwali",
            "Wishing everyone a bright and joyful festival of lights.",
            "Kalpanaaa Software Solutions",
            logo,
            out,
            design_brief={
                "recommended_theme": "light_editorial",
                "headline_alignment": "center",
                "headline_position": "middle",
                "logo_position": pos,
            },
        )
        assert meta["theme"] == "light_editorial"
        assert meta["backing_panel"] is False  # light calm background needs no harsh box
        im = Image.open(out)
        assert im.size == (1080, 1080)
        x1, y1, x2, y2 = meta["logo_box"]
        assert 30 <= x1 < x2 <= 1050 and 30 <= y1 < y2 <= 150

    # Malformed/missing optional fields fall back safely to dark_banner
    out_fb = tmp_path / "fallback.png"
    meta_fb = render_poster(
        bg,
        "Happy Diwali",
        "Warm wishes",
        "Kalpanaaa Software Solutions",
        logo,
        out_fb,
        design_brief={"recommended_theme": "unknown_theme", "logo_position": "invalid"},
    )
    assert meta_fb["theme"] == "dark_banner"
    assert Image.open(out_fb).getpixel((540, 900)) == (20, 20, 40)


def test_design_critic_scores_and_flags_low_quality(tmp_path):
    from pipeline_lib.critic import evaluate_poster_deterministic

    bg = tmp_path / "bg.png"
    # Create textured warm cream background
    im = Image.new("RGB", (1080, 1080), (250, 242, 230))
    for x in range(0, 1080, 20):
        im.putpixel((x, 700), (180, 140, 90))
    im.save(bg)
    logo = tmp_path / "logo.png"
    Image.new("RGBA", (200, 100), (20, 40, 80, 255)).save(logo)

    out = tmp_path / "critic_ok.png"
    brief = {
        "recommended_theme": "light_editorial",
        "headline_alignment": "center",
        "headline_position": "top",
        "logo_position": "top_center",
        "reference_profile": {"overall_visual_style": "editorial"},
    }
    meta = render_poster(bg, "Happy Diwali", "Warm wishes", "Kalpanaaa Software Solutions", logo, out, design_brief=brief)
    res = evaluate_poster_deterministic(out, meta, brief)
    assert res["technical_validation"]["status"] == "PASS"
    assert res["visual_quality"]["evaluated"] is False
    assert res["status"] == "OK"

    # Bad dimensions + missing logo must fail technical validation
    bad = tmp_path / "bad.png"
    Image.new("RGB", (400, 400), (120, 120, 120)).save(bad)
    res_bad = evaluate_poster_deterministic(bad, {"theme": "dark_banner", "headline_contrast": 1.5, "subtext_contrast": 1.5}, brief)
    assert res_bad["technical_validation"]["status"] == "FAIL"
    assert res_bad["status"] == "NEEDS_REVIEW"


def test_composition_spec_validation_and_chhath_master_composer(tmp_path):
    from design_system import (
        LayerSpec,
        NormalizedBox,
        build_chhath_editorial_master,
        build_ganesh_asymmetric_master,
        render_chhath_master_poster,
        validate_composition,
    )
    from pipeline_lib.critic import evaluate_poster_deterministic

    chhath_spec = build_chhath_editorial_master()
    assert validate_composition(chhath_spec) == []
    assert validate_composition(build_ganesh_asymmetric_master()) == []

    # Overlapping headline and main_subject must be caught
    bad_spec = chhath_spec.model_copy(
        update={
            "layers": [
                LayerSpec(name="headline_region", role="typography", z_order=0, box=NormalizedBox(x1=0.1, y1=0.2, x2=0.5, y2=0.5)),
                LayerSpec(name="main_subject", role="main_subject", z_order=1, box=NormalizedBox(x1=0.3, y1=0.3, x2=0.7, y2=0.7)),
            ]
        }
    )
    assert any("Protected overlap" in err for err in validate_composition(bad_spec))

    bg = tmp_path / "bg.png"
    im = Image.new("RGB", (1080, 1080), (242, 212, 192))
    for x in range(0, 1080, 24):
        im.putpixel((x, 800), (160, 90, 60))
    im.save(bg)

    logo = tmp_path / "logo.png"
    Image.new("RGBA", (280, 120), (20, 40, 80, 255)).save(logo)

    subj = tmp_path / "subj.png"
    Image.new("RGB", (240, 420), (180, 90, 40)).save(subj)

    out = tmp_path / "chhath_master.png"
    meta = render_chhath_master_poster(
        bg,
        "Dattatreya Jayanti",
        "May this auspicious day bring peace, wisdom, and harmony to all.",
        "Kalpanaaa Software Solutions",
        logo,
        out,
        eyebrow="Wishes You",
        ribbon_label="23 December 2026",
        layer_assets={"main_subject": subj},
    )
    assert meta["theme"] == "chhath_editorial_master"
    rendered = Image.open(out)
    assert rendered.size == (1080, 1080)
    assert rendered.getpixel((15, 1050)) == (94, 35, 28)  # branded maroon footer bar
    crit = evaluate_poster_deterministic(out, meta)
    assert crit["technical_validation"]["status"] == "PASS"


def test_v2_corporate_campaign_template_scaling_and_asset_planner(tmp_path):
    from design_system import (
        TEMPLATE_BUILDERS,
        build_asset_plan,
        build_corporate_achievement,
        render_corporate_campaign_poster,
        validate_composition,
    )
    from pipeline_lib.critic import evaluate_poster_deterministic

    # Validate all V2 templates across 1080x1080, 1080x1350, and 1080x1920
    for name, builder in TEMPLATE_BUILDERS.items():
        for w, h in ((1080, 1080), (1080, 1350), (1080, 1920)):
            spec = builder(width=w, height=h)
            assert validate_composition(spec) == [], f"{name} failed at {w}x{h}"

    plan = build_asset_plan("corporate_achievement", {"primary_subject": "Engineer portrait", "environment": "sunrise bridge"})
    assert plan.items[0].layer_id == "background_environment"

    bg = tmp_path / "scenic.png"
    Image.new("RGB", (1080, 1080), (190, 210, 230)).save(bg)
    logo = tmp_path / "logo.png"
    Image.new("RGBA", (300, 100), (20, 46, 86, 255)).save(logo)

    out = tmp_path / "corp.png"
    meta = render_corporate_campaign_poster(
        bg,
        "Engineer's Day",
        "Your vision and dedication inspire generations of engineers.",
        "Kalpanaaa Software Solutions Pvt. Ltd.",
        logo,
        out,
        spec=build_corporate_achievement(),
        eyebrow="HAPPY",
        subtitle="SIR M. VISVESVARAYA",
        date_line="Celebrating His Birth Anniversary — 15 September",
        quote='"Engineering is about building a better tomorrow." — Sir M. Visvesvaraya',
        accent_line="We salute your legacy!",
    )
    assert meta["theme"] == "corporate_achievement"
    assert Image.open(out).size == (1080, 1080)
    crit = evaluate_poster_deterministic(out, meta)
    assert crit["technical_validation"]["status"] == "PASS"
    assert crit["technical_validation"]["problematic_layers"] == []


def test_brand_kit_lockup_no_invented_contacts_and_critic_logo_height(tmp_path):
    from design_system import (
        TYPOGRAPHY_PRESETS,
        build_festival_greeting,
        get_typography_preset,
        load_brand_identity,
        render_brand_logo,
        render_chhath_master_poster,
    )
    from pipeline_lib.critic import evaluate_poster_deterministic

    # Empty brand.json must not invent contact details
    (tmp_path / "brand").mkdir()
    (tmp_path / "brand" / "brand.json").write_text(json.dumps({"company_name": "Kalpanaaa"}), encoding="utf-8")
    ident = load_brand_identity(tmp_path)
    assert ident.contact.website == "" and ident.contact.phone == ""

    # Ultra-wide 892x144 logo expands into readable lockup >= 54px tall
    wide_logo = tmp_path / "brand" / "logo.png"
    Image.new("RGBA", (892, 144), (20, 46, 86, 255)).save(wide_logo)
    canvas = Image.new("RGB", (1080, 1080), (248, 226, 210))
    box = render_brand_logo(canvas, wide_logo, (360, 22, 720, 194), "Kalpanaaa Software Solutions", alignment="center")
    assert box is not None and (box[3] - box[1]) >= 54

    # Typography presets exist for all 4 event categories
    for key in ("corporate_achievement", "festival_greeting", "devotional_poster", "corporate_announcement"):
        assert key in TYPOGRAPHY_PRESETS
        assert get_typography_preset(key)["headline_size"] >= 54

    # Festival greeting template renders cleanly with no invented contact info
    bg = tmp_path / "bg.png"
    im = Image.new("RGB", (1080, 1080), (242, 212, 192))
    for x in range(0, 1080, 20):
        im.putpixel((x, 820), (140, 80, 40))
    im.save(bg)

    out = tmp_path / "lohri_v3.png"
    meta = render_chhath_master_poster(
        bg,
        "Celebrating the spirit of Lohri",
        "Wishing everyone warmth and joy on January 14, 2027.",
        "Kalpanaaa Software Solutions",
        wide_logo,
        out,
        spec=build_festival_greeting(),
        ribbon_label="Happy Lohri",
    )
    crit = evaluate_poster_deterministic(out, meta)
    assert crit["technical_validation"]["status"] == "PASS"

    # Critic flags tiny logo (<48px height) on light_editorial
    tiny_meta = {**meta, "logo_box": (400, 30, 680, 65)}
    crit_tiny = evaluate_poster_deterministic(out, tiny_meta)
    assert crit_tiny["technical_validation"]["status"] == "FAIL"
    assert "logo_region" in crit_tiny["technical_validation"]["problematic_layers"]


def test_refined_logo_scale_date_dedup_footer_and_overlap_checks(tmp_path):
    from design_system.brand_kit import render_brand_logo
    from design_system.composer import _deduplicate_date_in_subtext, render_chhath_master_poster
    from design_system.composition import build_devotional_poster, validate_composition
    from pipeline_lib.critic import evaluate_poster_deterministic

    # Logo lockup scaling reduces size cleanly while staying readable (>= 48px)
    wide_logo = tmp_path / "logo.png"
    Image.new("RGBA", (892, 144), (20, 46, 86, 255)).save(wide_logo)
    c1 = Image.new("RGB", (1080, 1080), (248, 226, 210))
    c2 = Image.new("RGB", (1080, 1080), (248, 226, 210))
    box_full = render_brand_logo(c1, wide_logo, (360, 26, 720, 160), "Kalpanaaa Software Solutions", alignment="center", scale=1.0)
    box_scaled = render_brand_logo(c2, wide_logo, (360, 26, 720, 160), "Kalpanaaa Software Solutions", alignment="center", scale=0.86)
    assert box_full is not None and box_scaled is not None
    assert (box_scaled[3] - box_scaled[1]) < (box_full[3] - box_full[1])
    assert (box_scaled[3] - box_scaled[1]) >= 48

    # Date deduplication removes redundant date phrase when ribbon_label shows the date
    deduped = _deduplicate_date_in_subtext(
        "Wishing everyone a peaceful celebration on March 6th, 2027.",
        "March 6, 2027",
    )
    assert "March 6" not in deduped
    assert deduped == "Wishing everyone a peaceful celebration."

    # Devotional poster spec has zero protected overlaps
    spec = build_devotional_poster()
    assert validate_composition(spec) == []

    # Configurable footer + critic overlap/clipping checks
    bg = tmp_path / "bg.png"
    im = Image.new("RGB", (1080, 1080), (242, 212, 192))
    for x in range(0, 1080, 20):
        im.putpixel((x, 820), (140, 80, 40))
    im.save(bg)
    out = tmp_path / "devotional_refined.png"
    meta = render_chhath_master_poster(
        bg,
        "Maha Shivaratri",
        "May Lord Shiva bless everyone with peace, strength and prosperity.",
        "Kalpanaaa Software Solutions",
        wide_logo,
        out,
        spec=spec,
        ribbon_label="March 6, 2027",
        brand_contact={"website": "www.kalpanaaa.com", "instagram": "@kalpanaaa_tech"},
    )
    crit = evaluate_poster_deterministic(out, meta)
    assert crit["technical_validation"]["status"] == "PASS"
    assert crit["technical_validation"]["checks"]["logo_aspect_ratio_ok"] is True
    assert crit["technical_validation"]["checks"]["footer_alignment_ok"] is True
    assert crit["technical_validation"]["checks"]["text_clipping_ok"] is True
    assert crit["technical_validation"]["checks"]["subject_text_overlap_ok"] is True

    # Critic flags high subject-text overlap energy
    busy_crit = evaluate_poster_deterministic(out, {**meta, "subject_overlap_energy": 35.0})
    assert busy_crit["technical_validation"]["status"] == "FAIL"
    assert "supporting_text_region" in busy_crit["technical_validation"]["problematic_layers"]


def test_six_anchor_logo_placement_system_and_ten_critic_checks(tmp_path):
    from PIL import ImageDraw
    from design_system.brand_kit import VALID_LOGO_PLACEMENTS, render_brand_logo, resolve_logo_box
    from design_system.composer import render_chhath_master_poster
    from design_system.composition import build_devotional_poster
    from pipeline_lib.critic import evaluate_poster_deterministic

    # All 6 anchors resolve to valid, non-clipping canvas boxes
    for place in VALID_LOGO_PLACEMENTS:
        box = resolve_logo_box(1080, 1080, place, border_inset_px=16, footer_h_px=58)
        assert 28 <= box[0] < box[2] <= 1052
        assert 28 <= box[1] < box[3] <= 1010

    # Standard logo with large transparent padding crops to visible bbox cleanly
    padded_logo = tmp_path / "padded.png"
    pad_im = Image.new("RGBA", (400, 300), (0, 0, 0, 0))
    ImageDraw.Draw(pad_im).rectangle((120, 90, 280, 170), fill=(20, 40, 80, 255))
    pad_im.save(padded_logo)
    canvas = Image.new("RGB", (1080, 1080), (248, 232, 214))
    vis_box = render_brand_logo(
        canvas,
        padded_logo,
        resolve_logo_box(1080, 1080, "bottom_right", border_inset_px=16, footer_h_px=58),
        "Kalpanaaa Software Solutions",
        placement="bottom_right",
    )
    assert vis_box is not None
    assert vis_box[2] <= 1052 and vis_box[3] <= 1010

    # 10 critic logo checks run on rendered poster
    bg = tmp_path / "bg.png"
    Image.new("RGB", (1080, 1080), (244, 218, 198)).save(bg)
    wide_logo = tmp_path / "wide.png"
    Image.new("RGBA", (892, 144), (20, 46, 86, 255)).save(wide_logo)
    out = tmp_path / "top_center.png"
    meta = render_chhath_master_poster(
        bg,
        "Maha Shivaratri",
        "May Lord Shiva bless everyone with peace, strength and prosperity.",
        "Kalpanaaa Software Solutions",
        wide_logo,
        out,
        spec=build_devotional_poster(),
        ribbon_label="March 6, 2027",
        logo_placement="top_center",
    )
    crit = evaluate_poster_deterministic(out, meta, {"logo_position": "top_center"})
    checks = crit["technical_validation"]["checks"]
    for key in (
        "logo_aspect_ratio_ok",
        "logo_bounds_ok",
        "logo_clear_space_ok",
        "logo_safe_margins_ok",
        "no_logo_text_overlap",
        "logo_border_ok",
        "logo_decorative_overlap_ok",
        "logo_visibility_ok",
        "logo_variant_ok",
        "logo_placement_consistent_ok",
    ):
        assert checks[key] is True
    assert crit["technical_validation"]["status"] == "PASS"





