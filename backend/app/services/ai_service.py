import base64
import json
import re
from dataclasses import dataclass
from typing import Any, Dict, List, Optional
import httpx

from app.core.config import settings

VALID_AI_PLATFORMS = {"instagram", "facebook", "linkedin", "twitter"}
VALID_AI_MODES = {"full", "image", "caption"}

PLATFORM_STYLE_GUIDE = {
    "instagram": "Visual-first hook, warm engaging storytelling, scannable line breaks, and 5-6 focused hashtags.",
    "facebook": "Community-oriented narrative, clear promotional CTA, conversational tone, and 3-5 relevant hashtags.",
    "linkedin": "Professional thought-leadership or brand milestone framing, crisp value proposition, and 3-5 industry hashtags.",
    "twitter": "Concise punchy copy strictly under 260 characters total with 2-3 high-signal hashtags.",
}


class AiProviderError(Exception):
    """Sanitized AI upstream error with explicit HTTP status code."""

    def __init__(self, status_code: int, message: str, error_code: str = "ai_upstream_error"):
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.error_code = error_code


@dataclass
class AiGenerationResult:
    provider: str
    text_model: str
    image_model: str
    caption: str
    hashtags: List[str]
    headline: str
    subheadline: str
    image_bytes: Optional[bytes]
    image_mime: str
    input_tokens: int
    output_tokens: int
    estimated_cost_usd: float


def sanitize_ai_error(raw: str) -> str:
    """Scrub API credentials, Bearer headers, and query secrets from error strings."""
    cleaned = str(raw or "AI service error.")
    for secret in (
        settings.GEMINI_API_KEY,
        settings.OPENAI_API_KEY,
        settings.NEON_AI_GATEWAY_TOKEN,
    ):
        val = (secret or "").strip()
        if val:
            cleaned = cleaned.replace(val, "[REDACTED]")
    cleaned = re.sub(r"([?&]key=)[^&\s\"']+", r"\1[REDACTED]", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"(Bearer\s+)[^\s\"']+", r"\1[REDACTED]", cleaned, flags=re.IGNORECASE)
    return cleaned[:400]


def select_configured_provider(
    preferred: Optional[str],
    require_image: bool = False,
) -> tuple[Optional[str], List[str]]:
    has_gemini = bool((settings.GEMINI_API_KEY or "").strip())
    has_openai = bool((settings.OPENAI_API_KEY or "").strip())
    has_gw = bool(
        (settings.NEON_AI_GATEWAY_TOKEN or "").strip()
        and (settings.NEON_AI_GATEWAY_BASE_URL or "").strip()
    )

    if preferred == "gemini" and has_gemini:
        return "gemini", []
    if preferred == "openai" and has_openai:
        return "openai", []
    if preferred == "neon_ai_gateway" and has_gw and not require_image:
        return "neon_ai_gateway", []

    if preferred in ("gemini", "openai", "neon_ai_gateway"):
        missing_map = {
            "gemini": ["GEMINI_API_KEY"],
            "openai": ["OPENAI_API_KEY"],
            "neon_ai_gateway": ["NEON_AI_GATEWAY_TOKEN", "NEON_AI_GATEWAY_BASE_URL"],
        }
        return None, missing_map[preferred]

    if has_gemini:
        return "gemini", []
    if has_openai:
        return "openai", []
    if has_gw and not require_image:
        return "neon_ai_gateway", []

    missing = ["GEMINI_API_KEY", "OPENAI_API_KEY"]
    if not require_image:
        missing.extend(["NEON_AI_GATEWAY_TOKEN", "NEON_AI_GATEWAY_BASE_URL"])
    return None, missing


def build_brand_context(profile: Dict[str, Any]) -> Dict[str, Any]:
    colors = profile.get("brand_colors")
    if not isinstance(colors, list):
        colors = []
    return {
        "companyName": profile.get("company_name") or "Brand Studio",
        "industry": profile.get("industry") or "Business",
        "city": profile.get("city") or "",
        "country": profile.get("country") or "",
        "websiteUrl": profile.get("website_url") or "",
        "brandFont": profile.get("brand_font") or "",
        "brandColors": [str(c) for c in colors if str(c).strip()][:5],
        "contentTone": profile.get("content_tone") or "Modern, authentic, engaging",
        "targetAudience": profile.get("target_audience") or "Digital consumers & business customers",
        "businessGoals": profile.get("business_goals") or "",
        "productsServices": profile.get("products_services") or "",
        "preferredLanguage": profile.get("preferred_language") or "English",
        "brandGuidelines": profile.get("brand_guidelines_text") or "",
    }


