"""YÃ¶netici yÃ¶netimi uÃ§larÄ±.

Bu uÃ§lar oturum cookie'sine ek olarak kÄ±sa Ã¶mÃ¼rlÃ¼ `admin_approval` cookie'si ister.
BÃ¶ylece yeni yÃ¶netici eklemek/silmek iÃ§in mevcut bir yÃ¶neticinin kimliÄŸini doÄŸrulamasÄ± zorunludur.
"""

from __future__ import annotations

from fastapi import APIRouter, Response, status

from app.core.deps import AdminUser, ApprovalContext, DbSession
from app.schemas.user import (
    AdminCreateRequest,
    AdminCreatedResponse,
    AdminListItem,
    AdminListResponse,
    ApprovalLogItem,
    ApprovalLogResponse,
)
from app.services import user_service

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/admins", response_model=AdminListResponse)
def list_admins(db: DbSession, context: ApprovalContext, user: AdminUser) -> AdminListResponse:
    admins, active_count = user_service.list_admins(db, user)
    return AdminListResponse(
        active_count=active_count,
        items=[
            AdminListItem(
                id=admin.id,
                username=admin.username,
                display_name=admin.username,
                is_active=admin.is_active,
                is_current=admin.id == user.id,
                created_date=admin.created_date,
                can_delete=user_service.can_delete(admin, user, active_count),
            )
            for admin in admins
        ],
    )


@router.post("/admins", response_model=AdminCreatedResponse, status_code=status.HTTP_201_CREATED)
def create_admin(
    payload: AdminCreateRequest, db: DbSession, context: ApprovalContext
) -> AdminCreatedResponse:
    approver, _ = context
    admin = user_service.create_admin(
        db,
        username=payload.username,
        password=payload.password,
        approver=approver,
        request_username=payload.username,
    )
    return AdminCreatedResponse(id=admin.id, username=admin.username, display_name=admin.username)


@router.delete("/admins/{admin_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_admin(
    admin_id: int, db: DbSession, context: ApprovalContext, user: AdminUser
) -> Response:
    approver, _ = context
    user_service.deactivate_admin(
        db,
        target_id=admin_id,
        approver=approver,
        current_user=user,
        request_username=str(admin_id),
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/approvals", response_model=ApprovalLogResponse)
def approval_log(db: DbSession, user: AdminUser) -> ApprovalLogResponse:
    rows = user_service.list_approval_log(db)
    return ApprovalLogResponse(
        items=[
            ApprovalLogItem(
                id=row.id,
                action=row.action,
                requested_username=row.requested_username,
                approved_by=row.approved_by.username if row.approved_by else "â€”",
                status=row.status,
                created_date=row.created_date,
            )
            for row in rows
        ]
    )
