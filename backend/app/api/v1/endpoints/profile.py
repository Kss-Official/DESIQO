import json
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Body, Depends, Response
from app.api.deps import require_startup_context, require_startup_owner
from app.db.session import get_db_cursor
from app.services.storage_service import presign_get_url
from app.services.tenancy_service import ServerAuthContext, write_audit_log

router = APIRouter()


def _safe_presign(storage_key: Optional[str]) -> Optional[str]:
    if not storage_key:
        return None
    try:
        return presign_get_url(storage_key, expires_in=3600)
    except Exception:
        return None


def map_row_to_profile(row: Dict[str, Any]) -> Dict[str, Any]:
    updated_at = row.get("updated_at")
    return {
        "startupId": row["startup_id"],
        "ownerName": row["owner_name"],
        "companyName": row["company_name"],
        "industry": row["industry"],
        "companyEmail": row["company_email"],
        "contactNumber": row.get("contact_number") or "",
        "companyAddress": row.get("company_address") or "",
        "city": row.get("city") or "",
        "country": row.get("country") or "",
        "websiteUrl": row.get("website_url") or "",
        "businessDescription": row.get("business_description") or "",
        "productsServices": row.get("products_services") or "",
        "targetAudience": row.get("target_audience") or "",
        "businessGoals": row.get("business_goals") or "",
        "preferredPlatforms": (
            row["preferred_platforms"]
            if isinstance(row.get("preferred_platforms"), list)
            else []
        ),
        "brandColors": (
            row["brand_colors"]
            if isinstance(row.get("brand_colors"), list)
            else []
        ),
        "brandFont": row.get("brand_font") or "",
        "preferredLanguage": row.get("preferred_language") or "",
        "contentTone": row.get("content_tone") or "",
        "brandGuidelinesText": row.get("brand_guidelines_text") or "",
        "companyLogoKey": row.get("company_logo_key") or "",
        "companyLogoName": row.get("company_logo_name") or "",
        "companyLogoPreview": _safe_presign(row.get("company_logo_key")) or "",
        "guidelinesFileKey": row.get("guidelines_file_key") or "",
        "guidelinesFileName": row.get("guidelines_file_name") or "",
        "guidelinesFileUrl": _safe_presign(row.get("guidelines_file_key")) or "",
        "eventCalendarFileKey": row.get("event_calendar_file_key") or "",
        "eventCalendarFileName": row.get("event_calendar_file_name") or "",
        "eventCalendarFileUrl": _safe_presign(row.get("event_calendar_file_key")) or "",
        "templatePreferences": (
            row["template_preferences"]
            if isinstance(row.get("template_preferences"), dict)
            else {}
        ),
        "lastSavedAt": (
            updated_at.isoformat() if hasattr(updated_at, "isoformat") else updated_at
        ),
    }


def _opt_str(val: Any) -> Optional[str]:
    if val is None:
        return None
    s = str(val).strip()
    return s or None