def build_ai_prompts(
    brand: Dict[str, Any],
    event_row: Optional[Dict[str, Any]],
    platform: str,
    topic: str,
    brief_instructions: str,
    visual_prompt: str,
    visual_style: str,
    tone: str,
) -> tuple[str, str]:
    platform_guide = PLATFORM_STYLE_GUIDE.get(platform, PLATFORM_STYLE_GUIDE["instagram"])
    colors_str = ", ".join(brand["brandColors"]) if brand["brandColors"] else "brand signature palette"
    location_str = ", ".join(part for part in (brand["city"], brand["country"]) if part)
    effective_tone = tone.strip() or brand["contentTone"]

    event_ctx = ""
    if event_row:
        event_ctx = (
            f"Upcoming Event/Campaign: {event_row.get('title', '')} "
            f"({event_row.get('category', 'Campaign')}, {event_row.get('month_label', '')} {event_row.get('day_label', '')}). "
            f"Event details: {event_row.get('description', '')}. "
        )

    copy_prompt = (
        f"Brand: {brand['companyName']} | Industry: {brand['industry']}"
        f"{(' | Location: ' + location_str) if location_str else ''}.\n"
        f"{('Products/Services: ' + brand['productsServices'] + '. ') if brand['productsServices'] else ''}"
        f"Target Audience: {brand['targetAudience']}.\n"
        f"{('Business Goal: ' + brand['businessGoals'] + '. ') if brand['businessGoals'] else ''}"
        f"Language: {brand['preferredLanguage']}. Content Tone: {effective_tone}.\n"
        f"{('Brand Guidelines: ' + brand['brandGuidelines'] + '. ') if brand['brandGuidelines'] else ''}"
        f"{event_ctx}\n"
        f"Target Platform: {platform}. Platform Requirements: {platform_guide}\n"
        f"Campaign Topic: {topic}.\n"
        f"{('Extra Instructions: ' + brief_instructions) if brief_instructions else ''}\n"
        "Respond strictly as JSON with keys: "
        '"caption" (string, platform-ready without wrapping markdown), '
        '"hashtags" (array of 4-6 strings each starting with #), '
        '"headline" (short 3-6 word poster headline), '
        '"subheadline" (short 5-10 word supporting line).'
    )

    visual_desc = visual_prompt.strip() or brief_instructions.strip() or topic
    image_prompt = (
        f"High-craft social media campaign visual for {brand['companyName']} ({brand['industry']}), "
        f"formatted for {platform}. Subject: {topic}. Visual direction: {visual_desc}. "
        f"{event_ctx}"
        f"Visual style: {visual_style or 'Editorial Brand Creative'}. "
        f"Brand color palette: {colors_str}. Clean composition, studio lighting, no watermark, no gibberish text."
    )
    return copy_prompt, image_prompt


def _normalize_hashtags(raw: Any) -> List[str]:
    if not isinstance(raw, list):
        return []
    out: List[str] = []
    for item in raw:
        tag = str(item or "").strip().replace(" ", "")
        if not tag:
            continue
        if not tag.startswith("#"):
            tag = f"#{tag}"
        if tag not in out:
            out.append(tag)
    return out[:8]


def _parse_structured_copy(raw_text: str, fallback_headline: str) -> Dict[str, Any]:
    text = (raw_text or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.IGNORECASE | re.DOTALL).strip()
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            caption = str(parsed.get("caption") or "").strip()
            hashtags = _normalize_hashtags(parsed.get("hashtags"))
            if not hashtags and caption:
                hashtags = _normalize_hashtags(re.findall(r"#[A-Za-z0-9_]+", caption))
            return {
                "caption": caption,
                "hashtags": hashtags,
                "headline": str(parsed.get("headline") or fallback_headline).strip(),
                "subheadline": str(parsed.get("subheadline") or "").strip(),
            }
    except Exception:
        pass

    found_tags = _normalize_hashtags(re.findall(r"#[A-Za-z0-9_]+", text))
    clean_caption = re.sub(r"(?:\s+#[A-Za-z0-9_]+)+\s*$", "", text).strip()
    return {
        "caption": clean_caption or text,
        "hashtags": found_tags,
        "headline": fallback_headline,
        "subheadline": "",
    }


