import json
from typing import Any, Dict
from fastapi import APIRouter, Body, Depends, HTTPException, Response
from app.api.deps import require_startup_context, require_startup_owner
from app.api.v1.endpoints.profile import map_row_to_profile, upsert_startup_profile
from app.api.v1.endpoints.social import _serialize_account
from app.db.session import get_db_cursor
from app.services.profile_validation import validate_onboarding_business_payload
from app.services.tenancy_service import ServerAuthContext, write_audit_log

router = APIRouter()

ALLOWED_PLANS = {"Starter", "Growth", "Professional"}
ALLOWED_BILLING = {"monthly", "yearly"}


@router.get("")
def get_onboarding_state(
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT id, name, industry, status, subscription_plan, billing_cycle,
                   onboarding_completed, onboarding_completed_at
            FROM public.startups
            WHERE id = %s
            LIMIT 1
            """,
            (ctx.startup_id,),
        )
        startup = cur.fetchone()
        cur.execute(
            "SELECT * FROM public.desiqo_profiles WHERE startup_id = %s LIMIT 1",
            (ctx.startup_id,),
        )
        profile_row = cur.fetchone()
        cur.execute(
            """
            SELECT platform, account_handle, connection_status, token_health, last_synced_at
            FROM public.social_accounts
            WHERE startup_id = %s
            """,
            (ctx.startup_id,),
        )
        social_rows = cur.fetchall()
        cur.execute(
            "SELECT COUNT(*)::int AS cnt FROM public.event_calendar_items WHERE startup_id = %s",
            (ctx.startup_id,),
        )
        ev_cnt = cur.fetchone()

    comp_at = startup.get("onboarding_completed_at") if startup else None
    return {
        "startup": {
            "id": startup["id"] if startup else ctx.startup_id,
            "name": startup.get("name") if startup else "",
            "industry": startup.get("industry") if startup else "",
            "status": startup.get("status") if startup else "Active",
            "subscriptionPlan": startup.get("subscription_plan") if startup else "Starter",
            "billingCycle": startup.get("billing_cycle") if startup else "monthly",
            "onboardingCompleted": bool(startup.get("onboarding_completed")) if startup else False,
            "completedAt": comp_at.isoformat() if hasattr(comp_at, "isoformat") else comp_at,
        },
        "profile": map_row_to_profile(profile_row) if profile_row else None,
        "socialAccounts": [
            {
                "platform": r["platform"],
                "accountHandle": r.get("account_handle") or "",
                "connectionStatus": r.get("connection_status") or "disconnected",
                "tokenHealth": r.get("token_health") or "Active",
                "lastSyncedAt": (
                    r["last_synced_at"].isoformat()
                    if hasattr(r.get("last_synced_at"), "isoformat")
                    else r.get("last_synced_at")
                ),
            }
            for r in social_rows
        ],
        "eventsCount": int(ev_cnt["cnt"]) if ev_cnt else 0,
    }


@router.put("/progress")
def save_onboarding_progress(
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_startup_owner),
):
    response.headers["Cache-Control"] = "no-store"
    validate_onboarding_business_payload(body)
    plan = str(body.get("subscriptionPlan") or "").strip()
    billing = str(body.get("billingCycle") or "").strip().lower()

    with get_db_cursor(commit=True) as cur:
        saved_profile = upsert_startup_profile(cur, ctx=ctx, body=body)
        if plan in ALLOWED_PLANS:
            resolved_billing = billing if billing in ALLOWED_BILLING else "monthly"
            cur.execute(
                """
                UPDATE public.startups
                SET subscription_plan = %s,
                    billing_cycle = %s,
                    updated_at = NOW()
                WHERE id = %s
                """,
                (plan, resolved_billing, ctx.startup_id),
            )
        cur.execute(
            """
            INSERT INTO public.startup_settings (startup_id)
            VALUES (%s)
            ON CONFLICT (startup_id) DO NOTHING
            """,
            (ctx.startup_id,),
        )

    profile_payload = map_row_to_profile(saved_profile)
    if plan in ALLOWED_PLANS:
        profile_payload["subscriptionPlan"] = plan
    if billing in ALLOWED_BILLING:
        profile_payload["billingCycle"] = billing
    return {
        "ok": True,
        "startupId": ctx.startup_id,
        "profile": profile_payload,
    }


@router.put("/complete")
def complete_onboarding(
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_startup_owner),
):
    response.headers["Cache-Control"] = "no-store"
    validate_onboarding_business_payload(body)
    plan = str(body.get("subscriptionPlan") or "Growth").strip()
    if plan not in ALLOWED_PLANS:
        plan = "Growth"
    billing = str(body.get("billingCycle") or "monthly").strip().lower()
    if billing not in ALLOWED_BILLING:
        billing = "monthly"
    require_connected = bool(body.get("requireConnected"))

    with get_db_cursor(commit=True) as cur:
        saved_profile = upsert_startup_profile(cur, ctx=ctx, body=body)
        if require_connected:
            cur.execute(
                """
                SELECT COUNT(*)::int AS cnt
                FROM public.social_accounts
                WHERE startup_id = %s AND connection_status = 'connected'
                """,
                (ctx.startup_id,),
            )
            conn_row = cur.fetchone()
            if not conn_row or int(conn_row.get("cnt") or 0) <= 0:
                raise HTTPException(
                    status_code=400,
                    detail="Please connect at least one social media account before completing onboarding.",
                )

        cur.execute(
            """
            UPDATE public.startups
            SET
              subscription_plan = %s,
              billing_cycle = %s,
              onboarding_completed = TRUE,
              onboarding_completed_at = COALESCE(onboarding_completed_at, NOW()),
              updated_at = NOW()
            WHERE id = %s
            RETURNING id, name, industry, status, subscription_plan, billing_cycle,
                      onboarding_completed, onboarding_completed_at
            """,
            (plan, billing, ctx.startup_id),
        )
        startup = cur.fetchone()

        # Ensure startup_settings row exists for this workspace
        cur.execute(
            """
            INSERT INTO public.startup_settings (startup_id)
            VALUES (%s)
            ON CONFLICT (startup_id) DO NOTHING
            """,
            (ctx.startup_id,),
        )

        # Persist onboarding-connected social handles into public.social_accounts
        raw_connected = body.get("connectedAccounts")
        if isinstance(raw_connected, dict):
            for plat in ("instagram", "facebook", "linkedin", "twitter"):
                handle_val = str(raw_connected.get(plat) or "").strip()
                if handle_val:
                    soc_id = f"soc-{ctx.startup_id}-{plat}"
                    cur.execute(
                        """
                        INSERT INTO public.social_accounts (
                          id, startup_id, platform, account_name, account_handle,
                          connection_status, token_health, last_synced_at
                        ) VALUES (%s, %s, %s, %s, %s, 'connected', 'Active', NOW())
                        ON CONFLICT (startup_id, platform) DO UPDATE SET
                          account_name = CASE
                            WHEN COALESCE(public.social_accounts.access_token_encrypted, '') <> ''
                            THEN public.social_accounts.account_name
                            ELSE COALESCE(NULLIF(EXCLUDED.account_name, ''), public.social_accounts.account_name)
                          END,
                          account_handle = CASE
                            WHEN COALESCE(public.social_accounts.access_token_encrypted, '') <> ''
                            THEN public.social_accounts.account_handle
                            ELSE EXCLUDED.account_handle
                          END,
                          connection_status = 'connected',
                          token_health = CASE
                            WHEN COALESCE(public.social_accounts.access_token_encrypted, '') <> ''
                            THEN public.social_accounts.token_health
                            ELSE 'Active'
                          END,
                          last_synced_at = CASE
                            WHEN COALESCE(public.social_accounts.access_token_encrypted, '') <> ''
                            THEN public.social_accounts.last_synced_at
                            ELSE NOW()
                          END,
                          updated_at = NOW()
                        """,
                        (soc_id, ctx.startup_id, plat, handle_val, handle_val),
                    )
                else:
                    cur.execute(
                        """
                        UPDATE public.social_accounts
                        SET connection_status = 'disconnected',
                            token_health = 'Expired',
                            updated_at = NOW()
                        WHERE startup_id = %s
                          AND platform = %s
                          AND COALESCE(access_token_encrypted, '') = ''
                        """,
                        (ctx.startup_id, plat),
                    )

        cur.execute(
            """
            SELECT id, startup_id, platform, account_name, account_handle, external_account_id,
                   connection_status, token_health, followers_count, published_count,
                   token_expires_at, last_error, last_synced_at, refresh_token_encrypted, metadata
            FROM public.social_accounts
            WHERE startup_id = %s
            """,
            (ctx.startup_id,),
        )
        soc_rows = cur.fetchall()

        # Create onboarding completion notification
        notif_id = f"notif-onboard-{ctx.startup_id.lower()}"
        cur.execute(
            """
            INSERT INTO public.desiqo_notifications (
              id, startup_id, title, detail, category, icon_kind, unread
            ) VALUES (%s, %s, %s, %s, 'events-ai', 'ai-ready', TRUE)
            ON CONFLICT (id) DO NOTHING
            """,
            (
                notif_id,
                ctx.startup_id,
                f"Workspace ready on {plan} plan",
                f"{saved_profile.get('company_name', 'Your studio')} completed onboarding and brand identity setup.",
            ),
        )

    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=ctx.startup_id,
        action="onboarding.completed",
        target_type="startup",
        target_id=ctx.startup_id,
        metadata={
            "subscriptionPlan": plan,
            "billingCycle": billing,
            "companyName": saved_profile.get("company_name") if saved_profile else "",
        },
    )

    comp_at = startup.get("onboarding_completed_at") if startup else None
    profile_payload = map_row_to_profile(saved_profile)
    profile_payload["subscriptionPlan"] = plan
    profile_payload["billingCycle"] = billing
    profile_payload["onboardingCompleted"] = True
    profile_payload["completedAt"] = (
        comp_at.isoformat() if hasattr(comp_at, "isoformat") else comp_at
    )

    by_plat = {r["platform"]: r for r in soc_rows}
    social_accounts = [
        _serialize_account(plat, by_plat.get(plat))
        for plat in ("instagram", "facebook", "linkedin", "twitter")
    ]

    return {
        "ok": True,
        "startupId": ctx.startup_id,
        "subscriptionPlan": plan,
        "socialAccounts": social_accounts,
        "billingCycle": billing,
        "onboardingCompleted": True,
        "profile": profile_payload,
    }
