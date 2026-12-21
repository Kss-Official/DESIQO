"""Crisp geometric vector icons for corporate campaign service strips (rendered at high-DPI)."""
from PIL import ImageDraw

ICON_STROKE = (22, 46, 86)
ICON_RING = (210, 222, 238)


def draw_service_icon(draw: ImageDraw.ImageDraw, cx: int, cy: int, radius: int, kind: str) -> None:
    """Draw a clean vector badge icon centered at (cx, cy)."""
    draw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=(244, 248, 253), outline=ICON_RING, width=2)
    r = int(radius * 0.52)
    k = kind.lower()

    if "web" in k:
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), outline=ICON_STROKE, width=2)
        draw.line((cx - r, cy, cx + r, cy), fill=ICON_STROKE, width=2)
        draw.ellipse((cx - r // 2, cy - r, cx + r // 2, cy + r), outline=ICON_STROKE, width=2)
    elif "mobile" in k or "app" in k:
        pw, ph = int(r * 0.65), r
        draw.rounded_rectangle((cx - pw, cy - ph, cx + pw, cy + ph), radius=4, outline=ICON_STROKE, width=2)
        draw.ellipse((cx - 2, cy + ph - 5, cx + 2, cy + ph - 1), fill=ICON_STROKE)
    elif "custom" in k or "software" in k:
        draw.rectangle((cx - r, cy - int(r * 0.75), cx + r, cy + int(r * 0.75)), outline=ICON_STROKE, width=2)
        draw.line((cx - 5, cy - 4, cx - 10, cy, cx - 5, cy + 4), fill=ICON_STROKE, width=2)
        draw.line((cx + 5, cy - 4, cx + 10, cy, cx + 5, cy + 4), fill=ICON_STROKE, width=2)
    elif "ui" in k or "ux" in k or "design" in k:
        draw.ellipse((cx - r, cy - int(r * 0.8), cx + r, cy + int(r * 0.8)), outline=ICON_STROKE, width=2)
        draw.ellipse((cx - 5, cy - 4, cx - 1, cy), fill=ICON_STROKE)
        draw.ellipse((cx + 2, cy - 4, cx + 6, cy), fill=ICON_STROKE)
    elif "ai" in k or "auto" in k:
        draw.rounded_rectangle((cx - int(r * 0.7), cy - int(r * 0.7), cx + int(r * 0.7), cy + int(r * 0.7)), radius=4, outline=ICON_STROKE, width=2)
        draw.ellipse((cx - 4, cy - 4, cx + 4, cy + 4), fill=ICON_STROKE)
    elif "cloud" in k or "devops" in k:
        draw.arc((cx - r, cy - r // 2, cx + 2, cy + r // 2), 160, 360, fill=ICON_STROKE, width=2)
        draw.arc((cx - 4, cy - int(r * 0.8), cx + r, cy + r // 2), 180, 20, fill=ICON_STROKE, width=2)
        draw.line((cx - int(r * 0.7), cy + r // 2, cx + int(r * 0.7), cy + r // 2), fill=ICON_STROKE, width=2)
    elif "cyber" in k or "sec" in k:
        draw.polygon([(cx, cy - r), (cx + r, cy - r // 3), (cx + int(r * 0.7), cy + r), (cx, cy + int(r * 1.05)), (cx - int(r * 0.7), cy + r), (cx - r, cy - r // 3)], outline=ICON_STROKE, width=2)
    else:  # QA & Testing / default gear
        draw.ellipse((cx - int(r * 0.65), cy - int(r * 0.65), cx + int(r * 0.65), cy + int(r * 0.65)), outline=ICON_STROKE, width=3)
        draw.ellipse((cx - 3, cy - 3, cx + 3, cy + 3), fill=ICON_STROKE)

