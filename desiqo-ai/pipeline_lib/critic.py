"""Automated Design Critic: separates deterministic technical validation from visual quality."""
import json
from pathlib import Path
from typing import Literal

from PIL import Image, ImageStat
from pydantic import BaseModel

from app.ai import client
from design_system.typography import load_tokens
from pipeline_lib.ai_steps import _call_gemini_with_parts

CRITIC_PROMPT = """You are a senior Creative Director & Design Critic for DESIQO.
Inspect the rendered poster image alongside the design brief and brand rules.
Evaluate visual quality across:
- event_artwork_relevance (0-20)
- text_image_relationship (0-20)
- visual_hierarchy (0-20)
- composition (0-15)
- reference_fidelity (0-15)
- branding_consistency (0-10)
Flag any text overlap with focal subjects, low contrast, clipping, off-brand look,
garbled AI-drawn text inside the background artwork, or empty/featureless focal regions.
Set status to NEEDS_REVIEW if garbled AI background text or missing focal imagery is present.
You only flag issues; human approval remains mandatory."""


class VisionCritiqueOutput(BaseModel):
    event_artwork_relevance: int
    text_image_relationship: int
    visual_hierarchy: int
    composition: int
    reference_fidelity: int
    branding_consistency: int
    overall_score: int
    status: Literal["OK", "NEEDS_REVIEW"]
    strengths: list[str]
    issues: list[str]


