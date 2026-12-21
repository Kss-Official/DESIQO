"""Automated image generation (configurable providers, retries, validation) and Pillow rendering."""
import base64
import binascii
from concurrent.futures import ThreadPoolExecutor
import io
import os
from pathlib import Path
import time
from typing import Callable

import httpx
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageStat

IMAGE_SIZE = (1080, 1080)
BANNER_BOX = (0, 760, 1080, 1080)
BANNER_COLOR = (20, 20, 40)
LOGO_MAX_SIZE = (180, 120)
LOGO_MARGIN = 30
LOGO_PANEL_PADDING = 10
BUSY_STDDEV_THRESHOLD = 28.0
SUPPORTED_EXTENSIONS = (".png", ".jpg", ".jpeg", ".webp")


class NonRetryableImageError(Exception):
    """Raised for quota, auth, billing, or configuration errors that must not be retried."""


def _is_non_retryable(exc: Exception) -> bool:
    if isinstance(exc, NonRetryableImageError):
        return True
    msg = str(exc).lower()
    return any(
        token in msg
        for token in ("429", "401", "402", "403", "resource_exhausted", "quota", "unauthorized")
    )


def validate_image_file(path: Path, min_width: int = 512, min_height: int = 512) -> tuple[int, int]:
    """Verify file exists, is non-empty, decodes via Pillow, and meets minimum dimensions."""
    if not path.is_file() or path.stat().st_size == 0:
        raise ValueError(f"Generated image file is missing or empty: {path}")
    with Image.open(path) as img:
        img.verify()
    with Image.open(path) as img:
        width, height = img.size
    if width < min_width or height < min_height:
        raise ValueError(
            f"Image dimensions {width}x{height} below minimum {min_width}x{min_height}."
        )
    return width, height


def get_active_image_routes(config: dict) -> list[dict]:
    """Return enabled image routes in config order."""
    return [route for route in config.get("image_routes", []) if route.get("enabled", False)]


def _run_flux_route(target: str, prompt: str, out_path: Path, timeout_seconds: int) -> None:
    from gradio_client import Client

    hf_token = os.environ.get("HF_TOKEN") or None
    client = Client(
        target,
        token=hf_token,
        httpx_kwargs={"timeout": timeout_seconds},
        verbose=False,
    )
    job = None
    try:
        job = client.submit(
            prompt=prompt,
            width=1024,
            height=1024,
            api_name="/infer",
        )
        result = job.result(timeout=timeout_seconds)
    except TimeoutError as exc:
        cancelled = False
        if job is not None:
            try:
                cancelled = bool(job.cancel())
            except Exception:
                cancelled = False
        raise TimeoutError(
            f"FLUX request timed out after {timeout_seconds}s (cancel_requested={cancelled})."
        ) from exc
    finally:
        close_fn = getattr(client, "close", None)
        if callable(close_fn):
            try:
                close_fn()
            except Exception:
                pass

    image_info = result[0] if isinstance(result, (tuple, list)) else result
    local_path = image_info.get("path") if isinstance(image_info, dict) else image_info
    if not local_path or not Path(local_path).is_file():
        raise RuntimeError(f"Unexpected FLUX output: {result!r}")
    with Image.open(local_path) as img:
        img.save(out_path, format="PNG")


def _run_cloudflare_route(target: str, prompt: str, out_path: Path, timeout_seconds: int) -> None:
    account_id = os.environ.get("CLOUDFLARE_ACCOUNT_ID") or ""
    api_token = os.environ.get("CLOUDFLARE_API_TOKEN") or ""
    if not account_id or not api_token:
        raise NonRetryableImageError(
            "CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN is not set."
        )

    url = f"https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/run/{target}"
    resp = httpx.post(
        url,
        headers={"Authorization": f"Bearer {api_token}"},
        json={"prompt": prompt},
        timeout=timeout_seconds,
    )
    if resp.status_code in (401, 402, 403, 429):
        raise NonRetryableImageError(f"HTTP {resp.status_code}: {resp.text[:300]}")
    if resp.status_code >= 400:
        raise RuntimeError(f"HTTP {resp.status_code}: {resp.text[:300]}")

    content_type = resp.headers.get("content-type", "").lower()
    raw_bytes = resp.content
    if "application/json" in content_type or raw_bytes.lstrip().startswith(b"{"):
        try:
            payload = resp.json()
        except ValueError as exc:
            raise RuntimeError("Malformed Cloudflare JSON response.") from exc
        if payload.get("success") is False or payload.get("errors"):
            raise RuntimeError(f"Cloudflare API error: {payload.get('errors') or payload}")
        b64_image = (payload.get("result") or {}).get("image")
        if not isinstance(b64_image, str) or not b64_image.strip():
            raise RuntimeError("Malformed Cloudflare JSON response: missing result.image.")
        try:
            image_bytes = base64.b64decode(b64_image, validate=True)
        except binascii.Error as exc:
            raise RuntimeError("Malformed base64 image in Cloudflare response.") from exc
    else:
        image_bytes = raw_bytes

    if not image_bytes:
        raise RuntimeError("Empty image payload returned by Cloudflare.")

    with Image.open(io.BytesIO(image_bytes)) as verify_img:
        verify_img.verify()
    with Image.open(io.BytesIO(image_bytes)) as img:
        img.save(out_path, format="PNG")


