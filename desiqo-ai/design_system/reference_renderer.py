"""Phase 3: Deterministic Reference-Based Renderer driven by ReferenceDesignProfile."""
from pathlib import Path
import re

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps, ImageStat

from design_system.brand_kit import load_brand_identity, render_brand_logo
from design_system.composition import NormalizedBox
from design_system.icons import draw_service_icon
from design_system.reference_intel import ReferenceDesignProfile
from design_system.typography import wcag_contrast_ratio, wrap_lines

DEFAULT_CORPORATE_SERVICES = [
    "Website\nDevelopment",
    "Mobile App\nDevelopment",
    "Custom Software\nDevelopment",
    "UI/UX\nDesign",
    "AI &\nAutomation",
    "Cloud &\nDevOps",
    "Cyber-\nsecurity",
    "QA &\nTesting",
]

FONT_CANDIDATES: dict[tuple[str, str], tuple[str, ...]] = {
    ("serif", "bold"): (
        "fonts/PlayfairDisplay-Bold.ttf",
        "fonts/CormorantGaramond-Bold.ttf",
        "C:/Windows/Fonts/palab.ttf",
        "C:/Windows/Fonts/georgiab.ttf",
        "C:/Windows/Fonts/constanb.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    ),
    ("serif", "regular"): (
        "fonts/PlayfairDisplay-Regular.ttf",
        "C:/Windows/Fonts/pala.ttf",
        "C:/Windows/Fonts/georgia.ttf",
        "C:/Windows/Fonts/constan.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
    ),
    ("sans", "bold"): (
        "fonts/Montserrat-Bold.ttf",
        "fonts/Lato-Bold.ttf",
        "C:/Windows/Fonts/segoeuib.ttf",
        "C:/Windows/Fonts/calibrib.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ),
    ("sans", "regular"): (
        "fonts/Lato-Regular.ttf",
        "fonts/Montserrat-Regular.ttf",
        "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/calibri.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ),
    ("script", "bold"): (
        "C:/Windows/Fonts/segoescb.ttf",
        "C:/Windows/Fonts/Gabriola.ttf",
        "C:/Windows/Fonts/palab.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    ),
}


def _hex_to_rgb(hex_str: str, default: tuple[int, int, int] = (20, 41, 74)) -> tuple[int, int, int]:
    cleaned = hex_str.strip().lstrip("#")
    if len(cleaned) != 6 or not re.fullmatch(r"[0-9a-fA-F]{6}", cleaned):
        return default
    return (int(cleaned[0:2], 16), int(cleaned[2:4], 16), int(cleaned[4:6], 16))


def _pick_font(classification: str, weight: str, size: int, base_dir: Path | None = None) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    w_key = "bold" if weight in ("bold", "extrabold", "semibold") else "regular"
    c_key = classification if classification in ("serif", "sans", "script") else "serif"
    candidates = FONT_CANDIDATES.get((c_key, w_key)) or FONT_CANDIDATES[("serif", "bold")]
    for raw in candidates:
        p = Path(raw)
        if not p.is_absolute() and base_dir is not None:
            p = base_dir / p
        if p.is_file():
            return ImageFont.truetype(str(p), max(8, size))
    return ImageFont.load_default()


def _luminance(rgb: tuple[int, int, int]) -> float:
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]


def _apply_negative_space_scrim(
    canvas: Image.Image,
    neg_box: NormalizedBox,
    profile: ReferenceDesignProfile,
    *,
    alpha_boost: int = 0,
) -> tuple[Image.Image, tuple[int, int, int]]:
    """Ensure text-safe contrast inside negative_space_box using the reference's own palette."""
    w, h = canvas.size
    x1, y1, x2, y2 = neg_box.to_pixels(w, h)
    crop = canvas.crop((x1, y1, x2, y2))
    mean_lum = float(ImageStat.Stat(crop.convert("L")).mean[0])
    std_lum = float(ImageStat.Stat(crop.convert("L")).stddev[0])

    # Choose scrim tint from reference's brightest/dominant color or clean cream/white
    dom_rgbs = [_hex_to_rgb(c, (248, 236, 224)) for c in profile.color_atmosphere.dominant_colors]
    light_candidates = [c for c in dom_rgbs if _luminance(c) >= 180]
    if light_candidates:
        scrim_rgb = max(light_candidates, key=_luminance)
    elif profile.design_archetype == "corporate_commemorative":
        scrim_rgb = (252, 252, 253)
    else:
        scrim_rgb = (248, 232, 218)

    # Apply soft radial scrim if background is busy, darker than editorial target, or boosted
    if mean_lum < 195 or std_lum > 24 or alpha_boost > 0:
        base_alpha = 185 if mean_lum < 150 else (145 if std_lum > 24 else 90)
        alpha = min(245, base_alpha + alpha_boost)
        mask = Image.new("L", (w, h), 0)
        mdraw = ImageDraw.Draw(mask)
        pad_x = int((x2 - x1) * 0.08)
        pad_y = int((y2 - y1) * 0.08)
        mdraw.ellipse((x1 - pad_x, y1 - pad_y, x2 + pad_x, y2 + pad_y), fill=alpha)
        soft = mask.filter(ImageFilter.GaussianBlur(radius=max(24, int(w * 0.04))))
        overlay = Image.new("RGBA", (w, h), (*scrim_rgb, 255))
        overlay.putalpha(soft)
        canvas = Image.alpha_composite(canvas.convert("RGBA"), overlay).convert("RGB")
    return canvas, scrim_rgb


def _draw_reference_border(canvas: Image.Image, profile: ReferenceDesignProfile) -> Image.Image:
    if not profile.decorative.has_border:
        return canvas
    w, h = canvas.size
    inset = max(8, round(profile.canvas.border_inset_norm * w))
    stroke = max(1, round(profile.canvas.border_thickness_norm * w))
    fx1, fy1, fx2, fy2 = profile.brand.footer_box.to_pixels(w, h)
    bottom_y = min(h - inset, fy1 - 6)

    accent = _hex_to_rgb(
        (profile.color_atmosphere.accent_colors or ["#C69749"])[0],
        (202, 152, 68),
    )
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    draw.rectangle((inset, inset, w - inset, bottom_y), outline=(*accent, 215), width=stroke)
    if "double" in profile.decorative.border_style:
        draw.rectangle((inset + 6, inset + 6, w - inset - 6, bottom_y - 6), outline=(*accent, 150), width=1)

    if profile.decorative.has_corner_ornaments:
        for cx, cy, dx, dy in (
            (inset + 8, inset + 8, 1, 1),
            (w - inset - 8, inset + 8, -1, 1),
            (inset + 8, bottom_y - 8, 1, -1),
            (w - inset - 8, bottom_y - 8, -1, -1),
        ):
            for r in (18, 30, 42):
                bbox = [min(cx, cx + dx * r), min(cy, cy + dy * r), max(cx, cx + dx * r), max(cy, cy + dy * r)]
                draw.arc(bbox, start=0, end=360, fill=(*accent, 210), width=2)
    return Image.alpha_composite(canvas.convert("RGBA"), overlay).convert("RGB")


def _format_footer_website(url: str | None) -> str:
    """Format a website URL cleanly for poster footer display without altering stored data."""
    raw = str(url or "").strip()
    if not raw:
        return ""
    from urllib.parse import urlparse

    parsed = urlparse(raw if "://" in raw else f"https://{raw}")
    host = (parsed.netloc or "").strip()
    display = raw.removeprefix("https://").removeprefix("http://").rstrip("/")
    if len(display) > 36 and host:
        display = host
    if len(display) > 36:
        display = display[:33].rstrip("-.") + "..."
    return display


def _draw_footer_bar(
    canvas: Image.Image,
    profile: ReferenceDesignProfile,
    company_name: str,
    brand_contact: dict | None,
    base_dir: Path | None,
) -> tuple[int, int, int, int]:
    w, h = canvas.size
    fx1, fy1, fx2, fy2 = profile.brand.footer_box.to_pixels(w, h)
    draw = ImageDraw.Draw(canvas)

    is_dark_footer = "dark" in profile.brand.footer_structure or "maroon" in profile.brand.footer_structure
    if is_dark_footer:
        bg_rgb = _hex_to_rgb(
            next((c for c in profile.color_atmosphere.secondary_colors if _luminance(_hex_to_rgb(c)) < 110), "#5A161D"),
            (90, 22, 29),
        )
        fg_rgb = (255, 250, 244)
    else:
        bg_rgb = (247, 248, 250)
        fg_rgb = (20, 41, 74)

    draw.rectangle((fx1, fy1, fx2, fy2), fill=bg_rgb)
    accent = _hex_to_rgb((profile.color_atmosphere.accent_colors or ["#C69749"])[0], (198, 151, 73))
    draw.line((fx1, fy1, fx2, fy1), fill=accent, width=2)

    contact = brand_contact if isinstance(brand_contact, dict) else {}
    website_display = _format_footer_website(contact.get("website"))
    parts = [p for p in (website_display, company_name, contact.get("instagram"), contact.get("phone")) if p]
    sep = "  •  " if profile.decorative.footer_separator == "dot" else "  |  "
    text = sep.join(parts) if parts else company_name

    max_width = max(120, fx2 - fx1 - 40)
    font = _pick_font("sans", "bold", max(14, int((fy2 - fy1) * 0.34)), base_dir)
    while draw.textlength(text, font=font) > max_width and font.size > 12:
        font = _pick_font("sans", "bold", font.size - 1, base_dir)
    while draw.textlength(text, font=font) > max_width and len(text) > 12:
        text = text[:-4].rstrip() + "..."
    draw.text(((fx1 + fx2) // 2, (fy1 + fy2) // 2), text, font=font, fill=fg_rgb, anchor="mm")
    return (fx1, fy1, fx2, fy2)


def _draw_logo_from_profile(
    canvas: Image.Image,
    profile: ReferenceDesignProfile,
    logo_path: Path | None,
    company_name: str,
    base_dir: Path | None,
) -> tuple[int, int, int, int] | None:
    w, h = canvas.size
    lx1, ly1, lx2, ly2 = profile.brand.logo_box.to_pixels(w, h)
    target_box = (lx1, ly1, lx2, ly2)

    if logo_path and logo_path.is_file() and profile.brand.logo_orientation == "stacked":
        with Image.open(logo_path) as raw:
            logo = raw.convert("RGBA")
        aspect = logo.width / max(1, logo.height)
        if aspect > 3.5:
            icon_crop_w = min(logo.width, int(logo.height * 1.15))
            icon = logo.crop((0, 0, icon_crop_w, logo.height))
        else:
            icon = logo
        if icon.getbbox():
            icon = icon.crop(icon.getbbox())

        box_w = max(80, lx2 - lx1)
        box_h = max(70, ly2 - ly1)
        icon_h = max(44, min(int(box_h * 0.52), 78))
        icon.thumbnail((icon_h * 2, icon_h), Image.Resampling.LANCZOS)

        # Soft light-cream mist behind the logo so dark leaves/garlands never obscure the wordmark
        mist_mask = Image.new("L", canvas.size, 0)
        mdraw = ImageDraw.Draw(mist_mask)
        mdraw.ellipse((lx1 - 16, ly1 - 8, lx2 + 16, ly2 + 12), fill=155)
        soft_mist = mist_mask.filter(ImageFilter.GaussianBlur(radius=22))
        mist_layer = Image.new("RGBA", canvas.size, (248, 234, 222, 255))
        mist_layer.putalpha(soft_mist)
        blended = Image.alpha_composite(canvas.convert("RGBA"), mist_layer).convert("RGB")
        canvas.paste(blended)

        cx = (lx1 + lx2) // 2
        ix = cx - icon.width // 2
        iy = ly1 + 2
        canvas.paste(icon, (ix, iy), icon)

        draw = ImageDraw.Draw(canvas)
        navy = (20, 41, 74)
        parts = company_name.split(" ", 1)
        primary_word = parts[0]
        sub_words = parts[1] if len(parts) > 1 else ""
        if sub_words and "pvt" not in sub_words.lower():
            sub_words = f"{sub_words} Pvt. Ltd."

        title_font = _pick_font("sans", "bold", max(22, int(box_h * 0.24)), base_dir)
        sub_font = _pick_font("sans", "bold", max(13, int(box_h * 0.125)), base_dir)
        ty = iy + icon.height + 4
        draw.text((cx, ty), primary_word, font=title_font, fill=navy, anchor="ma")
        tb = draw.textbbox((cx, ty), primary_word, font=title_font, anchor="ma")
        bottom_y = tb[3]
        left_x = min(ix, tb[0])
        right_x = max(ix + icon.width, tb[2])
        if sub_words:
            sy = bottom_y + 3
            draw.text((cx, sy), sub_words, font=sub_font, fill=navy, anchor="ma")
            sb = draw.textbbox((cx, sy), sub_words, font=sub_font, anchor="ma")
            bottom_y = sb[3]
            left_x = min(left_x, sb[0])
            right_x = max(right_x, sb[2])
        return (max(0, left_x), iy, min(w, right_x), min(ly2 + 12, bottom_y))

    brand_id = load_brand_identity(base_dir) if base_dir else None
    layout = "stacked" if profile.brand.logo_orientation == "stacked" else "horizontal"
    align = "center" if profile.brand.logo_placement.endswith("_center") else (
        "right" if profile.brand.logo_placement.endswith("_right") else "left"
    )
    return render_brand_logo(
        canvas,
        logo_path,
        box=target_box,
        company_name=company_name,
        slogan=brand_id.slogan if brand_id else "",
        alignment=align,
        placement=profile.brand.logo_placement,
        layout=layout,
        logo_variants=brand_id.logo_variants if brand_id else None,
        base_dir=base_dir,
    )


def render_from_reference_profile(
    *,
    bg_path: Path,
    profile: ReferenceDesignProfile,
    headline: str,
    subtext: str,
    company_name: str,
    logo_path: Path | None,
    out_path: Path,
    eyebrow: str = "",
    ribbon_label: str = "",
    brand_contact: dict | None = None,
    base_dir: Path | None = None,
    target_size: tuple[int, int] | None = None,
    render_overrides: dict | None = None,
) -> dict:
    """Render a poster deterministically preserving ReferenceDesignProfile normalized geometry."""
    overrides = render_overrides or {}
    w, h = target_size or (1080, 1080)
    with Image.open(bg_path) as raw_bg:
        canvas = ImageOps.fit(raw_bg.convert("RGB"), (w, h), method=Image.Resampling.LANCZOS)

    canvas, scrim_rgb = _apply_negative_space_scrim(
        canvas,
        profile.composition.negative_space_box,
        profile,
        alpha_boost=int(overrides.get("scrim_alpha_boost", 0)),
    )
    if profile.design_archetype == "corporate_commemorative":
        # Soft white editorial cloud fade into lower canvas for crisp corporate typography + service icons
        fade = Image.new("RGBA", (w, h), (255, 255, 255, 0))
        fdraw = ImageDraw.Draw(fade)
        fade_start = int(h * 0.44)
        fade_end = int(h * 0.62)
        for yy in range(fade_start, h):
            alpha_v = 255 if yy >= fade_end else int(255 * ((yy - fade_start) / max(1, fade_end - fade_start)) ** 1.25)
            fdraw.line((0, yy, w, yy), fill=(255, 255, 255, alpha_v))
        canvas = Image.alpha_composite(canvas.convert("RGBA"), fade).convert("RGB")
        scrim_rgb = (255, 255, 255)

    nx1, ny1, nx2, ny2 = profile.composition.negative_space_box.to_pixels(w, h)
    bg_neg_std = float(ImageStat.Stat(canvas.crop((nx1, ny1, nx2, ny2)).convert("L")).stddev[0])
    canvas = _draw_reference_border(canvas, profile)

    footer_box = _draw_footer_bar(canvas, profile, company_name, brand_contact, base_dir)
    logo_box = _draw_logo_from_profile(canvas, profile, logo_path, company_name, base_dir)

    draw = ImageDraw.Draw(canvas)
    hx1, hy1, hx2, hy2 = profile.typography.headline_box.to_pixels(w, h)
    sx1, sy1, sx2, sy2 = profile.typography.supporting_text_box.to_pixels(w, h)

    # Ensure text regions never collide with logo_box or footer_box
    if logo_box and hy1 <= logo_box[3] + 8:
        shift = (logo_box[3] + 10) - hy1
        hy1 += shift
        hy2 = min(footer_box[1] - 40, hy2 + shift)
        sy1 = max(hy2 + 8, sy1 + shift)

    align = profile.typography.text_alignment
    anchor_x = hx1 if align == "left" else (hx2 if align == "right" else (hx1 + hx2) // 2)
    pil_anchor = "la" if align == "left" else ("ra" if align == "right" else "ma")

    # Select high-contrast text colors from reference palette
    if profile.design_archetype == "corporate_commemorative":
        headline_color = (20, 41, 74)
    elif profile.category == "festival_cultural":
        headline_color = _hex_to_rgb(
            next((c for c in profile.brand.brand_colors[1:] if _luminance(_hex_to_rgb(c)) < 110), "#7A1C24"),
            (122, 28, 36),
        )
    else:
        headline_color = _hex_to_rgb(
            next((c for c in profile.brand.brand_colors if _luminance(_hex_to_rgb(c)) < 110), "#7A1C24"),
            (122, 28, 36),
        )
    body_color = (41, 43, 49)
    accent_color = _hex_to_rgb((profile.color_atmosphere.accent_colors or ["#C69749"])[0], (198, 151, 73))

    # Measure typography stack so we can balance vertical spacing without leaving empty gaps
    eb_text = eyebrow.strip().upper()
    eb_font = _pick_font("sans", "bold", max(14, int(h * 0.020)), base_dir)
    eb_h = (eb_font.size + 12) if eb_text else 0

    h_size = max(32, round(max(profile.typography.headline_size_norm, 0.072) * h))
    h_font = _pick_font(profile.typography.font_classification, profile.typography.font_weight, h_size, base_dir)
    max_hw = max(100, hx2 - hx1)
    # Keep short headings (<= 3 words) on a single line without breaking
    target_max_lines = 1 if len(headline.strip().split()) <= 3 else profile.typography.max_headline_lines
    h_lines = wrap_lines(draw, headline.strip(), h_font, max_hw)
    while (len(h_lines) > target_max_lines or len(h_lines) * h_size * 1.15 > (hy2 - hy1 - eb_h)) and h_size > 26:
        h_size -= 2
        h_font = _pick_font(profile.typography.font_classification, profile.typography.font_weight, h_size, base_dir)
        h_lines = wrap_lines(draw, headline.strip(), h_font, max_hw)
    h_step = int(h_size * profile.typography.line_spacing)
    h_block_h = len(h_lines) * h_step

    has_ribbon = "maroon_ribbon_badge" in profile.typography.decorative_text_treatments and bool(ribbon_label.strip())
    rb_font = _pick_font("sans", "bold", max(18, int(h * 0.022)), base_dir)
    rb_h = (rb_font.size + 20) if has_ribbon else 0

    s_size = max(20, round(max(profile.typography.supporting_size_norm, 0.025) * h))
    s_font = _pick_font("serif" if profile.typography.font_classification == "serif" else "sans", "regular", s_size, base_dir)
    # Wrap quote into a narrower editorial measure (72% of box) so it breaks cleanly into 3-4 lines
    max_sw = max(140, int((sx2 - sx1) * 0.72))
    s_lines = wrap_lines(draw, subtext.strip(), s_font, max_sw)
    s_step = int(s_size * 1.42)
    s_block_h = len(s_lines) * s_step

    pocket_top = hy1
    pocket_bottom = min(footer_box[1] - 18, sy2)
    total_content_h = eb_h + h_block_h + (rb_h + 24 if has_ribbon else 22) + s_block_h + 22
    extra_space = max(0, (pocket_bottom - pocket_top) - total_content_h)
    cur_y = pocket_top + min(24, extra_space // 3)
    block_gap = min(22, 10 + extra_space // 5)

    # Optional eyebrow
    if eb_text:
        draw.text((anchor_x, cur_y), eb_text, font=eb_font, fill=body_color, anchor=pil_anchor)
        cur_y += eb_font.size + 12

    for line in h_lines:
        draw.text((anchor_x, cur_y), line, font=h_font, fill=headline_color, anchor=pil_anchor)
        cur_y += h_step

    # Decorative divider / ribbon if specified by reference
    if has_ribbon:
        cur_y += block_gap // 2
        rw = int(draw.textlength(ribbon_label.strip(), font=rb_font)) + 52
        rh = rb_font.size + 20
        rx1 = anchor_x - rw // 2 if align == "center" else anchor_x
        draw.rounded_rectangle((rx1, cur_y, rx1 + rw, cur_y + rh), radius=12, fill=headline_color, outline=accent_color, width=2)
        draw.text((rx1 + rw // 2, cur_y + rh // 2), ribbon_label.strip(), font=rb_font, fill=(255, 255, 255), anchor="mm")
        cur_y += rh + block_gap
    else:
        cur_y += block_gap // 2
        div_w = min(180, max_hw // 3)
        dx1 = anchor_x - div_w // 2 if align == "center" else anchor_x
        draw.line((dx1, cur_y, dx1 + div_w, cur_y), fill=accent_color, width=2)
        cur_y += block_gap

    # Supporting text inside supporting_text_box (clamped above footer)
    s_y = cur_y
    s_anchor_x = sx1 if align == "left" else (sx2 if align == "right" else (sx1 + sx2) // 2)
    for line in s_lines:
        if s_y + s_step > footer_box[1] - 24:
            break
        draw.text((s_anchor_x, s_y), line, font=s_font, fill=body_color, anchor=pil_anchor)
        s_y += s_step

    # Ornamental divider directly below the quote (or service strip for corporate_commemorative)
    if profile.design_archetype == "corporate_commemorative":
        strip_y1 = max(s_y + 8, int(h * 0.845))
        strip_y2 = footer_box[1] - 6
        if strip_y2 - strip_y1 >= 52:
            services = DEFAULT_CORPORATE_SERVICES
            margin_x = int(w * 0.03)
            col_w = (w - 2 * margin_x) / len(services)
            icon_r = max(14, min(20, int((strip_y2 - strip_y1) * 0.22)))
            lbl_font = _pick_font("sans", "bold", max(10, int(h * 0.011)), base_dir)
            for idx, svc in enumerate(services):
                cx_i = int(margin_x + col_w * (idx + 0.5))
                cy_i = strip_y1 + icon_r + 4
                draw_service_icon(draw, cx_i, cy_i, icon_r, svc)
                draw.multiline_text((cx_i, cy_i + icon_r + 6), svc, font=lbl_font, fill=(41, 43, 49), anchor="ma", align="center", spacing=2)
                if idx < len(services) - 1:
                    sx_sep = int(margin_x + col_w * (idx + 1))
                    draw.line((sx_sep, strip_y1 + 6, sx_sep, strip_y2 - 4), fill=(215, 220, 228), width=1)
        # Optional top-right quote in corporate_commemorative
        quote_text = (overrides.get("quote") or "").strip()
        if quote_text:
            q_font = _pick_font("serif", "regular", max(14, int(h * 0.015)), base_dir)
            q_lines = wrap_lines(draw, quote_text, q_font, int(w * 0.28))
            qy = int(h * 0.035)
            for ql in q_lines[:4]:
                draw.text((int(w * 0.83), qy), ql, font=q_font, fill=(20, 41, 74), anchor="ma")
                qy += int(q_font.size * 1.25)
    elif profile.design_archetype == "asymmetric_festival_editorial":
        # 5-icon service strip on the left side matching Ganesh Chaturthi reference
        strip_y1 = max(s_y + 10, int(h * 0.56))
        strip_y2 = min(footer_box[1] - 20, strip_y1 + int(h * 0.11))
        if strip_y2 - strip_y1 >= 52 and s_y < int(h * 0.57):
            services5 = DEFAULT_CORPORATE_SERVICES[:5]
            sx_start = int(w * 0.05)
            col_w = int(w * 0.48) / len(services5)
            icon_r = max(13, min(18, int((strip_y2 - strip_y1) * 0.22)))
            lbl_font = _pick_font("sans", "bold", max(9, int(h * 0.010)), base_dir)
            for idx, svc in enumerate(services5):
                cx_i = int(sx_start + col_w * (idx + 0.5))
                cy_i = strip_y1 + icon_r + 4
                draw_service_icon(draw, cx_i, cy_i, icon_r, svc)
                draw.multiline_text((cx_i, cy_i + icon_r + 5), svc, font=lbl_font, fill=(41, 43, 49), anchor="ma", align="center", spacing=1)
    else:
        div_y = min(footer_box[1] - 12, s_y + 10)
        div_half = 70
        dcx = s_anchor_x if align == "center" else (sx1 + div_half)
        draw.line((dcx - div_half, div_y, dcx + div_half, div_y), fill=accent_color, width=1)
        draw.polygon([(dcx, div_y - 4), (dcx + 4, div_y), (dcx, div_y + 4), (dcx - 4, div_y)], fill=headline_color)
        s_y = div_y + 8

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, format="PNG")

    text_box = (
        min(hx1, sx1),
        hy1,
        max(hx2, sx2),
        min(footer_box[1] - 4, max(s_y, hy2)),
    )
    border_clr = min(
        logo_box[0],
        logo_box[1],
        w - logo_box[2],
        footer_box[1] - logo_box[3],
    ) if logo_box else None

    return {
        "theme": profile.master_template,
        "reference_id": profile.reference_id,
        "logo_box": list(logo_box) if logo_box else None,
        "logo_placement": profile.brand.logo_placement,
        "logo_border_clearance_px": border_clr,
        "text_box": list(text_box),
        "headline_box": [hx1, hy1, hx2, min(footer_box[1] - 20, max(cur_y, hy2))],
        "supporting_text_box": [sx1, sy1, sx2, min(footer_box[1] - 4, max(s_y, sy2))],
        "footer_box": list(footer_box),
        "headline_contrast": round(wcag_contrast_ratio(headline_color, scrim_rgb), 2),
        "subtext_contrast": round(wcag_contrast_ratio(body_color, scrim_rgb), 2),
        "bg_neg_std": round(bg_neg_std, 2),
    }
