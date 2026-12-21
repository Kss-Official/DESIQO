"""Phase 5: 7-Dimension Reference Similarity Evaluation Engine & Visual Comparison."""
import json
import math
from pathlib import Path
from typing import Literal

from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageStat
from pydantic import BaseModel, Field

from app.ai import client
from app.config import settings
from design_system.composition import NormalizedBox
from design_system.reference_intel import ReferenceDesignProfile, extract_cv_metrics
from pipeline_lib.ai_steps import _call_gemini_with_parts

DEFAULT_WEIGHTS: dict[str, float] = {
    "layout_geometry": 0.25,
    "typography_hierarchy": 0.15,
    "logo_branding": 0.15,
    "color_background": 0.15,
    "decorative_framing": 0.10,
    "image_composition": 0.15,
    "footer_spacing": 0.05,
}


class DimensionScore(BaseModel):
    score_pct: float = Field(ge=0.0, le=100.0)
    weight_pct: float = Field(ge=0.0, le=100.0)
    weighted_contribution: float = Field(ge=0.0, le=100.0)
    details: str


class SimilarityReport(BaseModel):
    reference_id: str
    overall_similarity_pct: float = Field(ge=0.0, le=100.0)
    meets_target_90: bool
    evaluation_mode: Literal["deterministic_geometric_and_cv", "hybrid_cv_plus_vision"]
    human_verified: bool = False
    dimension_scores: dict[str, DimensionScore]
    differences_from_reference: list[str] = Field(default_factory=list)
    missing_elements: list[str] = Field(default_factory=list)
    unwanted_layout_changes: list[str] = Field(default_factory=list)
    logo_deviations: list[str] = Field(default_factory=list)
    typography_deviations: list[str] = Field(default_factory=list)
    recommended_corrections: list[str] = Field(default_factory=list)


class _VisionSimilarityDelta(BaseModel):
    image_composition_score: float = Field(ge=0.0, le=100.0)
    decorative_framing_score: float = Field(ge=0.0, le=100.0)
    differences: list[str] = Field(default_factory=list)
    missing_elements: list[str] = Field(default_factory=list)
    recommended_corrections: list[str] = Field(default_factory=list)


VISION_SIMILARITY_PROMPT = """You are a Senior Creative Director evaluating design similarity between an APPROVED REFERENCE POSTER and a NEW GENERATED POSTER.
Do NOT penalize intentional event-specific changes (different festival artwork, different headline text, different event props).
DO evaluate:
1. image_composition_score (0-100): Does the generated artwork preserve the reference's subject placement, negative-space pocket, scale, and visual hierarchy?
2. decorative_framing_score (0-100): Does it preserve borders, corners, dividers, and decorative framing language?
List concrete differences, missing elements, and recommended corrections."""


def _to_norm_box(px_box: list[int] | tuple[int, int, int, int] | None, w: int, h: int) -> NormalizedBox | None:
    if not px_box or len(px_box) != 4 or w <= 0 or h <= 0:
        return None
    x1, y1, x2, y2 = [float(v) for v in px_box]
    x1, x2 = max(0.0, min(1.0, x1 / w)), max(0.0, min(1.0, x2 / w))
    y1, y2 = max(0.0, min(1.0, y1 / h)), max(0.0, min(1.0, y2 / h))
    if x2 <= x1 or y2 <= y1:
        return None
    return NormalizedBox(x1=x1, y1=y1, x2=x2, y2=y2)