def _run_gemini_image_route(target: str, prompt: str, out_path: Path, timeout_seconds: int) -> None:
    from google import genai
    from google.genai import types

    def _call():
        client = genai.Client()
        return client.models.generate_content(
            model=target,
            contents=prompt,
            config=types.GenerateContentConfig(response_modalities=["IMAGE"]),
        )

    with ThreadPoolExecutor(max_workers=1) as pool:
        response = pool.submit(_call).result(timeout=timeout_seconds)

    for part in getattr(response, "parts", None) or []:
        inline = getattr(part, "inline_data", None)
        if inline and getattr(inline, "data", None):
            with Image.open(io.BytesIO(inline.data)) as img:
                img.save(out_path, format="PNG")
            return
    raise RuntimeError("No image bytes returned by Gemini image route.")


PROVIDER_RUNNERS = {
    "flux": _run_flux_route,
    "cloudflare": _run_cloudflare_route,
    "gemini": _run_gemini_image_route,
}


def generate_images_for_event(
    base_dir: Path,
    event_id: str,
    prompt: str,
    config: dict,
    on_record: Callable[[dict], None] | None = None,
) -> tuple[list[Path], list[dict]]:
    """Run configured image providers with bounded retries, timeouts, and image validation."""
    images_dir = base_dir / "jobs" / event_id / "images"
    images_dir.mkdir(parents=True, exist_ok=True)

    gen_cfg = config.get("image_generation", {})
    generate_all = bool(gen_cfg.get("generate_all_enabled", False))
    min_width = int(gen_cfg.get("min_width", 512))
    min_height = int(gen_cfg.get("min_height", 512))

    records: list[dict] = []
    for route in get_active_image_routes(config):
        name = route["name"]
        target = route["target"]
        timeout_seconds = int(route.get("timeout_seconds", 60))
        max_attempts = max(1, int(route.get("max_attempts", 1)))
        out_path = images_dir / f"{name}_api.png"

        if out_path.exists():
            rec = {
                "provider": name,
                "model": target,
                "duration_seconds": 0.0,
                "attempts": 0,
                "output_path": str(out_path.relative_to(base_dir)),
                "result": "skipped",
                "source": "existing",
                "error": None,
            }
            records.append(rec)
            if on_record:
                on_record(rec)
            if not generate_all:
                break
            continue

        runner = PROVIDER_RUNNERS.get(name)
        if runner is None:
            rec = {
                "provider": name,
                "model": target,
                "duration_seconds": 0.0,
                "attempts": 0,
                "output_path": None,
                "result": "failed",
                "source": "automated",
                "error": f"Unknown image provider '{name}'.",
            }
            records.append(rec)
            if on_record:
                on_record(rec)
            continue

        start = time.monotonic()
        last_error: str | None = None
        succeeded = False
        dims: tuple[int, int] | None = None
        attempts_used = 0

        for attempt in range(1, max_attempts + 1):
            attempts_used = attempt
            try:
                runner(target, prompt, out_path, timeout_seconds)
                dims = validate_image_file(out_path, min_width=min_width, min_height=min_height)
                succeeded = True
                last_error = None
                break
            except Exception as exc:
                last_error = str(exc) or type(exc).__name__
                if out_path.exists():
                    out_path.unlink()
                if _is_non_retryable(exc) or attempt == max_attempts:
                    break
                time.sleep(min(2 ** (attempt - 1), 4))

        duration = round(time.monotonic() - start, 2)
        rec = {
            "provider": name,
            "model": target,
            "duration_seconds": duration,
            "attempts": attempts_used,
            "output_path": str(out_path.relative_to(base_dir)) if succeeded else None,
            "dimensions": f"{dims[0]}x{dims[1]}" if dims else None,
            "result": "success" if succeeded else "failed",
            "source": "automated",
            "error": last_error,
        }
        records.append(rec)
        if on_record:
            on_record(rec)
        if succeeded and not generate_all:
            break

    available = sorted(
        p for p in images_dir.iterdir() if p.is_file() and p.suffix.lower() in SUPPORTED_EXTENSIONS
    )
    return available, records


