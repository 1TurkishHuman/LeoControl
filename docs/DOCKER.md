# Docker ile Çalıştırma — Ayrıntılı Kılavuz

Bu dosya, uygulamayı Docker ile çalıştırmak, taşımak ve yedeklemek için tam talimattır.
Docker kurulamıyorsa [SETUP.md](SETUP.md) → manuel kurulum.

---

## Neden Docker?

| | Docker | Manuel |
|---|---|---|
| Python 3.14 kurulumu | Gerekmez (imajın içinde) | Gerekir |
| PostgreSQL kurulumu | Gerekmez (container) | Gerekir + rol/DB oluşturma |
| Node.js | Gerekmez (`dist` hazır) | Gerekmez (`dist` hazır) |
| Sürüm uyumsuzluğu | Yok | Mümkün |
| Başka PC'ye taşıma | Klasör + `up -d` | Her PC'de tekrar kurulum |

**Şartlar:** BIOS'ta sanallaştırma (VT-x/AMD-V) açık + Docker Desktop kurulabilir olmalı.

Kontrol:
```powershell
systeminfo | Select-String "Virtualization"
docker info --format '{{.ServerVersion}}'
```

---

## Dosyalar

| Dosya | Görev |
|---|---|
| `Dockerfile` | Python 3.14 imajı, bağımlılıklar, `dist` kopyası |
| `docker-compose.yml` | `app` + `db` (PostgreSQL 18) servisleri, healthcheck, restart |
| `.env.docker.example` | Ortam değişkeni şablonu → `.env` olarak kopyalanır |
| `.dockerignore` | `node_modules`, `.venv`, `src`, **tüm `.env` dosyaları** hariç tutma |
| `scripts/docker-backup.ps1` | `pg_dump` ile yedek |
| `scripts/docker-restore.ps1` | Dump'tan geri yükleme |

---

## 1. İlk kurulum

```powershell
cd LeoControlWeb

# Ortam dosyası
Copy-Item .env.docker.example .env
notepad .env
```

`.env` içinde **mutlaka** doldur:

```ini
POSTGRES_PASSWORD=guclu-bir-sifre
SECRET_KEY=<rastgele-48-karakter>
```

`SECRET_KEY` üretmek için:
```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Başlat:
```powershell
docker compose up -d
```

İlk açılışta migration otomatik çalışır (~20 sn), ardından:
```
http://localhost:8000
```

**İlk Yönetici Kurulumu** ekranı gelir; kullanıcı adı ve şifre belirleyin.

---

## 2. Günlük kullanım

| Komut | İş |
|---|---|
| `docker compose up -d` | Başlat (arka planda) |
| `docker compose down` | Durdur — **veri korunur** |
| `docker compose restart app` | Uygulamayı yeniden başlat |
| `docker compose ps` | Durum |
| `docker compose logs -f app` | Canlı log (Ctrl+C ile çık) |
| `docker compose logs --tail 50 app` | Son 50 satır |

Bilgisayar açıldığında Docker Desktop açılırsa container'lar `restart: unless-stopped`
sayesinde kendiliğinden başlar.

---

## 3. Yerel ağa açma

Windows güvenlik duvarında 8000 portu açılmalı — **yönetici PowerShell**:

```powershell
.\scripts\open-firewall.ps1
```

Script kullanılacak adresi yazar, ör. `http://192.168.1.66:8000`

Doğrulama: başka bir bilgisayardan bu adresi açın.

---

## 4. Yedekleme

```powershell
.\scripts\docker-backup.ps1
```
→ `backups\leocontrol_YYYY-MM-DD_HHmm.dump`

Otomatik günlük yedek (Görev Zamanlayıcı):
```powershell
.\scripts\install-backup-task.ps1
```
> Bu script manuel kurulum için `backup.ps1`'i çağırır. Docker kullanıyorsanız
> görevdeki komutu `docker-backup.ps1` olarak değiştirin veya Görev Zamanlayıcı'da
> yeni görev oluşturup `docker-backup.ps1` yolunu verin.

