"""FastAPI uygulaması.

Tek port mantığı: frontend production build'i ("frontend/dist") varsa
aynı sunucudan servis edilir. Böylece CORS'a gerek kalmaz.
"""

from __future__ import annotations

import logging
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from app.api.router import api_router
from app.core.config import settings
from app.core.deps import ensure_same_origin
from app.core.errors import register_exception_handlers
from app.core.logging import configure_logging
from app.database.session import engine

configure_logging()
logger = logging.getLogger("leocontrol.main")

FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"

_WRITE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}

app = FastAPI(
    title=f"{settings.app_name} API",
    version="1.0.0",
    docs_url="/api/docs" if settings.api_docs_enabled else None,
    redoc_url=None,
    openapi_url="/api/openapi.json" if settings.api_docs_enabled else None,
)

register_exception_handlers(app)

if settings.cors_origin_list:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type"],
    )


@app.middleware("http")
async def _same_origin_guard(request: Request, call_next):
    """Yazma isteklerinde Origin/Referer doğrulaması (CSRF savunması)."""
    if request.method in _WRITE_METHODS and request.url.path.startswith("/api/"):
        try:
            ensure_same_origin(request)
        except Exception as exc:  # AppError
            detail = getattr(exc, "detail", "İstek kaynağı doğrulanamadı.")
            code = getattr(exc, "code", "CSRF_BLOCKED")
            status_code = getattr(exc, "status_code", 403)
            return JSONResponse(status_code=status_code, content={"detail": detail, "code": code})
    return await call_next(request)


@app.get("/api/health", tags=["system"])
def health() -> dict[str, str]:
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return {"status": "ok", "database": "ok"}
    except Exception:  # pragma: no cover - DB erişimi
        logger.exception("Sağlık kontrolü başarısız")
        return JSONResponse(
            status_code=503, content={"status": "degraded", "database": "unreachable"}
        )


app.include_router(api_router)


if FRONTEND_DIST.exists():
    app.mount(
        "/assets",
        StaticFiles(directory=FRONTEND_DIST / "assets"),
        name="assets",
    )

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        """SPA yönlendirmesi: bilinmeyen yollar index.html'e düşer."""
        if full_path.startswith("api/"):
            return JSONResponse(status_code=404, content={"detail": "Bulunamadı"})
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
else:
    logger.warning(
        "frontend/dist bulunamadı. Geliştirme modunda Vite (5173) kullanın: npm run dev"
    )