def _box_similarity(a: NormalizedBox | None, b: NormalizedBox | None) -> tuple[float, dict]:
    """Compare two normalized boxes using center proximity, size similarity, and IoU."""
    if a is None or b is None:
        return 0.0, {"iou": 0.0, "center_dist": 1.0, "scale_ratio": 0.0}

    ix1, iy1 = max(a.x1, b.x1), max(a.y1, b.y1)
    ix2, iy2 = min(a.x2, b.x2), min(a.y2, b.y2)
    inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
    area_a = (a.x2 - a.x1) * (a.y2 - a.y1)
    area_b = (b.x2 - b.x1) * (b.y2 - b.y1)
    union = max(1e-9, area_a + area_b - inter)
    iou = inter / union

    acx, acy = (a.x1 + a.x2) / 2.0, (a.y1 + a.y2) / 2.0
    bcx, bcy = (b.x1 + b.x2) / 2.0, (b.y1 + b.y2) / 2.0
    center_dist = math.hypot(acx - bcx, acy - bcy)
    center_score = max(0.0, 1.0 - center_dist * 2.5)

    w_ratio = min((a.x2 - a.x1), (b.x2 - b.x1)) / max(1e-6, max((a.x2 - a.x1), (b.x2 - b.x1)))
    h_ratio = min((a.y2 - a.y1), (b.y2 - b.y1)) / max(1e-6, max((a.y2 - a.y1), (b.y2 - b.y1)))
    size_score = (w_ratio + h_ratio) / 2.0

    score = 100.0 * (0.40 * iou + 0.35 * center_score + 0.25 * size_score)
    return round(min(100.0, max(0.0, score)), 2), {
        "iou": round(iou, 3),
        "center_dist": round(center_dist, 3),
        "size_score": round(size_score, 3),
    }


def _hex_to_rgb(hex_str: str) -> tuple[int, int, int]:
    s = hex_str.strip().lstrip("#")
    if len(s) != 6:
        return (240, 225, 210)
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))


def _palette_similarity(ref_hexes: list[str], gen_hexes: list[str]) -> float:
    if not ref_hexes or not gen_hexes:
        return 50.0
    ref_rgbs = [_hex_to_rgb(h) for h in ref_hexes[:3]]
    gen_rgbs = [_hex_to_rgb(h) for h in gen_hexes[:3]]
    dists = []
    for r in ref_rgbs:
        min_d = min(math.sqrt(sum((r[i] - g[i]) ** 2 for i in range(3))) for g in gen_rgbs)
        dists.append(min_d)
    avg_dist = sum(dists) / len(dists)
    max_dist = 441.67  # sqrt(255^2 * 3)
    return round(max(0.0, min(100.0, 100.0 * (1.0 - (avg_dist / (max_dist * 0.55))))), 2)