def _raise_upstream_error(provider: str, res: httpx.Response) -> None:
    detail = ""
    try:
        payload = res.json()
        err = payload.get("error")
        if isinstance(err, dict):
            detail = str(err.get("message") or "")
        elif isinstance(err, str):
            detail = err
        elif payload.get("message"):
            detail = str(payload["message"])
    except Exception:
        detail = res.text[:250]

    safe_detail = sanitize_ai_error(detail)
    label = provider.replace("_", " ").title()
    if res.status_code in (401, 403):
        raise AiProviderError(
            502,
            f"{label} API authentication failed (check API key configuration). {safe_detail}".strip(),
            error_code="invalid_api_key",
        )
    if res.status_code == 429:
        raise AiProviderError(
            429,
            f"{label} rate limit or quota exceeded. Please retry shortly. {safe_detail}".strip(),
            error_code="rate_limited",
        )
    raise AiProviderError(
        502,
        f"{label} request failed (HTTP {res.status_code}). {safe_detail}".strip(),
        error_code="provider_http_error",
    )


def estimate_ai_cost_usd(
    provider: str,
    text_model: str,
    in_tokens: int,
    out_tokens: int,
    generated_image: bool,
) -> float:
    if provider == "openai":
        text_cost = (in_tokens * 0.00000015) + (out_tokens * 0.00000060)
        image_cost = 0.04 if generated_image else 0.0
    elif provider == "gemini":
        text_cost = (in_tokens * 0.00000010) + (out_tokens * 0.00000040)
        image_cost = 0.03 if generated_image else 0.0
    else:
        text_cost = (in_tokens + out_tokens) * 0.000001
        image_cost = 0.0
    return round(text_cost + image_cost, 6)


async def _generate_gemini(
    client: httpx.AsyncClient,
    mode: str,
    copy_prompt: str,
    image_prompt: str,
    fallback_headline: str,
) -> AiGenerationResult:
    headers = {"x-goog-api-key": settings.GEMINI_API_KEY.strip()}
    text_model = settings.GEMINI_TEXT_MODEL or "gemini-2.5-flash"
    image_model = settings.GEMINI_IMAGE_MODEL or "gemini-2.0-flash-exp-image-generation"

    parsed = {"caption": "", "hashtags": [], "headline": fallback_headline, "subheadline": ""}
    in_tokens = 0
    out_tokens = 0
    image_bytes: Optional[bytes] = None
    image_mime = "image/png"

    if mode in ("full", "caption"):
        res = await client.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{text_model}:generateContent",
            headers=headers,
            json={
                "contents": [{"parts": [{"text": copy_prompt}]}],
                "generationConfig": {
                    "responseMimeType": "application/json",
                    "temperature": 0.7,
                },
            },
        )
        if res.status_code >= 400:
            _raise_upstream_error("gemini", res)
        gj = res.json()
        um = gj.get("usageMetadata") or {}
        in_tokens += int(um.get("promptTokenCount") or 0)
        out_tokens += int(um.get("candidatesTokenCount") or 0)
        parts = (((gj.get("candidates") or [{}])[0]).get("content") or {}).get("parts") or []
        raw_text = "\n".join(str(p.get("text") or "") for p in parts if "text" in p).strip()
        parsed = _parse_structured_copy(raw_text, fallback_headline)

    if mode in ("full", "image"):
        if image_model.startswith("imagen-"):
            img_res = await client.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{image_model}:predict",
                headers=headers,
                json={
                    "instances": [{"prompt": image_prompt}],
                    "parameters": {"sampleCount": 1},
                },
            )
            if img_res.status_code >= 400:
                _raise_upstream_error("gemini", img_res)
            preds = img_res.json().get("predictions") or []
            if preds and preds[0].get("bytesBase64Encoded"):
                image_mime = preds[0].get("mimeType") or "image/png"
                image_bytes = base64.b64decode(preds[0]["bytesBase64Encoded"])
        else:
            img_res = await client.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{image_model}:generateContent",
                headers=headers,
                json={
                    "contents": [{"parts": [{"text": image_prompt}]}],
                    "generationConfig": {"responseModalities": ["TEXT", "IMAGE"]},
                },
            )
            if img_res.status_code >= 400:
                _raise_upstream_error("gemini", img_res)
            igj = img_res.json()
            um_img = igj.get("usageMetadata") or {}
            in_tokens += int(um_img.get("promptTokenCount") or 0)
            out_tokens += int(um_img.get("candidatesTokenCount") or 0)
            parts = (((igj.get("candidates") or [{}])[0]).get("content") or {}).get("parts") or []
            for p in parts:
                if "inlineData" in p and p["inlineData"].get("data"):
                    image_mime = p["inlineData"].get("mimeType") or "image/png"
                    image_bytes = base64.b64decode(p["inlineData"]["data"])
                    break

        if not image_bytes:
            raise AiProviderError(
                502,
                "Gemini did not return an image asset. Verify GEMINI_IMAGE_MODEL supports image output.",
                error_code="missing_image_output",
            )

    return AiGenerationResult(
        provider="gemini",
        text_model=text_model if mode in ("full", "caption") else "",
        image_model=image_model if mode in ("full", "image") else "",
        caption=parsed["caption"],
        hashtags=parsed["hashtags"],
        headline=parsed["headline"],
        subheadline=parsed["subheadline"],
        image_bytes=image_bytes,
        image_mime=image_mime,
        input_tokens=in_tokens,
        output_tokens=out_tokens,
        estimated_cost_usd=estimate_ai_cost_usd(
            "gemini", text_model, in_tokens, out_tokens, bool(image_bytes)
        ),
    )


