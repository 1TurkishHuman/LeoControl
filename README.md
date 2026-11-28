# LeoControl — Fabrika Üretim Takip ve Yönetim Sistemi

Yerel ağda (LAN) çalışan, internet gerektirmeyen üretim takip uygulaması.
Python/FastAPI + React + PostgreSQL.

> **Durum: Kullanıma hazır.** Aşama 1–5 tamamlandı. 44/44 backend testi geçiyor,
> tüm kullanıcı akışları gerçek tarayıcıda doğrulandı.

---

## Hızlı başlangıç (sunucu bilgisayarı)

```powershell
cd LeoControlWeb
.\scripts\start.ps1
```

Konsolda yazan adresi fabrikadaki bilgisayarlardan açın:
```
http://192.168.1.66:8013
```

> **Port notu:** Bu bilgisayarda 8000 portu başka bir proje tarafından kullanılıyor.
> Leo Control `backend\.env` içindeki `PORT=8013` ayarını kullanır. Farklı port için:
> `.\scripts\start.ps1 -Port 8014`

İlk açılışta **İlk Yönetici Kurulumu** ekranı gelir; kullanıcı adı ve şifre belirleyin.
Varsayılan şifre yoktur.

---

## Ne yapar?

| Özellik | Açıklama |
|---|---|
| Üretim takibi | Yapılacaklar / Bitmişler tabloları, tek tıkla tamamlama |
| Yetkilendirme | Yönetici (tam yetki) ve Misafir (sadece görüntüleme) |
| Günlük rapor | Seçilen günde tamamlanan / oluşturulan kayıtlar, öğe raporu |
| İstatistik | Toplam üretim, defo oranı, günlük üretim, son 7 gün dağılımı |
| Notlar | Ortak not panosu, tamamlandı işaretleme |
| WhatsApp | Seçilen kayıt için mesaj üretir, **düzenlemenize izin verir**, panoya kopyalar, WhatsApp Web açar |
| Geçmiş | Her değişikliğin kim tarafından ne zaman yapıldığı |

---

## Günlük kullanım

### Giriş
1. Tarayıcıda `http://<sunucu-ip>:8000` açın.
2. Ekranda kullanıcı listesi görünür.
   - **Yönetici kartına** tıklayıp şifrenizi girin.
   - **Misafir** kartına tıklarsanız şifresiz, salt görüntüleme moduna girersiniz.

### Üretim kaydı ekleme (yönetici)
1. Sağ üstteki **`+ Ekle`**.
2. Model adı, üretim adedi, 2. kalite adedi girin.
3. **Ekle** — kayıt "Yapılacaklar" listesine düşer.

Kurallar: model adı boş olamaz, adet pozitif tam sayı olmalı,
2. kalite adedi toplam adedi geçemez.

### Tamamlama
Yapılacaklar tablosundaki **checkbox**'ı işaretleyin. Kayıt anında
"Bitmişler" tablosuna geçer, tamamlanma tarihi kaydedilir. Sayfa yenilenmez.

### Düzenleme / silme
Satır sonundaki **kalem** (düzenle) veya **çöp kutusu** (sil) simgesi.
Silmede onay istenir. Kaydı oluşturan kişi (Author) hiçbir zaman değişmez.

### Arama ve tarih filtresi
Üst ortadaki arama kutusu model adına göre, yanındaki takvim ikonu tarihe göre filtreler.

### Günlük rapor
Üst bardaki **Raporlar** düğmesi. İki sekme: **Tamamlananlar** / **Oluşturulanlar**.
`Bugün` / `Dün` kısayolları veya takvimden tarih seçin. Tablodan bir satıra tıklayınca
sağda o kaydın detay raporu açılır (defo oranı dahil).

### WhatsApp mesajı
Sağ alttaki **WhatsApp Gönder**. Soldan bir kayıt seçin; sağdaki alanda mesaj
otomatik oluşur ve **serbestçe düzenleyebilirsiniz**.

- Düzenlediğiniz mesaj ekranda kalır; başka bir kayıt seçseniz bile **silinmez**.
- Otomatik metne dönmek için **Şablondan yenile**'ye basın.
- **Kopyala ve WhatsApp'ı Aç**: düzenlenmiş son metni panoya kopyalar ve WhatsApp Web'i açar.
- Boş mesaj gönderilemez; uyarı gösterilir.
- Gönderimi siz onaylarsınız (otomatik gönderim yoktur).

### Yönetici ekleme / silme
Üst bardaki **Yöneticiler** düğmesi. İki adım:
1. **Mevcut bir yöneticinin** kullanıcı adı ve şifresi girilir (5 dakikalık onay penceresi açılır).
2. Yeni yönetici eklenir veya mevcut biri silinir.

Kurallar:
- Yöneticiyi yalnızca başka bir yönetici ekleyebilir/silebilir.
- **Her zaman en az bir yönetici kalır**; son yönetici silinemez.
- Kişi kendi hesabını silemez.
- Silinen yönetici fiziksel olarak silinmez, devre dışı bırakılır (geçmiş bozulmasın diye).

