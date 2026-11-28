# Tasarım Referansı — Ekran Şablonları

Bu doküman, kullanıcı tarafından sağlanan üç ekran görüntüsünün (giriş, şifre girişi, panel) analizidir.
Aşama 3'te uygulanacak **bağlayıcı** görsel referanstır.

Görseller: `frontend/src/assets/reference/` klasörüne `login-01.png`, `login-02.png`, `dashboard-01.png` adlarıyla konur (kullanıcı ekleyecek).

---

## 1. Marka ve logo

- Logo: **aslan başı** — sıcak sarı/turuncu/kızıl tonlarda, beyaz daire içinde.
- Kullanım yerleri: giriş ekranı sol paneli (büyük, ~200 px çap), üst bar profil avatarı (32 px), favicon.
- Dosya: `frontend/src/assets/logo/leo-lion.png` (veya `.svg`). **Saydam arka planlı, kare** olmalı.
- Logo dosyası henüz yok: Aşama 3'te `components/Logo.tsx` dosyası önce `leo-lion.png`'yi arar; dosya yoksa aynı oranlarda nötr bir yer tutucu (aslan silueti) gösterir. Dosyayı `assets/logo/` altına bıraktığınızda kod değişikliği gerekmeden devreye girer.
- Beyaz daire arka planı CSS ile verilir (`background:#fff; border-radius:50%`), logo dosyasında daire olmasına gerek yok.

## 2. Renk paleti (şablonlardan örneklendi)

| Token | Değer | Kullanım |
|---|---|---|
| `--brand-red` | `#BF3C26` | giriş sol paneli, ana marka rengi |
| `--brand-red-dark` | `#A93422` | sol panel kenar/hover |
| `--accent` | `#FB7036` | birincil buton, "Yönetici Ekle +", seçili kart kenarı |
| `--accent-soft` | `#FFCCBC` | admin avatar daire zemini |
| `--cream` | `#FFFDE7` | sayfa arka planı (sağ panel) |
| `--cream-deep` | `#FFF8E1` | panel başlıkları, arama çubuğu zemini |
| `--surface` | `#FFFFFF` | kartlar, tablo satırları |
| `--border` | `#F0E2C0` | kart kenarlığı, tablo ayırıcı |
| `--text` | `#1F1B18` | başlıklar |
| `--text-muted` | `#8A7C6A` | alt başlık, sütun başlığı |
| `--green` | `#3E9E5B` | misafir, bitmişler, yeşil ok |
| `--green-soft` | `#E4F3E7` | misafir avatar zemini |
| `--danger` | `#D14343` | hatalı ürün oranı, yapılacaklar noktası |

Gölge yok denecek kadar az: kartlar `1px solid var(--border)` + `border-radius: 14px`.
Butonlar tam yuvarlak (`border-radius: 999px`), yükseklik 44 px.

## 3. Tipografi

