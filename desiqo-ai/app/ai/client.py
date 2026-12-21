"""Gemini client: model from config, bounded retries, usage logging, never a model fallback."""
import random
import time

from google import genai
from google.genai import errors, types
from pydantic import BaseModel

from app.ai.store import log_usage
from app.config import settings


class QuotaExhausted(Exception):
    """Gemini returned 429 after all inline attempts. The caller queues the job."""


class AIError(Exception):
    pass


_client = None


def _gemini():
    global _client
    if _client is None:
        if not settings.gemini_api_key:
            raise AIError("GEMINI_API_KEY is not set")
        _client = genai.Client(api_key=settings.gemini_api_key)
    return _client


def generate(system_prompt: str, user_text: str, schema: type[BaseModel],
             purpose: str, data_category: str) -> BaseModel:
    config = types.GenerateContentConfig(
        system_instruction=system_prompt,
        response_mime_type="application/json",
        response_json_schema=schema.model_json_schema(),
    )
    for attempt in range(1, settings.inline_attempts + 1):
        start = time.monotonic()
        usage = None
        error = None
        try:
            response = _gemini().models.generate_content(
                model=settings.gemini_model, contents=user_text, config=config)
            usage = response.usage_metadata
            return schema.model_validate_json(response.text or "")
        except errors.APIError as e:
            error = f"HTTP {e.code} {e.status}"
            if e.code not in (429, 500, 503) or attempt == settings.inline_attempts:
                if e.code == 429:
                    raise QuotaExhausted(error) from e
                raise AIError(error) from e
        except ValueError as e:  # invalid or empty JSON from the model
            error = f"invalid output: {type(e).__name__}"
            if attempt == settings.inline_attempts:
                raise AIError(error) from e
        except Exception as e:  # missing key, network failure
            error = type(e).__name__
            raise AIError(str(e)) from e
        finally:
            log_usage(
                model=settings.gemini_model, purpose=purpose, data_category=data_category,
                input_tokens=getattr(usage, "prompt_token_count", None),
                output_tokens=getattr(usage, "candidates_token_count", None),
                total_tokens=getattr(usage, "total_token_count", None),
                latency_ms=int((time.monotonic() - start) * 1000), error=error)
        time.sleep(2 ** attempt + random.random())
