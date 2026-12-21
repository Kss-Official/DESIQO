"""Phase 6 tests: Targeted Correction Engine."""
from pathlib import Path

from PIL import Image, ImageDraw

from design_system.correction_engine import run_targeted_corrections
from design_system.reference_intel import load_reference_profile
from pipeline_lib.imaging import find_logo

BASE_DIR = Path(__file__).resolve().parent.parent


def test_targeted_correction_improves_noisy_background_without_regen(tmp_path):
    prof = load_reference_profile(BASE_DIR, "festival_chhath_editorial")
    assert prof is not None

    # Create a high-contrast cluttered center background to trigger BOOST_NEGATIVE_SPACE_SCRIM
    bg = tmp_path / "noisy_bg.png"
    im = Image.new("RGB", (1080, 1080), (245, 240, 235))
    draw = ImageDraw.Draw(im)
    for x in range(250, 820, 30):
        draw.rectangle((x, 200, x + 15, 700), fill=(25, 20, 20))
    im.save(bg)

    out = tmp_path / "corrected.png"
    res = run_targeted_corrections(
        bg_path=bg,
        profile=prof,
        headline="Happy Diwali",
        subtext="Wishing you peace, light, and prosperity.",
        company_name="Kalpanaaa Software Solutions",
        logo_path=find_logo(BASE_DIR),
        out_path=out,
        eyebrow="Wishes You",
        ribbon_label="Festival of Lights",
        brand_contact={"website": "www.kalpanaaa.com"},
        base_dir=BASE_DIR,
        max_iterations=2,
        use_vision=False,
    )
    assert res["human_review_required"] is True
    assert len(res["history"]) >= 2
    assert "BOOST_NEGATIVE_SPACE_SCRIM" in res["history"][0]["recommended_corrections"]
    assert "BOOST_NEGATIVE_SPACE_SCRIM" not in res["history"][-1]["recommended_corrections"]
    best_score = res["best_report"]["overall_similarity_pct"]
    assert best_score == max(h["overall_similarity_pct"] for h in res["history"])
