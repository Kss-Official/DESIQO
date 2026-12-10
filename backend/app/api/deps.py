from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.core.security import VerifiedJwtUser, verify_neon_auth_token
from app.services.tenancy_service import ServerAuthContext, ensure_user_provisioned

_bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> VerifiedJwtUser:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Provide a valid Bearer token.",
        )
    try:
        return verify_neon_auth_token(credentials.credentials)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
        ) from exc


def require_startup_context(
    user: VerifiedJwtUser = Depends(get_current_user),
) -> ServerAuthContext:
    ctx = ensure_user_provisioned(user)
    if not ctx.startup_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No active startup workspace found for account.",
        )
    return ctx


def require_startup_owner(
    ctx: ServerAuthContext = Depends(require_startup_context),
) -> ServerAuthContext:
    if ctx.member_role != "startup_owner" and not ctx.is_platform_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: startup_owner permission required.",
        )
    return ctx


def require_platform_admin(
    ctx: ServerAuthContext = Depends(require_startup_context),
) -> ServerAuthContext:
    if not ctx.is_platform_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: platform_admin authorization required.",
        )
    return ctx
