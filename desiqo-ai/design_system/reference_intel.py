"""Phase 2: Reference Design Intelligence Engine.

Extracts, normalizes (0..1), caches, and selects reusable ReferenceDesignProfile
specifications from approved reference posters without repeated Gemini calls.
"""
import hashlib
import json
from pathlib import Path
import re
import time
from typing import Literal

from PIL import Image, ImageStat
from pydantic import BaseModel, Field

from app.ai import client
from app.config import settings
from design_system.composition import NormalizedBox
from pipeline_lib.ai_steps import _call_gemini_with_parts

IMAGE_EXTENSIONS = (".png", ".jpg", ".jpeg", ".webp")

CreativeCategory = Literal[
    "festival_cultural",
    "corporate_professional",
    "marketing_promotional",
    "trending_social",
    "educational_informational",
    "inspirational_storytelling",
]

DesignArchetype = Literal[
    "centered_devotional_editorial",
    "asymmetric_festival_editorial",
    "corporate_commemorative",
    "corporate_announcement",
    "marketing_showcase",
    "editorial_quote",
]


class CanvasGeometry(BaseModel):
    width_px: int = Field(ge=256)
    height_px: int = Field(ge=256)
    aspect_ratio: str = "1:1"
    margin_norm: float = Field(default=0.05, ge=0.0, le=0.2)
    border_inset_norm: float = Field(default=0.015, ge=0.0, le=0.1)
    border_thickness_norm: float = Field(default=0.002, ge=0.0, le=0.05)
    safe_area_box: NormalizedBox = Field(default_factory=lambda: NormalizedBox(x1=0.03, y1=0.03, x2=0.97, y2=0.93))
    content_regions: dict[str, NormalizedBox] = Field(default_factory=dict)


class BrandIdentitySpec(BaseModel):
    logo_box: NormalizedBox
    logo_placement: Literal[
        "top_left", "top_center", "top_right", "bottom_left", "bottom_center", "bottom_right"
    ] = "top_center"
    logo_orientation: Literal["horizontal", "stacked", "icon_only"] = "stacked"
    logo_to_headline_spacing_norm: float = Field(default=0.03, ge=0.0, le=0.3)
    logo_clear_space_norm: float = Field(default=0.015, ge=0.0, le=0.1)
    footer_box: NormalizedBox = Field(default_factory=lambda: NormalizedBox(x1=0.0, y1=0.94, x2=1.0, y2=1.0))
    footer_structure: str = "contact_bar"
    brand_colors: list[str] = Field(default_factory=list)


class TypographySpec(BaseModel):
    headline_box: NormalizedBox
    supporting_text_box: NormalizedBox
    eyebrow_box: NormalizedBox | None = None
    font_classification: Literal["serif", "sans", "script", "display"] = "serif"
    font_family_hint: str = "Playfair Display"
    font_weight: Literal["regular", "semibold", "bold", "extrabold"] = "bold"
    headline_size_norm: float = Field(default=0.065, ge=0.01, le=0.25)
    supporting_size_norm: float = Field(default=0.022, ge=0.008, le=0.1)
    letter_spacing_norm: float = Field(default=0.0, ge=-0.02, le=0.05)
    line_spacing: float = Field(default=1.15, ge=0.8, le=2.5)
    text_alignment: Literal["left", "center", "right"] = "center"
    max_headline_lines: int = Field(default=2, ge=1, le=4)
    decorative_text_treatments: list[str] = Field(default_factory=list)


class VisualCompositionSpec(BaseModel):
    main_subject_box: NormalizedBox | None = None
    secondary_subject_box: NormalizedBox | None = None
    foreground_box: NormalizedBox | None = None
    negative_space_box: NormalizedBox
    subject_scale: Literal["small", "medium", "large", "framing"] = "medium"
    background_depth: str = "soft_gradient_wall"
    decorative_objects: list[str] = Field(default_factory=list)
    lighting: str = "warm_sunlit"
    shadows: str = "soft_ambient"
    visual_hierarchy: list[str] = Field(default_factory=list)
    focal_point_norm: tuple[float, float] = (0.5, 0.4)


class ColorAtmosphereSpec(BaseModel):
    dominant_colors: list[str] = Field(min_length=1)
    secondary_colors: list[str] = Field(default_factory=list)
    accent_colors: list[str] = Field(default_factory=list)
    background_gradient: str = "warm_cream_radial"
    contrast_level: Literal["low", "medium", "high"] = "high"
    saturation_level: Literal["muted", "balanced", "vibrant"] = "balanced"
    temperature: Literal["warm", "neutral", "cool"] = "warm"
    overall_mood: str = "editorial_warm"


