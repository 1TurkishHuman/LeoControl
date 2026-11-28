# DOSYA DÜZENİ VE ORTAM BİLGİSİ

> Bu dosya, projenin **son hâlini** ve çalışma ortamını tek bakışta gösterir.
> Güncelleme: 28 Kasım 2026

---

## 1. Çalışan ortamlar (dikkat: karıştırmayın)

| Port | Ne çalışıyor | Veritabanı | Amaç |
|---|---|---|---|
| **8000** | ⚠️ **BAŞKA PROJE** (`harita_backend`) | — | Bu proje **değil** |
| **8013** | Leo Control (demo) | `leocontrol_test` | Demo veriyle deneme |
| **8080** | Docker (durduruldu) | ayrı volume | Docker kurulumu |

### Veritabanı ayrımı (ÖNEMLİ)

| Veritabanı | Kullanan | pytest dokunur mu? |
|---|---|---|
| `leocontrol` | Ana uygulama (gerçek kullanım) | **ASLA** |
| `leocontrol_test` | 8013 demo sunucusu | **ASLA** |
| `leocontrol_pytest` | Yalnızca otomatik testler | Evet (yalnızca burası) |

`conftest.py` içinde **güvenlik kilidi** vardır: pytest bağlandığı veritabanı adı
`leocontrol_pytest` değilse testler hata ile durur. Böylece yanlışlıkla ana veya
demo veritabanında TRUNCATE/DROP çalışamaz.

**Kritik:** 8000 portu bu proje tarafından **kullanılmıyor**. Başka bir uygulama orada.
Leo Control için `.env` içinde `PORT=8013` ayarlı.

### Erişim adresleri

```
Bu bilgisayardan : http://localhost:8013
Ağdaki cihazlardan: http://192.168.1.66:8013
```

- Wi-Fi IP: **192.168.1.66** (DHCP — değişebilir)
- Ağ profili: Public
- Güvenlik duvarı kuralları: `LeoControlWeb 8000` ve `LeoControlWeb Test 8013` (ikisi de açık)

---

## 2. Hesaplar

### Test veritabanı (`leocontrol_test`, port 8013)

| Kullanıcı | Şifre | Rol | Not |
|---|---|---|---|
| **yonetici** | `[GİZLENDİ]` | admin | Gerçek parola ayrıca iletildi |
| ayse | ? | admin | silinebilir |
| mehmet | ? | admin | silinebilir |
| misafir | — | guest | tek tıkla giriş |

### Ana veritabanı (`leocontrol`, gerçek kullanım)

| Kullanıcı | Şifre | Rol |
|---|---|---|
| **yonetici** | `[GİZLENDİ]` | admin |
| ayse | ? | admin |
| misafir | — | guest |

> `yonetici` hesabı **her iki veritabanında** tanımlıdır. Parola bu dosyada
> saklanmaz; güvenli bir yerde tutulmalıdır.
> Şifreyi değiştirmek için: giriş yap → Yöneticiler → yeni hesap oluştur → eskiyi sil.

---

## 3. Dosya düzeni

```
LeoControlWeb/                      (3.4 MB — node_modules/.venv hariç)
│
├── README.md                       Ana kılavuz (kullanıcı)
├── Dockerfile                      Docker imajı
├── docker-compose.yml              app + PostgreSQL
├── .env.docker.example             Docker şablonu
├── .dockerignore
├── .gitignore
│
├── backend/                        FastAPI
│   ├── app/
│   │   ├── api/
│   │   │   ├── router.py           Tüm router'ları birleştirir
│   │   │   └── routes/             auth, users, production, notes,
│   │   │                           reports, stats, activity  (7 dosya)
│   │   ├── core/                   config, security, deps, errors,
│   │   │                           logging, timezone  (6 dosya)
│   │   ├── database/               base, session  (2)
│   │   ├── models/                 user, production_item, note,
│   │   │                           production_history, admin_approval,
│   │   │                           activity_log  (6)
│   │   ├── schemas/                Pydantic istek/yanıt modelleri  (7)
│   │   ├── services/               iş kuralları: auth, user, production,
│   │   │                           note, report, activity  (6)
│   │   └── main.py                 Uygulama girişi
│   ├── migrations/
│   │   ├── env.py
│   │   ├── script.py.mako
│   │   └── versions/               0001_initial, 0002_activity_log
│   ├── tests/                      44 test (6 dosya + conftest)
│   ├── scripts/                    seed_demo_data.py
│   ├── alembic.ini
│   ├── requirements.txt
│   ├── .env                        ⚠️ gizli — git'e girmez
│   └── .env.example
│
├── frontend/                       React + TypeScript
│   ├── src/
│   │   ├── pages/                  Login, Setup, Dashboard, Reports  (4)
│   │   ├── layouts/                TopBar
│   │   ├── components/             Logo, Footer, AdminManageModal, ActivityCard,
│   │   │                           HistoryCard, NotesCard, ProductionFormModal,
│   │   │                           ProductionTable, ScatterCard, SummaryCard,
│   │   │                           WhatsAppModal  (11)
│   │   ├── components/ui/          Button, Input, Modal, ConfirmDialog,
│   │   │                           DataTable, Badge, EmptyState  (7)
│   │   ├── contexts/               AuthContext, ToastContext
│   │   ├── hooks/                  useProduction, useNotes, useStats,
│   │   │                           useAdmins, useActivity  (5)
│   │   ├── services/               api, authApi, brand, clipboard, format,
│   │   │                           theme, types, whatsappMessage,
│   │   │                           whatsappDraft (+ test)  (10)
│   │   ├── assets/
│   │   │   ├── logo/               leo-lion.png (tek kullanılan)
│   │   │   ├── fonts/              Poppins 400–800, latin+latin-ext (10)
│   │   │   └── reference/          Tasarım şablonları (dokümantasyon)
│   │   ├── App.tsx, main.tsx, index.css
│   │   └── vite-env.d.ts
│   ├── public/
│   │   ├── favicon.ico, favicon.png, apple-touch-icon.png
│   │   └── docs/kurulum-kilavuzu.html
│   ├── dist/                       ✅ hazır build (git'e DAHİL — Docker için şart)
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── vitest.config.ts            Frontend birim testleri
│
├── docs/
│   ├── kurulum-kilavuzu.html       ⭐ HTML kurulum kılavuzu (yazdırılabilir)
│   ├── SETUP.md                    Manuel kurulum
│   ├── DOCKER.md                   Docker kurulumu
│   ├── dosya-duzeni.md             bu dosya
│   ├── ARCHITECTURE.md             Mimari
│   ├── DATABASE.md                 Tablolar
│   ├── API.md                      REST uçları
│   ├── UI_THEME.md                 Tasarım tokenları
│   ├── DESIGN_REFERENCE.md         Ekran şablonu analizi
│   ├── BUGS.md                     Çözülen hatalar
│   └── HANDOFF.md                  Geliştirme devir teslimi
│
├── scripts/
│   ├── setup.ps1                   İlk kurulum
│   ├── start.ps1                   Sunucu başlat (-Port, -TestDb)
│   ├── backup.ps1                  Manuel yedek
│   ├── open-firewall.ps1           Güvenlik duvarı (8000)
│   ├── test-lan-access.ps1         Güvenlik duvarı (8013, test)
│   ├── install-backup-task.ps1     Günlük yedek görevi
│   ├── docker-backup.ps1           Docker yedeği
│   └── docker-restore.ps1          Docker geri yükleme
│
├── backups/                        pg_dump çıktıları
└── logs/                           app.log
```