---

## Misafir modu

Misafir şifresiz girer ve **hiçbir şeyi değiştiremez**:
ekleme, düzenleme, silme, checkbox, not işlemleri ve WhatsApp gönderimi
arayüzde görünmez; backend de bu istekleri reddeder.

Misafir ekranı **yeşil tema** ile ayrılır ve üst barda **"Salt görüntüleme"** rozeti bulunur.

---

## Kurulum (yeni bilgisayar)

Talimatlar: **[docs/SETUP.md](docs/SETUP.md)**

İki yol var:

### A) Docker ile (önerilen — sürüm derdi yok)

```powershell
# 1) Docker Desktop acik olmali
# 2) Proje klasorunde .env olustur
Copy-Item .env.docker.example .env
#    .env icinde POSTGRES_PASSWORD ve SECRET_KEY doldur

# 3) Baslat
docker compose up -d
```

Tarayıcı: `http://localhost:8000` (8000 doluysa `.env` içinde `APP_PORT=8080` yapın)

- Python/PostgreSQL kurulumu **gerekmez**, hepsi imajın içinde.
- Veriler `leocontrol-pgdata` adlı Docker volume'unda kalır.
- Hedef makinede Node.js gerekmez (`frontend/dist` hazır).

| Komut | İş |
|---|---|
| `docker compose up -d` | Başlat |
| `docker compose logs -f app` | Canlı log |
| `docker compose down` | Durdur (veri korunur) |
| `.\scripts\docker-backup.ps1` | Yedek al |
| `.\scripts\docker-restore.ps1 -Dump "backups\x.dump"` | Geri yükle |

### B) Docker olmadan (manuel)

```powershell
# 1) PostgreSQL rolü ve veritabanı (tek seferlik) — docs/SETUP.md §1
# 2) backend\.env doldur (DATABASE_URL, SECRET_KEY)
# 3) Kurulum
.\scripts\setup.ps1
# 4) Başlat
.\scripts\start.ps1
```

Docker kurulamıyorsa (IT politikası / sanallaştırma kapalı) bu yolu kullanın.

### Mevcut veriyi taşıma

Eski bilgisayarda yedek al, yeni bilgisayarda geri yükle:

```powershell
# ESKI makine
.\scripts\backup.ps1                                  # veya Docker'da: .\scripts\docker-backup.ps1
# dump dosyasini yeni makineye kopyala, sonra:
# YENI makine (manuel)
& 'C:\Program Files\PostgreSQL\18\bin\pg_restore.exe' -h 127.0.0.1 -U leocontrol -d leocontrol --clean --if-exists "backups\leocontrol_....dump"
# YENI makine (Docker)
.\scripts\docker-restore.ps1 -Dump "backups\leocontrol_....dump"
```

---

## Yerel ağa açma

**ÖNEMLİ:** Varsayılan Windows ayarlarında diğer bilgisayarlar bağlanamaz.
Bir kez, **yönetici PowerShell**'de:

```powershell
cd LeoControlWeb
.\scripts\open-firewall.ps1
```

Script:
- 8000 portuna **yalnızca yerel alt ağdan** (`LocalSubnet`) erişim açar,
- ağ profili `Public` olsa bile çalışır,
- fabrikadaki bilgisayarların kullanacağı adresi ekrana yazar,
- internete açmaz.

Kaldırmak için: `.\scripts\open-firewall.ps1 -Remove`

> Fabrika ağı "Public" olarak işaretliyse (çoğu zaman öyle görünür), daha güvenli
> olması için "Private" yapmanız önerilir. Script bunun komutunu da gösterir.

**Sabit IP önerilir:** Sunucu bilgisayarın IP'si değişirse adres de değişir.
Ağ ayarlarından "statik IP" veya modemde "DHCP rezervasyonu" yapın.

---

## Yedekleme

```powershell
# Elle yedek
.\scripts\backup.ps1
```
`backups\leocontrol_YYYY-MM-DD_HHmm.dump` oluşur, 30 günden eski yedekler silinir.

**Otomatik günlük yedek** (yönetici PowerShell):
```powershell
.\scripts\install-backup-task.ps1
```
Her gün 18:00'de çalışır; bilgisayar kapalıysa sonraki açılışta telafi eder.

**Geri yükleme** (dikkat: mevcut veri silinir):
```powershell
& 'C:\Program Files\PostgreSQL\18\bin\pg_restore.exe' `
  -h 127.0.0.1 -U leocontrol -d leocontrol --clean --if-exists `
  "backups\leocontrol_2026-11-27_2123.dump"
```

