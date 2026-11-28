# LeoControl
### Fabrika Üretim Takip Sistemi

LeoControl, fabrika üretim süreçlerinin takip edilmesi, üretim kayıtlarının yönetilmesi ve raporlanması için geliştirilmiş web tabanlı bir uygulamadır.

Uygulama yerel ağ (LAN) üzerinde çalışacak şekilde tasarlanmıştır. İnternet bağlantısı olmadan da şirket ağı içerisinde kullanılabilir.

## İçindekiler

- [Özellikler](#özellikler)
- [Teknik Altyapı](#teknik-altyapı)
- [Sistem Mimarisi](#sistem-mimarisi)
- [Kurulum](#kurulum)
  - [Yöntem 1: Docker ile Kurulum (Önerilen)](#yöntem-1-docker-ile-kurulum-önerilen)
  - [Yöntem 2: Manuel Kurulum](#yöntem-2-manuel-kurulum)
- [Günlük Kullanım](#günlük-kullanım)
- [Veritabanları](#veritabanları)
- [Yerel Ağdan Erişim](#yerel-ağdan-erişim)
- [Uygulamayı Durdurma ve Başlatma](#uygulamayı-durdurma-ve-başlatma)
- [Yedekleme](#yedekleme)
- [Testler](#testler)
- [Güvenlik Notları](#güvenlik-notları)
- [Sorun Giderme](#sorun-giderme)
- [Dokümantasyon](#dokümantasyon)

## Özellikler

- Yönetici ve misafir kullanıcı rolleri
- Üretim kayıtları oluşturma, düzenleme ve takip etme
- Üretim ve ikinci kalite ürün sayılarının takibi
- Günlük üretim raporları
- Üretim istatistikleri ve grafikler
- Kullanıcı hareketlerinin kaydedilmesi
- WhatsApp üzerinden rapor paylaşımına yardımcı araç (mesaj düzenlenebilir)
- PostgreSQL veritabanı
- Yerel ağ üzerinden birden fazla bilgisayardan erişim

## Teknik Altyapı

| Katman | Teknoloji |
|---|---|
| Backend | Python 3.14, FastAPI |
| Frontend | React, TypeScript |
| Stil | Tailwind CSS |
| Veritabanı | PostgreSQL 18 |
| ORM | SQLAlchemy |
| Migration | Alembic |
| Grafikler | Recharts |
| Dağıtım | Docker, Docker Compose |

## Sistem Mimarisi

LeoControl bir sunucu bilgisayar üzerinde çalışır. Aynı yerel ağa bağlı diğer bilgisayarlar web tarayıcısı üzerinden sunucuya erişir.

- **Sunucu bilgisayar:** Uygulama ve PostgreSQL veritabanını çalıştırır.
- **İstemci bilgisayarlar:** Yalnızca web tarayıcısı kullanır (kurulum gerekmez).
- **Ağ:** Bilgisayarların aynı yerel ağa bağlı olması gerekir.

## Kurulum

İki farklı kurulum yöntemi bulunmaktadır. Docker kurulumu önerilen yöntemdir. Manuel kurulum, Docker kullanılamayan durumlarda tercih edilebilir.

---

## Yöntem 1: Docker ile Kurulum (Önerilen)

Bu yöntemde Python, Node.js veya PostgreSQL'i ayrıca kurmanız gerekmez.

### 1. Gereksinimler

- Windows 10/11
- **WSL2** ve BIOS'ta **sanallaştırma (VT-x / AMD-V) açık**
- Docker Desktop
- Git (veya GitHub üzerinden ZIP indirme)
- İnternet bağlantısı (yalnızca ilk kurulum ve imaj indirme için)

> **Docker Desktop lisansı:** 250+ çalışanı veya 10M$+ yıllık cirosu olan şirketlerde
> ücretli abonelik gerekir. Kurumsal kullanımda IT/yonetimden teyit alınması önerilir.
>
> **Sanallaştırma kapalıysa** Docker çalışmaz. Kontrol:
> ```powershell
> systeminfo | Select-String "Virtualization"
> ```
> `Virtualization Enabled In Firmware: Yes` görmelisiniz. `No` ise BIOS'tan açılmalı
> veya [Yöntem 2](#yöntem-2-manuel-kurulum) kullanılmalıdır.

### 2. Docker Desktop kurulumu

Docker Desktop'ı resmi web sitesinden indirip kurun:

https://www.docker.com/products/docker-desktop/

Kurulumda "Use WSL 2 instead of Hyper-V" seçeneğini işaretli bırakın.
Kurulum sonrası bilgisayarı yeniden başlatın ve Docker Desktop'ı açın.

Kontrol:
```powershell
docker info --format '{{.ServerVersion}}'
```
Sürüm numarası dönüyorsa Docker hazırdır.

### 3. Projeyi indirme

```powershell
git clone REPOSITORY_URL
cd LeoControlWeb
```

`REPOSITORY_URL` yerine şirketin GitHub depo adresini yazın.
Git kullanmıyorsanız GitHub üzerinden ZIP indirip klasöre çıkarabilirsiniz.

### 4. Ortam değişkenlerini ayarlama

Proje ana klasöründeyken:

```powershell
Copy-Item .env.docker.example .env
notepad .env
```

**Zorunlu değerler** (boş bırakılırsa `docker compose` hata verir):

| Değişken | Açıklama |
|---|---|
| `POSTGRES_PASSWORD` | Veritabanı için güçlü bir parola |
| `SECRET_KEY` | Rastgele ve güçlü bir gizli anahtar |

**İsteğe bağlı değerler:**

| Değişken | Varsayılan | Açıklama |
|---|---|---|
| `APP_PORT` | `8000` | Tarayıcıdan erişilecek port |
| `POSTGRES_USER` | `leocontrol` | Veritabanı kullanıcısı |
| `POSTGRES_DB` | `leocontrol` | Veritabanı adı |

`SECRET_KEY` üretmek için:
```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

> **Port çakışması:** 8000 portu başka bir program tarafından kullanılıyorsa
> `.env` içinde `APP_PORT=8080` yapın. Bu durumda
> [Yerel Ağdan Erişim](#yerel-ağdan-erişim) bölümündeki güvenlik duvarı notuna bakın.

Bu değerleri başka kişilerle veya herkese açık ortamlarda paylaşmayın.

### 5. Uygulamayı başlatma

```powershell
docker compose up -d --build
```

İlk kurulumda Docker gerekli imajları oluşturur (birkaç dakika sürebilir).
Veritabanı tabloları ve migration'lar **otomatik** uygulanır.

### 6. Kurulumu doğrulama

```powershell
docker compose ps
```

Beklenen çıktı: `leocontrol-app` ve `leocontrol-db` ikisi de **healthy**.

Sağlık kontrolü:
```powershell
curl http://localhost:8000/api/health
# {"status":"ok","database":"ok"}
```

Ardından tarayıcıda:

```text
http://localhost:8000
```

> Port, `.env` dosyasındaki `APP_PORT` değerine göre değişir.

İlk açılışta **İlk Yönetici Kurulumu** ekranı gelir. Kullanıcı adı ve şifre belirleyin.
Varsayılan şifre yoktur.

---

## Yöntem 2: Manuel Kurulum

Docker kullanılamıyorsa uygulama doğrudan Python ve PostgreSQL ile çalıştırılabilir.

### 1. Gereksinimler

| Yazılım | Gerekli sürüm | Not |
|---|---|---|
| Python | **3.14.x** | Kurulumda "Add to PATH" işaretlenmeli |
| PostgreSQL | **18.x** | Kurulumda parola belirlenir, not alınmalı |
| Node.js | 20+ | Yalnızca `setup.ps1` frontend derlemesi için |
| Git | — | Projeyi indirmek için |

> `frontend/dist` klasörü depoda hazır gelir. Yalnızca `start.ps1` ile çalıştıracaksanız
> Node.js gerekmez; `setup.ps1` (npm build yapar) için gerekir.

### 2. Projeyi indirme

```powershell
git clone REPOSITORY_URL
cd LeoControlWeb
```

### 3. PostgreSQL veritabanlarını oluşturma

PostgreSQL kurulumundan sonra `psql` aracını açın:

```powershell
& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -U postgres -h 127.0.0.1
```

```sql
CREATE ROLE leocontrol LOGIN PASSWORD 'GÜÇLÜ_BİR_PAROLA';

CREATE DATABASE leocontrol        OWNER leocontrol ENCODING 'UTF8';
CREATE DATABASE leocontrol_test   OWNER leocontrol ENCODING 'UTF8';
CREATE DATABASE leocontrol_pytest OWNER leocontrol ENCODING 'UTF8';

\q
```

| Veritabanı | Kullanan |
|---|---|
| `leocontrol` | Ana uygulama (gerçek kullanım) |
| `leocontrol_test` | Demo/deneme (`start.ps1 -TestDb`) |
| `leocontrol_pytest` | **Yalnızca otomatik testler** |

> `leocontrol_pytest` olmadan da uygulama çalışır; yalnızca entegrasyon testleri atlanır.

### 4. Ortam değişkenlerini ayarlama

```powershell
cd backend
Copy-Item .env.example .env
notepad .env
```

Manuel kurulumda veritabanı adresi `127.0.0.1` üzerinden tanımlanır:

```env
ENVIRONMENT=production
HOST=0.0.0.0
PORT=8000

DATABASE_URL=postgresql+psycopg://leocontrol:PAROLA@127.0.0.1:5432/leocontrol
TEST_DATABASE_URL=postgresql+psycopg://leocontrol:PAROLA@127.0.0.1:5432/leocontrol_test
PYTEST_DATABASE_URL=postgresql+psycopg://leocontrol:PAROLA@127.0.0.1:5432/leocontrol_pytest

SECRET_KEY=GÜÇLÜ_GİZLİ_ANAHTAR
DEBUG=false
API_DOCS_ENABLED=false
```

> **Port doluysa:** `PORT=8080` yapın ve `start.ps1 -Port 8080` ile başlatın.

### 5. Kurulum

Proje ana klasörüne dönün:

```powershell
cd ..
.\scripts\setup.ps1
```

> **İki aşamalıdır:** `.env` dosyası yoksa script örnekten oluşturup **durur**.
> `.env`'i doldurduktan sonra scripti **tekrar** çalıştırın.

Script şunları yapar: sanal ortam, Python bağımlılıkları, migration, frontend derlemesi.

### 6. Uygulamayı başlatma

```powershell
.\scripts\start.ps1
```

Script çalışınca kullanılacak adresleri ekrana yazar:

```text
Bu bilgisayardan:
  http://localhost:8000

Diger cihazlardan (ayni Wi-Fi/ag):
  http://192.168.1.100:8000   (Wi-Fi)
```

İlk açılışta kurulum ekranından ilk yönetici hesabını oluşturun.

**Parametreler:**

```powershell
.\scripts\start.ps1            # .env'deki PORT (varsayılan 8000)
.\scripts\start.ps1 -Port 8080 # farklı port
.\scripts\start.ps1 -TestDb    # demo veritabanı (leocontrol_test)
```

> Script, port doluysa **çalışmaz** ve hangi programın kullandığını söyler.

---

## Günlük Kullanım

### Giriş
1. Tarayıcıda `http://<sunucu-ip>:<port>` açın.
2. Ekranda kullanıcı listesi görünür.
   - **Yönetici** kartına tıklayıp şifrenizi girin.
   - **Misafir** kartına tıklarsanız şifresiz, salt görüntüleme moduna girersiniz.

### Üretim kaydı ekleme (yönetici)
1. Sağ üstteki **`+ Ekle`**.
2. Model adı, üretim adedi, 2. kalite adedi girin.
3. **Ekle** — kayıt "Yapılacaklar" listesine düşer.

Kurallar: model adı boş olamaz, adet pozitif tam sayı olmalı,
2. kalite adedi toplam adedi geçemez.

### Tamamlama
Yapılacaklar tablosundaki **checkbox**'ı işaretleyin. Kayıt anında
"Bitmişler" tablosuna geçer ve tamamlanma tarihi kaydedilir. Sayfa yenilenmez.

### Düzenleme / silme
Satır sonundaki **kalem** (düzenle) veya **çöp kutusu** (sil) simgesi.
Silmede onay istenir. Kaydı oluşturan kişi (Author) hiçbir zaman değişmez.

### Raporlar ve istatistikler
Üst bardaki **Raporlar**: **Tamamlananlar** / **Oluşturulanlar** sekmeleri,
`Bugün` / `Dün` kısayolları, takvimden tarih seçimi.
Tablodan bir satıra tıklayınca sağda öğe raporu açılır (defo oranı dahil).

Ana ekranda ayrıca: günlük rapor özeti, son 7 günün dağılım grafiği,
notlar ve **Hareketler** (kim giriş yaptı, ne ekledi/sildi) kartları bulunur.

### WhatsApp mesajı
Sağ alttaki **WhatsApp Gönder**. Soldan bir kayıt seçin; sağdaki alanda mesaj
otomatik oluşur ve **serbestçe düzenleyebilirsiniz**.

- Düzenlediğiniz metin, başka bir kayıt seçseniz bile **korunur** (ezilmez).
- Otomatik metne dönmek için **Şablondan yenile**'ye basın.
- **Kopyala ve WhatsApp'ı Aç** düzenlenmiş son metni panoya kopyalar ve WhatsApp Web'i açar.
- Boş mesaj gönderilemez; uyarı gösterilir.
- Gönderimi siz onaylarsınız (otomatik gönderim yoktur).

### Yönetici ekleme / silme
Üst bardaki **Yöneticiler**. İki adım:
1. **Mevcut bir yöneticinin** kullanıcı adı ve şifresi girilir (5 dakikalık onay penceresi açılır).
2. Yeni yönetici eklenir veya mevcut biri silinir.

Kurallar:
- Yöneticiyi yalnızca başka bir yönetici ekleyebilir/silebilir.
- **Her zaman en az bir yönetici kalır**; son yönetici silinemez.
- Kişi kendi hesabını silemez.
- Silinen yönetici fiziksel olarak silinmez, devre dışı bırakılır (geçmiş bozulmasın diye).

### Misafir modu
Misafir şifresiz girer ve **hiçbir şeyi değiştiremez**: ekleme, düzenleme, silme,
checkbox, not işlemleri ve WhatsApp gönderimi ne arayüzde görünür ne de API'de kabul edilir.
Misafir ekranı **yeşil tema** ile ayrılır ve üst barda **"Salt görüntüleme"** rozeti bulunur.

---

## Veritabanları

Sistem üç ayrı PostgreSQL veritabanı kullanır. **Karıştırılmamalıdır.**

| Veritabanı | Kullanan | Testler dokunur mu? |
|---|---|---|
| `leocontrol` | Ana uygulama (gerçek kullanım) | **Hayır** |
| `leocontrol_test` | Demo/deneme (`-TestDb`) | **Hayır** |
| `leocontrol_pytest` | Yalnızca otomatik testler | Evet (yalnızca burası) |

`pytest` her çalıştırmada tabloları temizler. Bu yüzden `backend/tests/conftest.py`
içinde **güvenlik kilidi** vardır: testler `leocontrol_pytest` dışında bir veritabanına
bağlanmaya çalışırsa hata verip durur. Ana veya demo verisi asla silinemez.

---

## Yerel Ağdan Erişim

Uygulama sunucu bilgisayarda çalışırken aynı ağa bağlı diğer bilgisayarlar da erişebilir.

### 1. Güvenlik duvarı kuralı (zorunlu, bir kez)

**Yönetici PowerShell**'de:

```powershell
cd LeoControlWeb
.\scripts\open-firewall.ps1
```

Script, portu **yalnızca yerel alt ağa** (`LocalSubnet`) açar ve kullanılacak adresi yazar.
İnternete açmaz.

> **Önemli:** Script varsayılan olarak **8000** portunu açar.
> `APP_PORT=8080` veya `PORT=8080` kullanıyorsanız kuralı elle ekleyin:
> ```powershell
> New-NetFirewallRule -DisplayName "LeoControl 8080" -Direction Inbound `
>   -Protocol TCP -LocalPort 8080 -Action Allow -Profile Any -RemoteAddress LocalSubnet
> ```

### 2. Sunucu IP adresini öğrenme

```powershell
Get-NetIPAddress -AddressFamily IPv4 |
  Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" } |
  Select-Object InterfaceAlias, IPAddress
```

> WSL / Hyper-V / VPN adaptörleri (`172.x`, `vEthernet`) gerçek ağ adresi değildir.
> Wi-Fi veya Ethernet adaptörünün adresini kullanın.

### 3. Diğer bilgisayarlardan erişim

Tarayıcıda sunucunun IP'si ve portu:

```text
http://192.168.1.100:8000
```

IP adresi ve port, sunucu bilgisayarın ağ ayarlarına göre değişir.

### 4. Sabit IP önerisi

Sunucu IP'si değişirse istemci adresleri de değişir. Modemde **DHCP rezervasyonu**
veya Windows'ta sabit IP tanımlamanız önerilir.

### Bağlanamıyorsanız

| Belirti | Çözüm |
|---|---|
| Sayfa açılmıyor | Güvenlik duvarı kuralı eklendi mi? |
| Telefon hücresel veride | Hücresel veriyi kapatın, Wi-Fi kullanın |
| Misafir Wi-Fi ağı | Ana ağa bağlanın (misafir ağda cihazlar birbirini görmez) |
| IP değişmiş | Sunucuda IP'yi tekrar kontrol edin |

## Uygulamayı Durdurma ve Başlatma

### Docker

```powershell
docker compose down      # Durdur — VERİ KORUNUR
docker compose up -d     # Tekrar başlat
```

> ⚠️ **`docker compose down -v` veritabanını SİLER.** Normal durdurmada `-v` kullanmayın.

Loglar:
```powershell
docker compose logs -f app
```

### Manuel

Sunucu terminalini kapatarak uygulamayı durdurabilirsiniz.

Tekrar başlatmak için:

```powershell
.\scripts\start.ps1
```

## Yedekleme

Veritabanı yedekleri düzenli olarak alınmalıdır. Proje içerisinde Docker ve manuel
kurulum için ayrı yedekleme scriptleri bulunmaktadır.

### Yedek alma

**Docker:**
```powershell
.\scripts\docker-backup.ps1
```

**Manuel:**
```powershell
.\scripts\backup.ps1
```

Çıktı: `backups\leocontrol_YYYY-MM-DD_HHmm.dump` (30 günden eski yedekler otomatik silinir).

### Geri yükleme

**Docker:**
```powershell
.\scripts\docker-restore.ps1 -Dump "backups\leocontrol_2026-11-28_1400.dump"
```

**Manuel:**
```powershell
& 'C:\Program Files\PostgreSQL\18\bin\pg_restore.exe' `
  -h 127.0.0.1 -U leocontrol -d leocontrol --clean --if-exists `
  "backups\leocontrol_2026-11-28_1400.dump"
```

> Geri yükleme **mevcut veriyi siler**, dump'taki hâline döner.

### Otomatik günlük yedek

**Yönetici PowerShell:**
```powershell
.\scripts\install-backup-task.ps1
```
Her gün 18:00'de çalışır; bilgisayar kapalıysa sonraki açılışta telafi eder.

> Script varsayılan olarak `backup.ps1`'i çağırır.
> **Docker kullanıyorsanız** görevdeki komutu `docker-backup.ps1` olarak değiştirin.

Yedek dosyalarını güvenli ve sunucu bilgisayarından **bağımsız** bir konumda saklayın
(USB, ağ sürücüsü). Aynı diskteki yedek, disk arızasına karşı korumaz.

## Testler

### Test veritabanı (yönetici, bir kez)

```powershell
.\scripts\create-pytest-db.ps1
```

Postgres süper kullanıcı şifresini sorar ve `leocontrol_pytest` veritabanını oluşturur.

### Backend — 44 test

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest tests -q
```

### Frontend — 12 test

```powershell
cd ..\frontend
npm test
```

### Tip kontrolü ve production build

```powershell
npx tsc --noEmit
npm run build
```

> **Not:** `leocontrol_pytest` yoksa entegrasyon testleri atlanır (8 birim testi çalışır).
> **Docker ile çalıştırıyorsanız testler container içinde çalışmaz**
> (`TEST_DATABASE_URL` boştur). Testler için manuel kurulum kullanın.

## Güvenlik Notları

- Gerçek `.env` dosyalarını GitHub'a yüklemeyin (`.gitignore`'da hazırdır).
- Güçlü ve benzersiz parolalar kullanın.
- Veritabanı parolasını ve `SECRET_KEY` değerini güvenli yerde saklayın.
- Uygulamayı internete doğrudan açmayın; yalnızca yerel ağda çalıştırın.
- Sunucu bilgisayarı ve veritabanı için düzenli yedek alın.
- Üretim verilerini test ortamında kullanmayın.
- Parolalar veritabanında **Argon2id** ile hash'lenir, düz metin saklanmaz.
- HTTPS yoktur (LAN içi kullanım için bilinçli tercih); ağ izole olmalıdır.

## Sorun Giderme

| Belirti | Çözüm |
|---|---|
| "Sunucuya ulaşılamadı" | Sunucu çalışıyor mu? Konsol penceresi açık olmalı |
| Diğer bilgisayarlar bağlanamıyor | `open-firewall.ps1` çalıştırıldı mı? Port doğru mu? |
| Docker'da `port is already allocated` | `.env` içinde `APP_PORT=8080` yapın |
| Docker'da `POSTGRES_PASSWORD tanimli degil` | `.env` yok veya boş → `Copy-Item .env.docker.example .env` |
| Docker container sürekli yeniden başlıyor | `docker compose logs db` ve `docker compose logs app` |
| Giriş yapılamıyor | Kullanıcı adı/şifre hatalı. 5 hatalı denemeden sonra 1 dk bekleyin |
| Yönetim ekranı "onay gerekli" diyor | Önce mevcut bir yöneticinin bilgilerini girin |
| WhatsApp açılmıyor | Tarayıcı açılır pencereyi engelliyor olabilir; mesaj panoda |
| Panoya kopyalanmıyor | LAN adresinde tarayıcı kısıtlar; uygulama "elle kopyala" alanı gösterir |
| Panel ekrana sığmıyor | `Ctrl+0` ile tarayıcı yakınlaştırmasını sıfırlayın |
| `ModuleNotFoundError: app` | Yanlış klasörde çalıştırılıyor; `cd backend` yapın |
| `password authentication failed` | `backend\.env` içindeki parola ile PostgreSQL parolası aynı olmalı |

Loglar: `logs\app.log` (hem Docker hem manuel)

## Dokümantasyon

Daha ayrıntılı bilgiler için `docs/` klasöründeki dosyaları inceleyebilirsiniz:

| Dosya | İçerik |
|---|---|
| `SETUP.md` | Manuel kurulum (adım adım) |
| `DOCKER.md` | Docker kurulumu, taşıma, sorun giderme |
| `kurulum-kilavuzu.html` | Görsel kurulum kılavuzu (yazdırılabilir) |
| `ARCHITECTURE.md` | Sistem mimarisi, kimlik doğrulama, eşzamanlılık |
| `DATABASE.md` | Veritabanı tabloları, kısıtlar, hesaplamalar |
| `API.md` | REST API uçları |
| `UI_THEME.md` | Tasarım tokenları ve bileşenler |
| `DESIGN_REFERENCE.md` | Ekran şablonu analizi |
| `BUGS.md` | Çözülen hatalar ve kök nedenleri |
| `dosya-duzeni.md` | Dosya yapısı, ortamlar, hesaplar |
| `HANDOFF.md` | Geliştirme devir teslim notları |

## Proje Yapısı

```
LeoControlWeb/
├── backend/            FastAPI (app/, migrations/, tests/, scripts/)
├── frontend/           React + TypeScript (src/, dist/, public/)
├── backups/            pg_dump yedekleri
├── docs/               dokümantasyon
├── logs/               uygulama logları
├── scripts/            kurulum, başlatma, yedek, güvenlik duvarı
├── Dockerfile
├── docker-compose.yml
├── .env.docker.example
└── README.md
```

---

**LeoControl | Fabrika Üretim Takip Sistemi**

© 2026 **LeoControl** | Developed by **1TurkishHuman**
