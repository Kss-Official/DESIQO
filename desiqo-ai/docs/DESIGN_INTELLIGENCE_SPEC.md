# DESIQO Design Intelligence Specification

## 1. Authoritative Research Sources
- **W3C Web Content Accessibility Guidelines (WCAG) 2.1 — Contrast (Minimum) 1.4.3 & Non-Text Contrast 1.4.11**: https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html
- **WebAIM Contrast & Color Accessibility**: https://webaim.org/articles/contrast/
- **Google Fonts & SIL Open Font License (OFL) Licensing**: https://fonts.google.com/attribution
- **Adobe Typography & Editorial Hierarchy**: https://www.adobe.com/express/learn/blog/typography-hierarchy
- **Canva Design School — Visual Hierarchy & Grid Alignment**: https://www.canva.com/learn/visual-hierarchy/
- **Hugging Face Diffusers — FLUX & Redux Documentation**: https://huggingface.co/docs/diffusers/api/pipelines/flux
- **Black Forest Labs — FLUX.1 Model Cards & Licensing**: https://huggingface.co/black-forest-labs/FLUX.1-schnell

---

## 2. Core Design Principles -> Implementable DESIQO Rules

| Principle | Why Designers Use It | DESIQO Implementation Rule | Validation Method |
| --- | --- | --- | --- |
| **Visual Hierarchy** | Guides the viewer's eye in order: Brand -> Headline -> Subtext -> Artwork -> Footer. | Headline size `58–68 px` serif (`~5.5–6.3%` of 1080 px height); subtext `28–32 px` sans-serif (`~0.48×` headline); footer `22–24 px`. | Deterministic check on font sizes and `headline_size >= 1.8 * subtext_size`. |
| **Grid & Alignment** | Creates intentional structure and avoids floating/arbitrary placement. | `12-column` / `60 px` outer margin grid on `1080x1080` canvas; all text/dividers snap to `left (x=72)`, `center (x=540)`, or `right (x=1008)`. | Check bounding boxes fall inside `[60, 1020]` horizontally. |
| **WCAG Contrast Benchmark** | Ensures typography remains legible on mobile feeds without harsh boxes. | Normal text (`< 24 px` or non-bold `< 18.7 px`): target `>= 4.5:1`; Large headline text: target `>= 3.0:1`. Use soft cream scrim only when text zone luminance `< 165` or `stddev > 36`. | Compute exact WCAG relative luminance contrast ratio `(L1 + 0.05) / (L2 + 0.05)` in the Design Critic. |
| **Colour Harmony (60-30-10)** | Prevents visual clutter by anchoring 60% neutral background, 30% subject/secondary, 10% accent. | Master palette: ~60% warm cream/ivory (`#FCF5ED`), ~30% deep navy/charcoal (`#14294A` / `#292B31`), ~10% warm gold/maroon (`#C69749` / `#7A1C24`). | Measure dominant colour distance (`Delta-E` / RGB Euclidean) against master palette tokens. |
| **Subject-Text Separation** | Prevents headlines from colliding with faces, idols, or focal objects. | Artwork focal subject must sit off-center (lower-right or bottom-framed), reserving an open light zone in the upper-left/upper-center for typography. | Measure edge density / variance in the text region; flag overlap if busy. |
| **Typography Pairing** | Serif display + clean sans-serif pairs warmth/tradition with corporate clarity. | Headline: **Georgia Bold** (`georgiab.ttf`, fallback `DejaVuSerif-Bold.ttf`). Supporting text & footer: **Calibri / Segoe UI** (`calibri.ttf` / `segoeui.ttf`). Never Arial. | Verify loaded font paths in `design_system/tokens.json`. |
| **Restrained Branding** | Keeps the poster feeling editorial rather than like a banner ad. | Top logo max `180x120 px` (`y=32`), slim `54 px` bottom footer (`y=1026..1080`) with `2 px` gold rule. No heavy `320 px` dark blocks. | Assert logo bounds and footer height `<= 60 px`. |

---

## 3. Quality Evaluation Criteria (100-Point Rubric)
1. **Reference consistency (20 pts)**: Layout matches master `light_editorial` structure, slim footer, and palette harmony.
2. **Composition & visual hierarchy (20 pts)**: Clear headline > subtext > footer scale and clean negative space.
3. **Artwork quality & relevance (20 pts)**: Sharp, non-corrupt, festival-appropriate subject with zero AI-drawn text/logos.
4. **Typography & readability (15 pts)**: WCAG contrast `>= 3.0:1` (headline) and `>= 4.5:1` (subtext/footer), zero clipping/overflow.
5. **Colour harmony (10 pts)**: Warm sunlit editorial tones aligned with brand tokens.
6. **Text-image integration (10 pts)**: Text sits in a calm open zone without colliding with the main focal subject.
7. **Branding (5 pts)**: Logo placed within safe top bounds with clean contrast; exact company name `"Kalpanaaa Software Solutions"`.