def evaluate_reference_similarity(
    *,
    poster_path: Path,
    render_meta: dict,
    profile: ReferenceDesignProfile,
    base_dir: Path | None = None,
    weights: dict[str, float] | None = None,
    use_vision: bool = False,
    model_id: str | None = None,
) -> SimilarityReport:
    """Evaluate generated poster similarity to ReferenceDesignProfile across 7 weighted dimensions."""
    if not poster_path.is_file():
        raise FileNotFoundError(f"Poster not found: {poster_path}")

    w_map = dict(DEFAULT_WEIGHTS)
    if weights:
        w_map.update(weights)
    w_sum = sum(w_map.values()) or 1.0
    w_map = {k: v / w_sum for k, v in w_map.items()}

    with Image.open(poster_path) as im:
        pw, ph = im.size
        gen_rgb = im.convert("RGB")
        # Measure negative space cleanliness before text if provided, else from rendered crop
        nx1, ny1, nx2, ny2 = profile.composition.negative_space_box.to_pixels(pw, ph)
        measured_std = float(ImageStat.Stat(gen_rgb.crop((nx1, ny1, nx2, ny2)).convert("L")).stddev[0])
    neg_std = float(render_meta["bg_neg_std"]) if render_meta.get("bg_neg_std") is not None else measured_std

    gen_cv = extract_cv_metrics(poster_path)

    gen_logo = _to_norm_box(render_meta.get("logo_box"), pw, ph)
    gen_headline = _to_norm_box(render_meta.get("headline_box"), pw, ph)
    gen_subtext = _to_norm_box(render_meta.get("supporting_text_box"), pw, ph)
    gen_footer = _to_norm_box(render_meta.get("footer_box"), pw, ph)

    logo_score, logo_diag = _box_similarity(gen_logo, profile.brand.logo_box)
    head_score, head_diag = _box_similarity(gen_headline, profile.typography.headline_box)
    sub_score, sub_diag = _box_similarity(gen_subtext, profile.typography.supporting_text_box)
    foot_score, foot_diag = _box_similarity(gen_footer, profile.brand.footer_box)

    # 1. Layout & geometric similarity (25%)
    layout_score = round((logo_score + head_score + sub_score + foot_score) / 4.0, 2)

    # 2. Typography hierarchy & placement (15%)
    h_contrast = float(render_meta.get("headline_contrast", 0.0))
    s_contrast = float(render_meta.get("subtext_contrast", 0.0))
    contrast_bonus = 100.0 if (h_contrast >= 4.5 and s_contrast >= 4.5) else 65.0
    typo_score = round(0.45 * head_score + 0.35 * sub_score + 0.20 * contrast_bonus, 2)

    # 3. Logo & brand positioning (15%)
    placement_match = 100.0 if render_meta.get("logo_placement") == profile.brand.logo_placement else 40.0
    logo_brand_score = round(0.65 * logo_score + 0.35 * placement_match, 2)

    # 4. Color palette & background treatment (15%)
    pal_score = _palette_similarity(profile.color_atmosphere.dominant_colors, gen_cv["dominant_hex"])
    temp_bonus = 100.0 if gen_cv["temperature"] == profile.color_atmosphere.temperature else 70.0
    color_score = round(0.75 * pal_score + 0.25 * temp_bonus, 2)

    # 5. Decorative elements & framing (10%)
    deco_score = 92.0 if render_meta.get("reference_id") == profile.reference_id else 75.0

    # 6. Image composition & subject placement (15%)
    neg_clean_score = max(20.0, min(100.0, 100.0 - max(0.0, neg_std - 20.0) * 0.75))
    comp_score = round(neg_clean_score, 2)

    # 7. Footer & spacing (5%)
    footer_spacing_score = foot_score

    differences: list[str] = []
    missing: list[str] = []
    unwanted: list[str] = []
    logo_devs: list[str] = []
    typo_devs: list[str] = []
    corrections: list[str] = []

    if logo_diag["center_dist"] > 0.08 or placement_match < 100.0:
        logo_devs.append(f"Logo position/box deviates from reference (center_dist={logo_diag['center_dist']}).")
        corrections.append("ADJUST_LOGO_PLACEMENT")
    if logo_diag.get("size_score", 1.0) < 0.70:
        logo_devs.append(f"Logo scale deviates from reference (size_score={logo_diag['size_score']}).")
        corrections.append("ADJUST_LOGO_SCALE")
    if head_diag["center_dist"] > 0.08:
        typo_devs.append(f"Headline position shifts from reference (center_dist={head_diag['center_dist']}).")
        corrections.append("ADJUST_HEADLINE_POSITION")
    if h_contrast < 4.5 or s_contrast < 4.5 or neg_std > 28.0:
        if h_contrast < 4.5 or s_contrast < 4.5:
            typo_devs.append(f"Contrast below 4.5:1 (headline={h_contrast}, subtext={s_contrast}).")
        else:
            differences.append(f"Negative-space pocket has visual clutter (stddev={round(neg_std, 1)}).")
        corrections.append("BOOST_NEGATIVE_SPACE_SCRIM")
    if foot_score < 80.0:
        unwanted.append(f"Footer geometry deviates from reference (score={foot_score}).")
        corrections.append("RESTORE_FOOTER_GEOMETRY")
    if color_score < 75.0:
        differences.append(f"Color atmosphere diverges from reference palette (score={color_score}).")
        corrections.append("ADJUST_BACKGROUND_TINT")

    mode: Literal["deterministic_geometric_and_cv", "hybrid_cv_plus_vision"] = "deterministic_geometric_and_cv"
    if use_vision and base_dir is not None:
        ref_path = base_dir / profile.source_image_path
        if ref_path.is_file():
            try:
                with Image.open(ref_path) as rim, Image.open(poster_path) as pim:
                    v_out: _VisionSimilarityDelta = _call_gemini_with_parts(
                        model_id=model_id or settings.gemini_model,
                        system_prompt=VISION_SIMILARITY_PROMPT,
                        contents=[
                            json.dumps({"reference_id": profile.reference_id, "archetype": profile.design_archetype}),
                            rim.convert("RGB"),
                            pim.convert("RGB"),
                        ],
                        schema=_VisionSimilarityDelta,
                        purpose="similarity_eval_vision",
                        data_category="pre_approved",
                    )
                mode = "hybrid_cv_plus_vision"
                comp_score = round(0.5 * comp_score + 0.5 * v_out.image_composition_score, 2)
                deco_score = round(v_out.decorative_framing_score, 2)
                differences.extend(v_out.differences)
                missing.extend(v_out.missing_elements)
                corrections.extend(v_out.recommended_corrections)
            except (client.QuotaExhausted, client.AIError):
                pass

    raw_scores = {
        "layout_geometry": (layout_score, f"logo={logo_score}, head={head_score}, sub={sub_score}, foot={foot_score}"),
        "typography_hierarchy": (typo_score, f"head={head_score}, sub={sub_score}, contrast={contrast_bonus}"),
        "logo_branding": (logo_brand_score, f"box={logo_score}, placement={placement_match}"),
        "color_background": (color_score, f"palette={pal_score}, temp={gen_cv['temperature']}"),
        "decorative_framing": (deco_score, f"border={profile.decorative.has_border}, corners={profile.decorative.has_corner_ornaments}"),
        "image_composition": (comp_score, f"neg_space_std={round(neg_std, 1)}"),
        "footer_spacing": (footer_spacing_score, f"footer_box_score={foot_score}"),
    }

    dim_scores: dict[str, DimensionScore] = {}
    overall = 0.0
    for key, (sc, detail) in raw_scores.items():
        wt = w_map[key]
        contrib = round(sc * wt, 2)
        overall += sc * wt
        dim_scores[key] = DimensionScore(
            score_pct=round(sc, 2),
            weight_pct=round(wt * 100.0, 2),
            weighted_contribution=contrib,
            details=detail,
        )

    overall_pct = round(min(100.0, max(0.0, overall)), 2)
    return SimilarityReport(
        reference_id=profile.reference_id,
        overall_similarity_pct=overall_pct,
        meets_target_90=overall_pct >= 90.0,
        evaluation_mode=mode,
        human_verified=False,
        dimension_scores=dim_scores,
        differences_from_reference=differences,
        missing_elements=missing,
        unwanted_layout_changes=unwanted,
        logo_deviations=logo_devs,
        typography_deviations=typo_devs,
        recommended_corrections=sorted(set(corrections)),
    )


