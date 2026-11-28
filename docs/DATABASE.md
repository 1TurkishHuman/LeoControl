# Veritabanı Tasarımı (Aşama 1 taslağı)

PostgreSQL 18 · UTF-8 · Tüm tarihler `timestamptz` (UTC saklanır, uygulama Europe/Istanbul ile gösterir).

## Genel kurallar
- Birincil anahtarlar: `BIGSERIAL` (basit, sıralı).
- Kullanıcı adları `citext` yerine `varchar` + `lower(username)` üzerinde UNIQUE index (eklenti gerektirmez).
- Silme davranışı: kullanıcı kayıtları **fiziksel silinmez** (`is_active=false`). Üretim/not kayıtları admin tarafından silinebilir; geçmiş kayıtları (`production_history`) korunur → FK `ON DELETE SET NULL` yerine üretim silindiğinde history `production_item_id` **NULL** olur, JSON verisi kalır.
- Her tabloda `created_date` varsayılan `now()`.

## 1. users
| Alan | Tip | Kısıt |
|---|---|---|
| id | bigserial | PK |
| username | varchar(64) | NOT NULL, `lower()` üzerinde UNIQUE |
| password_hash | varchar(255) | **NULL olabilir**; CHECK: `role='admin'` ise NOT NULL, `role='guest'` ise NULL olmalı (şifresiz misafir) |
| role | varchar(16) | NOT NULL, CHECK IN ('admin','guest') |
| created_date | timestamptz | NOT NULL default now() |
| is_active | boolean | NOT NULL default true |

Sabit misafir kaydı ilk migration'da eklenir: `('misafir','guest',NULL,true)`. Uygulama içinden silinemez/oluşturulamaz. Yönetici hesapları için `password_hash` zorunludur.

Not: `role` için native ENUM yerine CHECK'li varchar — Alembic ile yeni rol eklemek kolay.

## 2. production_items
| Alan | Tip | Kısıt |
|---|---|---|
| id | bigserial | PK |
| model_name | varchar(120) | NOT NULL, boş olamaz (`btrim <> ''`) |
| quantity | integer | NOT NULL, CHECK > 0 |
| second_quality_count | integer | NOT NULL default 0, CHECK >= 0 ve <= quantity |
| status | varchar(16) | NOT NULL default 'yapilacak', CHECK IN ('yapilacak','bitmis') |
| created_date | timestamptz | NOT NULL default now() |
| completed_date | timestamptz | NULL; `status='bitmis'` ise NOT NULL (uygulama + CHECK ile) |
| created_by_user_id | bigint | NOT NULL, FK users(id) `ON DELETE RESTRICT`, **değiştirilemez** |
| updated_by_user_id | bigint | NULL, FK users(id) `ON DELETE RESTRICT` |
| updated_date | timestamptz | NULL |

İndeksler: `(status, created_date DESC)`, `(completed_date)`, `(lower(model_name))` arama için GIN yerine basit btree yeterli.

## 3. notes
| Alan | Tip | Kısıt |
|---|---|---|
| id | bigserial | PK |
| note_text | varchar(1000) | NOT NULL, boş olamaz |
| is_completed | boolean | NOT NULL default false |
| created_date | timestamptz | NOT NULL default now() |
| created_by_user_id | bigint | NOT NULL, FK users(id) RESTRICT |
| updated_by_user_id | bigint | NULL, FK users(id) RESTRICT |
| updated_date | timestamptz | NULL |

İndeks: `(is_completed, created_date DESC)`.

> "Notu düzenleme" gereksinimi 9. bölümde yalnızca "tamamlandı işaretleme" olarak geçiyor; metin düzenleme de desteklenecek (`PATCH /notes/{id}`), `updated_*` alanları bu yüzden var.

## 4. admin_approvals
Yönetici ekleme/silme eylemlerinin onay ve denetim kaydı.

| Alan | Tip | Kısıt |
|---|---|---|
| id | bigserial | PK |
| action | varchar(16) | NOT NULL, CHECK IN ('ekleme','silme') |
| requested_username | varchar(64) | NOT NULL (eklenen/silinen hesabın adı) |
| target_user_id | bigint | NULL, FK users(id) `ON DELETE SET NULL` (silinen/pasifleştirilen kullanıcı) |
| approved_by_user_id | bigint | NOT NULL, FK users(id) `ON DELETE RESTRICT` |
| created_date | timestamptz | NOT NULL default now() |
| status | varchar(16) | NOT NULL, CHECK IN ('onaylandi','reddedildi','basarisiz') |

Akış "önce onay, sonra işlem" olduğu için bekleyen şifre saklanmaz (`pending_password_hash` **kaldırıldı**). Onaylayan yönetici kimliği 5 dk'lık `admin_approval` cookie'si ile doğrulanır; başarısız kimlik denemeleri de `status='reddedildi'` olarak yazılır (kaba kuvvet izleme).

İndeks: `(created_date DESC)`, `(action, status)`.

