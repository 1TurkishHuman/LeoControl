"""Kimlik doğrulama uçları."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Cookie, Response, status

from app.core.config import settings
from app.core.deps import (
    APPROVAL_COOKIE,
    SESSION_COOKIE,
    ApprovalContext,
    CurrentUser,
    DbSession,
    clear_approval_cookie,
    clear_session_cookie,
    set_approval_cookie,
    set_session_cookie,
)
from app.core.errors import AuthError
from app.core.security import create_approval_token, create_session_token, decode_token
from app.schemas.auth import (
    AdminVerifyRequest,
    ApprovalStatus,
    LoginAccount,
    LoginAccountsResponse,
    LoginRequest,
    SessionResponse,
    SessionUser,
    SetupRequest,
    SetupStatus,
)
from app.schemas.user import AdminCreateRequest
from app.models.user import User
from app.services import activity_service, auth_service

router = APIRouter(prefix="/auth", tags=["auth"])


def _session_payload(user) -> SessionResponse:
    return SessionResponse(
        user=SessionUser(
            id=user.id,
            username=user.username,
            role=user.role,
            display_name=auth_service.display_name(user),
        )
    )


@router.get("/setup-status", response_model=SetupStatus)
def setup_status(db: DbSession) -> SetupStatus:
    return SetupStatus(
        needs_setup=auth_service.needs_setup(db),
        show_user_list=settings.login_show_user_list,
    )


@router.post("/setup", response_model=SessionResponse, status_code=status.HTTP_201_CREATED)
def setup(payload: SetupRequest, db: DbSession, response: Response) -> SessionResponse:
    admin = auth_service.setup_first_admin(db, payload.username, payload.password)
    token = create_session_token(admin.id, admin.username, admin.role)
    set_session_cookie(response, token)
    activity_service.log(
        db, user=admin, action="giris", entity="oturum", detail="İlk yönetici kurulumu"
    )
    return _session_payload(admin)


@router.get("/accounts", response_model=LoginAccountsResponse)
def login_accounts(db: DbSession) -> LoginAccountsResponse:
    if not settings.login_show_user_list:
        return LoginAccountsResponse(accounts=[], show_user_list=False)
    accounts = auth_service.list_login_accounts(db)
    return LoginAccountsResponse(
        accounts=[
            LoginAccount(
                id=account.id,
                username=account.username,
                display_name=account.display_name,
                role=account.role,
                requires_password=account.requires_password,
            )
            for account in accounts
        ],
        show_user_list=True,
    )


@router.post("/login", response_model=SessionResponse)
def login(payload: LoginRequest, db: DbSession, response: Response) -> SessionResponse:
    user = auth_service.authenticate_admin(db, payload.username, payload.password)
    token = create_session_token(user.id, user.username, user.role)
    set_session_cookie(response, token)
    activity_service.log(db, user=user, action="giris", entity="oturum")
    return _session_payload(user)


@router.post("/guest-login", response_model=SessionResponse)
def guest_login(db: DbSession, response: Response) -> SessionResponse:
    guest = auth_service.guest_login(db)
    token = create_session_token(guest.id, guest.username, guest.role)
    set_session_cookie(response, token)
    activity_service.log(db, user=guest, action="giris", entity="oturum")
    return _session_payload(guest)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    response: Response,
    db: DbSession,
    session_token: Annotated[str | None, Cookie(alias=SESSION_COOKIE)] = None,
) -> Response:
    # DİKKAT: enjekte edilen Response üzerinde değişiklik yapıp AYNI nesneyi döndürüyoruz.
    # Yeni bir Response döndürmek, silme başlıklarını (delete_cookie) kaybettirir.
    if session_token:
        payload = decode_token(session_token, "session")
        if payload:
            current = db.get(User, int(payload["sub"]))
            if current is not None:
                activity_service.log(db, user=current, action="cikis", entity="oturum")
    clear_session_cookie(response)
    clear_approval_cookie(response)
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.get("/me", response_model=SessionResponse)
def me(user: CurrentUser) -> SessionResponse:
    return _session_payload(user)


@router.post("/admin-mode/verify", response_model=ApprovalStatus)
def verify_admin_for_management(
    payload: AdminVerifyRequest, db: DbSession, response: Response
) -> ApprovalStatus:
    admin = auth_service.authenticate_admin(db, payload.username, payload.password)
    token = create_approval_token(admin.id, admin.username)
    set_approval_cookie(response, token)
    return ApprovalStatus(
        active=True,
        approved_by=admin.username,
        seconds_left=settings.admin_approval_expire_minutes * 60,
    )


@router.get("/admin-mode/status", response_model=ApprovalStatus)
def approval_status(
    context: ApprovalContext,
) -> ApprovalStatus:
    admin, seconds_left = context
    return ApprovalStatus(active=True, approved_by=admin.username, seconds_left=seconds_left)


@router.post("/admin-mode/exit", status_code=status.HTTP_204_NO_CONTENT)
def exit_admin_mode(response: Response) -> Response:
    clear_approval_cookie(response)
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.get("/debug/cookie", include_in_schema=False)
def cookie_debug(
    session_token: Annotated[str | None, Cookie(alias=SESSION_COOKIE)] = None,
) -> dict[str, bool]:
    """Geliştirme kolaylığı: oturum cookie'sinin geçerli olup olmadığını söyler."""
    if not session_token:
        raise AuthError("Oturum yok.", code="NOT_AUTHENTICATED")
    return {"valid": decode_token(session_token, "session") is not None}
