# Reference Design Analysis (`brand/references/`)

All measurements below were extracted directly from the three approved PNG files in `brand/references/` using Pillow (`Image`, `ImageStat`, `Image.Quantize.MEDIANCUT`).

---

## 1. Per-Reference Measurements

| File | Dimensions | Aspect | Mean Luminance (Top / Mid / Bot) | Top Extracted Colours (HEX, % area) |
| --- | --- | --- | --- | --- |
| `Screenshot 2026-12-02 153250.png` *(Engineer's Day)* | `555 x 552` | `1.01` (1:1) | `210 / 172 / 234` | `#FDFCF7` (17.7%), `#D8E4EF` (17.2%), `#EDEFEF` (13.4%), `#8B877C` (12.8%), `#4D4D4B` (11.6%), `#F9F1DF` (7.1%) |
| `Screenshot 2026-12-02 153302.png` *(Ganesh Chaturthi)* | `436 x 542` | `0.80` (4:5) | `165 / 176 / 188` | `#F2EAE4` (13.3%), `#292B31` (13.2%), `#FCF5ED` (13.1%), `#C9C2BE` (13.0%), `#848077` (12.6%), `#AF9E8F` (11.3%) |
| `Screenshot 2026-12-02 153327.png` *(Chhath Puja)* | `551 x 560` | `0.98` (1:1) | `142 / 146 / 83` | `#E5B799` (18.5%), `#C3572C` (17.0%), `#B93525` (13.7%), `#7B4529` (12.0%), `#EDCDB8` (11.4%), `#5E231C` (10.9%) |

---

## 2. Layout, Typography, Colour & Composition Breakdown

### A. Layout Regions (Normalized to `1080 x 1080` Master Canvas)
- **Top Brand Zone (`y = 28..155`)**:
  - Logo + company wordmark sits at `top_left` (`153250`) or `top_center` (`153302`, `153327`) over a bright, uncluttered upper wall (`lum 165–210`).
- **Editorial Headline & Subtext Zone (`y = 180..480`)**:
  - Positioned in the open negative-space sky/wall (`top_left` / `upper-center` in `153302`; `upper-center` in `153327`; `lower-center` over white fade in `153250`).
  - Never trapped inside a heavy `320 px` dark rectangle.
- **Illustration / Subject Zone**:
  - `153302` (Ganesh Chaturthi): Subject anchored in the **lower-right** (`x = 500..1000, y = 400..940`), leaving the upper-left open for typography.
  - `153327` (Chhath Puja): Subject frames the **left edge & bottom-right** (`x = 0..320` and `x = 450..1050, y = 620..980`), leaving the upper-center open.
- **Slim Footer Zone (`y = 1026..1080`, ~5% height)**:
  - Clean light cream strip (`153250`, `153302`) or deep maroon strip (`153327`, `#5E231C`) with a thin gold top rule and company name/contact line.

### B. Typography
- **Classification**: Classic high-contrast **Editorial Serif** for festival headlines (`Happy Ganesh Chaturthi`, `Chhath Puja`, `ENGINEER'S DAY`), paired with clean **Geometric/Humanist Sans-Serif** for eyebrow text (`HAPPY`, `WISHES YOU`), supporting body copy, and footer.
- **Hierarchy**:
  - Eyebrow (`HAPPY` / `WISHES YOU`): Uppercase, tracked sans-serif (`22–26 px`).
  - Main Headline: Bold Serif (`64–74 px`), deep navy `#14294A` (`153250`, `153302`) or maroon `#7A1C24` (`153327`).
  - Ornamental Divider: Thin horizontal gold/grey rule (`220–260 px` wide, `2–3 px` stroke) separating headline and subtext.
  - Subtext: Regular/medium sans-serif (`28–30 px`), charcoal `#292B31`, max 2–3 centered/left-aligned lines.
  - Footer: Sans-serif (`22–24 px`).
- **Legal System Fonts Selected**:
  - Primary Serif: `C:/Windows/Fonts/georgiab.ttf` (Georgia Bold) / fallback `cambriab.ttf` / `DejaVuSerif-Bold.ttf` (no Arial!).
  - Primary Sans-Serif: `C:/Windows/Fonts/calibri.ttf` / `calibrib.ttf` (fallback `segoeui.ttf` / `DejaVuSans.ttf`).

### C. Master Design Selection & Consistency
- All three references share a **single cohesive brand identity**: warm sunlit editorial photography/3D scenes, generous negative space in the upper canvas, deep navy/maroon serif headlines, thin ornamental dividers, and a slim ~5% footer.
- **Representative Master**: `Screenshot 2026-12-02 153302.png` (Ganesh Chaturthi) is the cleanest master template for automated generation because its **lower-right subject + upper-left/top-center open cream wall** cleanly separates artwork from Pillow typography without overlapping faces or hands. `153327.png` (Chhath Puja) informs the warm golden-hour lighting and optional maroon/gold accents.

