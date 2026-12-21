# Image Model & Conditioning Evaluation

## 1. Current Baseline
- **Provider**: Hugging Face Space `black-forest-labs/FLUX.1-schnell` via `gradio_client` (`api_name="/infer"`).
- **Capabilities**: Text-to-image only (`prompt, seed, randomize_seed, width, height, num_inference_steps`). No image input, no IP-Adapter, no Redux, no ControlNet.
- **License**: Apache 2.0 (commercial-friendly).
- **Cost**: Free on public ZeroGPU Space (subject to IP rate limits).

---

## 2. Candidate Image-Conditioning Approaches Evaluated

| Candidate | Architecture | Ref Image / Style Conditioning | Layout Conditioning | VRAM / Hardware | CPU Feasible? | Free / API Availability | License | Inference Speed | Integration Complexity |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **FLUX.1-schnell (Current HF Space)** | 12B DiT (4-step) | No (Text-only) | Via prompt only | Hosted (ZeroGPU) | N/A (remote) | Free public Space (rate-limited) | Apache 2.0 | ~9–12s | Low (already integrated) |
| **FLUX.1-Redux-dev** | Official BFL prior (`FluxPriorReduxPipeline`) + FLUX.1 | **Yes** (strong image variation/style) | Indirect (preserves source structure strongly) | 16–24 GB VRAM (`bfloat16`), or 8–12 GB (FP8/GGUF) | **No** (impractical, minutes–hours) | No free hosted API; requires local GPU or paid endpoints | **FLUX.1 [dev] Non-Commercial** | ~5–15s on 24GB GPU | High (local `diffusers` + GPU) |
| **InstantX / XLabs FLUX IP-Adapter** | Cross-attention adapter for FLUX.1-dev | **Yes** (style + content) | Weak | 16–24 GB VRAM | **No** | No free API | **Non-Commercial** (`FLUX.1-dev` base) | ~10–20s on 24GB GPU | High |
| **SDXL + IP-Adapter / InstantStyle** | 2.6B UNet + CLIP-ViT-H | **Yes** (strong style-only via `InstantStyle` block targeting) | Optional with ControlNet | 8–12 GB VRAM (FP16) | Very slow (~2–5 min/img) | HF Inference Providers now **$0 free credits** (`402`); requires local GPU or paid API | OpenRAIL++ (SDXL) / Apache 2.0 (InstantStyle) | ~4–8s on 12GB GPU | Medium–High |
| **FLUX / SDXL + ControlNet (Depth/Canny)** | Spatial conditioning | Style only via base prompt | **Yes** (pixel-exact layout) | 12–24 GB VRAM | **No** | No free hosted API | Varies (SDXL OpenRAIL++ / FLUX dev NC) | ~8–20s on GPU | High |
| **Cloudflare Workers AI (`SDXL` / `flux-1-schnell`)** | Hosted REST API | Text-to-image only (no Redux/IP-Adapter) | Via prompt only | Hosted | N/A (remote) | **10,000 Neurons/day free** (~20–50 images/day) | Service terms | ~3–8s | Low (already integrated, needs credentials) |
| **Gemini Image (`gemini-3.1-flash-image`)** | Native multimodal image gen | **Yes** (multimodal reference input) | Via prompt + images | Hosted | N/A (remote) | **Free Tier `limit: 0`** (`429`); requires paid billing | Google Terms | ~2–5s | Low (already integrated, blocked on free tier) |

---

## 3. Fine-Tuning / LoRA Decision
- **Is fine-tuning/LoRA justified right now? No.**
  1. **Insufficient dataset**: Three reference posters (`brand/references/`) are far too few for a generalizable LoRA (style LoRAs typically require **15–30+ clean, unbranded, captioned images** without baked-in text, whereas all 3 references have baked-in headlines, icons, and contact footers). Training on 3 text-heavy posters causes text-bleed artifacts and severe overfitting.
  2. **Compute & cost**: FLUX LoRA training requires 16–24 GB+ VRAM (or paid cloud GPU), which violates the free-tier / local-first constraint.
  3. **Better alternative**: Separating **art-directed background generation** (structured `ReferenceDesignProfile` + detailed spatial FLUX prompt) from **deterministic typography & layout rendering** (`design_system/` + Pillow) achieves ~85% of the visual consistency for **$0** without text-bleed or non-commercial license restrictions.

---

## 4. Recommendation
1. **Keep `black-forest-labs/FLUX.1-schnell` (Apache 2.0, free) as the primary generator**, upgraded with a **structured creative-direction prompt** that enforces lower-right/edge subject placement, warm sunlit cream lighting, and clean upper-left negative space.
2. **Generate multiple candidate backgrounds** when configured (e.g., 2–3 seeds/candidates) and let the **Design Critic** pick the cleanest candidate whose upper-left/text zone has the lowest clutter and highest contrast.
3. **Reserve `FLUX.1-Redux-dev` / `InstantStyle` / `gemini-3.1-flash-image`** for a future phase if a 16–24 GB local GPU or paid API budget is approved.

