"""Brand Identity loader and aspect-preserving logo lockup renderer."""
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageStat
from pydantic import BaseModel, Field

VALID_LOGO_PLACEMENTS = (
    "top_left",
    "top_center",
    "top_right",
    "bottom_left",
    "bottom_center",
    "bottom_right",
)


class BrandContact(BaseModel):
    website: str = ""
    linkedin: str = ""
    instagram: str = ""
    phone: str = ""


class BrandIdentity(BaseModel):
    company_name: str = "Kalpanaaa Software Solutions"
    slogan: str = ""
    footer_tagline: str = ""
    logo_variants: dict[str, str] = Field(default_factory=dict)
    contact: BrandContact = Field(default_factory=BrandContact)
    services: list[str] = Field(default_factory=list)
    cta: str = ""


def load_brand_identity(base_dir: Path) -> BrandIdentity:
    """Load BrandIdentity from brand/brand.json without inventing missing contact details."""
    path = base_dir / "brand" / "brand.json"
    if not path.is_file():
        return BrandIdentity()
    data = json.loads(path.read_text(encoding="utf-8"))
    contact_raw = data.get("contact") if isinstance(data.get("contact"), dict) else {}
    return BrandIdentity(
        company_name=data.get("company_name") or "Kalpanaaa Software Solutions",
        slogan=data.get("slogan") or "",
        footer_tagline=data.get("footer_tagline") or "",
        logo_variants=data.get("logo_variants") or {},
        contact=BrandContact(**{k: str(v or "") for k, v in contact_raw.items() if k in BrandContact.model_fields}),
        services=[str(s) for s in (data.get("services") or []) if str(s).strip()],
        cta=str(data.get("cta") or ""),
    )


