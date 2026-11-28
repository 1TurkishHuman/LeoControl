# Kurulum — Veritabanı ve İlk Çalıştırma

## 1. Veritabanı rolü ve veritabanları (tek seferlik)

PostgreSQL 18 kurulu ve çalışıyor (`postgresql-x64-18`). `pg_hba.conf` **scram-sha-256** istediği için
veritabanını sizin oluşturmanız gerekiyor. PowerShell'de:

```powershell
& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -U postgres -h 127.0.0.1
```

PostgreSQL `postgres` kullanıcısının şifresini girin, ardından (şifreyi kendiniz belirleyin):

```sql
CREATE ROLE leocontrol LOGIN PASSWORD 'BURAYA_GUCLU_BIR_SIFRE';
CREATE DATABASE leocontrol        OWNER leocontrol ENCODING 'UTF8';
CREATE DATABASE leocontrol_test   OWNER leocontrol ENCODING 'UTF8';
CREATE DATABASE leocontrol_pytest OWNER leocontrol ENCODING 'UTF8';
\q
```

> **Üç veritabanı:**
> - `leocontrol` — ana (gerçek kullanım)
> - `leocontrol_test` — demo/deneme (8013 portundaki uygulama)
> - `leocontrol_pytest` — **yalnızca otomatik testler**; pytest her çalıştırmada
>   burayı temizler, diğer ikisine asla dokunmaz.
>
> Databanklar PostgreSQL 18'de bir kez oluşturulur; sonraki kurulumlarda gerekmez.

## 2. `.env` dosyası

`backend\.env.example` dosyasını `backend\.env` olarak kopyalayın ve doldurun:

```powershell
cd LeoControlWeb\backend
Copy-Item .env.example .env
```

Doldurulacak alanlar:

| Alan | Değer |
|---|---|
| `DATABASE_URL` | `postgresql+psycopg://leocontrol:SIFRENIZ@127.0.0.1:5432/leocontrol` |
| `TEST_DATABASE_URL` | `postgresql+psycopg://leocontrol:SIFRENIZ@127.0.0.1:5432/leocontrol_test` |
| `PYTEST_DATABASE_URL` | `postgresql+psycopg://leocontrol:SIFRENIZ@127.0.0.1:5432/leocontrol_pytest` |
| `SECRET_KEY` | `python -c "import secrets; print(secrets.token_urlsafe(48))"` çıktısı |
| `ENVIRONMENT` | `production` (uygulama sunucusu) / `development` (geliştirme) |
| `DEBUG` | `false` |
| `API_DOCS_ENABLED` | `false` (üretimde kapalı) |

## 3. Migration

```powershell
cd LeoControlWeb\backend
.\.venv\Scripts\python.exe -m alembic upgrade head
```

Bu komut 5 tabloyu ve sabit **misafir** hesabını oluşturur.

## 4. Testler

```powershell
cd LeoControlWeb\backend
.\.venv\Scripts\python.exe -m pytest tests -q
```

- Veritabanı yoksa entegrasyon testleri **atlanır** (unit testler yine çalışır).
- `TEST_DATABASE_URL` dolu ve erişilebilirse 44 testin tamamı çalışır.

## 5. Çalıştırma

```powershell
# Geliştirme: backend + frontend ayrı
cd LeoControlWeb\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Frontend (ayrı terminal)
cd LeoControlWeb\frontend
npm run dev
```

Üretim (yerel ağ):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

`start.ps1` yerel IP'yi yazar: `http://192.168.x.x:8000`

## 6. İlk yönetici

İlk açılışta tarayıcı **İlk Yönetici Kurulumu** ekranını gösterir; kullanıcı adı + şifre girilir.
Varsayılan şifre yoktur. Kurulum tamamlandıktan sonra bu ekran bir daha açılmaz.

## 7. Yedekleme

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\backup.ps1
```

`backups\leocontrol_YYYY-MM-DD_HHmm.dump` dosyası oluşur, 30 günden eski yedekler silinir.
Görev Zamanlayıcı ile günlük çalıştırılabilir.
