"""Phase 7: Multi-Category Creative Intelligence (6 categories, reference-first priority)."""
from pydantic import BaseModel

from design_system.reference_intel import CreativeCategory


class CategoryRules(BaseModel):
    category: CreativeCategory
    label: str
    default_reference_id: str
    tone_rules: str
    visual_rules: str
    content_focus: str
    cta_guidance: str


CATEGORY_CATALOG: dict[CreativeCategory, CategoryRules] = {
    "festival_cultural": CategoryRules(
        category="festival_cultural",
        label="Festival & Cultural",
        default_reference_id="festival_chhath_editorial",
        tone_rules="Warm, respectful, culturally accurate, never overly salesy.",
        visual_rules="Replace only event-specific lamps, florals, and devotional/cultural motifs inside reference subject zones.",
        content_focus="Festive greeting, cultural significance, and warm community wishes.",
        cta_guidance="Optional gentle greeting; no aggressive discounts.",
    ),
    "corporate_professional": CategoryRules(
        category="corporate_professional",
        label="Corporate & Professional",
        default_reference_id="corporate_engineers_day",
        tone_rules="Authoritative, respectful, credible, milestone-oriented.",
        visual_rules="Preserve subject-led composition, clean lower fade, and structured service/company footer.",
        content_focus="Tribute, milestone, leadership quote, or institutional recognition.",
        cta_guidance="Subtle brand sign-off or professional engagement prompt.",
    ),
    "marketing_promotional": CategoryRules(
        category="marketing_promotional",
        label="Marketing & Promotional",
        default_reference_id="festival_ganesh_asymmetric",
        tone_rules="Clear, value-driven, energetic, benefit-focused without unverified claims.",
        visual_rules="Highlight product/offer focal artwork in main_subject_box while keeping headline/CTA pocket crisp.",
        content_focus="Value proposition, key benefit, and clear call to action.",
        cta_guidance="Direct action (Learn more, Book a demo, Explore now).",
    ),
    "trending_social": CategoryRules(
        category="trending_social",
        label="Trending & Social Media",
        default_reference_id="festival_ganesh_asymmetric",
        tone_rules="Conversational, timely, concise, shareable.",
        visual_rules="High-clarity focal visual with bold, scannable headline inside reference pocket.",
        content_focus="Timely hook and relatable takeaway.",
        cta_guidance="Invite comments, shares, or saves.",
    ),
    "educational_informational": CategoryRules(
        category="educational_informational",
        label="Educational & Informational",
        default_reference_id="corporate_engineers_day",
        tone_rules="Clear, structured, informative, jargon-free.",
        visual_rules="Clean visual metaphor in subject zone with high-readability text region.",
        content_focus="Key fact, tip, or concise explainer grounded in verified facts.",
        cta_guidance="Save for later or visit resource.",
    ),
    "inspirational_storytelling": CategoryRules(
        category="inspirational_storytelling",
        label="Inspirational & Storytelling",
        default_reference_id="corporate_engineers_day",
        tone_rules="Uplifting, authentic, human-centered.",
        visual_rules="Warm atmospheric depth and expressive focal subject without cluttering text.",
        content_focus="Purpose, perseverance, or human impact story.",
        cta_guidance="Reflective question or subtle brand resonance.",
    ),
}


def get_category_rules(category: CreativeCategory) -> CategoryRules:
    return CATEGORY_CATALOG[category]