def evaluate_poster_deterministic(
    poster_path: Path,
    render_meta: dict,
    design_brief: dict | None = None,
) -> dict:
    """Run measurable technical validation checks only (never fabricates visual-quality scores)."""
    tokens = load_tokens()
    if not poster_path.is_file():
        return {
            "technical_validation": {
                "status": "FAIL",
                "checks": {"asset_exists": False},
                "issues": [f"CRITIC: Missing poster asset {poster_path}"],
            },
            "visual_quality": {
                "evaluated": False,
                "mode": "not_evaluated_offline",
                "note": "Visual quality requires vision/human inspection; not scored offline.",
            },
            "status": "NEEDS_REVIEW",
            "issues": [f"CRITIC: Missing poster asset {poster_path}"],
        }

    with Image.open(poster_path) as im:
        w, h = im.size
        rgb = im.convert("RGB")
        std_all = sum(ImageStat.Stat(rgb).stddev[:3]) / 3.0

    issues: list[str] = []
    problematic_layers: list[str] = []
    dimensions_ok = (w, h) == (1080, 1080)
    if not dimensions_ok:
        issues.append(f"TECH: Invalid poster dimensions {w}x{h} (expected 1080x1080).")
        problematic_layers.append("canvas")

    logo_box = render_meta.get("logo_box")
    logo_placement = render_meta.get("logo_placement") or (design_brief or {}).get("logo_position") or "top_left"
    text_box = render_meta.get("text_box")
    footer_y_top = int(tokens["layout"]["footer"]["y_top"])
    logo_max_y = 210 if render_meta.get("theme") in (
        "chhath_editorial_master",
        "devotional_editorial",
        "devotional_poster",
        "festival_greeting",
    ) else 180
    if str(logo_placement).startswith("bottom_"):
        logo_bounds_ok = bool(
            logo_box and 0 <= logo_box[0] < logo_box[2] <= w and (h - 240) <= logo_box[1] < logo_box[3] <= footer_y_top
        )
    else:
        logo_bounds_ok = bool(
            logo_box and 0 <= logo_box[0] < logo_box[2] <= w and 0 <= logo_box[1] < logo_box[3] <= logo_max_y
        )
    logo_height_ok = True
    if not logo_bounds_ok:
        issues.append("TECH: Logo missing or outside safe brand zone.")
        problematic_layers.append("logo_region")
    elif (logo_box[3] - logo_box[1]) < 48 and render_meta.get("theme") != "dark_banner":
        logo_height_ok = False
        issues.append(f"TECH: Logo height {logo_box[3] - logo_box[1]}px is below 48px minimum readability.")
        problematic_layers.append("logo_region")

    text_bounds_ok = bool(
        text_box and 0 <= text_box[0] < text_box[2] <= w and 0 <= text_box[1] < text_box[3] <= h - 40
    )
    overlap = False
    if logo_box and text_box:
        lx1, ly1, lx2, ly2 = logo_box
        tx1, ty1, tx2, ty2 = text_box
        overlap = not (lx2 <= tx1 or tx2 <= lx1 or ly2 <= ty1 or ty2 <= ly1)
        if overlap:
            issues.append("TECH: Logo bounding box overlaps text zone.")
            problematic_layers.extend(["logo_region", "headline_region"])

    h_contrast = float(render_meta.get("headline_contrast", 0.0))
    s_contrast = float(render_meta.get("subtext_contrast", 0.0))
    contrast_ok = (
        h_contrast >= float(tokens["critic"]["wcag_headline_min"])
        and s_contrast >= float(tokens["critic"]["wcag_body_min"])
    )
    if not contrast_ok:
        issues.append(
            f"TECH: Contrast below WCAG target (headline={h_contrast}:1, subtext={s_contrast}:1)."
        )
        problematic_layers.append("headline_region")

    footer_box = render_meta.get("footer_box")
    token_footer_y = int(tokens["layout"]["footer"]["y_top"])
    effective_footer_y_top = int(footer_box[1]) if footer_box else token_footer_y
    footer_positioned_ok = True
    if text_box and text_box[3] > effective_footer_y_top:
        footer_positioned_ok = False
        issues.append("TECH: Text zone encroaches on footer strip.")
        problematic_layers.append("footer_region")

    footer_alignment_ok = True
    if footer_box:
        fx1, fy1, fx2, fy2 = footer_box
        min_fy1 = min(token_footer_y - 10, int(h * 0.92))
        if not (0 <= fx1 < fx2 <= w and fy1 >= min_fy1 and fy2 <= h and (fy2 - fy1) >= 40):
            footer_alignment_ok = False
            issues.append("TECH: Footer box misaligned or clipped.")
            problematic_layers.append("footer_region")

    logo_aspect_ratio_ok = True
    logo_safe_margins_ok = True
    if logo_box:
        lw = logo_box[2] - logo_box[0]
        lh = logo_box[3] - logo_box[1]
        ratio = lw / max(1, lh)
        if ratio < 0.8 or ratio > 10.0:
            logo_aspect_ratio_ok = False
            issues.append(f"TECH: Logo aspect ratio {ratio:.2f}:1 out of balanced range.")
            problematic_layers.append("logo_region")
        if logo_box[0] < 24 or logo_box[2] > w - 24 or logo_box[1] < 20 or logo_box[3] > footer_y_top - 6:
            logo_safe_margins_ok = False
            issues.append("TECH: Logo violates canvas safe margins.")
            problematic_layers.append("logo_region")

    border_clr = render_meta.get("logo_border_clearance_px")
    logo_border_ok = True if border_clr is None else int(border_clr) >= 8
    if not logo_border_ok:
        issues.append(f"TECH: Logo too close to poster border ({border_clr}px < 8px).")
        problematic_layers.append("logo_region")

    logo_clear_space_ok = logo_border_ok and not overlap
    if logo_box and text_box and not overlap:
        v_gap = text_box[1] - logo_box[3]
        if 0 <= v_gap < 10:
            logo_clear_space_ok = False
            issues.append(f"TECH: Insufficient clear space between logo and headline ({v_gap}px < 10px).")
            problematic_layers.append("logo_region")

    logo_bg_energy = render_meta.get("logo_decorative_overlap_energy")
    logo_decorative_overlap_ok = True if logo_bg_energy is None else float(logo_bg_energy) <= 24.0
    if not logo_decorative_overlap_ok:
        issues.append(f"TECH: Logo overlaps busy decorative elements (edge_energy={logo_bg_energy}).")
        problematic_layers.append("logo_region")

    logo_contrast_val = render_meta.get("logo_contrast")
    logo_visibility_ok = logo_height_ok and (True if (logo_contrast_val is None or float(logo_contrast_val) == 0.0) else float(logo_contrast_val) >= 3.0)
    if not logo_visibility_ok and logo_height_ok:
        issues.append(f"TECH: Logo contrast {logo_contrast_val}:1 below 3.0:1.")
        problematic_layers.append("logo_region")

    logo_variant_ok = bool(logo_box)
    expected_place = (design_brief or {}).get("logo_position")
    logo_placement_consistent_ok = True if not (expected_place and render_meta.get("logo_placement")) else (expected_place == render_meta.get("logo_placement"))

    text_clipping_ok = bool(
        not text_box or (text_box[0] >= 24 and text_box[2] <= w - 24 and text_box[1] >= 120 and text_box[3] <= footer_y_top)
    )
    if not text_clipping_ok:
        issues.append("TECH: Text bounding box approaches canvas edge or footer.")
        problematic_layers.append("headline_region")

    overlap_energy = render_meta.get("subject_overlap_energy")
    subject_text_overlap_ok = True
    if overlap_energy is not None and float(overlap_energy) > 26.0:
        subject_text_overlap_ok = False
        issues.append(f"TECH: Supporting text overlaps high-detail subject (edge_energy={overlap_energy}).")
        problematic_layers.append("supporting_text_region")

    margin_consistency_ok = bool(
        not text_box or (text_box[0] >= 36 and text_box[2] <= w - 36)
    )
    if std_all < 10.0:
        issues.append("TECH: Rendered image appears flat or blank.")
        problematic_layers.append("background_environment")

    tech_pass = (
        dimensions_ok
        and logo_bounds_ok
        and logo_height_ok
        and logo_aspect_ratio_ok
        and logo_safe_margins_ok
        and logo_clear_space_ok
        and logo_border_ok
        and logo_decorative_overlap_ok
        and logo_visibility_ok
        and logo_variant_ok
        and logo_placement_consistent_ok
        and text_bounds_ok
        and text_clipping_ok
        and not overlap
        and contrast_ok
        and footer_positioned_ok
        and footer_alignment_ok
        and subject_text_overlap_ok
        and margin_consistency_ok
        and std_all >= 10.0
    )

    return {
        "technical_validation": {
            "status": "PASS" if tech_pass else "FAIL",
            "checks": {
                "asset_exists": True,
                "dimensions_ok": dimensions_ok,
                "logo_bounds_ok": logo_bounds_ok,
                "logo_height_ok": logo_height_ok,
                "logo_aspect_ratio_ok": logo_aspect_ratio_ok,
                "logo_safe_margins_ok": logo_safe_margins_ok,
                "logo_clear_space_ok": logo_clear_space_ok,
                "logo_border_ok": logo_border_ok,
                "logo_decorative_overlap_ok": logo_decorative_overlap_ok,
                "logo_visibility_ok": logo_visibility_ok,
                "logo_variant_ok": logo_variant_ok,
                "logo_placement_consistent_ok": logo_placement_consistent_ok,
                "text_bounds_ok": text_bounds_ok,
                "text_clipping_ok": text_clipping_ok,
                "no_logo_text_overlap": not overlap,
                "subject_text_overlap_ok": subject_text_overlap_ok,
                "contrast_ok": contrast_ok,
                "headline_contrast": h_contrast,
                "subtext_contrast": s_contrast,
                "margin_consistency_ok": margin_consistency_ok,
                "footer_positioned_ok": footer_positioned_ok,
                "footer_alignment_ok": footer_alignment_ok,
            },
            "issues": issues,
            "problematic_layers": sorted(set(problematic_layers)),
        },
        "visual_quality": {
            "evaluated": False,
            "mode": "not_evaluated_offline",
            "note": "Visual quality is not scored by deterministic code; requires Vision or human review.",
        },
        "status": "OK" if tech_pass else "NEEDS_REVIEW",
        "issues": issues,
    }


