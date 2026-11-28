# LeoControlWeb — Mimari Dokümanı (Aşama 1)

> Bu doküman onay bekleyen mimari taslaktır. Onaydan sonra Aşama 2 (Backend) başlar.

## 1. Çalışma Topolojisi

```
Fabrika LAN (internet gerekmez)
┌─────────────────────────────────────────────────────────────┐
│  Sunucu PC (Windows)                                        │
│                                                             │
│  uvicorn (0.0.0.0:8000)                                     │
│   ├── /api/*        → FastAPI REST                          │
│   ├── /assets, /*   → frontend/dist (Vite build, statik)    │
│   └── /docs         → OpenAPI (yalnızca ADMIN, dev'de açık)  │
│                                                             │
│  PostgreSQL 18 (127.0.0.1:5432, sadece localhost dinler)    │
└─────────────────────────────────────────────────────────────┘
              ▲                         ▲
              │ http://192.168.1.100:8000
   ┌──────────┴─────────┐     ┌─────────┴──────────┐
   │ İstemci PC (tarayıcı)│ ... │ İstemci PC (tarayıcı)│
   └────────────────────┘     └────────────────────┘
```

**Tek port, tek origin.** Frontend production build'i FastAPI tarafından servis edilir. Böylece:
- Kullanıcı tek adres kullanır (`http://<sunucu-ip>:8000`).
- CORS tamamen devre dışı kalabilir (same-origin), CORS yapılandırması yalnızca geliştirme modunda `localhost:5173` için açılır.
- Tarayıcı cookie'leri sorunsuz çalışır.

Geliştirme modunda: Vite `5173` + `uvicorn --reload 8000`, Vite `/api` isteklerini proxy'ler.

## 2. Teknoloji Yığını (doğrulandı)

| Katman | Seçim | Not |
|---|---|---|
| Dil | Python 3.14.6 | Sistemde kurulu tek sürüm |
| Backend | FastAPI 0.165 | |
| ORM | SQLAlchemy 2.1 (cp314 wheel mevcut) | |
| Migration | Alembic 1.20 | |
| Doğrulama | Pydantic 2.14 | |
| PostgreSQL sürücüsü | **psycopg 3.3.9** (`psycopg[binary]`) | psycopg2 yerine: Python 3.14 için güvenilir wheel doğrulandı |
| Şifre hash | **argon2-cffi (Argon2id)** | passlib kullanılmayacak (bakımı durmuş, bcrypt 4.x ile uyumsuz) |
| Token | **PyJWT** | python-jose yerine: daha hafif, aktif bakımlı |
| Ayarlar | pydantic-settings + `.env` | |
| Frontend | React + **TypeScript** + Vite | Tip güvenliği API sözleşmesiyle uyum için |
| Stil | Tailwind CSS v4 (`@tailwindcss/vite`) | |
| Grafik | Recharts (ScatterChart) | |
| Veri katmanı | TanStack Query | Polling, cache invalidation, retry hazır; elle `useEffect` yazmaktan daha az kod |
| Yönlendirme | react-router-dom | |
| İkonlar | lucide-react | |
| Test | pytest + httpx (gerçek test DB) | |
| DB | PostgreSQL 18.2 (servis çalışıyor) | |

## 3. Backend Katmanları (sorumluluk ayrımı)

```
app/
├── main.py            # FastAPI app, middleware, router kaydı, statik servis
├── core/
│   ├── config.py      # .env → Settings (tek yerden yapılandırma)
│   ├── security.py    # Argon2 hash/verify, JWT üret/çöz
│   ├── deps.py        # get_db, get_current_user, require_admin
│   ├── logging.py     # request-id, dosya+konsol log, döner dosya
│   ├── errors.py      # AppError hiyerarşisi + merkezi exception handler
│   └── timezone.py    # Europe/Istanbul gün sınırı hesapları
├── database/
│   ├── base.py        # DeclarativeBase, ortak mixin'ler
│   └── session.py     # engine + SessionLocal
├── models/            # SQLAlchemy tabloları (users, production_item, note, ...)
├── schemas/           # Pydantic istek/yanıt modelleri (DB modeli sızdırılmaz)
├── services/          # İş kuralları (production_service, stats_service, ...)
└── api/
    ├── router.py      # /api/v1 altında router birleştirme
    └── routes/        # auth, users, production, notes, reports, stats, activity
```

