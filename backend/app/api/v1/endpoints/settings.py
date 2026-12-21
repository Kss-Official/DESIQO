import json
from typing import Any, Dict
from fastapi import APIRouter, Body, Depends, HTTPException, Response, status
from app.api.deps import require_startup_context, require_startup_owner
from app.db.session import get_db_cursor
from app.services.tenancy_service import (
    ServerAuthContext,
    assign_user_to_startup_workspace,
    delete_user_account_and_data,
    list_startup_workspace_members,
    remove_startup_workspace_member,
    write_audit_log,
)

router = APIRouter()

DEFAULT_SETTINGS = {
    "timezone": "(UTC+05:30) India Standard Time",
    "notificationPrefs": {
        "approvals": True,
        "publishing": True,
        "oauth": True,
        "aiReady": True,
        "weeklyDigest": False,
    },
    "automationPrefs": {
        "autoSchedule": True,
        "culturalGuardrails": True,
        "smartPeakQueue": True,
        "autoRegenerateDrafts": False,
    },
    "securityPrefs": {
        "twoFactorEnabled": False,
        "loginAlerts": True,
        "sessionTimeout": "30 Minutes",
    },
    "agentsState": {
        "master-orchestrator": True,
        "research-event-agent": True,
        "content-agent": True,
        "design-agent": True,
        "quality-compliance-agent": True,
        "publishing-scheduling-agent": True,
        "analytics-agent": True,
    },
}


def _serialize_settings(row: Dict[str, Any] | None) -> Dict[str, Any]:
    if not row:
        return dict(DEFAULT_SETTINGS)
    return {
        "timezone": row.get("timezone") or DEFAULT_SETTINGS["timezone"],
        "notificationPrefs": row.get("notification_prefs") or DEFAULT_SETTINGS["notificationPrefs"],
        "automationPrefs": row.get("automation_prefs") or DEFAULT_SETTINGS["automationPrefs"],
        "securityPrefs": row.get("security_prefs") or DEFAULT_SETTINGS["securityPrefs"],
        "agentsState": row.get("agents_state") or DEFAULT_SETTINGS["agentsState"],
    }


@router.get("")
def get_startup_settings(
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            "SELECT * FROM public.startup_settings WHERE startup_id = %s LIMIT 1",
            (ctx.startup_id,),
        )
        row = cur.fetchone()
    return {"startupId": ctx.startup_id, "settings": _serialize_settings(row)}


@router.put("")
def update_startup_settings(
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_startup_owner),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor(commit=True) as cur:
        cur.execute(
            "SELECT * FROM public.startup_settings WHERE startup_id = %s LIMIT 1",
            (ctx.startup_id,),
        )
        current = _serialize_settings(cur.fetchone())

        timezone = str(body.get("timezone") or current["timezone"]).strip()
        notif_prefs = (
            body["notificationPrefs"]
            if isinstance(body.get("notificationPrefs"), dict)
            else current["notificationPrefs"]
        )
        auto_prefs = (
            body["automationPrefs"]
            if isinstance(body.get("automationPrefs"), dict)
            else current["automationPrefs"]
        )
        sec_prefs = (
            body["securityPrefs"]
            if isinstance(body.get("securityPrefs"), dict)
            else current["securityPrefs"]
        )
        agents_state = (
            body["agentsState"]
            if isinstance(body.get("agentsState"), dict)
            else current["agentsState"]
        )

        cur.execute(
            """
            INSERT INTO public.startup_settings (
              startup_id, timezone, notification_prefs, automation_prefs, security_prefs, agents_state, updated_at
            ) VALUES (%s, %s, %s::jsonb, %s::jsonb, %s::jsonb, %s::jsonb, NOW())
            ON CONFLICT (startup_id) DO UPDATE SET
              timezone = EXCLUDED.timezone,
              notification_prefs = EXCLUDED.notification_prefs,
              automation_prefs = EXCLUDED.automation_prefs,
              security_prefs = EXCLUDED.security_prefs,
              agents_state = EXCLUDED.agents_state,
              updated_at = NOW()
            RETURNING *
            """,
            (
                ctx.startup_id,
                timezone,
                json.dumps(notif_prefs),
                json.dumps(auto_prefs),
                json.dumps(sec_prefs),
                json.dumps(agents_state),
            ),
        )
        saved = cur.fetchone()

    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=ctx.startup_id,
        action="settings.updated",
        target_type="startup_settings",
        target_id=ctx.startup_id,
        metadata={"timezone": timezone},
    )
    return {"ok": True, "settings": _serialize_settings(saved)}


@router.post("/account-deletion")
def request_account_deletion(
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    """
    Validates explicit user confirmation and executes permanent account,
    workspace, encrypted social token, and media storage deletion.
    """
    response.headers["Cache-Control"] = "no-store"
    acknowledged = bool(body.get("confirmAcknowledge"))
    confirm_text = str(body.get("confirmText") or "").strip().upper()
    if not acknowledged:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please confirm that you understand account deletion is permanent.",
        )
    if confirm_text != "DELETE":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Type "DELETE" to confirm account deletion.',
        )

    reason = body.get("reason")
    return delete_user_account_and_data(
        ctx,
        reason=str(reason).strip() if reason is not None else None,
    )


@router.get("/members")
def get_workspace_members(
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    return {
        "startupId": ctx.startup_id,
        "memberRole": ctx.member_role,
        "members": list_startup_workspace_members(ctx.startup_id),
    }


@router.post("/members")
def add_workspace_member(
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_startup_owner),
):
    response.headers["Cache-Control"] = "no-store"
    email = str(body.get("email") or "").strip()
    requested_role = str(body.get("memberRole") or "startup_member").strip()
    member_role = (
        "startup_owner" if requested_role == "startup_owner" else "startup_member"
    )
    return assign_user_to_startup_workspace(
        startup_id=ctx.startup_id,
        email=email,
        member_role=member_role,
        actor=ctx,
    )


@router.delete("/members/{user_id}")
def remove_workspace_member(
    user_id: str,
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_owner),
):
    response.headers["Cache-Control"] = "no-store"
    return remove_startup_workspace_member(
        startup_id=ctx.startup_id,
        target_user_id=user_id,
        actor=ctx,
    )
