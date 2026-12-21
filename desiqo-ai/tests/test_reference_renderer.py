"""Phase 3 tests: deterministic ReferenceDesignProfile-based rendering."""
from pathlib import Path

from PIL import Image

from design_system.reference_intel import load_reference_profile
from pipeline_lib.critic import evaluate_poster_deterministic
from pipeline_lib.imaging import find_logo, render_poster

BASE_DIR = Path(__file__).resolve().parent.parent


def test_render_all_cached_reference_profiles(tmp_path):
    bg = tmp_path / "bg.png"
    Image.new("RGB", (1080, 1080), (242, 224, 208)).save(bg)
    logo = find_logo(BASE_DIR)

    for ref_id, expected_place in (
        ("festival_chhath_editorial", "top_center"),
        ("festival_ganesh_asymmetric", "top_left"),
        ("corporate_engineers_day", "top_left"),
    ):
        prof = load_reference_profile(BASE_DIR, ref_id)
        assert prof is not None
        out = tmp_path / f"poster_{ref_id}.png"
        meta = render_poster(
            bg_path=bg,
            headline="Happy Diwali",
            subtext="May the festival of lights bring peace and prosperity to your team.",
            company_name="Kalpanaaa Software Solutions",
            logo_path=logo,
            out_path=out,
            design_brief={"ribbon_label": "November 2027"},
            eyebrow="Wishes You",
            brand_contact={"website": "www.kalpanaaa.com", "instagram": "@kalpanaaa_tech"},
            reference_profile=prof,
            base_dir=BASE_DIR,
        )
        assert out.is_file()
        assert meta["reference_id"] == ref_id
        assert meta["logo_placement"] == expected_place
        assert meta["headline_contrast"] >= 4.5
        assert meta["subtext_contrast"] >= 4.5
        critic = evaluate_poster_deterministic(out, meta)
        assert critic["technical_validation"]["checks"]["dimensions_ok"] is True
        assert critic["technical_validation"]["checks"]["no_logo_text_overlap"] is True
        assert critic["technical_validation"]["checks"]["footer_positioned_ok"] is True