def upsert_startup_profile(
    cur,
    *,
    ctx: ServerAuthContext,
    body: Dict[str, Any],
) -> Dict[str, Any]:
    startup_id = ctx.startup_id
    profile_id = f"user-{ctx.user.id}"

    owner_name = str(body.get("ownerName") or ctx.user.name or "Founder").strip()
    company_name = str(body.get("companyName") or f"{owner_name} Studio").strip()
    industry = str(
        body.get("industry") or "Brand Design & Digital Commerce"
    ).strip()
    company_email = str(body.get("companyEmail") or ctx.user.email).strip()

    preferred_platforms: List[Any] = (
        body.get("preferredPlatforms")
        if isinstance(body.get("preferredPlatforms"), list)
        else []
    )
    brand_colors: List[Any] = (
        body.get("brandColors") if isinstance(body.get("brandColors"), list) else []
    )
    template_prefs: Dict[str, Any] = (
        body.get("templatePreferences")
        if isinstance(body.get("templatePreferences"), dict)
        else {}
    )

    cur.execute(
        """
        INSERT INTO public.desiqo_profiles (
          id, startup_id, owner_name, company_name, industry, company_email,
          contact_number, company_address, city, country, website_url,
          business_description, products_services, target_audience, business_goals,
          preferred_platforms, brand_colors, brand_font, preferred_language,
          content_tone, brand_guidelines_text,
          company_logo_key, company_logo_name,
          guidelines_file_key, guidelines_file_name,
          event_calendar_file_key, event_calendar_file_name,
          template_preferences,
          owner_user_id, is_demo, updated_at
        ) VALUES (
          %s, %s, %s, %s, %s, %s,
          %s, %s, %s, %s, %s,
          %s, %s, %s, %s,
          %s::jsonb, %s::jsonb, %s, %s,
          %s, %s,
          %s, %s,
          %s, %s,
          %s, %s,
          %s::jsonb,
          %s::uuid, FALSE, NOW()
        )
        ON CONFLICT (startup_id) DO UPDATE SET
          owner_name = EXCLUDED.owner_name,
          company_name = EXCLUDED.company_name,
          industry = EXCLUDED.industry,
          company_email = EXCLUDED.company_email,
          contact_number = EXCLUDED.contact_number,
          company_address = EXCLUDED.company_address,
          city = EXCLUDED.city,
          country = EXCLUDED.country,
          website_url = EXCLUDED.website_url,
          business_description = EXCLUDED.business_description,
          products_services = EXCLUDED.products_services,
          target_audience = EXCLUDED.target_audience,
          business_goals = EXCLUDED.business_goals,
          preferred_platforms = EXCLUDED.preferred_platforms,
          brand_colors = EXCLUDED.brand_colors,
          brand_font = EXCLUDED.brand_font,
          preferred_language = EXCLUDED.preferred_language,
          content_tone = EXCLUDED.content_tone,
          brand_guidelines_text = EXCLUDED.brand_guidelines_text,
          company_logo_key = COALESCE(EXCLUDED.company_logo_key, public.desiqo_profiles.company_logo_key),
          company_logo_name = COALESCE(EXCLUDED.company_logo_name, public.desiqo_profiles.company_logo_name),
          guidelines_file_key = COALESCE(EXCLUDED.guidelines_file_key, public.desiqo_profiles.guidelines_file_key),
          guidelines_file_name = COALESCE(EXCLUDED.guidelines_file_name, public.desiqo_profiles.guidelines_file_name),
          event_calendar_file_key = COALESCE(EXCLUDED.event_calendar_file_key, public.desiqo_profiles.event_calendar_file_key),
          event_calendar_file_name = COALESCE(EXCLUDED.event_calendar_file_name, public.desiqo_profiles.event_calendar_file_name),
          template_preferences = CASE
            WHEN EXCLUDED.template_preferences = '{}'::jsonb THEN public.desiqo_profiles.template_preferences
            ELSE EXCLUDED.template_preferences
          END,
          updated_at = NOW()
        RETURNING *
        """,
        (
            profile_id,
            startup_id,
            owner_name,
            company_name,
            industry,
            company_email,
            _opt_str(body.get("contactNumber")),
            _opt_str(body.get("companyAddress")),
            _opt_str(body.get("city")),
            _opt_str(body.get("country")),
            _opt_str(body.get("websiteUrl")),
            _opt_str(body.get("businessDescription")),
            _opt_str(body.get("productsServices")),
            _opt_str(body.get("targetAudience")),
            _opt_str(body.get("businessGoals")),
            json.dumps(preferred_platforms),
            json.dumps(brand_colors),
            _opt_str(body.get("brandFont")),
            _opt_str(body.get("preferredLanguage")),
            _opt_str(body.get("contentTone")),
            _opt_str(body.get("brandGuidelinesText")),
            _opt_str(body.get("companyLogoKey")),
            _opt_str(body.get("companyLogoName")),
            _opt_str(body.get("guidelinesFileKey")),
            _opt_str(body.get("guidelinesFileName")),
            _opt_str(body.get("eventCalendarFileKey")),
            _opt_str(body.get("eventCalendarFileName")),
            json.dumps(template_prefs),
            ctx.user.id,
        ),
    )
    saved_row = cur.fetchone()
    cur.execute(
        "UPDATE public.startups SET name = %s, industry = %s, updated_at = NOW() WHERE id = %s",
        (company_name, industry, startup_id),
    )
    return saved_row


@router.get("")
def get_profile(
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            "SELECT * FROM public.desiqo_profiles WHERE startup_id = %s LIMIT 1",
            (ctx.startup_id,),
        )
        row = cur.fetchone()
        cur.execute(
            """
            SELECT status, subscription_plan, billing_cycle, onboarding_completed, onboarding_completed_at
            FROM public.startups
            WHERE id = %s
            LIMIT 1
            """,
            (ctx.startup_id,),
        )
        startup_row = cur.fetchone()

    profile = map_row_to_profile(row) if row else None
    if profile and startup_row:
        comp_at = startup_row.get("onboarding_completed_at")
        profile["status"] = startup_row.get("status") or "Active"
        profile["subscriptionPlan"] = startup_row.get("subscription_plan") or "Starter"
        profile["billingCycle"] = startup_row.get("billing_cycle") or "monthly"
        profile["onboardingCompleted"] = bool(startup_row.get("onboarding_completed"))
        profile["completedAt"] = (
            comp_at.isoformat() if hasattr(comp_at, "isoformat") else comp_at
        )

    return {"profile": profile}


@router.put("")
def update_profile(
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_startup_owner),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor(commit=True) as cur:
        saved_row = upsert_startup_profile(cur, ctx=ctx, body=body)

    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=ctx.startup_id,
        action="profile.updated",
        target_type="desiqo_profile",
        target_id=saved_row["id"] if saved_row else f"user-{ctx.user.id}",
        metadata={
            "companyName": saved_row.get("company_name") if saved_row else "",
            "industry": saved_row.get("industry") if saved_row else "",
        },
    )

    return {"ok": True, "profile": map_row_to_profile(saved_row)}
