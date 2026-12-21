"""6-layer reference-driven poster composer modeled on the Chhath Puja master design."""
import math
from pathlib import Path
import re

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps, ImageStat

from design_system.brand_kit import VALID_LOGO_PLACEMENTS, render_brand_logo, resolve_logo_box
from design_system.composition import (
    CompositionSpec,
    build_chhath_editorial_master,
    build_corporate_achievement,
    validate_composition,
)
from design_system.icons import draw_service_icon
from design_system.typography import (
    draw_tracked_text,
    get_typography_preset,
    load_font,
    load_tokens,
    wcag_contrast_ratio,
    wrap_lines,
)

DEFAULT_SERVICES = [
    "Website\nDevelopment",
    "Mobile App\nDevelopment",
    "Custom Software\nDevelopment",
    "UI/UX\nDesign",
    "AI &\nAutomation",
    "Cloud &\nDevOps",
    "Cyber-\nsecurity",
    "QA &\nTesting",
]

SERIF_ITALIC_FONTS = (
    "C:/Windows/Fonts/georgiai.ttf",
    "C:/Windows/Fonts/palai.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Italic.ttf",
)

SCRIPT_FONTS = (
    "C:/Windows/Fonts/segoescb.ttf",
    "C:/Windows/Fonts/Gabriola.ttf",
    "C:/Windows/Fonts/palab.ttf",
    "C:/Windows/Fonts/georgiab.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
)
SERIF_BOLD_FONTS = (
    "C:/Windows/Fonts/palab.ttf",
    "C:/Windows/Fonts/georgiab.ttf",
    "C:/Windows/Fonts/constanb.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
)
SERIF_REG_FONTS = (
    "C:/Windows/Fonts/pala.ttf",
    "C:/Windows/Fonts/georgia.ttf",
    "C:/Windows/Fonts/constan.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
)
SANS_BOLD_FONTS = (
    "C:/Windows/Fonts/calibrib.ttf",
    "C:/Windows/Fonts/segoeuib.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
)


