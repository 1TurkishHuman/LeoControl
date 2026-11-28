"""FastAPI bağımlılıkları: oturum, kimlik, yetki."""

from __future__ import annotations

from collections.abc import Iterator
from typing import Annotated, Any

from fastapi import Cookie, Depends, Request
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.errors import AuthError, PermissionDeniedError
from app.core.security import decode_token, token_seconds_left
from app.database.session import get_session
from app.models.user import ROLE_ADMIN, ROLE_GUEST, User

SESSION_COOKIE = "leocontrol_session"
APPROVAL_COOKIE = "leocontrol_approval"


def get_db() -> Iterator[Session]:
    yield from get_session()


DbSession = Annotated[Session, Depends(get_db)]


def _load_user(db: Session, user_id: int) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise AuthError("Oturum sahibi bulunamadı. Lütfen tekrar giriş yapın.", code="USER_NOT_FOUND")
    if not user.is_active:
        raise AuthError("Hesabınız devre dışı. Yönetici ile görüşün.", code="USER_INACTIVE")
    return user


def get_current_user(
    db: DbSession,
    session_token: Annotated[str | None, Cookie(alias=SESSION_COOKIE)] = None,
) -> User:
    if not session_token:
        raise AuthError("Bu işlem için giriş yapmalısınız.", code="NOT_AUTHENTICATED")
    payload = decode_token(session_token, "session")
    if payload is None:
        raise AuthError("Oturumunuz sona erdi. Lütfen tekrar giriş yapın.", code="SESSION_EXPIRED")
    return _load_user(db, int(payload["sub"]))


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_admin(user: CurrentUser) -> User:
    if user.role != ROLE_ADMIN:
        raise PermissionDeniedError(
            "Bu işlem yalnızca yöneticiler içindir. Görüntüleme modundasınız.",
            code="ADMIN_ONLY",
        )
    return user


AdminUser = Annotated[User, Depends(require_admin)]


def require_guest_or_admin(user: CurrentUser) -> User:
    if user.role not in (ROLE_GUEST, ROLE_ADMIN):
        raise PermissionDeniedError("Geçersiz rol.", code="INVALID_ROLE")
    return user


def get_approval_context(
    db: DbSession,
    approval_token: Annotated[str | None, Cookie(alias=APPROVAL_COOKIE)] = None,
) -> tuple[User, int]:
    """Yönetici ekleme/silme için ayrı, kısa ömürlü onay penceresi.

    Dönder: (onaylayan yönetici, kalan saniye)
    """
    if not approval_token:
        raise AuthError(
            "Önce mevcut bir yöneticinin bilgileriyle onay vermelisiniz.",
            code="APPROVAL_REQUIRED",
        )
    payload = decode_token(approval_token, "admin_approval")
    if payload is None:
        raise AuthError(
            "Onay süresi doldu. Lütfen yönetici bilgilerini yeniden girin.",
            code="APPROVAL_EXPIRED",
        )
    admin = _load_user(db, int(payload["sub"]))
    if admin.role != ROLE_ADMIN:
        raise PermissionDeniedError("Onaylayan kullanıcı yönetici değil.", code="ADMIN_ONLY")
    return admin, token_seconds_left(payload)


ApprovalContext = Annotated[tuple[User, int], Depends(get_approval_context)]


def set_session_cookie(response: Any, token: str) -> None:
    response.set_cookie(
        key=SESSION_COOKIE,
        value=token,
        max_age=settings.access_token_expire_minutes * 60,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        path="/",
    )


def clear_session_cookie(response: Any) -> None:
    response.delete_cookie(SESSION_COOKIE, path="/")


def set_approval_cookie(response: Any, token: str) -> None:
    response.set_cookie(
        key=APPROVAL_COOKIE,
        value=token,
        max_age=settings.admin_approval_expire_minutes * 60,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        path="/",
    )


def clear_approval_cookie(response: Any) -> None:
    response.delete_cookie(APPROVAL_COOKIE, path="/")


def ensure_same_origin(request: Request) -> None:
    """Yazma uçlarında basit CSRF savunması.

    LAN'da HTTPS olmadığı için SameSite=Lax yeterli değildir; Origin/Referer kontrolü eklenir.
    """
    origin = request.headers.get("origin") or request.headers.get("referer")
    if not origin:
        # curl/script gibi tarayıcı dışı istemciler: cookie tabanlı saldırı yüzeyi yok.
        return
    host = request.headers.get("host", "")
    if not host:
        return
    normalized = origin.split("://")[-1].split("/")[0]
    if normalized != host:
        raise PermissionDeniedError(
            "İstek kaynağı doğrulanamadı. Sayfayı yenileyip tekrar deneyin.",
            code="CSRF_BLOCKED",
        )
