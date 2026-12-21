"""Phase 4: Event-Specific Adaptation Engine constrained by ReferenceDesignProfile."""
import json
from pathlib import Path

from pydantic import BaseModel

from app.ai import client
from app.config import settings
from design_system.categories import get_category_rules
from design_system.reference_intel import CreativeCategory, ReferenceDesignProfile

ADAPTATION_PROMPT = """You are the Event Adaptation Director for DESIQO.
Your job is to adapt a poster's artwork and event-specific elements to a new event WHILE PRESERVING
the selected ReferenceDesignProfile's exact layout, spatial pockets, lighting, and decorative language.

RULES:
1. NEVER change the reference's layout, logo placement, text alignment, or border style.
2. Keep the reference's negative_space_box completely open, clean, and uncluttered for typography.
3. Place main_visual_subject inside main_subject_box, supporting_visual_subjects inside
   secondary_subject_box (if any), and foreground_elements inside foreground_box (if any).
4. Replace ONLY event-specific objects (e.g. diyas/rangoli for Diwali; pine/lights for Christmas;
   trishul/diyas/bilva leaves for Maha Shivaratri; engineering instruments/portrait for Engineer's Day).
5. Respect cultural and religious accuracy. Never mix symbols from other festivals.
6. For corporate_commemorative or corporate_professional events, ALWAYS include a concrete,
   prominent focal visual subject in the upper/middle background (e.g. a dignified portrait,
   architectural landmark, glass trophy, or celebratory team/light sculpture) so the upper half
   is never an empty gradient sky.
7. NEVER include text-bearing props (labeled books, written blueprints, banners, signs, or
   notebooks) in image_prompt, as image models render garbled text. Explicitly forbid text,
   words, letters, watermarks, or logos."""


class EventAdaptationOutput(BaseModel):
    visual_concept: str
    main_visual_subject: str
    supporting_visual_subjects: str
    foreground_elements: str
    decorative_details: str
    greeting_eyebrow: str
    ribbon_label: str
    image_prompt: str


def _box_desc(name: str, box) -> str:
    if box is None:
        return f"{name}: none"
    return (
        f"{name}: x={int(box.x1 * 100)}%-{int(box.x2 * 100)}%, "
        f"y={int(box.y1 * 100)}%-{int(box.y2 * 100)}%"
    )


def adapt_event_to_reference(
    *,
    event_name: str,
    event_type: str,
    event_date: str,
    headline: str,
    subtext: str,
    brand_tone: str,
    profile: ReferenceDesignProfile,
    category: CreativeCategory | None = None,
    model_id: str | None = None,
    revision_feedback: str = "",
) -> dict:
    """Generate an event-specific DesignBrief dict locked to ReferenceDesignProfile geometry."""
    spatial_constraints = [
        _box_desc("negative_space_keep_clean", profile.composition.negative_space_box),
        _box_desc("main_subject_box", profile.composition.main_subject_box),
        _box_desc("secondary_subject_box", profile.composition.secondary_subject_box),
        _box_desc("foreground_box", profile.composition.foreground_box),
    ]
    eff_category: CreativeCategory = category or profile.category
    cat_rules = get_category_rules(eff_category)
    payload = {
        "event_name": event_name,
        "event_type": event_type,
        "event_date": event_date,
        "category": eff_category,
        "category_rules": {
            "tone_rules": cat_rules.tone_rules,
            "visual_rules": cat_rules.visual_rules,
            "content_focus": cat_rules.content_focus,
            "cta_guidance": cat_rules.cta_guidance,
        },
        "headline": headline,
        "subtext": subtext,
        "brand_tone": brand_tone,
        "reference_id": profile.reference_id,
        "design_archetype": profile.design_archetype,
        "background_depth": profile.composition.background_depth,
        "lighting": profile.composition.lighting,
        "palette": profile.color_atmosphere.dominant_colors,
        "decorative_language": profile.decorative.ornaments,
        "spatial_constraints": spatial_constraints,
        "revision_feedback": revision_feedback,
    }

    prev = settings.gemini_model
    settings.gemini_model = model_id or settings.gemini_model
    try:
        adapted: EventAdaptationOutput = client.generate(
            ADAPTATION_PROMPT,
            json.dumps(payload),
            EventAdaptationOutput,
            purpose="event_adaptation",
            data_category="public",
        )
    finally:
        settings.gemini_model = prev

    prompt = adapted.image_prompt.strip()
    if "no text" not in prompt.lower():
        prompt = prompt.rstrip(".") + ". No text, no words, no logos, no watermarks."

    return {
        "reference_id": profile.reference_id,
        "category": category or profile.category,
        "master_template": profile.master_template,
        "recommended_theme": "light_editorial",
        "visual_concept": adapted.visual_concept,
        "palette": profile.color_atmosphere.dominant_colors,
        "mood": profile.color_atmosphere.overall_mood,
        "composition": profile.design_archetype,
        "main_visual_subject": adapted.main_visual_subject,
        "supporting_visual_subjects": adapted.supporting_visual_subjects,
        "foreground_elements": adapted.foreground_elements,
        "decorative_details": adapted.decorative_details,
        "greeting_eyebrow": adapted.greeting_eyebrow,
        "eyebrow_text": adapted.greeting_eyebrow,
        "ribbon_label": adapted.ribbon_label,
        "image_prompt": prompt,
        "empty_space_at_bottom": False,
        "headline_alignment": profile.typography.text_alignment,
        "logo_position": profile.brand.logo_placement,
        "reference_profile": profile.model_dump(mode="json"),
    }