def _pick_font(candidates: tuple[str, ...], size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def _soft_feathered_paste(
    canvas: Image.Image,
    asset_path: Path,
    box: tuple[int, int, int, int],
    *,
    scale: float = 1.0,
    opacity: float = 1.0,
    rotation: float = 0.0,
    mask_path: Path | None = None,
) -> Image.Image:
    """Paste an optional subject/prop asset with scale, rotation, opacity, and mask/feathering."""
    if not asset_path.is_file():
        return canvas
    x1, y1, x2, y2 = box
    tw = max(1, int((x2 - x1) * scale))
    th = max(1, int((y2 - y1) * scale))
    with Image.open(asset_path) as raw:
        rgba = raw.convert("RGBA")
        rgba = ImageOps.contain(rgba, (tw, th), Image.Resampling.LANCZOS)
        if mask_path and mask_path.is_file():
            with Image.open(mask_path) as m_raw:
                m_resized = m_raw.convert("L").resize(rgba.size, Image.Resampling.LANCZOS)
                rgba.putalpha(m_resized)
        elif rgba.getextrema()[3][0] == 255:
            mask = Image.new("L", rgba.size, 0)
            mdraw = ImageDraw.Draw(mask)
            pad_x = max(4, int(rgba.width * 0.08))
            pad_y = max(4, int(rgba.height * 0.08))
            mdraw.ellipse((pad_x, pad_y, rgba.width - pad_x, rgba.height - pad_y), fill=255)
            rgba.putalpha(mask.filter(ImageFilter.GaussianBlur(radius=14)))
        if rotation:
            rgba = rgba.rotate(rotation, expand=True, resample=Image.Resampling.BICUBIC)
        if opacity < 1.0:
            alpha_ch = rgba.getchannel("A").point(lambda a: int(a * opacity))
            rgba.putalpha(alpha_ch)
        px = x1 + ((x2 - x1) - rgba.width) // 2
        py = y1 + ((y2 - y1) - rgba.height) // 2
        layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
        layer.paste(rgba, (px, py), rgba)
        return Image.alpha_composite(canvas.convert("RGBA"), layer).convert("RGB")


def _apply_center_peach_glow(
    img: Image.Image, center_box: tuple[int, int, int, int], alpha: int = 195
) -> Image.Image:
    """Ensure the central typography pocket has the signature warm peach/cream glow."""
    x1, y1, x2, y2 = center_box
    crop = img.crop(center_box).convert("RGB")
    lum = float(ImageStat.Stat(crop.convert("L")).mean[0])
    std = float(ImageStat.Stat(crop.convert("L")).stddev[0])
    # Always apply a gentle warm glow if dark or busy; lighter boost if already bright
    effective_alpha = alpha if (lum < 185 or std > 30) else 85
    mask = Image.new("L", img.size, 0)
    mdraw = ImageDraw.Draw(mask)
    mdraw.ellipse((x1 - 50, y1 - 40, x2 + 50, y2 + 40), fill=effective_alpha)
    soft = mask.filter(ImageFilter.GaussianBlur(radius=48))
    glow = Image.new("RGBA", img.size, (248, 226, 210, 255))
    glow.putalpha(soft)
    return Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")


def _draw_corner_filigree(draw: ImageDraw.ImageDraw, cx: int, cy: int, dx: int, dy: int, gold: tuple[int, int, int, int]) -> None:
    """Draw delicate ornamental corner scrollwork arcs."""
    for r in (22, 36, 50):
        bbox = [
            min(cx, cx + dx * r),
            min(cy, cy + dy * r),
            max(cx, cx + dx * r),
            max(cy, cy + dy * r),
        ]
        draw.arc(bbox, start=0, end=360, fill=gold, width=2)
    draw.ellipse((cx + dx * 10 - 4, cy + dy * 10 - 4, cx + dx * 10 + 4, cy + dy * 10 + 4), fill=gold)


def _draw_decorative_layer(img: Image.Image, spec: CompositionSpec) -> Image.Image:
    w, h = img.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    gold = (202, 152, 68, 215)
    gold_soft = (212, 168, 88, 160)

    border_layer = spec.get_layer("decorative_corners_and_border")
    if border_layer:
        bx1, by1, bx2, by2 = border_layer.box.to_pixels(w, h)
        draw.rectangle((bx1, by1, bx2, by2), outline=gold, width=2)
        draw.rectangle((bx1 + 6, by1 + 6, bx2 - 6, by2 - 6), outline=gold_soft, width=1)
        _draw_corner_filigree(draw, bx1 + 8, by1 + 8, 1, 1, gold)
        _draw_corner_filigree(draw, bx2 - 8, by1 + 8, -1, 1, gold)

    return Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")


def _draw_sun_accent(draw: ImageDraw.ImageDraw, cx: int, cy: int, radius: int, color: tuple[int, int, int, int]) -> None:
    """Draw a subtle radiating sun/halo motif (matching Chhath Puja's right-shoulder arc)."""
    draw.arc((cx - radius, cy - radius, cx + radius, cy + radius), start=205, end=345, fill=color, width=3)
    for deg in range(215, 345, 18):
        rad = math.radians(deg)
        x1 = cx + int((radius + 6) * math.cos(rad))
        y1 = cy + int((radius + 6) * math.sin(rad))
        x2 = cx + int((radius + 17) * math.cos(rad))
        y2 = cy + int((radius + 17) * math.sin(rad))
        draw.line((x1, y1, x2, y2), fill=color, width=2)


def _draw_maroon_ribbon_badge(
    img: Image.Image, cx: int, y_mid: int, label: str, font
) -> Image.Image:
    """Draw a 4x supersampled anti-aliased editorial date pill with fine gold border."""
    if not label:
        return img
    probe = ImageDraw.Draw(img)
    text_w = probe.textlength(label, font=font)
    pill_w = int(max(220, min(380, text_w + 76)))
    pill_h = 46

    ss = 4
    pad = 8
    cw, ch = (pill_w + 2 * pad) * ss, (pill_h + 2 * pad) * ss
    hi = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    hd = ImageDraw.Draw(hi)
    maroon = (132, 22, 30, 246)
    gold = (224, 180, 96, 235)

    rx1, ry1 = pad * ss, pad * ss
    rx2, ry2 = (pad + pill_w) * ss, (pad + pill_h) * ss
    hd.rounded_rectangle((rx1, ry1, rx2, ry2), radius=(pill_h * ss) // 2, fill=maroon, outline=gold, width=2 * ss)
    # Subtle inner gold hairline
    inset = 4 * ss
    hd.rounded_rectangle(
        (rx1 + inset, ry1 + inset, rx2 - inset, ry2 - inset),
        radius=((pill_h - 8) * ss) // 2,
        outline=(236, 200, 128, 130),
        width=ss,
    )

    badge = hi.resize((pill_w + 2 * pad, pill_h + 2 * pad), Image.Resampling.LANCZOS)
    out_rgba = img.convert("RGBA")
    out_rgba.paste(badge, (cx - pill_w // 2 - pad, y_mid - pill_h // 2 - pad), badge)
    out = out_rgba.convert("RGB")
    td = ImageDraw.Draw(out)
    td.text((cx, y_mid), label, font=font, fill=(255, 250, 244), anchor="mm")
    return out


def _deduplicate_date_in_subtext(subtext: str, ribbon_label: str) -> str:
    """Remove redundant date phrases from subtext when ribbon_label already displays the date."""
    if not subtext or not ribbon_label:
        return subtext
    if not re.search(r"\b20\d{2}\b", ribbon_label):
        return subtext
    cleaned = re.sub(
        r"\s*(?:on|this)\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?(?:,\s*20\d{2})?",
        "",
        subtext,
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(r"\s+([.,!?;:])", r"\1", cleaned).strip()
    return cleaned or subtext


def _edge_energy(img: Image.Image, box: tuple[int, int, int, int]) -> float:
    """Measure mean edge magnitude inside a box to detect busy subject details."""
    x1, y1, x2, y2 = max(0, box[0]), max(0, box[1]), min(img.width, box[2]), min(img.height, box[3])
    if x2 <= x1 or y2 <= y1:
        return 0.0
    crop = img.crop((x1, y1, x2, y2)).convert("L").filter(ImageFilter.FIND_EDGES)
    return float(ImageStat.Stat(crop).mean[0])


def render_chhath_master_poster(
    bg_path: Path,
    headline: str,
    subtext: str,
    company_name: str,
    logo_path: Path | None,
    out_path: Path,
    *,
    spec: CompositionSpec | None = None,
    eyebrow: str = "Wishes You",
    ribbon_label: str = "",
    brand_contact: dict | None = None,
    layer_assets: dict[str, Path] | None = None,
    logo_placement: str | None = None,
) -> dict:
    """Compose a 6-layer reference-consistent poster following the Chhath Puja master layout."""
    comp = spec or build_chhath_editorial_master()
    validation_errors = validate_composition(comp)
    if validation_errors:
        raise ValueError(f"Invalid composition spec: {'; '.join(validation_errors)}")

    w, h = comp.canvas_width, comp.canvas_height
    tokens = load_tokens()

    # Layer A: Background environment
    with Image.open(bg_path) as raw:
        img = ImageOps.fit(raw.convert("RGB"), (w, h))

    # Layer B & C: Optional separated subject / foreground assets
    assets = layer_assets or {}
    for layer_name in ("main_subject", "secondary_subject", "foreground_offerings", "decorative_foliage_left", "decorative_garland_right"):
        asset = assets.get(layer_name)
        layer = comp.get_layer(layer_name)
        if asset and layer:
            mask_p = Path(layer.mask_reference) if layer.mask_reference else None
            img = _soft_feathered_paste(
                img,
                asset,
                layer.box.to_pixels(w, h),
                scale=layer.scale,
                opacity=layer.opacity,
                rotation=layer.rotation,
                mask_path=mask_p,
            )

    # Layer D: Decorative frame, corners & central warm peach glow
    head_layer = comp.get_layer("headline_region")
    sub_layer = comp.get_layer("supporting_text_region")
    hx1, hy1, hx2, hy2 = head_layer.box.to_pixels(w, h)
    sx1, sy1, sx2, sy2 = sub_layer.box.to_pixels(w, h)

    # Subject-detail protection: if the right side of supporting_text_region hits a tall spire/shrine, tighten width
    sub_cx = (sx1 + sx2) // 2
    sub_w = sx2 - sx1
    right_probe = (sx1 + int(sub_w * 0.72), sy1, sx2, sy2)
    left_probe = (sx1, sy1, sx1 + int(sub_w * 0.28), sy2)
    right_energy = _edge_energy(img, right_probe)
    left_energy = _edge_energy(img, left_probe)
    if right_energy > 14.0 and right_energy > left_energy * 1.35:
        sub_w = int(sub_w * 0.84)
        sub_cx = sub_cx - 18

    text_union = (min(hx1, sub_cx - sub_w // 2), hy1, max(hx2, sub_cx + sub_w // 2), sy2)
    img = _apply_center_peach_glow(img, text_union)
    img = _draw_decorative_layer(img, comp)
    # Measure background/subject edge energy under supporting text BEFORE drawing typography
    subject_overlap_energy = round(_edge_energy(img, (sub_cx - sub_w // 2, sy1, sub_cx + sub_w // 2, sy2)), 2)

    # Layer E: Expressive Typography (token-driven hierarchy)
    maroon_head = (124, 24, 30)
    charcoal_body = (44, 30, 28)
    gold_rgb = (188, 134, 48)
    cx = (hx1 + hx2) // 2
    max_tw = (hx2 - hx1) - 16

    draw = ImageDraw.Draw(img)
    eyebrow_spec = tokens["typography"].get("eyebrow_serif", {})
    eyebrow_size = int(eyebrow_spec.get("size", 20))
    eyebrow_tracking = int(eyebrow_spec.get("letter_spacing", 6))
    eyebrow_font = load_font("eyebrow_serif", eyebrow_size)
    ey_label = eyebrow.upper()
    ey_y = hy1 + 14
    draw_tracked_text(draw, cx, ey_y, ey_label, eyebrow_font, (72, 48, 40), tracking=eyebrow_tracking, alignment="center")
    ew = draw.textlength(ey_label, font=eyebrow_font) + len(ey_label) * eyebrow_tracking
    if cx - ew / 2 - 44 > hx1:
        draw.line((hx1 + 36, ey_y, int(cx - ew / 2 - 20), ey_y), fill=gold_rgb, width=2)
        draw.line((int(cx + ew / 2 + 20), ey_y, hx2 - 36, ey_y), fill=gold_rgb, width=2)

    # Expressive Display Serif Headline (fits single-line cleanly when concise; wraps cleanly if long)
    preset = get_typography_preset(comp.template_name)
    head_spec = tokens["typography"].get("headline_serif", {})
    h_size = int(preset.get("headline_size", head_spec.get("size", 74)))
    h_min = int(head_spec.get("min_size", 46))
    h_line_height = float(head_spec.get("line_height", 1.10))
    h_font = load_font("headline_serif", h_size)
    while h_size >= h_min:
        h_font = load_font("headline_serif", h_size)
        if draw.textlength(headline, font=h_font) <= max_tw:
            h_lines = [headline]
            break
        h_size -= 2
    else:
        h_size = int(preset.get("headline_size", head_spec.get("size", 74)))
        while h_size > h_min:
            h_font = load_font("headline_serif", h_size)
            h_lines = wrap_lines(draw, headline, h_font, max_tw, max_lines=2)
            if all(draw.textlength(ln, font=h_font) <= max_tw for ln in h_lines):
                break
            h_size -= 2

    head_y = ey_y + 56
    h_top = head_y - h_size // 2
    for ln in h_lines:
        draw.text((cx + 2, head_y + 2), ln, font=h_font, fill=(235, 200, 180), anchor="mm")
        draw.text((cx, head_y), ln, font=h_font, fill=maroon_head, anchor="mm")
        head_y += int(h_size * h_line_height)

    # Crisp ornamental divider under headline (no jagged arc)
    orn_y = head_y - 16
    draw.line((cx - 150, orn_y, cx - 18, orn_y), fill=gold_rgb, width=2)
    draw.polygon([(cx, orn_y - 6), (cx + 8, orn_y), (cx, orn_y + 6), (cx - 8, orn_y)], fill=maroon_head)
    draw.line((cx + 18, orn_y, cx + 150, orn_y), fill=gold_rgb, width=2)

    # Sleek 4x anti-aliased maroon+gold date pill
    badge_bottom = orn_y + 10
    if ribbon_label:
        badge_size = int(tokens["typography"].get("date_badge", {}).get("size", 21))
        badge_font = load_font("date_badge", badge_size)
        badge_cy = min(hy2 - 6, orn_y + 40)
        img = _draw_maroon_ribbon_badge(img, cx, badge_cy, ribbon_label, badge_font)
        draw = ImageDraw.Draw(img)
        badge_bottom = badge_cy + 24

    # Supporting text (date-deduplicated and protected from busy devotional subjects)
    clean_subtext = _deduplicate_date_in_subtext(subtext, ribbon_label)
    sub_spec = tokens["typography"].get("subtext_serif", {})
    sub_size = int(sub_spec.get("size", 24))
    sub_min = int(sub_spec.get("min_size", 19))
    sub_lh = float(sub_spec.get("line_height", 1.30))
    sub_max_lines = int(sub_spec.get("max_lines", 3))
    sub_font = load_font("subtext_serif", sub_size)
    sub_lines = wrap_lines(draw, clean_subtext, sub_font, sub_w - 16, max_lines=sub_max_lines)
    if len(sub_lines) > 2 and sub_size > sub_min:
        sub_size = max(sub_min, sub_size - 2)
        sub_font = load_font("subtext_serif", sub_size)
        sub_lines = wrap_lines(draw, clean_subtext, sub_font, sub_w - 16, max_lines=sub_max_lines)

    sy = max(sy1 + 22, badge_bottom + 24)
    line_step = int(sub_size * sub_lh)
    for ln in sub_lines:
        draw.text((sub_cx, sy), ln, font=sub_font, fill=charcoal_body, anchor="mm")
        sy += line_step

    # Small ornamental divider below supporting text
    div_y = min(sy2 - 6, sy + 8)
    draw.line((sub_cx - 88, div_y, sub_cx - 14, div_y), fill=gold_rgb, width=1)
    draw.polygon([(sub_cx, div_y - 6), (sub_cx + 7, div_y), (sub_cx, div_y + 6), (sub_cx - 7, div_y)], fill=maroon_head)
    draw.line((sub_cx + 14, div_y, sub_cx + 88, div_y), fill=gold_rgb, width=1)

    actual_text_box = (
        min(hx1, sub_cx - sub_w // 2),
        min(ey_y - eyebrow_size // 2, h_top),
        max(hx2, sub_cx + sub_w // 2),
        div_y + 8,
    )

    # Layer F: Configurable Brand Logo & Configurable Branded Maroon Footer (no invented contacts)
    logo_layer = comp.get_layer("logo_region")
    footer_layer = comp.get_layer("footer_region")
    fx1, fy1, fx2, fy2 = footer_layer.box.to_pixels(w, h)
    border_inset_px = int(w * comp.border_inset)
    eff_placement = logo_placement if logo_placement in VALID_LOGO_PLACEMENTS else "top_center"

    logo_box: tuple[int, int, int, int] | None = None
    logo_bg_energy = 0.0
    logo_contrast = 0.0
    contact = brand_contact or {}
    if logo_path and logo_path.is_file():
        if logo_placement in VALID_LOGO_PLACEMENTS:
            lbox = resolve_logo_box(
                w,
                h,
                eff_placement,
                tokens,
                border_inset_px=border_inset_px,
                footer_h_px=fy2 - fy1,
            )
        elif logo_layer:
            lbox = logo_layer.box.to_pixels(w, h)
        else:
            lbox = resolve_logo_box(w, h, eff_placement, tokens, border_inset_px=border_inset_px, footer_h_px=fy2 - fy1)

        logo_bg_energy = round(_edge_energy(img, lbox), 2)
        l_bg_mean = tuple(int(c) for c in ImageStat.Stat(img.crop(lbox).convert("RGB")).mean[:3])
        logo_contrast = wcag_contrast_ratio((16, 42, 82), l_bg_mean)
        logo_box = render_brand_logo(
            img,
            logo_path,
            lbox,
            company_name,
            slogan=str(contact.get("slogan") or ""),
            dark_bg=False,
            placement=eff_placement,
            base_dir=logo_path.parent.parent if logo_path.parent.name == "brand" else None,
        )
        draw = ImageDraw.Draw(img)

    maroon_bar = (94, 35, 28)
    gold_pill = (232, 198, 118)
    draw.rectangle((fx1, fy1, fx2, fy2), fill=maroon_bar)
    draw.line((fx1, fy1, fx2, fy1), fill=gold_pill, width=2)

    footer_cfg = tokens.get("layout", {}).get("footer", {})
    safe_mx = int(footer_cfg.get("safe_margin_x", 34))
    sep = str(footer_cfg.get("separator", "  |  "))
    f_spec = tokens["typography"].get("footer_sans", {})
    f_size = int(f_spec.get("size", 19))
    f_min = int(f_spec.get("min_size", 15))
    fy_mid = (fy1 + fy2) // 2

    website = str(contact.get("website") or "").strip()
    social = str(contact.get("instagram") or contact.get("linkedin") or "").strip()
    tagline = str(contact.get("footer_tagline") or "").strip()
    phone = str(contact.get("phone") or "").strip()

    footer_parts = [p for p in (website, company_name, social, tagline) if p]
    if len(footer_parts) > 1:
        footer_text = sep.join(footer_parts)
        max_fw = w - 2 * safe_mx - (180 if phone else 0)
        f_font = load_font("footer_sans", f_size)
        while f_size > f_min and draw.textlength(footer_text, font=f_font) > max_fw:
            f_size -= 1
            f_font = load_font("footer_sans", f_size)
        if phone:
            draw.text((safe_mx, fy_mid), footer_text, font=f_font, fill=(248, 238, 224), anchor="lm")
            p_font = load_font("footer_sans", f_size)
            pw = int(draw.textlength(phone, font=p_font)) + 32
            px1 = w - pw - safe_mx
            draw.rounded_rectangle((px1, fy1 + 9, w - safe_mx, fy2 - 9), radius=14, fill=gold_pill)
            draw.text(((px1 + w - safe_mx) // 2, fy_mid), phone, font=p_font, fill=(40, 18, 16), anchor="mm")
        else:
            draw.text((w // 2, fy_mid), footer_text, font=f_font, fill=(248, 238, 224), anchor="mm")
    else:
        # Clean centered brand footer with no invented contact details
        f_font = load_font("footer_sans", f_size)
        draw.text((w // 2, fy_mid), company_name, font=f_font, fill=(248, 238, 224), anchor="mm")
        name_w = draw.textlength(company_name, font=f_font)
        if w // 2 - name_w / 2 > 120:
            draw.line((64, fy_mid, int(w // 2 - name_w / 2 - 20), fy_mid), fill=gold_pill, width=1)
            draw.line((int(w // 2 + name_w / 2 + 20), fy_mid, w - 64, fy_mid), fill=gold_pill, width=1)

    bg_mean = tuple(int(c) for c in ImageStat.Stat(img.crop(actual_text_box).convert("RGB")).mean[:3])
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path, format="PNG")

    border_clr_px = (
        min(
            logo_box[0] - border_inset_px,
            logo_box[1] - border_inset_px,
            (w - border_inset_px) - logo_box[2],
            fy1 - logo_box[3],
        )
        if logo_box
        else 0
    )

    return {
        "theme": comp.template_name,
        "template_name": comp.template_name,
        "logo_box": logo_box,
        "logo_placement": eff_placement,
        "logo_contrast": logo_contrast,
        "logo_decorative_overlap_energy": logo_bg_energy,
        "logo_border_clearance_px": border_clr_px,
        "text_box": actual_text_box,
        "footer_box": (fx1, fy1, fx2, fy2),
        "backing_panel": False,
        "scrim_applied": True,
        "headline_contrast": wcag_contrast_ratio(maroon_head, bg_mean),
        "subtext_contrast": wcag_contrast_ratio(charcoal_body, bg_mean),
        "subject_overlap_energy": subject_overlap_energy,
        "date_deduplicated": clean_subtext != subtext,
    }


def _apply_bottom_white_cloud_fade(img: Image.Image, fade_start_y: int, solid_y: int) -> Image.Image:
    """Blend upper scenic artwork smoothly into a crisp white editorial lower canvas."""
    w, h = img.size
    grad = Image.new("L", (1, h), 0)
    for y in range(h):
        if y >= solid_y:
            grad.putpixel((0, y), 255)
        elif y > fade_start_y:
            t = (y - fade_start_y) / max(1, solid_y - fade_start_y)
            grad.putpixel((0, y), int(255 * (t * t * (3 - 2 * t))))
    alpha_mask = grad.resize((w, h))
    white_layer = Image.new("RGBA", (w, h), (255, 255, 255, 255))
    white_layer.putalpha(alpha_mask)
    return Image.alpha_composite(img.convert("RGBA"), white_layer).convert("RGB")


def render_corporate_campaign_poster(
    bg_path: Path,
    headline: str,
    subtext: str,
    company_name: str,
    logo_path: Path | None,
    out_path: Path,
    *,
    spec: CompositionSpec | None = None,
    eyebrow: str = "HAPPY",
    subtitle: str = "",
    date_line: str = "",
    quote: str = "",
    accent_line: str = "",
    slogan: str = "Code Innovate Elegant",
    footer_tagline: str = "Build  •  Innovate  •  Grow Together",
    services: list[str] | None = None,
    layer_assets: dict[str, Path] | None = None,
) -> dict:
    """High-res (2x supersampled) corporate campaign renderer modeled on Engineer's Day."""
    comp = spec or build_corporate_achievement()
    validation_errors = validate_composition(comp)
    if validation_errors:
        raise ValueError(f"Invalid composition spec: {'; '.join(validation_errors)}")

    target_w, target_h = comp.canvas_width, comp.canvas_height
    scale = 2
    w, h = target_w * scale, target_h * scale

    canvas = Image.new("RGB", (w, h), (255, 255, 255))
    bg_layer = comp.get_layer("background_environment")
    bx1, by1, bx2, by2 = bg_layer.box.to_pixels(w, h)
    with Image.open(bg_path) as raw:
        bg_fit = ImageOps.fit(raw.convert("RGB"), (bx2 - bx1, by2 - by1), Image.Resampling.LANCZOS)
    canvas.paste(bg_fit, (bx1, by1))

    assets = layer_assets or {}
    for lname in ("main_subject", "supporting_left", "supporting_right", "foreground_foliage"):
        asset = assets.get(lname)
        layer = comp.get_layer(lname)
        if asset and layer:
            canvas = _soft_feathered_paste(canvas, asset, layer.box.to_pixels(w, h))

    # Smooth editorial cloud fade from upper artwork into clean white lower canvas
    canvas = _apply_bottom_white_cloud_fade(canvas, int(h * 0.44), int(h * 0.56))

    # Soft sky mist in top-left for logo and top-right for quote
    logo_layer = comp.get_layer("logo_region")
    lx1, ly1, lx2, ly2 = logo_layer.box.to_pixels(w, h)
    sky_mask = Image.new("L", (w, h), 0)
    sd_mask = ImageDraw.Draw(sky_mask)
    sd_mask.ellipse((-40, -40, int(w * 0.52), int(h * 0.22)), fill=205)
    if quote:
        sd_mask.ellipse((int(w * 0.62), -30, w + 40, int(h * 0.22)), fill=205)
    sky_layer = Image.new("RGBA", (w, h), (248, 251, 255, 255))
    sky_layer.putalpha(sky_mask.filter(ImageFilter.GaussianBlur(radius=56)))
    canvas = Image.alpha_composite(canvas.convert("RGBA"), sky_layer).convert("RGB")

    # Top-left Brand Logo + Slogan via BrandKit
    logo_box_1x: tuple[int, int, int, int] | None = None
    if logo_path and logo_path.is_file():
        box_2x = render_brand_logo(
            canvas,
            logo_path,
            (lx1, ly1, lx2, ly2),
            company_name,
            slogan=slogan,
            dark_bg=False,
            alignment="left",
        )
        if box_2x:
            logo_box_1x = tuple(v // scale for v in box_2x)

    draw = ImageDraw.Draw(canvas)
    navy = (16, 46, 86)
    charcoal = (44, 52, 64)
    gold = (198, 148, 62)

    # Top-right Quote
    q_layer = comp.get_layer("quote_region")
    if quote and q_layer:
        qx1, qy1, qx2, qy2 = q_layer.box.to_pixels(w, h)
        q_font = _pick_font(SERIF_ITALIC_FONTS, 30)
        q_lines = wrap_lines(draw, quote, q_font, qx2 - qx1 - 12, max_lines=4)
        qy = qy1 + 14
        q_cx = (qx1 + qx2) // 2
        for ql in q_lines:
            draw.text((q_cx, qy), ql, font=q_font, fill=navy, anchor="mm")
            qy += 38

    # Central Headline Block
    h_layer = comp.get_layer("headline_region")
    hx1, hy1, hx2, hy2 = h_layer.box.to_pixels(w, h)
    cx = (hx1 + hx2) // 2
    max_tw = (hx2 - hx1) - 24

    ey_font = _pick_font(SERIF_BOLD_FONTS, 42)
    ey_y = hy1 + 18
    draw_tracked_text(draw, cx, ey_y, eyebrow.upper(), ey_font, navy, tracking=8, alignment="center")
    ew = draw.textlength(eyebrow.upper(), font=ey_font) + len(eyebrow) * 8
    draw.line((cx - int(ew / 2) - 180, ey_y, cx - int(ew / 2) - 22, ey_y), fill=gold, width=3)
    draw.line((cx + int(ew / 2) + 22, ey_y, cx + int(ew / 2) + 180, ey_y), fill=gold, width=3)

    h_size = 112
    h_font = _pick_font(SERIF_BOLD_FONTS, h_size)
    while h_size > 68:
        h_font = _pick_font(SERIF_BOLD_FONTS, h_size)
        h_lines = wrap_lines(draw, headline.upper(), h_font, max_tw, max_lines=2)
        if all(draw.textlength(ln, font=h_font) <= max_tw for ln in h_lines):
            break
        h_size -= 6
    cur_y = hy1 + 110
    for ln in h_lines:
        draw.text((cx, cur_y), ln, font=h_font, fill=navy, anchor="mm")
        cur_y += int(h_size * 1.05)

    if subtitle:
        sub_h_font = _pick_font(SERIF_BOLD_FONTS, 50)
        draw.text((cx, cur_y + 12), subtitle.upper(), font=sub_h_font, fill=navy, anchor="mm")
        cur_y += 66

    if date_line:
        d_font = _pick_font(SERIF_REG_FONTS, 32)
        dy = cur_y + 12
        draw.text((cx, dy), date_line, font=d_font, fill=charcoal, anchor="mm")
        dw = draw.textlength(date_line, font=d_font)
        draw.line((hx1 + 40, dy, int(cx - dw / 2 - 20), dy), fill=gold, width=2)
        draw.line((int(cx + dw / 2 + 20), dy, hx2 - 40, dy), fill=gold, width=2)

    # Supporting Copy + Script Accent
    s_layer = comp.get_layer("supporting_text_region")
    sx1, sy1, sx2, sy2 = s_layer.box.to_pixels(w, h)
    s_font = _pick_font(SERIF_REG_FONTS, 34)
    s_lines = wrap_lines(draw, subtext, s_font, sx2 - sx1, max_lines=3)
    sy = sy1 + 28
    for ln in s_lines:
        draw.text((cx, sy), ln, font=s_font, fill=charcoal, anchor="mm")
        sy += 42

    if accent_line:
        a_font = _pick_font(SCRIPT_FONTS, 54)
        ay = min(sy2 - 12, sy + 28)
        draw.text((cx, ay), accent_line, font=a_font, fill=navy, anchor="mm")
        aw = int(draw.textlength(accent_line, font=a_font))
        draw.line((cx - aw // 2, ay + 34, cx + aw // 2, ay + 34), fill=gold, width=4)

    # 8-Service Vector Icon Strip
    i_layer = comp.get_layer("icons_row")
    if i_layer:
        ix1, iy1, ix2, iy2 = i_layer.box.to_pixels(w, h)
        svc_list = (services or DEFAULT_SERVICES)[:8]
        col_w = (ix2 - ix1) / len(svc_list)
        icon_y = iy1 + 48
        label_font = _pick_font(SANS_BOLD_FONTS, 20)
        for idx, svc in enumerate(svc_list):
            icx = int(ix1 + col_w * (idx + 0.5))
            draw_service_icon(draw, icx, icon_y, 34, svc)
            ly = icon_y + 52
            for part in svc.split("\n")[:2]:
                draw.text((icx, ly), part, font=label_font, fill=charcoal, anchor="mm")
                ly += 24
            if idx < len(svc_list) - 1:
                sep_x = int(ix1 + col_w * (idx + 1))
                draw.line((sep_x, iy1 + 18, sep_x, iy2 - 10), fill=(212, 220, 232), width=2)

    # Corporate Footer
    f_layer = comp.get_layer("footer_region")
    fx1, fy1, fx2, fy2 = f_layer.box.to_pixels(w, h)
    draw.rectangle((fx1, fy1, fx2, fy2), fill=(248, 250, 253))
    draw.line((fx1, fy1, fx2, fy1), fill=(215, 222, 232), width=2)
    f_head_font = _pick_font(SERIF_BOLD_FONTS, 30)
    f_sub_font = _pick_font(SANS_BOLD_FONTS, 24)
    draw.text((w // 2, fy1 + 42), company_name, font=f_head_font, fill=navy, anchor="mm")
    draw.text((w // 2, fy1 + 88), footer_tagline, font=f_sub_font, fill=(90, 102, 118), anchor="mm")

    final_img = canvas.resize((target_w, target_h), Image.Resampling.LANCZOS)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    final_img.save(out_path, format="PNG")

    text_box_1x = (hx1 // scale, hy1 // scale, hx2 // scale, sy2 // scale)
    return {
        "theme": comp.template_name,
        "template_name": comp.template_name,
        "logo_box": logo_box_1x,
        "text_box": text_box_1x,
        "backing_panel": False,
        "scrim_applied": True,
        "headline_contrast": wcag_contrast_ratio(navy, (255, 255, 255)),
        "subtext_contrast": wcag_contrast_ratio(charcoal, (255, 255, 255)),
    }

