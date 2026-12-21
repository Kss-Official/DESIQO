"""Reference-aligned deterministic Pillow poster renderer."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageOps, ImageStat

from design_system.typography import (
    draw_tracked_text,
    fit_headline,
    load_font,
    load_tokens,
    wcag_contrast_ratio,
    wrap_lines,
)


def _region_stats(img: Image.Image, box: tuple[int, int, int, int]) -> tuple[tuple[int, int, int], float, float]:
    crop = img.crop(box).convert("RGB")
    stat_rgb = ImageStat.Stat(crop)
    mean_rgb = tuple(int(c) for c in stat_rgb.mean[:3])
    stat_l = ImageStat.Stat(crop.convert("L"))
    return mean_rgb, float(stat_l.mean[0]), float(stat_l.stddev[0])


def _resolve_logo_xy(logo_w: int, logo_position: str, tokens: dict, logo_h: int = 0) -> tuple[int, int]:
    w = tokens["canvas"]["width"]
    h = tokens["canvas"]["height"]
    cfg = tokens["layout"]["logo"]
    margin_x = int(cfg["margin_x"])
    margin_top = int(cfg["margin_top"])
    footer_h = int(tokens["layout"]["footer"]["height"])
    margin_bottom = footer_h + int(cfg.get("border_clearance", 12))

    if logo_position.endswith("_center"):
        x = (w - logo_w) // 2
    elif logo_position.endswith("_right"):
        x = w - logo_w - margin_x
    else:
        x = margin_x

    if logo_position.startswith("bottom_"):
        y = max(margin_top, h - margin_bottom - logo_h)
    else:
        y = margin_top
    return x, y


def _draw_aligned_line(
    draw: ImageDraw.ImageDraw,
    text: str,
    y: int,
    font,
    fill: tuple[int, int, int],
    alignment: str,
    margin_x: int = 72,
    canvas_w: int = 1080,
) -> None:
    if alignment == "left":
        draw.text((margin_x, y), text, font=font, fill=fill, anchor="lm")
    elif alignment == "right":
        draw.text((canvas_w - margin_x, y), text, font=font, fill=fill, anchor="rm")
    else:
        draw.text((canvas_w // 2, y), text, font=font, fill=fill, anchor="mm")


def _apply_soft_cream_scrim(
    img: Image.Image, box: tuple[int, int, int, int], cream_rgb: tuple[int, int, int], alpha: int = 165
) -> Image.Image:
    """Apply a borderless, heavily feathered cream mist behind text only when contrast requires it."""
    mask = Image.new("L", img.size, 0)
    mdraw = ImageDraw.Draw(mask)
    mdraw.ellipse(box, fill=alpha)
    soft_mask = mask.filter(ImageFilter.GaussianBlur(radius=38))
    cream_layer = Image.new("RGBA", img.size, (*cream_rgb, 255))
    cream_layer.putalpha(soft_mask)
    return Image.alpha_composite(img.convert("RGBA"), cream_layer).convert("RGB")


def _draw_editorial_frame(img: Image.Image, tokens: dict) -> Image.Image:
    border_cfg = tokens["layout"]["border"]
    inset = int(border_cfg["inset"])
    gold = tuple(tokens["palette"]["gold_accent"])
    w, h = img.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    odraw.rectangle(
        (inset, inset, w - inset, h - inset - tokens["layout"]["footer"]["height"] + 10),
        outline=(*gold, 110),
        width=int(border_cfg["width"]),
    )
    return Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")


def render_editorial_poster(
    bg_path: Path,
    headline: str,
    subtext: str,
    company_name: str,
    logo_path: Path | None,
    out_path: Path,
    design_brief: dict | None = None,
    eyebrow: str | None = None,
) -> dict:
    """Render a 1080x1080 poster using design_system tokens (light_editorial or dark_banner)."""
    tokens = load_tokens()
    w = int(tokens["canvas"]["width"])
    h = int(tokens["canvas"]["height"])
    palette = tokens["palette"]

    brief = design_brief if isinstance(design_brief, dict) else {}
    theme = (
        brief.get("recommended_theme")
        if brief.get("recommended_theme") in ("light_editorial", "dark_banner")
        else "dark_banner"
    )
    alignment = (
        brief.get("headline_alignment")
        if brief.get("headline_alignment") in ("left", "center", "right")
        else "center"
    )
    position = (
        brief.get("headline_position")
        if brief.get("headline_position") in ("top", "middle", "bottom")
        else "bottom"
    )
    logo_position = (
        brief.get("logo_position")
        if brief.get("logo_position") in ("top_left", "top_center", "top_right", "bottom_left", "bottom_center", "bottom_right")
        else "top_left"
    )

    with Image.open(bg_path) as raw:
        img = ImageOps.fit(raw.convert("RGB"), (w, h))

    logo_box: tuple[int, int, int, int] | None = None
    backing_panel = False
    scrim_applied = False
    text_box: tuple[int, int, int, int] = (0, 760, w, h)
    headline_contrast = 0.0
    subtext_contrast = 0.0

    if logo_path and logo_path.is_file():
        logo_cfg = tokens["layout"]["logo"]
        with Image.open(logo_path) as raw_logo:
            logo = raw_logo.convert("RGBA")
            max_w = int(logo_cfg["max_width"]) if theme == "light_editorial" else 180
            logo.thumbnail(
                (max_w, int(logo_cfg["max_height"])),
                Image.Resampling.LANCZOS,
            )
            lx, ly = _resolve_logo_xy(logo.width, logo_position, tokens)
            pad = int(logo_cfg["panel_padding"])
            panel_box = (lx - pad, ly - pad, lx + logo.width + pad, ly + logo.height + pad)
            _, lum, std = _region_stats(img, panel_box)
            needs_panel = (std > 28.0 and lum < 165.0) if theme == "light_editorial" else (std > 28.0)
            if needs_panel:
                backing_panel = True
                overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
                odraw = ImageDraw.Draw(overlay)
                odraw.rounded_rectangle(panel_box, radius=12, fill=(255, 255, 255, 225))
                img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
            img.paste(logo, (lx, ly), logo)
            logo_box = (lx, ly, lx + logo.width, ly + logo.height)

    if theme == "light_editorial":
        img = _draw_editorial_frame(img, tokens)
        zone = tokens["layout"]["text_zones"].get(position, tokens["layout"]["text_zones"]["top"])
        y_eyebrow = int(zone["y_eyebrow"])
        y_head = int(zone["y_headline"])
        max_w = 560 if alignment in ("left", "right") else int(zone["max_width"])

        probe = ImageDraw.Draw(img)
        head_lines, head_font, head_size = fit_headline(probe, headline, max_w)
        sub_font = load_font("subtext_sans")
        sub_lines = wrap_lines(probe, subtext, sub_font, max_w, max_lines=3)

        head_step = int(head_size * float(tokens["typography"]["headline_serif"]["line_height"]))
        sub_step = int(int(tokens["typography"]["subtext_sans"]["size"]) * float(tokens["typography"]["subtext_sans"]["line_height"]))
        div_y = y_head + len(head_lines) * head_step + 10
        sub_start_y = div_y + 30
        text_bottom = min(tokens["layout"]["footer"]["y_top"] - 14, sub_start_y + len(sub_lines) * sub_step + 16)
        if alignment == "left":
            text_box = (56, max(155, y_eyebrow - 24), 650, text_bottom)
        elif alignment == "right":
            text_box = (w - 650, max(155, y_eyebrow - 24), w - 56, text_bottom)
        else:
            text_box = (120, max(155, y_eyebrow - 24), w - 120, text_bottom)

        navy = tuple(palette["navy_primary"])
        charcoal = tuple(palette["charcoal_text"])
        maroon = tuple(palette["maroon_accent"])
        gold = tuple(palette["gold_accent"])
        cream = tuple(palette["cream_bg"])

        bg_mean, bg_lum, bg_std = _region_stats(img, text_box)
        h_ratio = wcag_contrast_ratio(navy, bg_mean)
        s_ratio = wcag_contrast_ratio(charcoal, bg_mean)
        if h_ratio < tokens["critic"]["wcag_headline_min"] or s_ratio < tokens["critic"]["wcag_body_min"] or bg_std > 42.0:
            mist_box = (
                max(0, text_box[0] - 40),
                max(140, text_box[1] - 30),
                min(w, text_box[2] + 40),
                min(tokens["layout"]["footer"]["y_top"] - 8, text_box[3] + 30),
            )
            img = _apply_soft_cream_scrim(img, mist_box, cream, alpha=175)
            scrim_applied = True
            bg_mean, _, _ = _region_stats(img, text_box)

        headline_contrast = wcag_contrast_ratio(navy, bg_mean)
        subtext_contrast = wcag_contrast_ratio(charcoal, bg_mean)

        draw = ImageDraw.Draw(img)
        eyebrow_text = (eyebrow or "WARM WISHES").upper()
        eyebrow_font = load_font("eyebrow_sans")
        eyebrow_x = 72 if alignment == "left" else (w - 72 if alignment == "right" else w // 2)
        draw_tracked_text(
            draw,
            eyebrow_x,
            y_eyebrow,
            eyebrow_text,
            eyebrow_font,
            maroon,
            tracking=int(tokens["typography"]["eyebrow_sans"]["letter_spacing"]),
            alignment=alignment,
        )

        cur_y = y_head + head_size // 2
        for line in head_lines:
            _draw_aligned_line(draw, line, cur_y, head_font, navy, alignment, margin_x=72, canvas_w=w)
            cur_y += head_step

        if alignment == "left":
            draw.line((72, div_y, 280, div_y), fill=gold, width=3)
        elif alignment == "right":
            draw.line((w - 280, div_y, w - 72, div_y), fill=gold, width=3)
        else:
            draw.line((w // 2 - 120, div_y, w // 2 + 120, div_y), fill=gold, width=3)

        cur_sub_y = sub_start_y
        for line in sub_lines:
            _draw_aligned_line(draw, line, cur_sub_y, sub_font, charcoal, alignment, margin_x=72, canvas_w=w)
            cur_sub_y += sub_step

        # Refined slim editorial footer bar with flanking ornamental rules
        f_top = int(tokens["layout"]["footer"]["y_top"])
        draw.rectangle((0, f_top, w, h), fill=tuple(palette["ivory_surface"]))
        draw.line((0, f_top, w, f_top), fill=gold, width=2)
        footer_font = load_font("footer_sans")
        name_w = draw.textlength(company_name, font=footer_font)
        fy = f_top + 27
        draw.text((w // 2, fy), company_name, font=footer_font, fill=maroon, anchor="mm")
        rule_pad = 22
        left_x2 = int(w // 2 - name_w / 2 - rule_pad)
        right_x1 = int(w // 2 + name_w / 2 + rule_pad)
        if left_x2 > 100:
            draw.line((72, fy, left_x2, fy), fill=gold, width=1)
            draw.line((right_x1, fy, w - 72, fy), fill=gold, width=1)
    else:
        dark_bg = tuple(palette["dark_banner_bg"])
        white = tuple(palette["white"])
        draw = ImageDraw.Draw(img)
        draw.rectangle((0, 760, w, h), fill=dark_bg)
        for text, y_pos, role, start_sz in (
            (headline, 850, "headline_serif", 58),
            (subtext, 940, "subtext_sans", 34),
            (company_name, 1030, "footer_sans", 26),
        ):
            sz = start_sz
            font = load_font(role, sz)
            while draw.textlength(text, font=font) > 1000 and sz > 18:
                sz -= 2
                font = load_font(role, sz)
            draw.text((w // 2, y_pos), text, font=font, fill=white, anchor="mm")
        headline_contrast = wcag_contrast_ratio(white, dark_bg)
        subtext_contrast = wcag_contrast_ratio(white, dark_bg)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path, format="PNG")
    return {
        "theme": theme,
        "logo_box": logo_box,
        "text_box": text_box,
        "backing_panel": backing_panel,
        "scrim_applied": scrim_applied,
        "headline_contrast": headline_contrast,
        "subtext_contrast": subtext_contrast,
    }

