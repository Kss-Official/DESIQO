from fastapi import APIRouter
from app.api.v1.endpoints import (
    admin,
    ai,
    analytics,
    auth,
    dashboard,
    events,
    health,
    integrations,
    notifications,
    onboarding,
    posts,
    profile,
    settings,
    social,
    storage,
)

api_router = APIRouter()
api_router.include_router(health.router, prefix="", tags=["Health"])
api_router.include_router(auth.router, prefix="/auth", tags=["Auth"])
api_router.include_router(onboarding.router, prefix="/onboarding", tags=["Onboarding"])
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["Dashboard"])
api_router.include_router(profile.router, prefix="/profile", tags=["Profile"])
api_router.include_router(posts.router, prefix="/posts", tags=["Posts"])
api_router.include_router(events.router, prefix="/events", tags=["Events"])
api_router.include_router(social.router, prefix="/social", tags=["Social"])
api_router.include_router(ai.router, prefix="/ai", tags=["AI"])
api_router.include_router(
    notifications.router, prefix="/notifications", tags=["Notifications"]
)
api_router.include_router(storage.router, prefix="/storage", tags=["Storage"])
api_router.include_router(
    integrations.router, prefix="/integrations", tags=["Integrations"]
)
api_router.include_router(settings.router, prefix="/settings", tags=["Settings"])
api_router.include_router(analytics.router, prefix="/analytics", tags=["Analytics"])
api_router.include_router(admin.router, prefix="/admin", tags=["Admin"])