async def _generate_openai(
    client: httpx.AsyncClient,
    mode: str,
    copy_prompt: str,
    image_prompt: str,
    fallback_headline: str,
) -> AiGenerationResult:
    headers = {"Authorization": f"Bearer {settings.OPENAI_API_KEY.strip()}"}
    text_model = settings.OPENAI_TEXT_MODEL or "gpt-4o-mini"
    image_model = settings.OPENAI_IMAGE_MODEL or "gpt-image-1"

    parsed = {"caption": "", "hashtags": [], "headline": fallback_headline, "subheadline": ""}
    in_tokens = 0
    out_tokens = 0
    image_bytes: Optional[bytes] = None
    image_mime = "image/png"

    if mode in ("full", "caption"):
        chat_res = await client.post(
            "https://api.openai.com/v1/chat/completions",
            headers=headers,
            json={
                "model": text_model,
                "messages": [
                    {
                        "role": "system",
                        "content": "You are a senior social creative director. Return valid JSON only with keys caption, hashtags, headline, subheadline.",
                    },
                    {"role": "user", "content": copy_prompt},
                ],
                "response_format": {"type": "json_object"},
                "temperature": 0.7,
            },
        )
        if chat_res.status_code >= 400:
            _raise_upstream_error("openai", chat_res)
        cj = chat_res.json()
        usage = cj.get("usage") or {}
        in_tokens += int(usage.get("prompt_tokens") or 0)
        out_tokens += int(usage.get("completion_tokens") or 0)
        raw_content = str((((cj.get("choices") or [{}])[0]).get("message") or {}).get("content") or "")
        parsed = _parse_structured_copy(raw_content, fallback_headline)

    if mode in ("full", "image"):
        img_payload: Dict[str, Any] = {
            "model": image_model,
            "prompt": image_prompt,
            "size": "1024x1024",
        }
        if image_model.startswith("dall-e"):
            img_payload["response_format"] = "b64_json"
        img_res = await client.post(
            "https://api.openai.com/v1/images/generations",
            headers=headers,
            json=img_payload,
        )
        if img_res.status_code >= 400:
            _raise_upstream_error("openai", img_res)
        ij = img_res.json()
        data0 = (ij.get("data") or [{}])[0]
        if data0.get("b64_json"):
            image_bytes = base64.b64decode(data0["b64_json"])
        elif data0.get("url"):
            dl_res = await client.get(str(data0["url"]))
            if dl_res.status_code >= 400:
                raise AiProviderError(502, "Failed to download generated image from OpenAI.", "image_fetch_failed")
            image_bytes = dl_res.content
            image_mime = dl_res.headers.get("content-type", "image/png").split(";")[0]

        if not image_bytes:
            raise AiProviderError(
                502,
                "OpenAI did not return generated image bytes.",
                error_code="missing_image_output",
            )

    return AiGenerationResult(
        provider="openai",
        text_model=text_model if mode in ("full", "caption") else "",
        image_model=image_model if mode in ("full", "image") else "",
        caption=parsed["caption"],
        hashtags=parsed["hashtags"],
        headline=parsed["headline"],
        subheadline=parsed["subheadline"],
        image_bytes=image_bytes,
        image_mime=image_mime,
        input_tokens=in_tokens,
        output_tokens=out_tokens,
        estimated_cost_usd=estimate_ai_cost_usd(
            "openai", text_model, in_tokens, out_tokens, bool(image_bytes)
        ),
    )


