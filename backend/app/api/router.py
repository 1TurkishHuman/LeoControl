"""API yönlendirici birleştirme."""

from fastapi import APIRouter

from app.api.routes import activity, auth, notes, production, reports, stats, users

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(production.router)
api_router.include_router(notes.router)
api_router.include_router(reports.router)
api_router.include_router(stats.router)
api_router.include_router(activity.router)
