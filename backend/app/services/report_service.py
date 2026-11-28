"""Günlük rapor ve öğe raporu."""

from __future__ import annotations

from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import NotFoundError
from app.core.timezone import day_bounds_utc, local_today, to_local
from app.models.production_item import STATUS_COMPLETED, STATUS_PENDING, ProductionItem
from app.schemas.report import (
    DailyReportResponse,
    ItemReport,
    ScatterPoint,
    ScatterResponse,
    SummaryStats,
)
from app.schemas.production import ProductionOut

TAB_COMPLETED = "completed"
TAB_CREATED = "created"


def daily_report(db: Session, day: date, tab: str = TAB_COMPLETED) -> DailyReportResponse:
    """Aynı ekranda iki sekme: o gün tamamlananlar / o gün oluşturulanlar."""
    start, end = day_bounds_utc(day)

    if tab == TAB_CREATED:
        condition = (ProductionItem.created_date >= start) & (ProductionItem.created_date < end)
        order = ProductionItem.created_date.asc()
    else:
        tab = TAB_COMPLETED
        condition = (
            (ProductionItem.completed_date >= start)
            & (ProductionItem.completed_date < end)
            & (ProductionItem.status == STATUS_COMPLETED)
        )
        order = ProductionItem.completed_date.asc()

    items = list(
        db.execute(
            select(ProductionItem).where(condition).order_by(order, ProductionItem.id.asc())
        ).scalars().all()
    )

    return DailyReportResponse(
        day=day,
        tab=tab,
        total_quantity=sum(item.quantity for item in items),
        total_second_quality=sum(item.second_quality_count for item in items),
        items=[ProductionOut.build(item) for item in items],
    )


def item_report(db: Session, item_id: int) -> ItemReport:
    item = db.get(ProductionItem, item_id)
    if item is None:
        raise NotFoundError("Üretim kaydı bulunamadı.", code="ITEM_NOT_FOUND")

    today_start, today_end = day_bounds_utc(local_today())
    completed_today = bool(
        item.completed_date is not None and today_start <= item.completed_date < today_end
    )

    return ItemReport(
        id=item.id,
        model_name=item.model_name,
        quantity=item.quantity,
        second_quality_count=item.second_quality_count,
        defect_rate=round(item.second_quality_count / item.quantity * 100, 2)
        if item.quantity
        else 0.0,
        status=item.status,
        created_date=item.created_date,
        completed_date=item.completed_date,
        created_by_name=item.created_by.username if item.created_by else "—",
        updated_by_name=item.updated_by.username if item.updated_by else None,
        is_completed_today=completed_today,
    )


def summary(db: Session) -> SummaryStats:
    """Rapor özeti — gerçek verilerden anlık hesaplanır (sabit değer yok)."""
    totals = db.execute(
        select(
            func.coalesce(func.sum(ProductionItem.quantity), 0),
            func.coalesce(func.sum(ProductionItem.second_quality_count), 0),
        )
    ).one()
    total_production = int(totals[0])
    total_second_quality = int(totals[1])

    today_start, today_end = day_bounds_utc(local_today())
    today_row = db.execute(
        select(
            func.coalesce(func.sum(ProductionItem.quantity), 0),
            func.coalesce(func.sum(ProductionItem.second_quality_count), 0),
        ).where(
            (ProductionItem.completed_date >= today_start)
            & (ProductionItem.completed_date < today_end)
            & (ProductionItem.status == STATUS_COMPLETED)
        )
    ).one()

    pending_count = int(
        db.execute(
            select(func.count()).select_from(ProductionItem).where(
                ProductionItem.status == STATUS_PENDING
            )
        ).scalar_one()
    )
    completed_count = int(
        db.execute(
            select(func.count()).select_from(ProductionItem).where(
                ProductionItem.status == STATUS_COMPLETED
            )
        ).scalar_one()
    )
    pending_quantity = int(
        db.execute(
            select(func.coalesce(func.sum(ProductionItem.quantity), 0)).where(
                ProductionItem.status == STATUS_PENDING
            )
        ).scalar_one()
    )

    return SummaryStats(
        total_production=total_production,
        total_second_quality=total_second_quality,
        defect_rate=round(total_second_quality / total_production * 100, 2)
        if total_production
        else 0.0,
        today_production=int(today_row[0]),
        today_second_quality=int(today_row[1]),
        pending_count=pending_count,
        completed_count=completed_count,
        pending_quantity=pending_quantity,
    )


def last_seven_days(db: Session) -> ScatterResponse:
    """Her üretim kaydı ayrı bir nokta: X = defo oranı %, Y = üretim adedi."""
    from app.core.timezone import days_ago_bounds_utc

    start, end = days_ago_bounds_utc(7)
    items = list(
        db.execute(
            select(ProductionItem)
            .where(
                (ProductionItem.created_date >= start)
                & (ProductionItem.created_date < end)
            )
            .order_by(ProductionItem.created_date.asc())
        ).scalars().all()
    )

    points: list[ScatterPoint] = []
    day_set: set[date] = set()
    for item in items:
        local_created = to_local(item.created_date)
        day_value = local_created.date() if local_created else local_today()
        day_set.add(day_value)
        points.append(
            ScatterPoint(
                id=item.id,
                model_name=item.model_name,
                quantity=item.quantity,
                second_quality_count=item.second_quality_count,
                defect_rate=round(item.second_quality_count / item.quantity * 100, 2)
                if item.quantity
                else 0.0,
                day=day_value,
                status=item.status,
            )
        )

    today = local_today()
    days = [today.fromordinal(today.toordinal() - offset) for offset in range(6, -1, -1)]
    return ScatterResponse(points=points, days=days)
