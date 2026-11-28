"""Geliştirme/test amaçlı örnek veri üretir.

ÜRETİMDE ÇALIŞTIRILMAZ: ENVIRONMENT=production ise script kendini durdurur.
Kullanım (backend klasöründe):
    python -m scripts.seed_demo_data --yes
"""

from __future__ import annotations

import argparse
import random
import sys
from datetime import timedelta

from sqlalchemy import select

from app.core.config import settings
from app.core.security import hash_password
from app.core.timezone import now_utc
from app.database.session import SessionLocal
from app.models import Note, ProductionItem, User

DEMO_MODELS = [
    "Klasik 3 Kapaklı",
    "Modern Gardırop",
    "Ofis Dolabı",
    "Mutfak Üst Modül",
    "Banyo Alt Dolap",
    "TV Ünitesi",
]


def main() -> int:
    parser = argparse.ArgumentParser(description="Örnek veri üret (sadece geliştirme)")
    parser.add_argument("--yes", action="store_true", help="Onay sormadan çalıştır")
    args = parser.parse_args()

    if settings.is_production:
        print("HATA: ENVIRONMENT=production. Örnek veri üretimi durduruldu.")
        return 1

    if not args.yes:
        print("Bu işlem veritabanına örnek kayıtlar ekler.")
        print("Devam etmek için --yes parametresini kullanın.")
        return 2

    random.seed(42)
    with SessionLocal() as db:
        admin = db.execute(
            select(User).where(User.role == "admin", User.is_active.is_(True))
        ).scalars().first()
        if admin is None:
            admin = User(
                username="demo",
                password_hash=hash_password("DemoSifre123"),
                role="admin",
                is_active=True,
            )
            db.add(admin)
            db.commit()
            db.refresh(admin)
            print("Demo yönetici oluşturuldu: demo / DemoSifre123")

        now = now_utc()
        created = 0
        for day_offset in range(8):
            for _ in range(random.randint(2, 4)):
                quantity = random.choice([50, 80, 100, 120, 150, 200])
                defect = random.randint(0, max(1, int(quantity * 0.18)))
                completed = day_offset > 0 or random.random() > 0.4
                created_date = now - timedelta(days=day_offset, hours=random.randint(1, 8))
                item = ProductionItem(
                    model_name=random.choice(DEMO_MODELS),
                    quantity=quantity,
                    second_quality_count=defect,
                    status="bitmis" if completed else "yapilacak",
                    created_date=created_date,
                    completed_date=created_date + timedelta(hours=4) if completed else None,
                    created_by_user_id=admin.id,
                )
                db.add(item)
                created += 1

        db.add(Note(note_text="Kesim bıçağı değişimi bekleniyor.", created_by_user_id=admin.id))
        db.add(Note(note_text="Cuma günü sevkiyat var.", created_by_user_id=admin.id))
        db.commit()

    print(f"{created} üretim kaydı ve 2 not eklendi. (Sadece geliştirme ortamı)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