**Kural:** Route fonksiyonu yalnızca doğrular + servisi çağırır. Hesaplama, yetki izleri, history kaydı `services/` içindedir. DB erişimi yalnızca servislerde.

### İstek akışı (örnek: durum değiştirme)

```
PATCH /api/v1/production/{id}/status
  → require_admin (cookie → JWT → user.role==admin, aksi 403)
  → ProductionService.complete_item(db, item, actor)
      · SELECT ... FOR UPDATE  (eşzamanlılık)
      · status=BITMIS, completed_date=now(UTC), updated_by, updated_date
      · production_history kaydı (previous/new JSONB)
      · commit
  → 200 { güncel kayıt }
```

## 4. Kimlik Doğrulama ve Oturum

- Giriş: `POST /api/v1/auth/login` → doğrulama → JWT **HttpOnly cookie** (`SameSite=Lax`, `Path=/`). Misafir için `POST /api/v1/auth/guest-login` (şifresiz, yalnızca `guest` rolü üretir).
  - Token ömrü: 8 saat. Süre bitince yeniden giriş (fabrika vardiyası için yeterli, karmaşıklık yok).
  - LAN'da HTTPS olmadığı için `Secure` bayrağı kapalı; bu bilinçli bir kabul, dokümanda risk olarak yazılacak.
- Her istekte `get_current_user` token'ı çözer, `is_active` kontrol eder.
- Yazma uçları **ayrıca** `Origin`/`Referer` kontrolünden geçer (CSRF savunması).
- Başarısız girişlerde IP+username bazlı basit gecikme/kilit (bellek içi) — kaba kuvvet yavaşlatma.
- `POST /auth/logout` cookie'yi siler.
- Misafir (GUEST) tüm `GET` uçlarını kullanır; her `POST/PATCH/PUT/DELETE` uçunda `require_admin` vardır. **Yetki frontend'de gizlemekle sınırlı değildir.**

### Misafir girişi — şifresiz, tek tık

- Giriş ekranında **kullanıcı listesi** gösterilir: aktif yöneticiler + sabit **Misafir** kimliği.
- Misafir satırına tıklanınca şifre sorulmadan oturum açılır: `POST /auth/guest-login`.
- Veritabanında tek bir misafir kaydı bulunur (`username='misafir'`, `role='guest'`, `password_hash=NULL`). İlk migration ile oluşturulur; silinemez, yönetici listesinde görünmez.
- Misafir oturumu: yalnızca `GET` uçları. Üretim ekleme/düzenleme/silme, not işlemleri, yönetici işlemleri, WhatsApp mesaj oluşturma/gönderme **arayüzde hiç render edilmez** ve backend'de `403` döner.
- Oturum yine HttpOnly cookie içinde JWT'dir; misafir için rol `guest` olarak imzalanır, istemci tarafından yükseltilemez.

> **Güvenlik notu:** Kullanıcı listesi, yönetici kullanıcı adlarının LAN'daki herkese görünmesi demektir (username enumeration). İzole fabrika ağı ve şifresiz misafir gereksinimi göz önüne alındığında kabul edildi; yalnızca kullanıcı adı + rol gösterilir, başka bilgi sızdırılmaz. İstenirse `LOGIN_SHOW_USER_LIST=false` ile liste kapatılıp klasik kullanıcı adı alanına dönülebilir (ayar Aşama 2'de eklenecek).

### İlk yönetici — kurulum sihirbazı

```
GET  /auth/setup-status  → { needs_setup: bool }   (aktif ADMIN sayısı == 0 ise true)
POST /auth/setup         { username, password }    (yalnızca needs_setup iken çalışır)
```
- İlk açılışta giriş ekranı yerine **"İlk Yönetici Kurulumu"** ekranı görünür: kullanıcı adı + şifre + şifre tekrarı.
- İstek, `pg_advisory_xact_lock` altında "aktif admin sayısı == 0" kontrolüyle yapılır → aynı anda iki kişi kurulum yapamaz; ikinci istek 409 alır.
- Sihirbaz tamamlandıktan sonra uç 409 döner ve arayüz normal giriş ekranına döner. Varsayılan şifre asla yoktur.

