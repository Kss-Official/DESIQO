"""Typography utilities, font pairing, wrapping, tracked text, and WCAG contrast."""
from functools import lru_cache
import json
from pathlib import Path

from PIL import ImageDraw, ImageFont

TOKENS_PATH = Path(__file__).resolve().parent / "tokens.json"

TYPOGRAPHY_PRESETS = {
    "corporate_achievement": {
        "headline_role": "headline_serif",
        "headline_size": 62,
        "uppercase_headline": True,
        "headline_color": (16, 46, 86),
        "subtext_color": (44, 52, 64),
        "accent_color": (198, 148, 62),
        "use_script_accent": True,
    },
    "festival_greeting": {
        "headline_role": "headline_serif",
        "headline_size": 72,
        "uppercase_headline": False,
        "headline_color": (124, 24, 30),
        "subtext_color": (44, 30, 28),
        "accent_color": (188, 134, 48),
        "use_script_accent": True,
    },
    "devotional_poster": {
        "headline_role": "headline_serif",
        "headline_size": 74,
        "uppercase_headline": False,
        "headline_color": (118, 26, 32),
        "subtext_color": (44, 30, 28),
        "accent_color": (198, 148, 62),
        "use_script_accent": False,
    },
    "corporate_announcement": {
        "headline_role": "eyebrow_sans",
        "headline_size": 56,
        "uppercase_headline": True,
        "headline_color": (20, 41, 74),
        "subtext_color": (41, 43, 49),
        "accent_color": (198, 151, 73),
        "use_script_accent": False,
    },
}


def get_typography_preset(name: str) -> dict:
    return TYPOGRAPHY_PRESETS.get(name, TYPOGRAPHY_PRESETS["festival_greeting"])


@lru_cache(maxsize=1)
def load_tokens() -> dict:
    return json.loads(TOKENS_PATH.read_text(encoding="utf-8"))


def load_font(role: str, size: int | None = None) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    tokens = load_tokens()
    spec = tokens["typography"][role]
    target_size = size or int(spec["size"])
    for path in spec["paths"]:
        if Path(path).exists():
            return ImageFont.truetype(path, target_size)
    return ImageFont.load_default()


def wrap_lines(draw: ImageDraw.ImageDraw, text: str, font, max_width: int, max_lines: int = 3) -> list[str]:
    words = text.split()
    if not words:
        return []
    lines: list[str] = []
    current = words[0]
    for word in words[1:]:
        candidate = f"{current} {word}"
        if draw.textlength(candidate, font=font) <= max_width:
            current = candidate
        else:
            lines.append(current)
            current = word
            if len(lines) == max_lines - 1:
                break
    consumed = sum(len(line.split()) for line in lines)
    remaining = " ".join(words[consumed:])
    if remaining:
        lines.append(remaining)
    return lines[:max_lines]


def fit_headline(
    draw: ImageDraw.ImageDraw,
    text: str,
    max_width: int,
    role: str = "headline_serif",
) -> tuple[list[str], ImageFont.FreeTypeFont | ImageFont.ImageFont, int]:
    """Fit headline cleanly within max_width, wrapping to 2 lines before shrinking too small."""
    spec = load_tokens()["typography"][role]
    size = int(spec["size"])
    min_size = int(spec.get("min_size", 40))

    font = load_font(role, size)
    if draw.textlength(text, font=font) <= max_width:
        return [text], font, size

    # Try 2-line wrap at large size before shrinking
    while size >= min_size:
        font = load_font(role, size)
        lines = wrap_lines(draw, text, font, max_width, max_lines=2)
        if all(draw.textlength(ln, font=font) <= max_width for ln in lines):
            return lines, font, size
        size -= 2

    font = load_font(role, min_size)
    return wrap_lines(draw, text, font, max_width, max_lines=2), font, min_size


def draw_tracked_text(
    draw: ImageDraw.ImageDraw,
    center_or_x: int,
    y: int,
    text: str,
    font,
    fill: tuple[int, int, int],
    tracking: int = 4,
    alignment: str = "center",
) -> None:
    """Draw letter-spaced text for editorial eyebrows."""
    if not text:
        return
    chars = list(text)
    widths = [draw.textlength(ch, font=font) for ch in chars]
    total_w = sum(widths) + tracking * max(0, len(chars) - 1)
    if alignment == "left":
        x = float(center_or_x)
    elif alignment == "right":
        x = float(center_or_x) - total_w
    else:
        x = float(center_or_x) - total_w / 2.0

    for ch, cw in zip(chars, widths):
        draw.text((x, y), ch, font=font, fill=fill, anchor="lm")
        x += cw + tracking


def _linearize(channel: int) -> float:
    c = channel / 255.0
    return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4


def relative_luminance(rgb: tuple[int, int, int]) -> float:
    r, g, b = rgb
    return 0.2126 * _linearize(r) + 0.7152 * _linearize(g) + 0.0722 * _linearize(b)


def wcag_contrast_ratio(fg_rgb: tuple[int, int, int], bg_rgb: tuple[int, int, int]) -> float:
    l1 = relative_luminance(fg_rgb)
    l2 = relative_luminance(bg_rgb)
    lighter, darker = max(l1, l2), min(l1, l2)
    return round((lighter + 0.05) / (darker + 0.05), 2)

