"""Saat dilimi yardımcıları.

Veritabanında tüm zamanlar UTC (timestamptz) saklanır.
"Gün" kavramı (günlük rapor, günlük üretim) fabrikanın yerel saat dilimine göre hesaplanır.
"""

from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from app.core.config import settings

LOCAL_TZ = ZoneInfo(settings.timezone)


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def to_local(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(LOCAL_TZ)


def local_today() -> date:
    return now_utc().astimezone(LOCAL_TZ).date()


def parse_local_date(raw: str | None) -> date:
    """'YYYY-MM-DD' → date. Boş/geçersizse bugün."""
    if not raw:
        return local_today()
    try:
        return date.fromisoformat(raw)
    except ValueError as exc:
        raise ValueError("Tarih biçimi YYYY-MM-DD olmalıdır.") from exc


def day_bounds_utc(day: date) -> tuple[datetime, datetime]:
    """Yerel günün [başlangıç, bitiş) sınırlarını UTC'ye çevirir."""
    start_local = datetime.combine(day, time.min, tzinfo=LOCAL_TZ)
    end_local = start_local + timedelta(days=1)
    return start_local.astimezone(timezone.utc), end_local.astimezone(timezone.utc)


def days_ago_bounds_utc(days: int) -> tuple[datetime, datetime]:
    """Bugün dahil son `days` günün başlangıcı ile yarının başlangıcı."""
    end_day = local_today() + timedelta(days=1)
    start_day = end_day - timedelta(days=days)
    return day_bounds_utc(start_day)[0], day_bounds_utc(end_day)[0]
