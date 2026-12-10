import json
import time
from typing import Any, Dict, Optional
from fastapi import APIRouter, Body, Depends, HTTPException, Response, status

from app.api.deps import require_startup_context, require_startup_owner
from app.db.session import get_db_cursor
from app.services.ai_service import (
    AiProviderError,
    VALID_AI_MODES,
    VALID_AI_PLATFORMS,
    build_ai_prompts,
    build_brand_context,
    execute_ai_generation,
    sanitize_ai_error,
    select_configured_provider,
)
from app.services.integrations_service import get_integrations_status
from app.services.storage_service import delete_object, presign_get_url, sanitize_storage_key, upload_object
from app.services.tenancy_service import ServerAuthContext, write_audit_log

router = APIRouter()


def _serialize_generation(row: Dict[str, Any]) -> Dict[str, Any]:
    created_at = row.get("created_at")
    signed_url = row.get("image_url")
    if row.get("storage_key"):
        try:
            signed_url = presign_get_url(row["storage_key"], expires_in=3600)
        except Exception:
            pass
    meta = row.get("metadata") if isinstance(row.get("metadata"), dict) else {}
    return {
        "id": row["id"],
        "startupId": row["startup_id"],
        "eventId": row.get("event_id"),
        "agentId": row.get("agent_id") or "content-agent",
        "provider": row["provider"],
        "modelName": row.get("model_name") or "",
        "title": row.get("title") or meta.get("topic") or "AI Studio Creative",
        "platform": row.get("platform") or meta.get("platform") or "instagram",
        "mode": row.get("generation_mode") or "full",
        "prompt": row["prompt"],
        "visualPrompt": row.get("visual_prompt") or "",
        "caption": row.get("generated_caption") or "",
        "hashtags": (
            row["generated_hashtags"]
            if isinstance(row.get("generated_hashtags"), list)
            else []
        ),
        "headline": meta.get("headline") or "",
        "subheadline": meta.get("subheadline") or "",
        "imageUrl": signed_url,
        "storageKey": row.get("storage_key"),
        "status": row.get("status") or "completed",
        "inputTokens": int(row.get("input_tokens") or 0),
        "outputTokens": int(row.get("output_tokens") or 0),
        "totalTokens": int(row.get("total_tokens") or 0),
        "estimatedCostUsd": float(row.get("estimated_cost_usd") or 0),
        "latencyMs": int(row.get("latency_ms") or 0),
        "errorMessage": row.get("error_message"),
        "createdAt": (
            created_at.isoformat() if hasattr(created_at, "isoformat") else created_at
        ),
    }


def _record_failed_generation(
    *,
    gen_id: str,
    ctx: ServerAuthContext,
    event_id: Optional[str],
    provider: str,
    title: str,
    platform: str,
    mode: str,
    copy_prompt: str,
    image_prompt: str,
    latency_ms: int,
    error_message: str,
) -> None:
    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute(
                """
                INSERT INTO public.ai_generations (
                  id, startup_id, event_id, agent_id, provider, model_name,
                  title, platform, generation_mode, prompt, visual_prompt,
                  generated_caption, generated_hashtags, status,
                  input_tokens, output_tokens, total_tokens, estimated_cost_usd,
                  latency_ms, error_message, created_by
                ) VALUES (
                  %s, %s, %s, %s, %s, '',
                  %s, %s, %s, %s, %s,
                  '', '[]'::jsonb, 'failed',
                  0, 0, 0, 0,
                  %s, %s, %s::uuid
                )
                """,
                (
                    gen_id,
                    ctx.startup_id,
                    event_id,
                    "design-agent" if mode == "image" else "content-agent",
                    provider,
                    title,
                    platform,
                    mode,
                    copy_prompt,
                    image_prompt,
                    latency_ms,
                    sanitize_ai_error(error_message),
                    ctx.user.id,
                ),
            )
    except Exception:
        pass