### Yönetici ekleme / silme (onaylayan-yönetici akışı)

Akış kullanıcının tarifine göre **önce onay, sonra işlem**:

```
1) POST /auth/admin-mode/verify   { username, password }
      → aktif ADMIN kimliği doğrulanır (Argon2)
      → 200 + HttpOnly `admin_approval` cookie (5 dk, scope="admin_manage")
      → hatalı bilgi: 401, kilit sayacı artar

2) GET  /users?role=admin          → aktif yönetici listesi
   POST /users/admin               { username, password }   → yeni yönetici (Argon2)
   DELETE /users/{id}                                       → yöneticiyi pasifleştirir
      → her iki uç da `admin_approval` cookie'sini zorunlu tutar
      → işlemden sonra AdminApprovals tablosuna kayıt yazılır (kim onayladı, ne yapıldı)

3) POST /auth/admin-mode/exit      → onay cookie'sini siler
```

Kurallar:
- **Her zaman en az bir aktif yönetici** bulunur. Silme isteği, hedef son aktif admin ise `409 LAST_ADMIN` döner; arayüz "Uygulamada en az bir yönetici bulunmalıdır." uyarısı gösterir ve silme butonunu devre dışı bırakır.
- Yönetici **fiziksel silinmez**, `is_active=false` yapılır (geçmiş kayıtların `Author` bilgisi ve audit zinciri bozulmaz, oturumu anında geçersiz olur).
- Kişi kendi hesabını silemez (`400 SELF_DELETE`) — oturum/kilitlenme karmaşasını önler.
- Aynı anda iki silme isteği `pg_advisory_xact_lock` + `SELECT count(*) ... FOR UPDATE` ile sıraya sokulur; yarış durumunda son admin silinemez.
- 5 dakikalık onay penceresi dolduğunda işlem `401 APPROVAL_EXPIRED` döner, arayüz tekrar onay ister.
- Misafir rolü bu uçların hiçbirine erişemez (hem `require_admin` hem onay cookie'si).

## 5. Eşzamanlılık ve Çok İstemci

- Veri kaynağı tek: PostgreSQL. Her istemci aynı API'yi okur.
- Durum değiştirme / düzenleme işlemlerinde satır `FOR UPDATE` ile kilitlenir; ikinci istemcinin aynı kaydı aynı anda kapatması engellenir.
- Frontend: TanStack Query
  - `refetchInterval: 20s` (yapılacaklar/bitmişler, notlar, istatistikler),
  - `refetchOnWindowFocus: true`,
  - mutasyon sonrası ilgili query key'ler `invalidate` edilir → sayfa yenilemeden güncellenir,
  - checkbox işleminde iyimser (optimistic) güncelleme + hata halinde geri alma.
- WebSocket şimdilik **yok**: 5–10 istemci için 20 sn polling yeterli, karmaşıklık maliyeti düşük tutuluyor. Gerekirse Aşama 4'te opsiyonel eklenir.

## 6. Hata Yönetimi, Log, Yedek

- Tüm hatalar tek `exception_handler`'dan JSON döner: `{ "detail": "...", "code": "..." }`; stack trace istemciye sızmaz.
- `logs/app.log` (döner dosya, 5 MB × 5) + konsol. İstek başına `request_id`, yazan kullanıcı, süre.
- Yedek: `scripts/backup.ps1` → `pg_dump -Fc` → `backups/leocontrol_YYYY-MM-DD_HHmm.dump`. Görev Zamanlayıcı ile günlük çalıştırma talimatı README'de.
- Migration: `alembic upgrade head` her başlatmada `scripts/start.ps1` içinde. `Base.metadata.create_all` **kullanılmaz**.

## 7. Klasör Yapısı

```
LeoControlWeb/
├── backend/
│   ├── app/
│   │   ├── api/            routes/ + router.py
│   │   ├── core/           config, security, deps, logging, errors, timezone
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── database/
│   │   └── main.py
│   ├── migrations/         Alembic (env.py, versions/)
│   ├── tests/
│   ├── scripts/            create_admin.py, seed_demo_data.py (dev)
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/     ui/ (Button, Modal, Table, Input, Toast, Badge)
│   │   ├── pages/          Login, Dashboard, Reports, History, AdminRequest
│   │   ├── layouts/        AppLayout (üst bar + tema)
│   │   ├── services/       api.ts, auth.ts, whatsappMessage.ts
│   │   ├── hooks/          useProduction, useNotes, useStats, useAuth
│   │   ├── contexts/       AuthContext, ToastContext
│   │   └── assets/
│   └── package.json
├── backups/
├── docs/                   ARCHITECTURE, DATABASE, API, UI_THEME
├── scripts/                start.ps1, backup.ps1, setup.ps1
├── logs/
├── .gitignore
└── README.md
```

## 8. Aşama Planı ve Çıktılar

| Aşama | Kapsam | Durum |
|---|---|---|
| 1 | Analiz, mimari, klasör iskeleti, DB taslağı | **Bu doküman — onay bekliyor** |
| 2 | Backend: config, modeller, Alembic, auth, üretim/not/rapor/istatistik API, testler | Onay sonrası |
| 3 | Frontend: giriş, temalar, tablolar, modallar, rapor/grafik, notlar, WhatsApp | |
| 4 | Entegrasyon: build + FastAPI statik servis, yetki testleri, çok istemci | |
| 5 | Test (22 senaryo), LAN yayını, yedek/başlatma scriptleri, README | |

## 8.1. WhatsApp mesaj akışı

Backend ucu **yoktur** — mesaj tamamen istemcide üretilir. Bu bilinçli bir tercihtir:
fabrika içi metin şablonu sık değişebilir ve sunucuya iş yükü eklemez.

```
1. Modal açılır → Yapılacaklar listesi (GET /production?status=yapilacak)
2. İlk kayıt seçilir → şablondan mesaj üretilir (whatsappMessage.ts)
3. Kullanıcı textarea'da düzenleyebilir (whatsappDraft.ts → isDirty=true)
4. Kayıt değiştirilirse: isDirty ise metin KORUNUR, değilse yeniden üretilir
5. "Kopyala ve WhatsApp'ı Aç":
     a) boş mesaj kontrolü (isDraftSendable)
     b) panoya kopyala (clipboard.ts, LAN için execCommand yedeği)
     c) WhatsApp Web aç (noopener + opener=null)
     d) gönderim KULLANICIYA aittir — otomatik gönderim yok
```

## 9. Riskler / Dikkat Noktaları

1. **HTTPS yok** → veri LAN içinde açık metin taşınır. Kabul edilebilir (izole ağ), ama `Secure` cookie kullanılamaz.
2. **Clipboard:** `navigator.clipboard` yalnızca secure context (HTTPS/localhost) gerektirir. `http://192.168.x.x` **secure context değildir**. Bu yüzden: clipboard API denenir, başarısızsa gizli `<textarea>` + `document.execCommand('copy')` fallback'i ve son çare "metni seç" modalı uygulanır. Bu davranış Aşama 3'te test edilecek.
3. **PostgreSQL erişimi:** DB kullanıcı adı/şifresi gerekiyor (Aşama 2'de `.env`).
4. **Saat dilimi:** DB'de UTC `timestamptz`; "günlük" gruplama `Europe/Istanbul` ile yapılır (config'ten değiştirilebilir).
5. **Türkçe karakter / collation:** model aramada `ILIKE` + `unaccent` gerekmez; basit `lower()` eşleşmesi yeterli kabul edildi.
6. **"En az bir yönetici" kuralı** DB CHECK ile ifade edilemez; uygulama katmanında advisory lock + transaction içi sayım ile garanti edilir ve test edilir (eşzamanlı iki silme senaryosu dahil).
7. **Onay cookie'si** oturum cookie'sinden ayrıdır ve 5 dakika yaşar; yönetici ekleme/silme ekranı kapandığında temizlenir.