---

## 4. Sunucuyu başlatma (mevcut bilgisayar)

```powershell
cd "C:\Users\LENOVO\Documents\Varsayılan Proje\LeoControlWeb"

# Test verisiyle (demo, port 8013)
.\scripts\start.ps1 -TestDb

# Gerçek veritabanı (port .env'den okunur → 8013)
.\scripts\start.ps1

# Farklı port
.\scripts\start.ps1 -Port 8014
```

`start.ps1` artık:
- Port doluysa **uyarıp durur** (çakışma olmaz)
- WSL/Hyper-V gibi sanal adaptörleri atlayıp **doğru LAN IP'sini** gösterir
- `-TestDb` ile test veritabanına geçer

---

## 5. Temizlik kaydı (28 Kasım 2026)

### Silinenler

| Ne | Adet | Neden |
|---|---|---|
| Test ekran görüntüleri (üst klasör) | 4 | Test artığı |
| `.playwright-mcp` klasörleri | 2 | Tarayıcı otomasyon artefaktı |
| Kök `.env` | 1 | Docker test şifresi içeriyordu |
| `__pycache__` + `.pyc` | 8+44 | Derleme artefaktı |
| `.gitkeep` | 24 | Tüm klasörlerde artık gerçek dosya var |
| `leo-lion-512.png` | 1 | Hiçbir yerde kullanılmıyor |
| `favicon-64.png` | 1 | `index.html`'de referansı yok |
| `.pytest_cache`, `tsconfig.tsbuildinfo` | 2 | Otomatik üretilen, git'e girmiyor |

### Korunanlar (bilinçli)

| Ne | Neden |
|---|---|
| `assets/reference/*.png` | Tasarım referansı, dokümantasyon değeri var |
| `backups/leocontrol_*.dump` | Gerçek yedek |
| `logs/app.log` | Hata ayıklama için |
| `favicon.ico`, `favicon.png`, `apple-touch-icon.png` | `index.html` kullanıyor |
| `leo-lion.png` (712 KB) | Tek kullanılan logo |

### Doğrulama (temizlik sonrası)

- `pytest` → **44 passed**
- `tsc` → temiz
- `npm run build` → başarılı
- `yonetici` girişi → 200, LAN IP üzerinden çalışıyor

---

## 5.1 Testler

| Katman | Komut | Kapsam |
|---|---|---|
| Backend | `cd backend; .\.venv\Scripts\python.exe -m pytest tests -q` | 44 test (yalnızca `leocontrol_pytest`) |
| Frontend | `cd frontend; npm test` | 12 test (WhatsApp mesaj taslağı mantığı) |
| Tip kontrolü | `cd frontend; npx tsc --noEmit` | Tüm TS kaynağı |
| Build | `cd frontend; npm run build` | Production `dist/` |

Frontend testleri **saf mantığı** doğrular (DOM gerekmez): şablon üretimi,
manuel düzenlemenin korunması, boş mesaj kontrolü, gönderim metni temizliği.

**`leocontrol_pytest` yoksa:** entegrasyon testleri atlanır (8 birim testi yine çalışır).
Oluşturmak için (yönetici PowerShell):
```powershell
.\scripts\create-pytest-db.ps1
```

## 6. Bilinen sınırlar

1. **Port 8000 başka projede.** Leo Control 8013 kullanıyor. Docker 8080.
2. **Wi-Fi IP DHCP.** `192.168.1.66` değişebilir → modemde rezervasyon önerilir.
3. **Ağ profili Public.** Güvenlik duvarı kuralları `LocalSubnet` ile çalışır.
4. **`backend\.env` git'e girmez.** Yeni bilgisayarda yeniden oluşturulmalı.
5. **`frontend\dist` git'e DAHİLDİR** (bilinçli). Dockerfile bu klasörü imaja kopyalar;
   hedef bilgisayarda Node.js gerekmez. Frontend kaynağı değişince
   `npm run build` çalıştırıp `dist/` klasörünü de commit edin.
