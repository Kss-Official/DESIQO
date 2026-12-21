"""Phase 7 tests: Multi-Category Creative Intelligence (all 6 categories)."""
from pathlib import Path

from design_system.categories import CATEGORY_CATALOG, get_category_rules
from design_system.reference_intel import CreativeCategory, select_reference

BASE_DIR = Path(__file__).resolve().parent.parent


def test_all_six_categories_configured():
    expected: set[CreativeCategory] = {
        "festival_cultural",
        "corporate_professional",
        "marketing_promotional",
        "trending_social",
        "educational_informational",
        "inspirational_storytelling",
    }
    assert set(CATEGORY_CATALOG.keys()) == expected
    for cat in expected:
        rules = get_category_rules(cat)
        assert rules.default_reference_id
        prof = select_reference(BASE_DIR, category=cat)
        assert prof is not None
        assert prof.reference_id == rules.default_reference_id or prof.category == cat

