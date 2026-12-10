from fastapi import APIRouter, Depends, Response
from app.api.deps import require_startup_context
from app.services.integrations_service import get_integrations_status
from app.services.tenancy_service import ServerAuthContext

router = APIRouter()


@router.get("/status")
def integrations_status(
    response: Response,
    _ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    return {"providers": get_integrations_status()}
