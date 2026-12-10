from fastapi import APIRouter
from app.core.config import settings
from app.db.session import check_db_health

router = APIRouter()


@router.get("/health", tags=["Health"])
def check_health():
    db_info = None
    db_error = None
    if settings.DATABASE_URL or settings.DATABASE_URL_UNPOOLED:
        try:
            db_info = check_db_health()
        except Exception as exc:
            db_error = str(exc)

    return {
        "status": "healthy" if db_error is None else "degraded",
        "app": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "branch": settings.NEON_BRANCH or None,
        "db": db_info,
        "dbError": db_error,
    }
