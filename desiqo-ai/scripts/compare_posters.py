from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

BASE_DIR = Path(__file__).resolve().parent
OUTPUT_DIR = BASE_DIR / "poster_tests"
FONT_PATH = "C:/Windows/Fonts/arialbd.ttf"
IMAGE_SIZE = (1080, 1080)
BANNER_BOX = (0, 760, 1080, 1080)
BANNER_COLOR = (20, 20, 40)
FOOTER_TEXT = "Kalpanaaa Software Solutions"
SUPPORTED_EXTENSIONS = (".png", ".jpg", ".jpeg", ".webp")
MAX_LOGO_WIDTH = 180
LOGO_POSITION = (30, 30)

POSTER_SPECS = [
    {
        "tool": "ChatGPT",
        "event": "Christmas",
        "stem": "chatgpt",
        "output_name": "christmas_chatgpt.png",
        "headline": "Celebrating Christmas Together",
        "subtext": "Wishing everyone a peaceful and reflective Christmas day.",
    },
    {
        "tool": "Flux",
        "event": "Christmas",
        "stem": "flux",
        "output_name": "christmas_flux.png",
        "headline": "Celebrating Christmas Together",
        "subtext": "Wishing everyone a peaceful and reflective Christmas day.",
    },
    {
        "tool": "ChatGPT",
        "event": "Diwali",
        "stem": "chatgpt_diwali",
        "output_name": "diwali_chatgpt.png",
        "headline": "Happy Diwali",
        "subtext": "Wishing everyone a bright and joyful festival of lights.",
    },
    {
        "tool": "Flux",
        "event": "Diwali",
        "stem": "flux_diwali",
        "output_name": "diwali_flux.png",
        "headline": "Happy Diwali",
        "subtext": "Wishing everyone a bright and joyful festival of lights.",
    },
]


def find_background(stem: str) -> Path | None:
    """Return the first matching background file for the given stem, or None."""
    for ext in SUPPORTED_EXTENSIONS:
        candidate = BASE_DIR / f"{stem}{ext}"
        if candidate.is_file():
            return candidate
    return None


def load_logo(logo_path: Path) -> Image.Image | None:
    """Load logo.png and resize proportionally to at most MAX_LOGO_WIDTH px wide."""
    if not logo_path.is_file():
        return None
    logo = Image.open(logo_path).convert("RGBA")
    if logo.width > MAX_LOGO_WIDTH:
        new_height = round(logo.height * (MAX_LOGO_WIDTH / logo.width))
        logo = logo.resize((MAX_LOGO_WIDTH, new_height), Image.Resampling.LANCZOS)
    return logo


def write_centered(draw: ImageDraw.ImageDraw, text: str, y: int, size: int) -> None:
    """Draw centered white text, shrinking font size until it fits within 1000 px."""
    font = ImageFont.truetype(FONT_PATH, size)
    while draw.textlength(text, font=font) > 1000 and size > 10:
        size -= 2
        font = ImageFont.truetype(FONT_PATH, size)
    draw.text((540, y), text, font=font, fill="white", anchor="mm")


def render_poster(bg_path: Path, headline: str, subtext: str, logo: Image.Image | None, out_path: Path) -> None:
    """Render a 1080x1080 poster using the make_poster.py layout."""
    with Image.open(bg_path) as raw_bg:
        img = ImageOps.fit(raw_bg.convert("RGB"), IMAGE_SIZE)

    if logo is not None:
        img.paste(logo, LOGO_POSITION, logo)

    draw = ImageDraw.Draw(img)
    draw.rectangle(BANNER_BOX, fill=BANNER_COLOR)

    write_centered(draw, headline, 850, 64)
    write_centered(draw, subtext, 940, 36)
    write_centered(draw, FOOTER_TEXT, 1030, 28)

    img.save(out_path)


def write_comparison_md(rows: list[dict], skipped: list[str], logo_added: bool) -> Path:
    """Write poster_tests/comparison.md with the comparison table."""
    md_path = OUTPUT_DIR / "comparison.md"
    lines = [
        "# Poster Comparison",
        "",
        "| tool | event | file | logo added | prompt match (1-5) | quality (1-5) | text space (1-5) | notes |",
        "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    logo_label = "Yes" if logo_added else "No"
    for row in rows:
        lines.append(
            f"| {row['tool']} | {row['event']} | {row['file']} | {logo_label} |  |  |  |  |"
        )

    if skipped or not logo_added:
        lines.extend(["", "## Skipped"])
        if not logo_added:
            lines.append("- `logo.png`: not found (logo skipped)")
        for item in skipped:
            lines.append(f"- {item}")

    md_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return md_path


def main() -> None:
    OUTPUT_DIR.mkdir(exist_ok=True)

    logo_path = BASE_DIR / "logo.png"
    logo = load_logo(logo_path)
    if logo is None:
        print("Logo skipped: logo.png does not exist.")
    else:
        print(f"Loaded logo.png ({logo.width}x{logo.height}).")

    rendered_rows: list[dict] = []
    skipped_items: list[str] = []

    for spec in POSTER_SPECS:
        bg_path = find_background(spec["stem"])
        if bg_path is None:
            msg = f"{spec['stem']} ({spec['tool']} - {spec['event']}): missing background (checked {', '.join(SUPPORTED_EXTENSIONS)})"
            print(f"Skipped: {msg}")
            skipped_items.append(msg)
            continue

        out_path = OUTPUT_DIR / spec["output_name"]
        render_poster(bg_path, spec["headline"], spec["subtext"], logo, out_path)
        with Image.open(out_path) as check_img:
            print(f"Saved {out_path.relative_to(BASE_DIR)} ({check_img.size[0]}x{check_img.size[1]}) from {bg_path.name}")
        rendered_rows.append(
            {
                "tool": spec["tool"],
                "event": spec["event"],
                "file": spec["output_name"],
            }
        )

    md_path = write_comparison_md(rendered_rows, skipped_items, logo is not None)
    print(f"Saved {md_path.relative_to(BASE_DIR)}")


if __name__ == "__main__":
    main()

