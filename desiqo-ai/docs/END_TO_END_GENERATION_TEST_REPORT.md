# DESIQO — Complete End-to-End Poster Generation Testing & Validation Report

**Test Date:** 2026-12-10  
**Scope:** End-to-end QA testing & validation of the existing DESIQO AI poster-generation system (`desiqo-ai`) without modifying production code, adding new models, or changing providers.

---

## Executive Summary & Stage-by-Stage Status Table

| Pipeline Stage | Status | Evidence | Issues |
| :--- | :--- | :--- | :--- |
| **User Input** | **PASS** | `pipeline.py run nonexistent-event` exits `1`; `campaign_run()` raises HTTP `404` on empty/special/long/missing IDs; `privacy.find_sensitive()` blocks PII with HTTP `422`. | Custom events not in `calendar/events.csv` (e.g. `christmas`, `product-launch`) are rejected by `pipeline.py` / `run_agentic_campaign()`. |
| **Event Research** | **PASS** | `app/agents/service.py` (`check_research`) + `gemini-3.5-flash-lite` returned `OK` with sourced facts (`F1`) for 4/5 live events. | `qa-diwali` failed on transient Gemini `HTTP 503 UNAVAILABLE` (no persistent queue fallback for `503` in `run_agentic_campaign`). |
| **Content Generation** | **PASS** | `check_content()` enforced headline ≤6 words, subtext ≤15 words, platform variants, hashtags, and prohibited claims; all 4 completed live runs passed `OK`. | None on completed runs. |
| **Design Brief** | **PASS** | `run_design_brief_step()` routed through `select_reference()` + `adapt_event_to_reference()` using cached `ReferenceDesignProfile`s. | `qa-company-anniversary` prompt lacked explicit foreground celebratory objects, leading to an empty gradient upper half. |
| **Reference Analysis** | **PASS** | `brand/reference_profiles/registry.json` + 3 cached `ReferenceDesignProfile` JSONs (`corporate_engineers_day`, `festival_ganesh_asymmetric`, `festival_chhath_editorial`) actively drive `render_from_reference_profile()`. | Live Gemini Vision extraction was not re-run on new images during this QA pass (used cached profiles). |
| **Prompt Generation** | **PASS** | Exact prompts captured in `job.json` for all 4 completed live runs; spatial boxes and `"no text/logos"` instructions were included. | `FLUX.1-schnell` still rendered garbled text (`"Engilert Day"`) in `qa-engineers-day` despite explicit `"No text"` prompt instructions. |
| **Image Generation** | **PARTIAL** | `FLUX.1-schnell` (`black-forest-labs/FLUX.1-schnell`) generated valid 1024×1024 PNGs for 4/4 reached events; `validate_image_file()` passed. | Text-to-image only (no ControlNet/Redux/IP-Adapter); `qa-engineers-day` had garbled text; `qa-company-anniversary` had empty upper sky; `qa-maha-shivaratri` placed artwork only at bottom-center. |
| **Poster Rendering** | **PASS** | `design_system/reference_renderer.py` composited 1080×1080 PNGs with crisp navy logo, unbroken headlines, wrapped quotes, borders, 8-icon corporate strip, and footers. | `festival_ganesh_asymmetric` profile does not render the 5-icon service strip shown in its reference; `corporate_engineers_day` omits top-right quote unless passed in `overrides`. |
| **Quality Evaluation** | **PARTIAL** | `run_quality_step()`, `evaluate_poster_deterministic()`, `evaluate_poster_with_vision()`, and `evaluate_reference_similarity()` all compute real metrics from rendered PNGs. | **Bug:** `critic.py` flags `TECH: Footer box misaligned or clipped` on `corporate_engineers_day` (`y1=1010 < 1012`). **Gap:** `run_agentic_campaign()` does not invoke `evaluate_reference_similarity()` or `run_targeted_corrections()` automatically. |
| **Final Output** | **PARTIAL** | 4/5 live posters saved in `AWAITING_APPROVAL` (`1080×1080` PNGs, `job.json` preserved, human approval mandatory). | `qa-diwali` blocked by Gemini `503`; none of the 4 live posters reached the `>= 90%` reference similarity target (scored `81.28%–83.06%`). |

---

## 1. Repository Audit & Existing Implementation Inventory

