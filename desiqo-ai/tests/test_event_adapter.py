"""Phase 4 tests: Event Adaptation Engine with ReferenceDesignProfile preservation."""
import datetime
import json
from pathlib import Path

from app.ai import client
from design_system.event_adapter import EventAdaptationOutput, adapt_event_to_reference
from design_system.reference_intel import load_reference_profile
from pipeline_lib.ai_steps import run_design_brief_step
from pipeline_lib.calendar_csv import CalendarEvent

BASE_DIR = Path(__file__).resolve().parent.parent


def test_adapt_diwali_and_shivaratri_preserve_chhath_reference(monkeypatch):
    seen_payloads = []

    def fake_generate(system_prompt, user_text, schema, purpose, data_category):
        assert purpose == "event_adaptation"
        data = json.loads(user_text)
        seen_payloads.append(data)
        if data["event_name"] == "Diwali":
            return EventAdaptationOutput(
                visual_concept="Warm sunlit Diwali courtyard with diyas and rangoli",
                main_visual_subject="Traditional woman lighting brass diya on the left",
                supporting_visual_subjects="Ornate temple alcove on the right",
                foreground_elements="Glowing earthen diyas and marigold rangoli at bottom",
                decorative_details="Top-left mango leaves, top-right marigold garlands",
                greeting_eyebrow="Wishes You",
                ribbon_label="Festival of Lights",
                image_prompt="Warm peach sunlit wall center open for text, left devotee lighting diya, right shrine, bottom diyas.",
            )
        return EventAdaptationOutput(
            visual_concept="Serene Maha Shivaratri sanctuary",
            main_visual_subject="Devotee offering bilva leaves on the left",
            supporting_visual_subjects="Sacred Shiva Lingam altar on the right",
            foreground_elements="Brass lamps and rudraksha offerings at bottom",
            decorative_details="Top-left bilva foliage, top-right white flower garlands",
            greeting_eyebrow="Sacred Blessings",
            ribbon_label="Maha Shivaratri",
            image_prompt="Warm cream sunlit center pocket open, left devotee, right Shiva Lingam shrine, bottom lamps.",
        )

    monkeypatch.setattr(client, "generate", fake_generate)
    prof = load_reference_profile(BASE_DIR, "festival_chhath_editorial")
    assert prof is not None

    diwali_brief = adapt_event_to_reference(
        event_name="Diwali",
        event_type="FESTIVAL",
        event_date="2027-11-01",
        headline="Happy Diwali",
        subtext="Wishing you light and prosperity.",
        brand_tone="warm, professional",
        profile=prof,
    )
    assert diwali_brief["reference_id"] == "festival_chhath_editorial"
    assert diwali_brief["master_template"] == "chhath_editorial_master"
    assert diwali_brief["logo_position"] == "top_center"
    assert "no text" in diwali_brief["image_prompt"].lower()

    shiv_brief = adapt_event_to_reference(
        event_name="Maha Shivaratri",
        event_type="OBSERVANCE",
        event_date="2027-03-06",
        headline="Happy Maha Shivaratri",
        subtext="May Lord Shiva bless you with peace.",
        brand_tone="respectful, warm",
        profile=prof,
    )
    assert shiv_brief["reference_id"] == "festival_chhath_editorial"
    assert "Shiva Lingam" in shiv_brief["supporting_visual_subjects"]
    assert any("negative_space_keep_clean" in s for s in seen_payloads[0]["spatial_constraints"])


def test_run_design_brief_step_uses_explicit_reference_id(monkeypatch):
    def fake_generate(system_prompt, user_text, schema, purpose, data_category):
        data = json.loads(user_text)
        assert data["reference_id"] == "corporate_engineers_day"
        return EventAdaptationOutput(
            visual_concept="Corporate tribute",
            main_visual_subject="Central engineer portrait",
            supporting_visual_subjects="Modern dam and bridge backdrop",
            foreground_elements="Blueprints and books on lower left",
            decorative_details="Clean white lower fade",
            greeting_eyebrow="HAPPY",
            ribbon_label="15 September",
            image_prompt="Scenic bridge and dam upper backdrop fading to clean white lower half.",
        )

    monkeypatch.setattr(client, "generate", fake_generate)
    ev = CalendarEvent(
        id="engineers-day",
        name="Engineer's Day",
        date=datetime.date(2027, 9, 15),
        region="India",
        type="corporate",
        note="Honoring Sir M. Visvesvaraya.",
    )
    brief, refs_used, notice = run_design_brief_step(
        BASE_DIR,
        ev,
        {"event_type": "COMPANY_EVENT"},
        {"poster_headline": "Happy Engineer's Day", "poster_subtext": "Building a smarter tomorrow."},
        {"tone": "professional", "references_approved": True},
        "gemini-3.1-flash-lite",
        reference_id="corporate_engineers_day",
    )
    assert refs_used is True
    assert brief["reference_id"] == "corporate_engineers_day"
    assert "corporate_engineers_day" in notice