Alternatif (elle, tek satır):
```powershell
docker compose exec -T db pg_dump -U leocontrol -Fc leocontrol > backups\yedek.dump
```

---

## 5. Geri yükleme

```powershell
.\scripts\docker-restore.ps1 -Dump "backups\leocontrol_2026-11-28_0100.dump"
```
Onay istenir (`EVET`), uygulama kısa süre durdurulur, veri geri yüklenir.

---

## 6. Başka bilgisayara taşıma

**Eski makinede:**
```powershell
.\scripts\docker-backup.ps1
```

**Kopyalanacaklar:**
```
LeoControlWeb\            ← node_modules ve backend\.venv HARİÇ
├── backend\              (kaynak kod)
├── frontend\dist\        (hazır build — Node gerekmez)
├── Dockerfile
├── docker-compose.yml
├── .env.docker.example
├── .dockerignore
└── scripts\
```

**Yeni makinede:**
```powershell
Copy-Item .env.docker.example .env
notepad .env                              # POSTGRES_PASSWORD + SECRET_KEY
docker compose up -d --build              # imajı yeni makinede derler
.\scripts\docker-restore.ps1 -Dump "backups\leocontrol_....dump"
```

> İmajı taşımak istemezseniz: eski makinede `docker save leocontrolweb-app -o app.tar`,
> yeni makinede `docker load -i app.tar`. Genelde `--build` daha kolay.

---

## 7. Sorun giderme

| Belirti | Sebep / Çözüm |
|---|---|
| `port is already allocated` | 8000 başka programda. Yerel sunucuyu durdurun veya `docker-compose.yml` içinde `"8000:8000"` → `"8080:8000"` yapın |
| `dependency failed to start: db is unhealthy` | Volume eski sürümden kalma. `docker compose down -v` (⚠️ veri silinir) |
| `POSTGRES_PASSWORD tanimli degil` | `.env` yok veya eksik. `Copy-Item .env.docker.example .env` |
| `SECRET_KEY tanimli degil` | Aynı şekilde `.env` doldurulmalı |
| Uygulama açılıyor ama boş sayfa | `frontend/dist` yok. `cd frontend; npm run build` sonra `docker compose up -d --build` |
| 502 / bağlantı reddedildi | Container hazır değil. `docker compose logs app` |
| Veri kayboldu | `docker volume ls` → `leocontrol-pgdata` var mı? `down -v` **veriyi siler** |
| Yavaş | Docker Desktop → Settings → Resources → RAM 4 GB önerilir |

Sağlık kontrolü:
```powershell
curl http://localhost:8000/api/health
# {"status":"ok","database":"ok"}
```

---

## 7.1 Güvenlik — imaja girenler

İmajda **gerçek `.env` dosyası bulunmaz**. `.dockerignore` şunları hariç tutar:

```
.env
.env.*
backend/.env
backend/.env.*
```

Yalnızca `.env.example` şablonları girer (gizli değer içermez).
Doğrulama: `docker run --rm leocontrolweb-app sh -c "find /app -name '.env'"` → boş dönmeli.

Ek olarak `backend/tests` ve `backend/scripts` imaja girmez (üretimde gerekmez).

## 8. Teknik notlar

- **PostgreSQL 18 imajı** veri dizinini `/var/lib/postgresql` altında tutar
  (major sürüm alt klasörü). `docker-compose.yml` bu yüzden volume'u oraya bağlar.
  `/var/lib/postgresql/data` bağlanırsa container açılmaz.
- **Veritabanı dışarı açılmaz.** `db` servisinde `ports` yok; yalnızca `app` erişir.
  Yönetim aracıyla bağlanmak isterseniz `docker-compose.yml` içindeki yorumlu satırı açın.
- **Migration her açılışta** `alembic upgrade head` ile çalışır; idempotenttir.
- **Loglar** `./logs` klasörüne yazılır (volume ile dışarı bağlı).
- **Yedekler** `./backups` klasörüne yazılır.
- `ENVIRONMENT=production` iken `/api/docs` kapalıdır.
- API aynı origin'den servis edildiği için CORS gerekmez.
