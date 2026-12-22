from fastapi import APIRouter, Depends, Response
from app.api.deps import require_startup_context
from app.services.tenancy_service import ServerAuthContext

router = APIRouter()


@router.get("/me")
def get_me(
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    workspaces = (
        list(ctx.workspaces)
        if ctx.workspaces
        else [
            {
                "startupId": ctx.startup_id,
                "name": "",
                "industry": "",
                "status": "Active",
                "memberRole": ctx.member_role,
                "isCurrent": True,
            }
        ]
    )
    current_ws = next(
        (w for w in workspaces if w.get("isCurrent")),
        workspaces[0] if workspaces else {},
    )
    return {
        "user": {
            "id": ctx.user.id,
            "email": ctx.user.email,
            "name": ctx.user.name,
        },
        "sessionId": ctx.user.session_id,
        "role": ctx.role,
        "isPlatformAdmin": ctx.is_platform_admin,
        "startupId": ctx.startup_id,
        "memberRole": ctx.member_role,
        "onboardingCompleted": bool(current_ws.get("onboardingCompleted", False)),
        "isDemo": bool(current_ws.get("isDemo", False)),
        "subscriptionPlan": current_ws.get("subscriptionPlan") or "Starter",
        "billingCycle": current_ws.get("billingCycle") or "monthly",
        "workspaces": workspaces,
    }