class DecorativeIdentitySpec(BaseModel):
    has_border: bool = False
    border_style: str = "none"
    has_corner_ornaments: bool = False
    corner_style: str = "none"
    divider_style: str = "thin_line"
    ornaments: list[str] = Field(default_factory=list)
    frames: str = "none"
    decorative_symbols: list[str] = Field(default_factory=list)
    footer_separator: str = "pipe"


class ReferenceDesignProfile(BaseModel):
    reference_id: str
    source_image_path: str
    source_sha256: str
    category: CreativeCategory
    design_archetype: DesignArchetype
    master_template: str
    canvas: CanvasGeometry
    brand: BrandIdentitySpec
    typography: TypographySpec
    composition: VisualCompositionSpec
    color_atmosphere: ColorAtmosphereSpec
    decorative: DecorativeIdentitySpec
    editable_regions: list[str] = Field(
        default_factory=lambda: ["headline", "supporting_text", "eyebrow", "main_subject", "decorative_objects"]
    )
    protected_regions: list[str] = Field(
        default_factory=lambda: ["logo_box", "footer_box", "safe_area_box", "negative_space_box"]
    )
    extracted_at: float = Field(default_factory=time.time)
    extraction_method: Literal["gemini_vision_plus_cv", "cv_heuristic"] = "gemini_vision_plus_cv"


class ReferenceRegistryEntry(BaseModel):
    reference_id: str
    category: CreativeCategory
    design_archetype: DesignArchetype
    master_template: str
    source_image_path: str
    profile_path: str
    approved: bool = True
    tags: list[str] = Field(default_factory=list)


class _VisionExtractedSpec(BaseModel):
    category: CreativeCategory
    design_archetype: DesignArchetype
    master_template: Literal[
        "chhath_editorial_master",
        "ganesh_asymmetric_master",
        "corporate_achievement",
        "corporate_festival_campaign",
        "corporate_announcement",
        "festival_greeting",
        "devotional_poster",
    ]
    logo_box: NormalizedBox
    logo_placement: Literal[
        "top_left", "top_center", "top_right", "bottom_left", "bottom_center", "bottom_right"
    ]
    logo_orientation: Literal["horizontal", "stacked", "icon_only"]
    footer_box: NormalizedBox
    footer_structure: str
    headline_box: NormalizedBox
    supporting_text_box: NormalizedBox
    eyebrow_box: NormalizedBox | None = None
    font_classification: Literal["serif", "sans", "script", "display"]
    font_family_hint: str
    font_weight: Literal["regular", "semibold", "bold", "extrabold"]
    text_alignment: Literal["left", "center", "right"]
    decorative_text_treatments: list[str]
    main_subject_box: NormalizedBox | None = None
    secondary_subject_box: NormalizedBox | None = None
    foreground_box: NormalizedBox | None = None
    negative_space_box: NormalizedBox
    subject_scale: Literal["small", "medium", "large", "framing"]
    background_depth: str
    decorative_objects: list[str]
    lighting: str
    shadows: str
    visual_hierarchy: list[str]
    focal_point_norm: tuple[float, float]
    dominant_colors: list[str]
    secondary_colors: list[str]
    accent_colors: list[str]
    background_gradient: str
    contrast_level: Literal["low", "medium", "high"]
    saturation_level: Literal["muted", "balanced", "vibrant"]
    temperature: Literal["warm", "neutral", "cool"]
    overall_mood: str
    has_border: bool
    border_style: str
    has_corner_ornaments: bool
    corner_style: str
    divider_style: str
    ornaments: list[str]
    decorative_symbols: list[str]
    footer_separator: str


REFERENCE_EXTRACTION_PROMPT = """You are a Principal Graphic Design Systems Architect and Computer Vision Engineer.
Inspect the approved reference poster and extract its EXACT visual design specification using normalized [0.0, 1.0] bounding boxes:
- x1, y1 is top-left; x2, y2 is bottom-right (all in 0.0..1.0).
- Identify logo_box, headline_box, supporting_text_box, eyebrow_box (if any), footer_box, main_subject_box, secondary_subject_box (if any), foreground_box (if any), and negative_space_box (the clean text-safe area).
- Classify category and design_archetype accurately:
  - centered_devotional_editorial -> master_template="chhath_editorial_master"
  - asymmetric_festival_editorial -> master_template="ganesh_asymmetric_master"
  - corporate_commemorative -> master_template="corporate_achievement"
- Report exact dominant/secondary/accent hex colors, border/corner ornaments, font classification, alignment, and decorative text treatments (e.g. "sunburst_arc", "maroon_ribbon_badge", "gold_divider")."""


def _slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")
    return slug or "reference"