| Component | File(s) | Implementation Status | Notes |
| :--- | :--- | :--- | :--- |
| FastAPI App & Endpoints | [app/main.py](file:///d:/Downloads/DESIQO/desiqo-ai/app/main.py) | Implemented | `/agents/*`, `/campaigns/*`, `/controls/*`, `/analytics/*`, `/studio/*`. |
| Gemini Client & Queue | [app/ai/client.py](file:///d:/Downloads/DESIQO/desiqo-ai/app/ai/client.py), [queue.py](file:///d:/Downloads/DESIQO/desiqo-ai/app/ai/queue.py), [privacy.py](file:///d:/Downloads/DESIQO/desiqo-ai/app/ai/privacy.py) | Implemented | `gemini-3.5-flash-lite` configured; 3 inline retries; SQLite queue on `429` for `/agents/*`. |
| FLUX Image Generation | [pipeline_lib/imaging.py](file:///d:/Downloads/DESIQO/desiqo-ai/pipeline_lib/imaging.py) | Implemented | `black-forest-labs/FLUX.1-schnell` via `gradio_client`; `cloudflare` and `gemini` image routes disabled in `config/models.json`. |
| Research & Content Agents | [app/agents/service.py](file:///d:/Downloads/DESIQO/desiqo-ai/app/agents/service.py), [prompts.py](file:///d:/Downloads/DESIQO/desiqo-ai/app/agents/prompts.py) | Implemented | Pydantic structured JSON + deterministic post-checks. |
| Reference Intelligence | [design_system/reference_intel.py](file:///d:/Downloads/DESIQO/desiqo-ai/design_system/reference_intel.py) | Implemented | Normalized `0..1` `ReferenceDesignProfile`, CV color metrics, SHA-256 cache, `select_reference()`. |
| Event Adaptation & Categories | [design_system/event_adapter.py](file:///d:/Downloads/DESIQO/desiqo-ai/design_system/event_adapter.py), [categories.py](file:///d:/Downloads/DESIQO/desiqo-ai/design_system/categories.py) | Implemented | 6 categories configured; spatial constraints injected into `ADAPTATION_PROMPT`. |
| Reference Renderer | [design_system/reference_renderer.py](file:///d:/Downloads/DESIQO/desiqo-ai/design_system/reference_renderer.py) | Implemented | Deterministic 1080×1080 Pillow rendering from `ReferenceDesignProfile`. |
| Visual Critic & Similarity Eval | [pipeline_lib/critic.py](file:///d:/Downloads/DESIQO/desiqo-ai/pipeline_lib/critic.py), [design_system/similarity_eval.py](file:///d:/Downloads/DESIQO/desiqo-ai/design_system/similarity_eval.py) | Implemented | Deterministic bounds/WCAG + Gemini Vision Critic + 7-dim Similarity Evaluator. |
| Agentic Orchestrator | [app/orchestrator/agentic.py](file:///d:/Downloads/DESIQO/desiqo-ai/app/orchestrator/agentic.py) | Implemented | AI Supervisor loop + human approval gate + SQLite `post_versions`. |

---

## 2. Automated Test Suite Results (`pytest`)

* **Unit & Integration Suites (`tests/test_agentic.py`, `test_categories.py`, `test_correction_engine.py`, `test_event_adapter.py`, `test_pipeline.py`, `test_reference_intel.py`, `test_reference_renderer.py`, `test_similarity_eval.py`):**
  * Command: `.\.venv\Scripts\python.exe -m pytest ... -v`
  * Result: **34 passed in 27.98s** (mocked Gemini & FLUX clients).
* **Known Sandbox/Runtime Hang in `TestClient` (`tests/test_app.py`):**
  * Starlette `TestClient(app)` hangs on Python 3.14.3 + `anyio-4.16.0` during `anyio` threadpool/lifespan execution on Windows in this environment (observed prior to and during QA).

---

## 3. Stage 1 Input Validation Results

* `pipeline.py run nonexistent-event` → exited with code `1` (`Event 'nonexistent-event' not found in valid calendar rows.`).
* `campaign_run()` with `""`, `"   "`, `"christmas-not-in-csv"`, `"event!@#$%^&*()"`, and 200-char string → all raised `HTTPException(404)`.
* `research()` with email `test@example.com` and phone `9876543210` → blocked before Gemini call with `HTTPException(422)` (`['email address', 'phone number']`).

---

## 4. Live 5-Event End-to-End Benchmark Results

Executed in an isolated QA workspace (`poster_tests/qa_e2e_benchmark/workspace/`) via `run_agentic_campaign(..., max_revisions=1, use_vision_critic=True)` using live **`gemini-3.5-flash-lite`** and **`black-forest-labs/FLUX.1-schnell`**.

| Event ID | Reference Selected | State | Revisions | Quality | Vision Critic | Similarity | Meets 90% |
| :--- | :--- | :--- | :---: | :--- | :--- | ---: | :--- |
| `qa-diwali` | `festival_chhath_editorial` | `ERROR` (`AIError: HTTP 503 UNAVAILABLE`) | 0 | — | — | — | `False` |
| `qa-christmas` | `festival_ganesh_asymmetric` | `AWAITING_APPROVAL` | 1 | `OK` | `92/100` (`OK`) | **82.57%** | `False` |
| `qa-maha-shivaratri` | `festival_chhath_editorial` | `AWAITING_APPROVAL` | 1 | `OK` | `95/100` (`OK`) | **82.20%** | `False` |
| `qa-engineers-day` | `corporate_engineers_day` | `AWAITING_APPROVAL` | 1 | `OK` | `not_evaluated` (`NEEDS_REVIEW` tech) | **83.06%** | `False` |
| `qa-company-anniversary` | `corporate_engineers_day` | `AWAITING_APPROVAL` | 1 | `OK` | `79/100` (`NEEDS_REVIEW`) | **81.28%** | `False` |

### Actual Generated Poster & Comparison Paths
* `poster_tests/qa_e2e_benchmark/workspace/jobs/qa-christmas/poster_flux_api.png` & `comparison.png`
* `poster_tests/qa_e2e_benchmark/workspace/jobs/qa-maha-shivaratri/poster_flux_api.png` & `comparison.png`
* `poster_tests/qa_e2e_benchmark/workspace/jobs/qa-engineers-day/poster_flux_api.png` & `comparison.png`
* `poster_tests/qa_e2e_benchmark/workspace/jobs/qa-company-anniversary/poster_flux_api.png` & `comparison.png`

---

## 5. Exact Prompts Used in Live Generation

1. **`qa-christmas`:**  
   `A warm sunlit architectural wall background featuring an asymmetric composition. A frosted pine branch with golden ornaments and gentle holiday lighting is placed on the right side. The left side provides a clean, open, uncluttered negative space for typography. Foreground has subtle wrapped gifts. Absolutely no text, words, letters, watermarks, or logos anywhere in the image.`
2. **`qa-maha-shivaratri`:**  
   `A warm peach and cream editorial background featuring a brass Shiva Lingam decorated with bilva leaves and glowing diyas, bathed in a soft sunlit glow with a completely open and clean negative space in the center, absolutely no text, no words, no letters, no watermarks, no logos.`
3. **`qa-engineers-day`:**  
   `An executive commemorative background scene for Engineer's Day, featuring engineering blueprints, delicate gold drafting instruments, and architectural gears illuminated by a bright golden horizon light. The composition has a clean open negative space in the upper and middle sections explicitly kept uncluttered for typography. Completely forbid text, words, letters, watermarks, or logos. No text, no words, no logos, no watermarks.`
4. **`qa-company-anniversary`:**  
   `A professional corporate anniversary background featuring a scenic dusk gradient fading into clean white, illuminated by a bright golden horizon light. The composition leaves the central negative space between x equals 10 to 90 percent and y equals 53 to 85 percent completely open, clean, and uncluttered for typography. Absolutely no text, words, letters, watermarks, or logos are allowed.`

---

## 6. Reference Similarity Measurements (7 Weighted Dimensions)

| Dimension (Weight) | `qa-christmas` | `qa-maha-shivaratri` | `qa-engineers-day` | `qa-company-anniversary` |
| :--- | ---: | ---: | ---: | ---: |
| Layout geometry (25%) | 77.03% | 77.42% | 78.41% | 75.02% |
| Typography hierarchy (15%) | 74.98% | 75.66% | 85.18% | 79.86% |
| Logo positioning & size (15%) | 84.02% | 83.93% | 70.58% | 70.58% |
| Colour palette & background (15%) | 82.09% | 64.83% | 72.69% | 71.81% |
| Decorative framing (10%) | 92.00% | 92.00% | 92.00% | 92.00% |
| Main image composition (15%) | 86.45% | 100.00% | 100.00% | 100.00% |
| Footer & spacing (5%) | 99.63% | 99.70% | 99.84% | 99.84% |
| **Overall Similarity** | **82.57%** | **82.20%** | **83.06%** | **81.28%** |

---

## 7. Visual Inspection Findings

* **`qa-christmas` (`comparison.png`):** Clean asymmetric composition—pine branch and ornaments sit cleanly on the right, gifts at the bottom, left-aligned maroon headline (`Merry Christmas`) and quote are crisp and legible, top-left stacked logo is sharp. Missing the 5-icon service strip from the Ganesh Chaturthi reference.
* **`qa-maha-shivaratri` (`comparison.png`):** Clean centered typography, gold border/corners, maroon ribbon (`MAHA SHIVARATRI BLESSINGS`), and brass kalash/diyas/bilva leaves at bottom-center. However, top-left/top-right corners lack framing foliage/garlands and left/right sides are empty compared to the Chhath U-shaped framing.
* **`qa-engineers-day` (`comparison.png`):** **Defects observed:** FLUX drew garbled text (`"Engilert Day"`) on a notebook in the top-right corner, and generated a flat-lay blueprint/gears instead of a central portrait + scenic backdrop. Logo, headline, 8-icon strip, and footer rendered cleanly.
* **`qa-company-anniversary` (`comparison.png`):** **Defects observed:** FLUX generated an empty warm sky gradient with zero corporate celebration imagery (correctly flagged by Vision Critic at `79/100`).

---

## 8. Identified Bugs & Missing Capabilities

| Bug ID | Stage | File / Function | Actual Behaviour | Expected Behaviour | Severity | Recommended Fix |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **BUG-01** | Image Generation | `pipeline_lib/imaging.py` (`_run_flux_route`) | `qa-engineers-day` background contains garbled AI-drawn text (`"Engilert Day"`) despite `"No text"` prompt. | Background artwork must contain zero text. | **HIGH** | Check for text artifacts in Vision Critic and trigger `REVISE_DESIGN` / background regeneration when detected. |
| **BUG-02** | Quality Evaluation | `pipeline_lib/critic.py` (`evaluate_poster_deterministic`) | Flags `TECH: Footer box misaligned or clipped.` on `corporate_engineers_day` (`footer_box.y1=1010 < y_top - 10 = 1012`). | Valid `corporate_engineers_day` footer (`y1=0.935 * 1080 = 1010`) should pass bounds check. | **HIGH** | Compare `footer_box[1]` against the active `ReferenceDesignProfile.brand.footer_box` (or allow `y1 >= 1000`) instead of hardcoded `1012`. |
| **BUG-03** | Event Research / Orchestrator | `app/orchestrator/agentic.py` (`run_agentic_campaign`) | Transient Gemini `HTTP 503 UNAVAILABLE` aborts `qa-diwali` after 3 inline retries instead of queuing or waiting. | Transient `503` should enqueue to `ai_jobs` or back off safely. | **HIGH** | Handle `503` in `client.py` / `queue.py` the same way `429` is queued for background retry. |
| **BUG-04** | Similarity / Orchestrator | `app/orchestrator/agentic.py` | `run_agentic_campaign()` never calls `evaluate_reference_similarity()` or `run_targeted_corrections()`, leaving live scores at `81%–83%`. | Orchestrator should run `evaluate_reference_similarity()` + `run_targeted_corrections()` automatically. | **HIGH** | Wire `run_targeted_corrections()` into `RENDER_POSTER` / `RUN_CRITIC_AND_QUALITY` in `agentic.py`. |
| **BUG-05** | Poster Rendering | `design_system/reference_renderer.py` | `festival_ganesh_asymmetric` omits the 5-icon strip; `supporting_text_box` reports tight text height, lowering `layout_geometry` (`49%–64%`). | Preserve reference icon strip and measure alignment consistently. | **MEDIUM** | Port optional 5-icon strip for `asymmetric_festival_editorial` and refine `supporting_text_box` metric. |
| **BUG-06** | Automated Tests | `tests/test_app.py` | Starlette `TestClient(app)` hangs on Python 3.14.3 + `anyio-4.16.0` on Windows. | `pytest tests/test_app.py` should complete cleanly. | **MEDIUM** | Migrate `test_app.py` to `httpx.AsyncClient(ASGITransport)` or pin compatible `anyio`/Python version. |

---

## 9. Overall Project Readiness

* **Current Readiness:** **Pilot-Ready with Human Review (Not Ready for Unattended Auto-Publishing).**
* **What Works Well:** Deterministic Pillow rendering (logo, typography, borders, 8-icon corporate strip, footer), structured Gemini Research/Content/Adaptation, privacy screening, SHA-256 human approval gate, and Vision Critic accurately catching empty/weak artwork.
* **What Blocks 90%+ Similarity & Full Automation:**
  1. `FLUX.1-schnell` lacks reference conditioning (causing subject placement & text-bleed drift).
  2. `run_targeted_corrections()` and `evaluate_reference_similarity()` are not yet wired into `run_agentic_campaign()`.
  3. `BUG-02` (`critic.py` footer threshold) falsely flags valid corporate posters as `NEEDS_REVIEW`.