def _pick_font(candidates: tuple[str, ...], size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for p in candidates:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def resolve_logo_box(
    canvas_w: int,
    canvas_h: int,
    placement: str = "top_left",
    tokens: dict | None = None,
    *,
    border_inset_px: int = 0,
    footer_h_px: int = 0,
) -> tuple[int, int, int, int]:
    """Compute a normalized, safe target box for any of the 6 supported logo anchors."""
    from design_system.typography import load_tokens

    tok = tokens or load_tokens()
    cfg = tok.get("layout", {}).get("logo", {})
    place = placement if placement in VALID_LOGO_PLACEMENTS else str(cfg.get("default_placement", "top_left"))

    max_w = int(canvas_w * float(cfg.get("max_width_norm", 0.34)))
    max_h = int(canvas_h * float(cfg.get("max_height_norm", 0.135)))
    border_clr = int(cfg.get("border_clearance", 12))
    margin_x = max(int(canvas_w * float(cfg.get("safe_margin_x_norm", 0.035))), border_inset_px + border_clr)
    margin_top = max(int(canvas_h * float(cfg.get("safe_margin_top_norm", 0.028))), border_inset_px + border_clr)
    margin_bottom = max(int(canvas_h * float(cfg.get("safe_margin_bottom_norm", 0.075))), footer_h_px + border_clr)

    if place.endswith("_left"):
        x1 = margin_x
        x2 = min(canvas_w - margin_x, x1 + max_w)
    elif place.endswith("_right"):
        x2 = canvas_w - margin_x
        x1 = max(margin_x, x2 - max_w)
    else:
        x1 = (canvas_w - max_w) // 2
        x2 = x1 + max_w

    if place.startswith("bottom_"):
        y2 = canvas_h - margin_bottom
        y1 = max(margin_top, y2 - max_h)
    else:
        y1 = margin_top
        y2 = min(canvas_h - margin_bottom, y1 + max_h)

    return (x1, y1, x2, y2)


def _apply_soft_logo_mist(
    canvas: Image.Image,
    group_box: tuple[int, int, int, int],
    *,
    dark_bg: bool = False,
) -> tuple[Image.Image, bool]:
    """Apply a subtle borderless feathered mist behind the logo if background contrast is low or textured."""
    from design_system.typography import wcag_contrast_ratio

    gx1, gy1, gx2, gy2 = group_box
    pad_x, pad_y = 34, 24
    cx1 = max(0, gx1 - pad_x)
    cy1 = max(0, gy1 - pad_y)
    cx2 = min(canvas.width, gx2 + pad_x)
    cy2 = min(canvas.height, gy2 + pad_y)
    if cx2 <= cx1 or cy2 <= cy1:
        return canvas, False

    crop = canvas.crop((cx1, cy1, cx2, cy2)).convert("RGB")
    fg_rgb = (248, 245, 240) if dark_bg else (16, 42, 82)
    # Check both full crop and left/right halves so leaves behind only the emblem still trigger mist
    mid_x = crop.width // 2
    halves = [crop, crop.crop((0, 0, max(1, mid_x), crop.height)), crop.crop((mid_x, 0, crop.width, crop.height))]
    min_contrast = min(
        wcag_contrast_ratio(fg_rgb, tuple(int(c) for c in ImageStat.Stat(h).mean[:3]))
        for h in halves
    )
    max_edge_energy = max(
        float(ImageStat.Stat(h.convert("L").filter(ImageFilter.FIND_EDGES)).mean[0])
        for h in halves
    )

    if min_contrast >= 4.8 and max_edge_energy <= 10.0:
        return canvas, False

    mist_rgb = (18, 22, 36) if dark_bg else (253, 240, 224)
    alpha = 210 if (min_contrast < 3.6 or max_edge_energy > 16.0) else 165
    mask = Image.new("L", canvas.size, 0)
    ImageDraw.Draw(mask).ellipse((cx1, cy1, cx2, cy2), fill=alpha)
    soft_mask = mask.filter(ImageFilter.GaussianBlur(radius=24))
    mist_layer = Image.new("RGBA", canvas.size, (*mist_rgb, 255))
    mist_layer.putalpha(soft_mask)
    blended = Image.alpha_composite(canvas.convert("RGBA"), mist_layer).convert("RGB")
    canvas.paste(blended)
    return canvas, True


def render_brand_logo(
    canvas: Image.Image,
    logo_path: Path | None,
    box: tuple[int, int, int, int],
    company_name: str,
    slogan: str = "",
    *,
    dark_bg: bool = False,
    alignment: str = "left",
    placement: str | None = None,
    layout: str = "horizontal",
    scale: float | None = None,
    clear_space: int | None = None,
    logo_variants: dict[str, str] | None = None,
    base_dir: Path | None = None,
    background_aware: bool = True,
) -> tuple[int, int, int, int] | None:
    """Render the complete logo as one grouped unit, aligned by its visible bounding box."""
    from design_system.typography import load_tokens

    tokens = load_tokens()
    logo_cfg = tokens.get("layout", {}).get("logo", {})
    eff_scale = float(scale if scale is not None else logo_cfg.get("scale", 0.96))
    pad = int(clear_space if clear_space is not None else logo_cfg.get("clear_space", 12))

    # Derive horizontal/vertical alignment from placement if provided
    h_align = alignment
    v_align = "center"
    if placement in VALID_LOGO_PLACEMENTS:
        h_align = "left" if placement.endswith("_left") else ("right" if placement.endswith("_right") else "center")
        v_align = "bottom" if placement.startswith("bottom_") else "top"

    # Optional light/dark official variant lookup without inventing assets
    resolved_path = logo_path
    if logo_variants:
        variant_key = "dark" if dark_bg else "light"
        variant_rel = logo_variants.get(variant_key)
        if variant_rel:
            candidate = (base_dir / variant_rel) if base_dir else Path(variant_rel)
            if candidate.is_file():
                resolved_path = candidate

    if not resolved_path or not resolved_path.is_file():
        return None

    bx1, by1, bx2, by2 = box
    bw, bh = max(1, bx2 - bx1), max(1, by2 - by1)
    inner_bw = max(1, bw - 2 * pad)
    eff_bh = max(54, int((bh - 2 * min(pad // 2, 6)) * eff_scale))

    with Image.open(resolved_path) as raw:
        logo = raw.convert("RGBA")

    aspect = logo.width / max(1, logo.height)
    # Build complete grouped logo onto an isolated RGBA canvas so icon + wordmark + tagline align as one unit
    if aspect > 3.5 and layout == "stacked":
        split_x = min(logo.width - 10, int(logo.height * 1.18))
        icon = logo.crop((0, 0, split_x, logo.height))
        if icon.getbbox():
            icon = icon.crop(icon.getbbox())
        wordmark = logo.crop((split_x, 0, logo.width, logo.height))
        if wordmark.getbbox():
            wordmark = wordmark.crop(wordmark.getbbox())

        icon_h = max(48, min(int(eff_bh * 0.56), 76))
        icon.thumbnail((icon_h * 2, icon_h), Image.Resampling.LANCZOS)

        wm_max_w = min(inner_bw, max(220, int(inner_bw * 0.86)))
        wm_max_h = max(32, int(eff_bh * 0.40))
        wordmark.thumbnail((wm_max_w, wm_max_h), Image.Resampling.LANCZOS)

        gap_v = max(6, int(icon.height * 0.10))
        gw_local = max(icon.width, wordmark.width)
        gh_local = icon.height + gap_v + wordmark.height
        group_img = Image.new("RGBA", (gw_local, gh_local), (0, 0, 0, 0))
        group_img.paste(icon, ((gw_local - icon.width) // 2, 0), icon)
        group_img.paste(wordmark, ((gw_local - wordmark.width) // 2, icon.height + gap_v), wordmark)
        vis_bbox = group_img.getbbox()
        if vis_bbox:
            group_img = group_img.crop(vis_bbox)
    elif aspect > 3.5:
        icon_crop_w = min(logo.width, int(logo.height * 1.15))
        icon = logo.crop((0, 0, icon_crop_w, logo.height))
        bbox = icon.getbbox()
        if bbox:
            icon = icon.crop(bbox)

        icon_h = min(eff_bh, max(54, int(eff_bh * 0.78)))
        icon.thumbnail((icon_h, icon_h), Image.Resampling.LANCZOS)

        parts = company_name.split(" ", 1)
        primary_word = parts[0]
        sub_words = parts[1] if len(parts) > 1 else ""

        wm_cfg = tokens.get("typography", {}).get("brand_wordmark", {})
        wm_paths = tuple(wm_cfg.get("paths", ())) + (
            "C:/Windows/Fonts/segoeuib.ttf",
            "C:/Windows/Fonts/calibrib.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        )
        sub_paths = (
            "C:/Windows/Fonts/seguisb.ttf",
            "C:/Windows/Fonts/calibrib.ttf",
            "C:/Windows/Fonts/segoeui.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        )

        title_sz = max(26, int(icon.height * 0.52))
        sub_sz = max(17, int(icon.height * 0.255))
        sl_sz = max(13, int(icon.height * 0.19))

        probe = ImageDraw.Draw(canvas)
        for _ in range(5):
            title_font = _pick_font(wm_paths, title_sz)
            sub_font = _pick_font(sub_paths, sub_sz)
            sl_font = _pick_font(sub_paths, sl_sz)
            title_w = probe.textlength(primary_word, font=title_font)
            sub_w = probe.textlength(sub_words, font=sub_font) if sub_words else 0
            sl_w = probe.textlength(slogan, font=sl_font) if slogan else 0
            text_w = max(title_w, sub_w, sl_w)
            gap = max(12, int(icon.width * 0.16))
            total_w = int(icon.width + gap + text_w)
            if total_w <= inner_bw or title_sz <= 24:
                break
            ratio = inner_bw / max(1, total_w)
            icon_h = max(52, int(icon.height * ratio))
            icon.thumbnail((icon_h, icon_h), Image.Resampling.LANCZOS)
            title_sz = max(24, int(icon.height * 0.52))
            sub_sz = max(16, int(icon.height * 0.255))
            sl_sz = max(12, int(icon.height * 0.19))

        group_h = max(icon.height, title_sz + sub_sz + (sl_sz if slogan else 0) + 24) + 12
        group_img = Image.new("RGBA", (total_w + 16, group_h), (0, 0, 0, 0))
        gd = ImageDraw.Draw(group_img)
        iy_local = (group_h - icon.height) // 2
        group_img.paste(icon, (0, iy_local), icon)

        tx = icon.width + gap
        title_color = (248, 245, 240, 255) if dark_bg else (16, 42, 82, 255)
        sub_color = (224, 214, 200, 255) if dark_bg else (44, 58, 82, 255)

        line_gap = max(6, int(icon.height * 0.08))
        stack_h = title_sz + (line_gap + sub_sz if sub_words else 0) + (line_gap + sl_sz if slogan else 0)
        visual_offset = int(icon.height * 0.08)
        cur_y = iy_local + max(0, (icon.height - stack_h) // 2) + visual_offset + title_sz // 2
        gd.text((tx, cur_y), primary_word, font=title_font, fill=title_color, anchor="lm")
        if sub_words:
            cur_y += title_sz // 2 + line_gap + sub_sz // 2
            gd.text((tx, cur_y), sub_words, font=sub_font, fill=sub_color, anchor="lm")
        if slogan:
            cur_y += (sub_sz // 2 if sub_words else title_sz // 2) + line_gap + sl_sz // 2
            gd.text((tx, cur_y), slogan, font=sl_font, fill=sub_color, anchor="lm")

        vis_bbox = group_img.getbbox()
        if vis_bbox:
            group_img = group_img.crop(vis_bbox)
    else:
        # Standard-ratio logo: strip unnecessary transparent padding first, then scale preserving aspect ratio
        vis_bbox = logo.getbbox()
        if vis_bbox:
            logo = logo.crop(vis_bbox)
        target_w = max(1, int(inner_bw * eff_scale))
        target_h = max(48, eff_bh)
        logo.thumbnail((target_w, target_h), Image.Resampling.LANCZOS)
        group_img = logo

    gw, gh = group_img.size
    if h_align == "center":
        px = bx1 + (bw - gw) // 2
    elif h_align == "right":
        px = bx2 - pad - gw
    else:
        px = bx1 + pad

    if v_align == "top":
        py = by1 + min(pad // 2, 6)
    elif v_align == "bottom":
        py = by2 - min(pad // 2, 6) - gh
    else:
        py = by1 + (bh - gh) // 2

    px = max(0, min(canvas.width - gw, px))
    py = max(0, min(canvas.height - gh, py))
    final_box = (px, py, px + gw, py + gh)

    mist_applied = False
    if background_aware:
        _, mist_applied = _apply_soft_logo_mist(canvas, final_box, dark_bg=dark_bg)

    if mist_applied:
        # Subtle 3px outer soft halo behind the logo silhouette so edges pop off foliage without recoloring
        halo_alpha = group_img.split()[3].filter(ImageFilter.GaussianBlur(radius=3))
        halo_color = (18, 22, 36) if dark_bg else (254, 244, 232)
        halo_img = Image.new("RGBA", group_img.size, (*halo_color, 0))
        halo_img.putalpha(halo_alpha.point(lambda a: min(255, int(a * 0.75))))
        canvas.paste(halo_img, (px, py), halo_img)

    canvas.paste(group_img, (px, py), group_img)
    return final_box

