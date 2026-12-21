"""Phase 2 tests for Reference Design Intelligence Engine."""
import json
from pathlib import Path

from PIL import Image
import pytest

from design_system.composition import NormalizedBox
from design_system.reference_intel import (
    ReferenceDesignProfile,
    _VisionExtractedSpec,
    analyze_and_cache_reference,
    extract_cv_metrics,
    load_reference_profile,
    load_reference_registry,
    select_reference,
)


def _make_sample_ref(path: Path, color: tuple[int, int, int]) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.new("RGB", (1080, 1080), color).save(path)
    return path


def test_cv_metrics_and_caching(tmp_path, monkeypatch):
    ref_img = _make_sample_ref(tmp_path / "brand" / "references" / "diwali_ref.png", (245, 220, 195))
    cv = extract_cv_metrics(ref_img)
    assert cv["width_px"] == 1080
    assert cv["height_px"] == 1080
    assert cv["temperature"] == "warm"

    calls = {"n": 0}

    def fake_vision(**kwargs):
        calls["n"] += 1
        return _VisionExtractedSpec(
            category="festival_cultural",
            design_archetype="centered_devotional_editorial",
            master_template="chhath_editorial_master",
            logo_box=NormalizedBox(x1=0.31, y1=0.02, x2=0.69, y2=0.15),
            logo_placement="top_center",
            logo_orientation="stacked",
            footer_box=NormalizedBox(x1=0.0, y1=0.94, x2=1.0, y2=1.0),
            footer_structure="contact_bar",
            headline_box=NormalizedBox(x1=0.24, y1=0.18, x2=0.76, y2=0.40),
            supporting_text_box=NormalizedBox(x1=0.26, y1=0.41, x2=0.74, y2=0.55),
            eyebrow_box=NormalizedBox(x1=0.35, y1=0.15, x2=0.65, y2=0.18),
            font_classification="serif",
            font_family_hint="Playfair Display",
            font_weight="bold",
            text_alignment="center",
            decorative_text_treatments=["sunburst_arc", "maroon_ribbon_badge"],
            main_subject_box=NormalizedBox(x1=0.0, y1=0.22, x2=0.24, y2=0.90),
            secondary_subject_box=NormalizedBox(x1=0.76, y1=0.28, x2=1.0, y2=0.76),
            foreground_box=NormalizedBox(x1=0.20, y1=0.66, x2=0.96, y2=0.93),
            negative_space_box=NormalizedBox(x1=0.24, y1=0.16, x2=0.76, y2=0.62),
            subject_scale="framing",
            background_depth="warm_sunlit_wall",
            decorative_objects=["marigold_garlands", "green_leaves", "diyas"],
            lighting="warm_sunlit",
            shadows="soft_ambient",
            visual_hierarchy=["logo", "headline", "subtext", "foreground"],
            focal_point_norm=(0.5, 0.35),
            dominant_colors=["#F7E3D4", "#7A1C24", "#C69749"],
            secondary_colors=["#EDCDB8"],
            accent_colors=["#C69749"],
            background_gradient="warm_cream_radial",
            contrast_level="high",
            saturation_level="balanced",
            temperature="warm",
            overall_mood="devotional_warm",
            has_border=True,
            border_style="double_gold_line",
            has_corner_ornaments=True,
            corner_style="gold_scrollwork",
            divider_style="thin_gold_diamond",
            ornaments=["corner_filigree"],
            decorative_symbols=["sunburst"],
            footer_separator="pipe",
        )

    monkeypatch.setattr("design_system.reference_intel._call_gemini_with_parts", fake_vision)

    prof1 = analyze_and_cache_reference(ref_img, tmp_path, reference_id="festival_chhath_editorial")
    assert calls["n"] == 1
    assert prof1.master_template == "chhath_editorial_master"
    assert prof1.brand.logo_orientation == "stacked"

    # Second call with unchanged image must use cache, NOT call Gemini again
    prof2 = analyze_and_cache_reference(ref_img, tmp_path, reference_id="festival_chhath_editorial")
    assert calls["n"] == 1
    assert prof2.source_sha256 == prof1.source_sha256

    reg = load_reference_registry(tmp_path)
    assert len(reg) == 1
    assert reg[0].reference_id == "festival_chhath_editorial"

    selected = select_reference(tmp_path, event_type="FESTIVAL")
    assert selected is not None
    assert selected.reference_id == "festival_chhath_editorial"

    explicit = select_reference(tmp_path, reference_id="festival_chhath_editorial")
    assert explicit is not None
    assert explicit.reference_id == "festival_chhath_editorial"

    with pytest.raises(ValueError):
        select_reference(tmp_path, reference_id="nonexistent_ref")