async def _generate_gateway(
    client: httpx.AsyncClient,
    mode: str,
    copy_prompt: str,
    fallback_headline: str,
) -> AiGenerationResult:
    if mode == "image":
        raise AiProviderError(
            400,
            "Neon AI Gateway supports copy/caption generation. Configure GEMINI_API_KEY or OPENAI_API_KEY for AI image generation.",
            error_code="image_provider_required",
        )
    gw_base = settings.NEON_AI_GATEWAY_BASE_URL.rstrip("/")
    text_model = settings.OPENAI_TEXT_MODEL or "gpt-4o-mini"
    res = await client.post(
        f"{gw_base}/chat/completions",
        headers={"Authorization": f"Bearer {settings.NEON_AI_GATEWAY_TOKEN.strip()}"},
        json={
            "model": text_model,
            "messages": [
                {
                    "role": "system",
                    "content": "Return valid JSON only with keys caption, hashtags, headline, subheadline.",
                },
                {"role": "user", "content": copy_prompt},
            ],
            "response_format": {"type": "json_object"},
        },
    )
    if res.status_code >= 400:
        _raise_upstream_error("neon_ai_gateway", res)
    gwj = res.json()
    usage = gwj.get("usage") or {}
    in_tokens = int(usage.get("prompt_tokens") or 0)
    out_tokens = int(usage.get("completion_tokens") or 0)
    raw_content = str((((gwj.get("choices") or [{}])[0]).get("message") or {}).get("content") or "")
    parsed = _parse_structured_copy(raw_content, fallback_headline)
    return AiGenerationResult(
        provider="neon_ai_gateway",
        text_model=text_model,
        image_model="",
        caption=parsed["caption"],
        hashtags=parsed["hashtags"],
        headline=parsed["headline"],
        subheadline=parsed["subheadline"],
        image_bytes=None,
        image_mime="image/png",
        input_tokens=in_tokens,
        output_tokens=out_tokens,
        estimated_cost_usd=estimate_ai_cost_usd(
            "neon_ai_gateway", text_model, in_tokens, out_tokens, False
        ),
    )


async def execute_ai_generation(
    provider: str,
    mode: str,
    copy_prompt: str,
    image_prompt: str,
    fallback_headline: str,
) -> AiGenerationResult:
    timeout = float(settings.AI_REQUEST_TIMEOUT_SECONDS or 45.0)
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            if provider == "gemini":
                return await _generate_gemini(client, mode, copy_prompt, image_prompt, fallback_headline)
            if provider == "openai":
                return await _generate_openai(client, mode, copy_prompt, image_prompt, fallback_headline)
            return await _generate_gateway(client, mode, copy_prompt, fallback_headline)
    except AiProviderError:
        raise
    except httpx.TimeoutException as exc:
        raise AiProviderError(
            504,
            f"AI generation timed out after {int(timeout)}s. Please try again.",
            error_code="timeout",
        ) from exc
    except Exception as exc:
        raise AiProviderError(
            502,
            f"AI generation failed cleanly: {sanitize_ai_error(str(exc))}",
            error_code="unexpected_ai_error",
        ) from exc
