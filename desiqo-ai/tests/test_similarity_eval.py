"""Phase 5 tests: 7-dimension Reference Similarity Evaluation Engine."""
from pathlib import Path

from PIL import Image

from design_system.reference_intel import load_reference_profile
from design_system.similarity_eval import (
    DEFAULT_WEIGHTS,
    evaluate_reference_similarity,
    generate_side_by_side_comparison,
)
from pipeline_lib.imaging import find_logo, render_poster

BASE_DIR = Path(__file__).resolve().parent.parent


def test_weights_sum_to_100_percent():
    assert abs(sum(DEFAULT_WEIGHTS.values()) - 1.0) < 1e-6


def test_similarity_evaluator_scores_and_detects_deviations(tmp_path):
    prof = load_reference_profile(BASE_DIR, "festival_chhath_editorial")
    assert prof is not None

    bg = tmp_path / "bg.png"
    Image.new("RGB", (1080, 1080), (247, 227, 212)).save(bg)
    out = tmp_path / "poster.png"
    meta = render_poster(
        bg_path=bg,
        headline="Happy Diwali",
        subtext="May the festival of lights bring peace and joy.",
        company_name="Kalpanaaa Software Solutions",
        logo_path=find_logo(BASE_DIR),
        out_path=out,
        design_brief={"ribbon_label": "Festival of Lights"},
        eyebrow="Wishes You",
        brand_contact={"website": "www.kalpanaaa.com", "instagram": "@kalpanaaa_tech"},
        reference_profile=prof,
        base_dir=BASE_DIR,
    )

    report = evaluate_reference_similarity(
        poster_path=out,
        render_meta=meta,
        profile=prof,
        base_dir=BASE_DIR,
        use_vision=False,
    )
    assert report.evaluation_mode == "deterministic_geometric_and_cv"
    assert report.human_verified is False
    assert set(report.dimension_scores.keys()) == set(DEFAULT_WEIGHTS.keys())
    assert report.overall_similarity_pct > 70.0

    # Deliberately corrupt logo placement and headline box -> evaluator must detect deviations
    bad_meta = {
        **meta,
        "logo_placement": "bottom_right",
        "logo_box": [850, 880, 1050, 940],
        "headline_box": [10, 700, 300, 800],
        "headline_contrast": 2.1,
    }
    bad_report = evaluate_reference_similarity(
        poster_path=out,
        render_meta=bad_meta,
        profile=prof,
        base_dir=BASE_DIR,
        use_vision=False,
    )
    assert bad_report.overall_similarity_pct < report.overall_similarity_pct
    assert "ADJUST_LOGO_PLACEMENT" in bad_report.recommended_corrections
    assert "ADJUST_HEADLINE_POSITION" in bad_report.recommended_corrections
    assert "BOOST_NEGATIVE_SPACE_SCRIM" in bad_report.recommended_corrections

    comp = tmp_path / "side_by_side.png"
    generate_side_by_side_comparison(
        BASE_DIR / prof.source_image_path,
        out,
        comp,
        similarity_pct=report.overall_similarity_pct,
    )
    assert comp.is_file()