- Başlık: geometrik, yuvarlak uçlu sans (şablonda Poppins'e çok yakın), `800` ağırlık, 28–32 px, harf aralığı `-0.5px`.
- Alt başlık: aynı font `700`, 20 px.
- Gövde/etiket: `500–600`, 13–14 px.
- **Karar:** Poppins (SIL OFL lisanslı) woff2 dosyaları `assets/fonts/` altına yerel olarak konur. CDN kullanılmaz → internet kesildiğinde de aynı görünüm.
- Türkçe karakter desteği için `latin-ext` alt kümesi şart (ş, ğ, ı, İ, ö, ü, ç).

## 4. Ekran 1 — Hesap seçimi

```
┌──────────────────────┬──────────────────────────────────────────────┐
│                      │                    Leo Control               │
│   ╭────────────╮     │                  Hesabınızı seçin            │
│   │            │     │            Fabrika Üretim Yönetim Paneli     │
│   │   LOGO     │     │                                              │
│   │  (daire)   │     │   ┌────────────────────────────────────┐     │
│   ╰────────────╯     │   │ (★) Ayşe                       >   │     │
│                      │   │     Yönetici · Şifre gerekli       │     │
│   kırmızı panel      │   └────────────────────────────────────┘     │
│   %40 genişlik       │   ┌────────────────────────────────────┐     │
│                      │   │ (●) Misafir                    >   │     │
│                      │   │     Misafir · Salt görüntüleme     │     │
│                      │   └────────────────────────────────────┘     │
│                      │                                              │
│                      │        ( Yönetici Ekle + )                   │
└──────────────────────┴──────────────────────────────────────────────┘
```

- Sol panel: `--brand-red`, tam yükseklik, logo ortada; `<1024px` altında panel gizlenir (mobilde üstte küçük logo).
- Kullanıcı kartı: beyaz, yuvarlatılmış, sol tarafta 44 px avatar dairesi (admin: `--accent-soft` + ★ `--accent`; misafir: `--green-soft` + ● `--green`), sağda ince `>` ok (admin kırmızı, misafir yeşil).
- Kart metni: isim `600` 15 px; alt satır `12px` `--text-muted`.
- Misafir kartına tıklandığında **doğrudan** panel açılır (şifre yok).
- "Yönetici Ekle +": `--accent` dolgu, beyaz metin, pill, genişlik kartlarla aynı, ortalanmış.

## 5. Ekran 2 — Yönetici şifresi (aynı sayfada genişleyen panel)

- Seçili yönetici kartı `2px solid var(--accent)` kenarlıkla vurgulanır; kartın altında **şifre paneli** açılır (yine turuncu kenarlıklı beyaz kart).
- Şifre paneli başlığı: avatar + isim + "Yönetici", sağda `— Değiştir` bağlantısı (seçimi sıfırlar).
- Alan: `Şifre` etiketi, 44 px input, sağda göz ikonu (göster/gizle).
- Buton: `Giriş Yap` (kapı ikonu + metin), tam genişlik, `--accent`.
- Hatalı şifre: input altında 12 px `--danger` mesaj, panel sallanmaz (animasyon yok), buton tekrar aktif.
- `Enter` girişi tetikler; istek sürerken buton spinner + `disabled`.
- Misafir kartı bu ekranda görünmeye devam eder (hızlı geçiş için).

## 6. Ekran 3 — Üretim Takip Paneli

### Üst bar
- Zemin `--cream-deep`, alt çizgi `--border`.
- Sol: 32 px avatar (admin ★), üstünde `Yönetici` etiketi (10 px büyük harf), altında karşılama: **"Küçük ölçekli üretim girişi yapıldı, hoş geldin Ayşe."** (Metin dinamik: admin → "Yönetici olarak giriş yapıldı, hoş geldin {ad}."; misafir → yeşil rozet + "Misafir olarak giriş yapıldı. Sadece görüntüleme modundasınız.")
- Orta: geniş arama alanı — sol büyütçe ikonu, placeholder **"Model ya da tarih ara..."**, sağda yenile ikonu (arama/filtre sıfırlama).
- Sağ: takvim ikonu (tarih filtresi), **`+ Ekle`** turuncu pill (yalnızca admin).

### Sol kolon (ana içerik)
1. Başlık bloğu: `Üretim Takip Paneli` (28 px `800`) + alt satır `Günlük üretim kontrolüne kayıtlar`; sağda saat ikonu + canlı tarih-saat (`23 Ağustos 2026 14:30:35`).
2. **YAPILACAKLAR** paneli: başlıkta kırmızı nokta + adet rozeti; sütun başlıkları `Model | Adet | 2.Kal | Tarih`; satırlar beyaz, checkbox solda; admin dışında checkbox render edilmez.
3. **BİTMİŞLER** paneli: yeşil nokta + rozet; sütunlar `Model | Adet | 2.Kal | Bitiş`; satır sonunda düzenle/sil (admin).
4. **GEÇMİŞ** paneli: başlıkta segment kontrol `Dün | Bugün | 1 Ay` (seçili olan turuncu pill) ve `Tarih` etiketi; sütunlar `Model | Adet | 2.Kal | Tamamlanma`.
- Paneller arası boşluk 16 px; her panel kendi içinde kaydırılır (max ~40vh), başlık satırı sabit (`sticky`).

### Sağ kolon (widget'lar, 360 px sabit genişlik, `xl` altında alta iner)
1. **NOTLAR**: başlık + kalem ikonu; içinde tek satır input (`...` placeholder) ve **`+ Ekle`** turuncu buton; altında not listesi (checkbox, metin, tarih, yazan kişi, sil). Misafirde input ve buton yok.
2. **RAPOR ÖZETİ** (şablonda "Haftalık Rapor" — yazılı talimat gereği **günlük** olacak, bkz. §8 çelişkiler):
   - `Hatalı ürünler %` + ince ilerleme çubuğu + sağda büyük turuncu yüzde
   - `Toplam Üretim (Adet)` + sağda değer
   - `2. Kalite Oranı` + sağda turuncu yüzde
   - Değerler backend'den (`/stats/summary`).
3. **SON 7 GÜNLÜK ÜRETİM**: Recharts ScatterChart, X = defo oranı %, Y = üretim adedi; noktalar turuncu, hover'da model adı tooltip, tıklayınca kayıt detayı. Alt eksende gün etiketleri (`12 Ağu ... 18 Ağu`).

### Alt aksiyonlar
- Sağ altta sabit **`WhatsApp Gönder`** butonu (admin). Misafirde yok.

## 7. Misafir (yeşil) teması
Aynı yerleşim, token değişimi:
`--brand-red → --green-dark #2F7D4F`, `--accent → #3E9E5B`, `--cream → #F4FAF5`, `--cream-deep → #E7F4EA`, `--border → #D3E8D8`, `--accent-soft → #DEF1E3`.
Üst barda kalıcı **"Sadece görüntüleme"** rozeti (yeşil, kilit ikonu) ve karşılama metni. Yazma ile ilgili hiçbir kontrol görünmez.

## 8. Şablon ile yazılı talimat arasındaki çelişkiler

| # | Şablon | Yazılı talimat | Önerim |
|---|---|---|---|
| 1 | "HAFTALIK RAPOR" kartı, ilerleme çubuğu | §8 "haftalık rapor kaldırıldı, günlük raporlama" | Kart adı **"GÜNLÜK RAPOR"**, veriler bugüne göre; görsel düzen şablondaki gibi kalır |
| 2 | "SON 7 GÜNLÜK ÜRETİM" alanında çubuk/çizgi izlenimi | §9 "Scatter Plot zorunlu" | **Scatter** uygulanır; kart başlığı ve konumu şablondaki gibi |
| 3 | Panelde 3 blok: Yapılacaklar / Bitmişler / Geçmiş | §8 ayrı "Raporlama" bölümü, 2 görünüm + 2 sekme | Panelde şablondaki **Geçmiş** özeti kalır; üst bardaki "Raporlar" bağlantısı tam günlük rapor sayfasını (Tamamlananlar / Oluşturulanlar sekmeleri) açar |
| 4 | Arama çubuğu tek satır | §5 arama + tarih filtresi | Arama çubuğu + sağdaki takvim ikonu aynı işlevi görür; ayrı görünür DatePicker yerine ikon → popover takvim |
| 5 | "1 Ay" segmenti | §8 "Bugün / Dün / takvim" | Segmentler `Dün | Bugün | 1 Ay`; takvim ikonuyla serbest tarih seçimi |

Bu beş madde onaylanırsa Aşama 3 birebir bu referansa göre yapılır.