def evaluate_poster_with_vision(
    poster_path: Path,
    render_meta: dict,
    design_brief: dict | None,
    model_id: str,
) -> dict:
    """Run deterministic technical checks + optional Gemini Vision visual-quality evaluation."""
    result = evaluate_poster_deterministic(poster_path, render_meta, design_brief)
    threshold = int(load_tokens()["critic"]["min_acceptance_score"])
    try:
        with Image.open(poster_path) as im:
            rgb = im.convert("RGB")
            payload = json.dumps(
                {
                    "technical_validation": result["technical_validation"],
                    "recommended_theme": (design_brief or {}).get("recommended_theme"),
                }
            )
            vision_out = _call_gemini_with_parts(
                model_id=model_id,
                system_prompt=CRITIC_PROMPT,
                contents=[payload, rgb],
                schema=VisionCritiqueOutput,
                purpose="design_critic",
                data_category="public",
            )
        result["visual_quality"] = {
            "evaluated": True,
            "mode": "gemini_vision",
            **vision_out.model_dump(mode="json"),
        }
        if vision_out.status == "NEEDS_REVIEW" or vision_out.overall_score < threshold:
            result["status"] = "NEEDS_REVIEW"
            result["issues"].extend(vision_out.issues)
    except (client.QuotaExhausted, client.AIError) as exc:
        result["visual_quality"]["vision_error"] = str(exc)
    return result