def find_logo(base_dir: Path) -> Path | None:
    for name in ("logo.png", "Kalpana logo.png"):
        candidate = base_dir / "brand" / name
        if candidate.is_file():
            return candidate
    return None


def render_poster(
    bg_path: Path,
    headline: str,
    subtext: str,
    company_name: str,
    logo_path: Path | None,
    out_path: Path,
    design_brief: dict | None = None,
    eyebrow: str | None = None,
    brand_contact: dict | None = None,
    layer_assets: dict[str, Path] | None = None,
    reference_profile=None,
    base_dir: Path | None = None,
    render_overrides: dict | None = None,
) -> dict:
    """Render a 1080x1080 poster via ReferenceDesignProfile or design_system templates."""
    brief = design_brief if isinstance(design_brief, dict) else {}

    if reference_profile is not None:
        from design_system.reference_intel import ReferenceDesignProfile
        from design_system.reference_renderer import render_from_reference_profile

        prof = (
            reference_profile
            if isinstance(reference_profile, ReferenceDesignProfile)
            else ReferenceDesignProfile.model_validate(reference_profile)
        )
        return render_from_reference_profile(
            bg_path=bg_path,
            profile=prof,
            headline=headline,
            subtext=subtext,
            company_name=company_name,
            logo_path=logo_path,
            out_path=out_path,
            eyebrow=eyebrow or brief.get("greeting_eyebrow") or brief.get("eyebrow_text") or "",
            ribbon_label=brief.get("ribbon_label") or "",
            brand_contact=brand_contact,
            base_dir=base_dir,
            render_overrides=render_overrides,
        )

    tmpl = brief.get("master_template") or brief.get("composition_template")
    if tmpl in ("corporate_achievement", "corporate_festival_campaign", "corporate_announcement"):
        from design_system.composer import render_corporate_campaign_poster
        from design_system.composition import TEMPLATE_BUILDERS

        return render_corporate_campaign_poster(
            bg_path=bg_path,
            headline=headline,
            subtext=subtext,
            company_name=company_name,
            logo_path=logo_path,
            out_path=out_path,
            spec=TEMPLATE_BUILDERS[tmpl](),
            eyebrow=eyebrow or brief.get("greeting_eyebrow") or "HAPPY",
            subtitle=brief.get("subtitle") or "",
            date_line=brief.get("date") or "",
            quote=brief.get("quote") or "",
            accent_line=brief.get("accent_line") or "",
            services=(brand_contact or {}).get("services") if isinstance(brand_contact, dict) else None,
            layer_assets=layer_assets,
        )
    if tmpl in ("chhath_editorial_master", "devotional_editorial", "festival_greeting", "devotional_poster"):
        from design_system.composer import render_chhath_master_poster
        from design_system.composition import TEMPLATE_BUILDERS

        return render_chhath_master_poster(
            bg_path=bg_path,
            headline=headline,
            subtext=subtext,
            company_name=company_name,
            logo_path=logo_path,
            out_path=out_path,
            spec=TEMPLATE_BUILDERS[tmpl](),
            eyebrow=eyebrow or brief.get("greeting_eyebrow") or brief.get("eyebrow_text") or "Wishes You",
            ribbon_label=brief.get("ribbon_label") or "",
            brand_contact=brand_contact,
            layer_assets=layer_assets,
            logo_placement=brief.get("logo_position"),
        )

    from design_system.renderer import render_editorial_poster

    return render_editorial_poster(
        bg_path=bg_path,
        headline=headline,
        subtext=subtext,
        company_name=company_name,
        logo_path=logo_path,
        out_path=out_path,
        design_brief=design_brief,
        eyebrow=eyebrow,
    )