def _sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def extract_cv_metrics(image_path: Path) -> dict:
    """Measure deterministic image dimensions, dominant hex colors, and temperature via Pillow."""
    with Image.open(image_path) as im:
        w, h = im.size
        rgb = im.convert("RGB")
        small = rgb.resize((64, 64), Image.Resampling.BILINEAR)
        quant = small.quantize(colors=5, method=Image.Quantize.MEDIANCUT).convert("RGB")
        counts = sorted(quant.getcolors(maxcolors=64) or [], key=lambda c: c[0], reverse=True)
        hex_colors = [f"#{r:02X}{g:02X}{b:02X}" for _, (r, g, b) in counts[:5]]
        stat = ImageStat.Stat(small)
        r_mean, g_mean, b_mean = stat.mean[:3]
        lum_mean = sum(ImageStat.Stat(small.convert("L")).mean)
        temp = "warm" if r_mean - b_mean > 12 else ("cool" if b_mean - r_mean > 12 else "neutral")

    ratio = "1:1" if abs(w - h) <= 4 else f"{w}:{h}"
    return {
        "width_px": w,
        "height_px": h,
        "aspect_ratio": ratio,
        "dominant_hex": hex_colors or ["#F7E3D4"],
        "temperature": temp,
        "mean_luminance": round(lum_mean, 1),
    }


def _profiles_dir(base_dir: Path) -> Path:
    d = base_dir / "brand" / "reference_profiles"
    d.mkdir(parents=True, exist_ok=True)
    return d


def load_reference_registry(base_dir: Path) -> list[ReferenceRegistryEntry]:
    reg_path = _profiles_dir(base_dir) / "registry.json"
    if not reg_path.is_file():
        return []
    raw = json.loads(reg_path.read_text(encoding="utf-8"))
    return [ReferenceRegistryEntry.model_validate(item) for item in raw]