## 4.1. Yönetici bütünlüğü kuralları
- Silme = `users.is_active = false` (fiziksel silme yok). Böylece `production_items.created_by_user_id` ve `production_history` bozulmaz, `Author` adı geçmişte görünmeye devam eder.
- Aynı anda en az 1 aktif admin: işlem `pg_advisory_xact_lock(<sabit anahtar>)` + `SELECT count(*) FROM users WHERE role='admin' AND is_active` ile kontrol edilir.
- Pasif kullanıcı giriş yapamaz (login'de `is_active` kontrolü ve mevcut cookie'lerin reddi).
- Kullanıcı adı benzersizliği pasif hesapları da kapsar (aynı adla yeniden hesap açılamaz; gerekirse admin hesabı yeniden aktive eder — bu Aşama 3 kapsamı dışında bırakıldı).

## 5. production_history
| Alan | Tip | Kısıt |
|---|---|---|
| id | bigserial | PK |
| production_item_id | bigint | NULL, FK production_items(id) `ON DELETE SET NULL` |
| changed_by_user_id | bigint | NOT NULL, FK users(id) RESTRICT |
| change_type | varchar(24) | NOT NULL: 'olusturuldu','guncellendi','tamamlandi','yeniden_acildi','silindi' |
| previous_data | jsonb | NULL |
| new_data | jsonb | NULL |
| changed_date | timestamptz | NOT NULL default now() |

Ek olarak `model_name_snapshot varchar(120)` — kayıt silindikten sonra geçmişte model adı görünsün diye. (Gereksiz tekrar değil; silme sonrası okunabilirlik için bilinçli denormalizasyon.)

İndeks: `(production_item_id, changed_date DESC)`, `(changed_date DESC)`.

## 6. activity_log
Denetim kaydı — kim, ne zaman, ne yaptı. Panelde "Hareketler" kartında gösterilir.

| Alan | Tip | Kısıt |
|---|---|---|
| id | bigserial | PK |
| user_id | bigint | NULL, FK users(id) `ON DELETE SET NULL` |
| username_snapshot | varchar(64) | NOT NULL — kullanıcı silinse bile isim korunur |
| action | varchar(16) | NOT NULL, CHECK IN ('giris','cikis','ekleme','guncelleme','silme','tamlama','geri_alma') |
| entity | varchar(16) | NOT NULL, CHECK IN ('oturum','uretim','not','yonetici') |
| entity_id | bigint | NULL — ilgili kayıt |
| detail | varchar(200) | NULL — kısa açıklama (model adı + adet, not metni) |
| created_date | timestamptz | NOT NULL default now() |

İndeksler: `(created_date DESC)`, `(user_id, created_date DESC)`.

**Kurallar:**
- Kayıtlar silinmez; silinen kullanıcıların adı `username_snapshot` ile korunur.
- Aynı kullanıcı 3 saniye içinde tekrar giriş yaparsa (F5) tekrar kayıt yazılmaz.
- Log yazımı başarısız olsa bile ana işlem geri alınmaz (izole).

## İlişki özeti
```
users 1 ──< production_items (created_by)
users 1 ──< production_items (updated_by)
users 1 ──< notes (created_by / updated_by)
users 1 ──< admin_approvals (approved_by)
production_items 1 ──< production_history
users 1 ──< production_history (changed_by)
users 1 ──< activity_log (user_id, nullable)
```

## Hesaplamalar (backend'de, servis katmanında)
- Günlük üretim: `SUM(quantity)` — `completed_date` (varsa) yoksa `created_date` gününe göre, Europe/Istanbul sınırlarıyla.
- Defo oranı: `SUM(second_quality_count) / NULLIF(SUM(quantity),0) * 100`.
- Son 7 gün scatter: her `production_items` satırı tek nokta → `{id, model_name, x: second_quality/quantity*100, y: quantity, date}`. Kayıt `created_date` son 7 gün içinde olanlar (statü fark etmez), sıfır adetli kayıt oluşamaz (CHECK).
- Günlük rapor: `completed_date` seçilen gün aralığında olanlar.

## Migration stratejisi
- `alembic init` → `migrations/env.py` `app.core.config.settings` ve `app.database.base.Base.metadata` kullanır.
- İlk migration: 5 tablo + indeksler + CHECK kısıtları.
- Seed: **yalnızca dev** için `scripts/seed_demo_data.py`; üretimde çalıştırılmaz, README'de açıkça işaretlenir.

## Onay gerektiren kararlar
1. Yönetici silme **pasifleştirme** olarak yapılacak (geçmiş bozulmasın) — uygun mu?
2. Üretim kaydı **silindiğinde** history kaydı korunsun mu (önerilen), yoksa birlikte silinsin mi?
3. "Günlük üretim" özeti ve grafiği **tamamlanma tarihine** göre (onaylandı). Günlük rapor ekranında iki sekme: "Oluşturulanlar" ve "Tamamlananlar" — ikisi de aynı ekranda.