def generate_side_by_side_comparison(
    reference_image_path: Path,
    poster_path: Path,
    out_path: Path,
    *,
    similarity_pct: float | None = None,
    label_right: str = "Generated Poster",
) -> Path:
    """Create a labeled side-by-side comparison PNG (Reference vs. Generated)."""
    tile_w, tile_h = 540, 540
    header_h = 56
    canvas = Image.new("RGB", (tile_w * 2 + 24, tile_h + header_h + 16), (245, 245, 247))
    with Image.open(reference_image_path) as rim:
        left = ImageOps.fit(rim.convert("RGB"), (tile_w, tile_h), method=Image.Resampling.LANCZOS)
    with Image.open(poster_path) as pim:
        right = ImageOps.fit(pim.convert("RGB"), (tile_w, tile_h), method=Image.Resampling.LANCZOS)

    canvas.paste(left, (8, header_h))
    canvas.paste(right, (tile_w + 16, header_h))

    draw = ImageDraw.Draw(canvas)
    font = ImageFont.load_default()
    draw.text((8 + tile_w // 2, header_h // 2), "Approved Reference", fill=(20, 41, 74), font=font, anchor="mm")
    right_title = f"{label_right} ({similarity_pct:.1f}%)" if similarity_pct is not None else label_right
    draw.text((tile_w + 16 + tile_w // 2, header_h // 2), right_title, fill=(122, 28, 36), font=font, anchor="mm")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, format="PNG")
    return out_path