@router.get("/generations")
def list_ai_generations(
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT * FROM public.ai_generations
            WHERE startup_id = %s
            ORDER BY created_at DESC
            LIMIT 40
            """,
            (ctx.startup_id,),
        )
        gens = cur.fetchall()

        cur.execute(
            """
            SELECT id, title, month_label, day_label, category, description
            FROM public.event_calendar_items
            WHERE startup_id = %s
            ORDER BY event_date ASC NULLS LAST, created_at DESC
            LIMIT 20
            """,
            (ctx.startup_id,),
        )
        events = cur.fetchall()

        cur.execute(
            """
            SELECT company_name, industry, city, country, website_url,
                   brand_colors, brand_font, content_tone, target_audience,
                   business_goals, products_services, preferred_language,
                   brand_guidelines_text
            FROM public.desiqo_profiles
            WHERE startup_id = %s
            LIMIT 1
            """,
            (ctx.startup_id,),
        )
        profile = cur.fetchone() or {}

    ai_statuses = [p for p in get_integrations_status() if p["category"] == "ai"]
    configured_any = any(p["configured"] for p in ai_statuses)

    return {
        "startupId": ctx.startup_id,
        "configured": configured_any,
        "providers": ai_statuses,
        "brandContext": build_brand_context(profile),
        "upcomingEvents": [dict(e) for e in events],
        "generations": [_serialize_generation(g) for g in gens],
    }


@router.post("/generate")
async def generate_ai_content(
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    """
    Runs real Gemini/OpenAI/Neon AI Gateway image and copy generation using the startup's
    Business Profile, Brand Identity, and Event Calendar context. Never fabricates images or text
    when credentials are missing or invalid.
    """
    response.headers["Cache-Control"] = "no-store"
    topic = str(body.get("topic") or body.get("title") or "").strip()
    brief_instructions = str(body.get("prompt") or body.get("instructions") or "").strip()
    visual_prompt_input = str(body.get("visualPrompt") or "").strip()
    visual_style = str(body.get("visualStyle") or "Editorial (Brand Identity)").strip()
    event_id = str(body.get("eventId") or "").strip() or None
    platform = str(body.get("platform") or "instagram").strip().lower()
    if platform not in VALID_AI_PLATFORMS:
        platform = "instagram"
    mode = str(body.get("mode") or "full").strip().lower()
    if mode not in VALID_AI_MODES:
        mode = "full"
    tone = str(body.get("tone") or "").strip()
    preferred_provider = str(body.get("provider") or "").strip().lower() or None
    if preferred_provider in ("auto", "default", ""):
        preferred_provider = None

    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT company_name, industry, city, country, website_url,
                   brand_colors, brand_font, content_tone, target_audience,
                   business_goals, products_services, preferred_language,
                   brand_guidelines_text
            FROM public.desiqo_profiles
            WHERE startup_id = %s
            LIMIT 1
            """,
            (ctx.startup_id,),
        )
        profile = cur.fetchone() or {}

        event_row = None
        if event_id:
            cur.execute(
                "SELECT * FROM public.event_calendar_items WHERE id = %s AND startup_id = %s LIMIT 1",
                (event_id, ctx.startup_id),
            )
            event_row = cur.fetchone()
        elif not topic:
            cur.execute(
                "SELECT * FROM public.event_calendar_items WHERE startup_id = %s ORDER BY event_date ASC NULLS LAST LIMIT 1",
                (ctx.startup_id,),
            )
            event_row = cur.fetchone()

        cur.execute(
            "SELECT active_ai_model, ai_agents_active, startup_daily_token_limit FROM public.platform_settings WHERE id = 'global' LIMIT 1"
        )
        ps = cur.fetchone() or {}
        cur.execute(
            """
            SELECT COALESCE(SUM(total_tokens), 0)::bigint AS used_today
            FROM public.ai_generations
            WHERE startup_id = %s AND created_at >= CURRENT_DATE
            """,
            (ctx.startup_id,),
        )
        used_row = cur.fetchone() or {"used_today": 0}

    agents_active = ps.get("ai_agents_active") or {}
    if mode in ("full", "caption") and agents_active.get("content-agent") is False:
        raise HTTPException(
            status_code=403,
            detail="AI Content Agent is currently paused by platform admin.",
        )
    if mode in ("full", "image") and agents_active.get("design-agent") is False:
        raise HTTPException(
            status_code=403,
            detail="AI Design Agent is currently paused by platform admin.",
        )

    daily_limit = int(ps.get("startup_daily_token_limit") or 1000000)
    if int(used_row.get("used_today") or 0) >= daily_limit:
        raise HTTPException(
            status_code=429,
            detail="Startup daily AI token quota reached.",
        )

    brand = build_brand_context(profile)
    effective_topic = topic or (event_row["title"] if event_row else "Brand Campaign Launch")
    copy_prompt, image_prompt = build_ai_prompts(
        brand=brand,
        event_row=event_row,
        platform=platform,
        topic=effective_topic,
        brief_instructions=brief_instructions,
        visual_prompt=visual_prompt_input,
        visual_style=visual_style,
        tone=tone,
    )

    provider, missing = select_configured_provider(
        preferred_provider,
        require_image=(mode == "image"),
    )
    if not provider:
        return {
            "ok": False,
            "setupRequired": True,
            "missingEnvVars": missing,
            "message": (
                "Setup required: Configure GEMINI_API_KEY or OPENAI_API_KEY in backend environment variables to run live AI image and caption generation."
                if mode in ("full", "image")
                else "Setup required: Configure GEMINI_API_KEY, OPENAI_API_KEY, or NEON_AI_GATEWAY_TOKEN in backend environment variables to run live AI copy generation."
            ),
            "contextSnapshot": {
                "brandName": brand["companyName"],
                "industry": brand["industry"],
                "platform": platform,
                "mode": mode,
                "eventTitle": event_row["title"] if event_row else None,
                "composedPrompt": copy_prompt if mode != "image" else image_prompt,
            },
        }

    started = time.perf_counter()
    gen_id = f"aigen-{int(time.time() * 1000)}"
    selected_event_id = event_row["id"] if event_row else None

    try:
        result = await execute_ai_generation(
            provider=provider,
            mode=mode,
            copy_prompt=copy_prompt,
            image_prompt=image_prompt,
            fallback_headline=effective_topic,
        )
    except AiProviderError as exc:
        latency_ms = int((time.perf_counter() - started) * 1000)
        _record_failed_generation(
            gen_id=gen_id,
            ctx=ctx,
            event_id=selected_event_id,
            provider=provider,
            title=effective_topic,
            platform=platform,
            mode=mode,
            copy_prompt=copy_prompt,
            image_prompt=image_prompt,
            latency_ms=latency_ms,
            error_message=exc.message,
        )
        write_audit_log(
            actor_user_id=ctx.user.id,
            actor_role=ctx.role,
            startup_id=ctx.startup_id,
            action="ai.generation_failed",
            target_type="ai_generation",
            target_id=gen_id,
            metadata={"provider": provider, "mode": mode, "errorCode": exc.error_code},
        )
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    storage_key = None
    signed_url = None
    if result.image_bytes:
        ext = "jpg" if "jpeg" in result.image_mime else "webp" if "webp" in result.image_mime else "png"
        storage_key = sanitize_storage_key(f"ai-{int(time.time() * 1000)}.{ext}", ctx.startup_id)
        try:
            upload_object(storage_key, result.image_bytes, result.image_mime)
            signed_url = presign_get_url(storage_key, expires_in=3600)
        except Exception as exc:
            err_msg = sanitize_ai_error(f"Failed storing generated AI visual in object storage: {exc}")
            _record_failed_generation(
                gen_id=gen_id,
                ctx=ctx,
                event_id=selected_event_id,
                provider=provider,
                title=effective_topic,
                platform=platform,
                mode=mode,
                copy_prompt=copy_prompt,
                image_prompt=image_prompt,
                latency_ms=int((time.perf_counter() - started) * 1000),
                error_message=err_msg,
            )
            raise HTTPException(status_code=502, detail=err_msg) from exc

    latency_ms = int((time.perf_counter() - started) * 1000)
    total_tokens = result.input_tokens + result.output_tokens
    model_used = result.image_model or result.text_model or provider
    if result.text_model and result.image_model and result.text_model != result.image_model:
        model_used = f"{result.text_model} + {result.image_model}"

    metadata_payload = {
        "topic": effective_topic,
        "platform": platform,
        "headline": result.headline,
        "subheadline": result.subheadline,
        "brandName": brand["companyName"],
        "visualStyle": visual_style,
    }

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            INSERT INTO public.ai_generations (
              id, startup_id, event_id, agent_id, provider, model_name,
              title, platform, generation_mode, prompt, visual_prompt,
              generated_caption, generated_hashtags, image_url, storage_key,
              status, input_tokens, output_tokens, total_tokens, estimated_cost_usd,
              latency_ms, metadata, created_by
            ) VALUES (
              %s, %s, %s, %s, %s, %s,
              %s, %s, %s, %s, %s,
              %s, %s::jsonb, %s, %s,
              'completed', %s, %s, %s, %s,
              %s, %s::jsonb, %s::uuid
            )
            RETURNING *
            """,
            (
                gen_id,
                ctx.startup_id,
                selected_event_id,
                "design-agent" if mode == "image" else "content-agent",
                provider,
                model_used,
                effective_topic,
                platform,
                mode,
                copy_prompt,
                image_prompt,
                result.caption,
                json.dumps(result.hashtags),
                signed_url,
                storage_key,
                result.input_tokens,
                result.output_tokens,
                total_tokens,
                result.estimated_cost_usd,
                latency_ms,
                json.dumps(metadata_payload),
                ctx.user.id,
            ),
        )
        saved = cur.fetchone()

        if storage_key:
            cur.execute(
                """
                INSERT INTO public.desiqo_media_assets (
                  id, startup_id, title, asset_type, meta_label, event_tag, status,
                  storage_key, mime_type, size_bytes, folder, created_by
                ) VALUES (%s, %s, %s, 'Campaign Creative', %s, %s, 'Approved', %s, %s, %s, 'AI Generated', %s::uuid)
                """,
                (
                    f"asset-ai-{int(time.time() * 1000)}",
                    ctx.startup_id,
                    effective_topic,
                    f"AI ({provider})",
                    event_row["category"] if event_row else "Campaign",
                    storage_key,
                    result.image_mime,
                    len(result.image_bytes or b""),
                    ctx.user.id,
                ),
            )

    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=ctx.startup_id,
        action="ai.generated",
        target_type="ai_generation",
        target_id=gen_id,
        metadata={
            "provider": provider,
            "mode": mode,
            "platform": platform,
            "totalTokens": total_tokens,
            "estimatedCostUsd": result.estimated_cost_usd,
            "hasImage": bool(storage_key),
        },
    )
    return {"ok": True, "setupRequired": False, "generation": _serialize_generation(saved)}


@router.post("/generations/{generation_id}/draft")
def save_generation_as_draft(
    generation_id: str,
    response: Response,
    body: Dict[str, Any] = Body(default={}),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor(commit=True) as cur:
        cur.execute(
            "SELECT * FROM public.ai_generations WHERE id = %s LIMIT 1",
            (generation_id,),
        )
        gen = cur.fetchone()
        if not gen:
            raise HTTPException(status_code=404, detail="AI generation not found.")
        if gen["startup_id"] != ctx.startup_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: generation belongs to another startup.",
            )

        meta = gen.get("metadata") if isinstance(gen.get("metadata"), dict) else {}
        post_id = str(body.get("postId") or "").strip() or f"draft-{int(time.time() * 1000)}"
        title = str(body.get("title") or gen.get("title") or meta.get("topic") or "AI Studio Draft").strip()
        platform = str(body.get("platform") or gen.get("platform") or meta.get("platform") or "instagram").strip().lower()
        hashtags = body.get("hashtags") if isinstance(body.get("hashtags"), list) else (gen.get("generated_hashtags") or [])
        caption = str(body.get("caption") if body.get("caption") is not None else (gen.get("generated_caption") or "")).strip()

        cur.execute("SELECT startup_id FROM public.desiqo_posts WHERE id = %s LIMIT 1", (post_id,))
        existing_post = cur.fetchone()
        if existing_post and existing_post["startup_id"] != ctx.startup_id:
            raise HTTPException(status_code=403, detail="Forbidden: post belongs to another startup.")

        signed_url = (
            presign_get_url(gen["storage_key"], expires_in=3600)
            if gen.get("storage_key")
            else gen.get("image_url")
        )
        cur.execute(
            """
            INSERT INTO public.desiqo_posts (
              id, startup_id, title, platform, status, caption, scheduled_for,
              image_url, storage_key, ai_generation_id, hashtags, campaign,
              post_version, updated_at, created_by
            ) VALUES (
              %s, %s, %s, %s, 'draft', %s, 'Unscheduled',
              %s, %s, %s, %s::jsonb, 'AI Studio Draft',
              'V1', NOW(), %s::uuid
            )
            ON CONFLICT (id) DO UPDATE SET
              title = EXCLUDED.title,
              platform = EXCLUDED.platform,
              caption = EXCLUDED.caption,
              image_url = COALESCE(EXCLUDED.image_url, public.desiqo_posts.image_url),
              storage_key = COALESCE(EXCLUDED.storage_key, public.desiqo_posts.storage_key),
              ai_generation_id = EXCLUDED.ai_generation_id,
              hashtags = EXCLUDED.hashtags,
              updated_at = NOW()
            RETURNING *
            """,
            (
                post_id,
                ctx.startup_id,
                title,
                platform,
                caption,
                signed_url,
                gen.get("storage_key"),
                generation_id,
                json.dumps(hashtags),
                ctx.user.id,
            ),
        )
        post_row = cur.fetchone()

    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=ctx.startup_id,
        action="ai.draft_saved",
        target_type="desiqo_post",
        target_id=post_row["id"],
        metadata={"generationId": generation_id, "platform": platform},
    )
    from app.api.v1.endpoints.posts import serialize_post
    return {"ok": True, "post": serialize_post(post_row)}


@router.delete("/generations/{generation_id}")
def delete_ai_generation(
    generation_id: str,
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_owner),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor(commit=True) as cur:
        cur.execute(
            "SELECT id, startup_id, storage_key FROM public.ai_generations WHERE id = %s LIMIT 1",
            (generation_id,),
        )
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="AI generation not found.")
        if row["startup_id"] != ctx.startup_id:
            raise HTTPException(status_code=403, detail="Forbidden: generation belongs to another startup.")

        cur.execute(
            "DELETE FROM public.ai_generations WHERE id = %s AND startup_id = %s RETURNING id",
            (generation_id, ctx.startup_id),
        )
        deleted = cur.fetchone()
        storage_key = row.get("storage_key")
        in_use = False
        if storage_key:
            cur.execute(
                "SELECT 1 FROM public.desiqo_posts WHERE storage_key = %s AND startup_id = %s LIMIT 1",
                (storage_key, ctx.startup_id),
            )
            in_use = cur.fetchone() is not None

    if storage_key and not in_use:
        try:
            delete_object(storage_key)
        except Exception:
            pass

    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=ctx.startup_id,
        action="ai.generation_deleted",
        target_type="ai_generation",
        target_id=deleted["id"],
        metadata={},
    )
    return {"ok": True, "deletedId": deleted["id"]}