def save_reference_registry(base_dir: Path, entries: list[ReferenceRegistryEntry]) -> Path:
    reg_path = _profiles_dir(base_dir) / "registry.json"
    reg_path.write_text(
        json.dumps([e.model_dump(mode="json") for e in entries], indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    return reg_path


def load_reference_profile(base_dir: Path, reference_id: str) -> ReferenceDesignProfile | None:
    p = _profiles_dir(base_dir) / f"{reference_id}.json"
    if not p.is_file():
        return None
    return ReferenceDesignProfile.model_validate_json(p.read_text(encoding="utf-8"))


def save_reference_profile(base_dir: Path, profile: ReferenceDesignProfile) -> Path:
    p = _profiles_dir(base_dir) / f"{profile.reference_id}.json"
    p.write_text(profile.model_dump_json(indent=2), encoding="utf-8")
    return p


def analyze_and_cache_reference(
    image_path: Path,
    base_dir: Path,
    *,
    reference_id: str | None = None,
    model_id: str | None = None,
    force_refresh: bool = False,
    tags: list[str] | None = None,
) -> ReferenceDesignProfile:
    """Analyze a reference poster once, extract normalized ReferenceDesignProfile, and cache it."""
    if not image_path.is_file():
        raise FileNotFoundError(f"Reference image not found: {image_path}")

    ref_id = reference_id or _slugify(image_path.stem)
    img_hash = _sha256_file(image_path)

    if not force_refresh:
        cached = load_reference_profile(base_dir, ref_id)
        if cached and cached.source_sha256 == img_hash:
            return cached

    cv = extract_cv_metrics(image_path)
    chosen_model = model_id or settings.gemini_model

    with Image.open(image_path) as im:
        rgb = im.convert("RGB")
        vision: _VisionExtractedSpec = _call_gemini_with_parts(
            model_id=chosen_model,
            system_prompt=REFERENCE_EXTRACTION_PROMPT,
            contents=[
                json.dumps({"cv_metrics": cv, "filename": image_path.name}),
                rgb,
            ],
            schema=_VisionExtractedSpec,
            purpose="reference_intelligence",
            data_category="pre_approved",
        )

    rel_img = str(image_path.relative_to(base_dir)) if image_path.is_relative_to(base_dir) else str(image_path)
    content_regions: dict[str, NormalizedBox] = {
        "logo_region": vision.logo_box,
        "headline_region": vision.headline_box,
        "supporting_text_region": vision.supporting_text_box,
        "footer_region": vision.footer_box,
        "negative_space_region": vision.negative_space_box,
    }
    if vision.main_subject_box:
        content_regions["main_subject"] = vision.main_subject_box
    if vision.secondary_subject_box:
        content_regions["secondary_subject"] = vision.secondary_subject_box
    if vision.foreground_box:
        content_regions["foreground_region"] = vision.foreground_box
    if vision.eyebrow_box:
        content_regions["eyebrow_region"] = vision.eyebrow_box

    profile = ReferenceDesignProfile(
        reference_id=ref_id,
        source_image_path=rel_img.replace("\\", "/"),
        source_sha256=img_hash,
        category=vision.category,
        design_archetype=vision.design_archetype,
        master_template=vision.master_template,
        canvas=CanvasGeometry(
            width_px=cv["width_px"],
            height_px=cv["height_px"],
            aspect_ratio=cv["aspect_ratio"],
            border_inset_norm=0.015 if vision.has_border else 0.0,
            border_thickness_norm=0.002 if vision.has_border else 0.0,
            content_regions=content_regions,
        ),
        brand=BrandIdentitySpec(
            logo_box=vision.logo_box,
            logo_placement=vision.logo_placement,
            logo_orientation=vision.logo_orientation,
            logo_to_headline_spacing_norm=round(max(0.0, vision.headline_box.y1 - vision.logo_box.y2), 4),
            footer_box=vision.footer_box,
            footer_structure=vision.footer_structure,
            brand_colors=vision.dominant_colors[:3],
        ),
        typography=TypographySpec(
            headline_box=vision.headline_box,
            supporting_text_box=vision.supporting_text_box,
            eyebrow_box=vision.eyebrow_box,
            font_classification=vision.font_classification,
            font_family_hint=vision.font_family_hint,
            font_weight=vision.font_weight,
            text_alignment=vision.text_alignment,
            decorative_text_treatments=vision.decorative_text_treatments,
        ),
        composition=VisualCompositionSpec(
            main_subject_box=vision.main_subject_box,
            secondary_subject_box=vision.secondary_subject_box,
            foreground_box=vision.foreground_box,
            negative_space_box=vision.negative_space_box,
            subject_scale=vision.subject_scale,
            background_depth=vision.background_depth,
            decorative_objects=vision.decorative_objects,
            lighting=vision.lighting,
            shadows=vision.shadows,
            visual_hierarchy=vision.visual_hierarchy,
            focal_point_norm=vision.focal_point_norm,
        ),
        color_atmosphere=ColorAtmosphereSpec(
            dominant_colors=vision.dominant_colors or cv["dominant_hex"],
            secondary_colors=vision.secondary_colors,
            accent_colors=vision.accent_colors,
            background_gradient=vision.background_gradient,
            contrast_level=vision.contrast_level,
            saturation_level=vision.saturation_level,
            temperature=vision.temperature,
            overall_mood=vision.overall_mood,
        ),
        decorative=DecorativeIdentitySpec(
            has_border=vision.has_border,
            border_style=vision.border_style,
            has_corner_ornaments=vision.has_corner_ornaments,
            corner_style=vision.corner_style,
            divider_style=vision.divider_style,
            ornaments=vision.ornaments,
            decorative_symbols=vision.decorative_symbols,
            footer_separator=vision.footer_separator,
        ),
    )
    prof_path = save_reference_profile(base_dir, profile)

    entries = [e for e in load_reference_registry(base_dir) if e.reference_id != ref_id]
    entries.append(
        ReferenceRegistryEntry(
            reference_id=ref_id,
            category=profile.category,
            design_archetype=profile.design_archetype,
            master_template=profile.master_template,
            source_image_path=profile.source_image_path,
            profile_path=str(prof_path.relative_to(base_dir)).replace("\\", "/"),
            approved=True,
            tags=tags or [profile.category, profile.design_archetype],
        )
    )
    save_reference_registry(base_dir, entries)
    return profile


def select_reference(
    base_dir: Path,
    *,
    reference_id: str | None = None,
    category: CreativeCategory | None = None,
    event_type: str | None = None,
) -> ReferenceDesignProfile | None:
    """Select an approved reference profile: explicit ID first, else closest category/event match."""
    if reference_id:
        prof = load_reference_profile(base_dir, reference_id)
        if prof is None:
            raise ValueError(f"Requested reference_id '{reference_id}' not found in reference_profiles.")
        return prof

    entries = [e for e in load_reference_registry(base_dir) if e.approved]
    if not entries:
        return None

    target_cat = category
    if target_cat is None and event_type:
        ev = event_type.upper()
        if ev in ("COMPANY_EVENT", "NATIONAL_DAY"):
            target_cat = "corporate_professional"
        elif ev in ("FESTIVAL", "OBSERVANCE", "SOLEMN"):
            target_cat = "festival_cultural"

    if target_cat:
        matched = [e for e in entries if e.category == target_cat]
        if matched:
            # Prefer centered_devotional_editorial for festival_cultural if multiple exist
            if target_cat == "festival_cultural":
                centered = [e for e in matched if e.design_archetype == "centered_devotional_editorial"]
                if centered:
                    return load_reference_profile(base_dir, centered[0].reference_id)
            return load_reference_profile(base_dir, matched[0].reference_id)
        from design_system.categories import get_category_rules

        default_id = get_category_rules(target_cat).default_reference_id
        fallback = load_reference_profile(base_dir, default_id)
        if fallback is not None:
            return fallback

    return load_reference_profile(base_dir, entries[0].reference_id)