---

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| "Sunucuya ulaşılamadı" | `start.ps1` çalışıyor mu? Konsol penceresi açık olmalı. |
| Diğer bilgisayarlar bağlanamıyor | **`open-firewall.ps1` yönetici olarak çalıştırıldı mı?** Aynı ağda mısınız? IP doğru mu? |
| Giriş yapılamıyor | Kullanıcı adı/şifre hatalı olabilir. 5 hatalı denemeden sonra 1 dakika bekleyin. |
| Tüm yöneticiler silindi sanılıyor | Silme pasifleştirmedir. Son admin korunur; başka bir yöneticiden ekleme yapın. |
| WhatsApp açılmıyor | Tarayıcı açılır pencereyi engelliyor olabilir. Mesaj panoya kopyalanmıştır, elle yapıştırın. |
| Panoya kopyalanmıyor | LAN'da (`http://192.168.x.x`) tarayıcı pano API'sini kısıtlar. Uygulama otomatik olarak "metni elle kopyala" alanını gösterir. |
| Veriler kayboldu | `backups\` klasöründeki en son dump'ı geri yükleyin. |
| **Panel ekrana sığmıyor / kartlar kesik** | Tarayıcı yakınlaştırmasını `Ctrl+0` ile sıfırlayın. Panel 1024 px ve üzerinde iki kolon; altında tek kolon + sayfa kaydırma. |

Loglar: `logs\app.log`

---

## Test

```powershell
# Backend (44 test)
cd backend
.\.venv\Scripts\python.exe -m pytest tests -q

# Frontend (12 test)
cd ..\frontend
npm test

# Tip kontrolü + production build
npx tsc --noEmit
npm run build
```

Beklenen: backend `44 passed`, frontend `12 passed`.

**Veritabanı güvenliği:** Üç ayrı veritabanı vardır:

| Veritabanı | Kullanan |
|---|---|
| `leocontrol` | Ana uygulama (gerçek kullanım) |
| `leocontrol_test` | Demo sunucusu (8013) |
| `leocontrol_pytest` | Yalnızca otomatik testler |

`pytest` **yalnızca** `leocontrol_pytest` üzerinde çalışır. `conftest.py` içindeki
güvenlik kilidi sayesinde başka bir veritabanına yönlendirilirse testler hata verip
durur — ana veya demo verisini asla silmez.

`leocontrol_pytest` yoksa entegrasyon testleri atlanır (8 birim testi çalışır).
Oluşturmak için (bir kez): `.\scripts\create-pytest-db.ps1`

---

## Proje yapısı

```
LeoControlWeb/
├── backend/            FastAPI (app/, migrations/, tests/, scripts/)
├── frontend/           React + TypeScript + Vite
├── backups/            pg_dump çıktıları
├── docs/               mimari, veritabanı, API, tasarım, kurulum, devir teslim
├── logs/               uygulama logları
└── scripts/            setup, start, backup, firewall, backup-task
```

## Dokümanlar

| Dosya | İçerik |
|---|---|
| [docs/SETUP.md](docs/SETUP.md) | Sıfırdan kurulum (manuel) |
| [docs/DOCKER.md](docs/DOCKER.md) | Docker ile kurulum, taşıma, yedek |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Mimari, kimlik doğrulama, eşzamanlılık |
| [docs/DATABASE.md](docs/DATABASE.md) | Tablolar, kısıtlar, hesaplama kuralları |
| [docs/API.md](docs/API.md) | REST uçları |
| [docs/UI_THEME.md](docs/UI_THEME.md) | Tasarım tokenları, bileşenler |
| [docs/DESIGN_REFERENCE.md](docs/DESIGN_REFERENCE.md) | Ekran şablonu analizi |
| [docs/HANDOFF.md](docs/HANDOFF.md) | Geliştirme devir teslimi |
| [docs/dosya-duzeni.md](docs/dosya-duzeni.md) | Dosya düzeni, ortamlar, hesaplar |
| [docs/kurulum-kilavuzu.html](docs/kurulum-kilavuzu.html) | HTML kurulum kılavuzu (yazdırılabilir) |

## Teknoloji

**Backend:** Python 3.14 · FastAPI · SQLAlchemy 2 · Alembic · Pydantic 2 · psycopg 3 · Argon2id · PyJWT
**Frontend:** React 18 · TypeScript · Vite 6 · Tailwind CSS 4 · Recharts 3 · TanStack Query
**Veritabanı:** PostgreSQL 18

## Güvenlik notları

- Parolalar Argon2id ile hash'lenir, düz metin saklanmaz.
- Oturum HttpOnly cookie içinde imzalı JWT (8 saat).
- Yazma uçlarında Origin/Referer kontrolü (CSRF).
- Misafir rolü backend'de zorunlu kılınır, sadece arayüzde gizlenmez.
- Tüm sorgular ORM/parametreli; SQL injection riski yok.
- `.env` gizli bilgi içerir, git'e girmez.
- **HTTPS yoktur** (LAN içi kullanım için bilinçli tercih) — ağ izole olmalı, internete açılmamalı.
- Üretimde `/api/docs` kapalıdır.
