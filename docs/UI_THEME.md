# Arayüz Tasarım Sistemi — Tokenlar ve Bileşenler

Bu doküman **tasarım tokenları, bileşen stilleri, logo ve erişilebilirlik** kurallarını tanımlar.
**Ekran yerleşimleri için tek kaynak:** [DESIGN_REFERENCE.md](DESIGN_REFERENCE.md) (mockup analizi + çelişki kararları).

Aşama 3'te arayüz bu iki dokümana birebir uyar.

---

## 1. Renk tokenları

### Yönetici teması
| Token | Değer | Kullanım |
|---|---|---|
| `--brand-red` | `#BF3C26` | giriş ekranı sol paneli, marka rengi |
| `--brand-red-dark` | `#A93422` | panel hover / kenar |
| `--accent` | `#FB7036` | birincil buton, seçili kart kenarı, aktif sekme |
| `--accent-hover` | `#EF5F27` | buton hover |
| `--accent-soft` | `#FFCCBC` | yönetici avatar zemini |
| `--cream` | `#FFFDE7` | sayfa arka planı |
| `--cream-deep` | `#FFF8E1` | üst bar, panel başlıkları |
| `--surface` | `#FFFFFF` | kart, tablo satırı, input |
| `--border` | `#F0E2C0` | kart kenarı, tablo ayırıcı |
| `--text` | `#1F1B18` | başlık, model adı |
| `--text-muted` | `#8A7C6A` | alt başlık, sütun başlığı |
| `--green` | `#3E9E5B` | bitmişler noktası, misafir |
| `--green-soft` | `#E4F3E7` | misafir avatar zemini |
| `--danger` | `#D14343` | hata, yapılacaklar noktası, silme |

### Misafir teması (`<html data-theme="guest">`)
| Token | Değer |
|---|---|
| `--brand-red` | `#2F7D4F` |
| `--brand-red-dark` | `#26663F` |
| `--accent` | `#3E9E5B` |
| `--accent-hover` | `#348A4E` |
| `--accent-soft` | `#DEF1E3` |
| `--cream` | `#F4FAF5` |
| `--cream-deep` | `#E7F4EA` |
| `--border` | `#D3E8D8` |
| `--text` | `#16311F` |
| `--text-muted` | `#6B8574` |

Renk tek başına anlam taşımaz: misafirde üst barda kalıcı **"Sadece görüntüleme"** rozeti (kilit ikonu + metin) bulunur.

---

## 2. Tipografi

- **Poppins** — yerel `woff2`, CDN yok. Dosyalar: `frontend/src/assets/fonts/Poppins-{400,500,600,700,800}-{latin,latin-ext}.woff2` (**kuruldu, 10 dosya**).
- `latin-ext` alt kümesi Türkçe karakterleri (ş, ğ, ı, İ, ö, ü, ç) kapsar.
- Ölçek:
  | Rol | Boyut / Ağırlık |
  |---|---|
  | Marka başlığı (`Leo Control`) | 30 px / 800, `letter-spacing: -0.5px` |
  | Sayfa başlığı (`Üretim Takip Paneli`) | 28 px / 800, `-0.5px` |
  | Bölüm alt başlığı | 20 px / 700 |
  | Kart başlığı (BÜYÜK HARF) | 11 px / 700, `.08em` |
  | Gövde | 14 px / 500 |
  | Tablo hücresi | 13 px / 500 |
  | Sütun başlığı | 11 px / 600, `--text-muted`, `.04em` |
  | Yardımcı metin | 12 px / 500 |
- Sayısal alanlar `font-variant-numeric: tabular-nums`, sağa hizalı.

---

## 3. Ölçü, şekil, gölge

| Öğe | Değer |
|---|---|
| Kart yarıçapı | 14 px |
| Buton / input yarıçapı | 999 px (pill) |
| Küçük ikon buton | 8 px |
| Kart kenarı | `1px solid var(--border)` |
| Gölge | `0 1px 2px rgba(31,27,24,.04)` (tek seviye; mockup'a sadık, ağır gölge yok) |
| Kart iç boşluk | 14–16 px |
| Buton yüksekliği | 44 px (form/CTA), 32 px (üst bar mini) |
| Tablo satır yüksekliği | 44 px |
| Panel arası boşluk | 16 px |
| Geçiş süresi | 120 ms (`prefers-reduced-motion` → 0) |

---

## 4. Bileşen kütüphanesi (`components/ui/`)

| Bileşen | Kurallar |
|---|---|
| `Button` | Varyantlar: `primary` (accent dolgu, beyaz 600), `secondary` (beyaz + border), `danger` (danger metin/kenar, hover `#FBE9E4`), `ghost`. `loading` → spinner + `disabled`. İkon + metin arası 6 px. |
| `IconButton` | 32×32, yuvarlak, `aria-label` zorunlu. |
| `Input` / `NumberInput` | 44 px, beyaz, 1 px border; odakta `--accent` 1 px + 3 px `rgba(244,116,59,.18)` halka; hata durumunda `--danger` kenar + 12 px alt mesaj. Etiket her zaman görünür (11 px, 600). |
| `Select` | Input ile aynı ölçü. |
| `Checkbox` | 18 px, 5 px yarıçap, işaretliyken `--accent` dolgu + beyaz tik; yalnız yöneticide render edilir. |
| `Modal` | Beyaz, 16 px yarıçap, maks 560 px, `rgba(31,27,24,.35)` karartma, Esc + dış tık kapatır, odak tuzağı, `role="dialog" aria-modal="true"`. Dikey taşarsa gövde kaydırılır, başlık/alt buton sabit. |
| `ConfirmDialog` | `Modal` üzerine kurulu; başlık + etkilenen kaydın adı + `Vazgeç` / `Sil` (danger). |
| `Table` | Yatay çizgi `--border`, dikey çizgi yok, zebra yok, başlık satırı `sticky`, boş durum satırı, `overflow-x-auto` sarmalayıcı. |
| `Badge` | Durum: `yapilacak` → `--accent-soft`/`--accent`; `bitmis` → `--green-soft`/`--green`. 11 px, pill. |
| `Toast` | Sağ üst, beyaz kart + sol renk şeridi (başarı `--green`, hata `--danger`), 4 sn, kapatılabilir, `role="status"`. Aynı anda en fazla 3. |
| `EmptyState` | 12 px `--text-muted` metin + isteğe bağlı aksiyon bağlantısı. |
| `Skeleton` | Liste/tablo yüklenirken 3 satır gri blok; spinner yerine tercih edilir. |
| `Logo` | `assets/logo/leo-lion.{png,svg}` arar; yoksa `Leo Control` metin markası gösterir (kırık görsel ikonu yok). |

### Etkileşim kuralları
- Her mutasyon sonrası toast; hata mesajı backend `detail` metnini gösterir.
- İstek sürerken buton `disabled` + spinner → çift kayıt engellenir.
- Silme ve geri alma işlemleri `ConfirmDialog` ister.
- Misafirde `+ Ekle`, düzenle/sil, checkbox, not formu, **WhatsApp butonu** render edilmez; salt-okunur rozet gösterilir.
- Form doğrulaması istemcide anında, sunucu hatası (422) alan altında gösterilir.

---

## 5. Logo

| Konu | Karar |
|---|---|
| Yol | `frontend/src/assets/logo/leo-lion.png` (veya `.svg`) |
| Format | Saydam zemin, kare (1:1), ≥512 px |
| Zemin | Beyaz daire **CSS** ile (`background:#fff; border-radius:50%`), dosyada daire yok |
| Giriş paneli | Daire çapı `clamp(160px, 22vh, 240px)`, logo %82 doluluk, `object-fit: contain` |
| Üst bar / favicon | 32 px / 64 px |
| Tek kaynak | `frontend/src/services/brand.ts` → `BRAND.logo` |
| Durum | **Dosya bekleniyor** — detay: `frontend/src/assets/README.md` |

Sohbet eki olarak gönderilen logo diske yazılmadığı için kopyalanamadı; elle çizilen vektör denemeleri referansa yaklaşmadığından kullanılmadı ve silindi.

---

## 6. Erişilebilirlik

- Tüm ikon butonlarında `aria-label`; input'larda görünür `label`.
- Kontrast: `--text`/`--cream` ≈ 13:1; `--accent` üzerinde beyaz 14 px/600 buton metni için ≥ 3.2:1, küçük metinlerde `--accent-hover` kullanılır.
- Odak halkası her etkileşimli öğede görünür (`:focus-visible`).
- Tablo satırları klavye ile gezilebilir; modalda odak tuzağı ve kapanışta tetikleyiciye dönüş.
- Durum bilgisi renk + metin ile birlikte verilir.
- `prefers-reduced-motion: reduce` → tüm geçişler kapatılır.

---

## 7. Responsive kırılımlar

| Genişlik | Davranış |
|---|---|
| ≥1280 px | Sol içerik + 360 px sağ widget kolonu yan yana |
| 1024–1279 px | Widget kolonu alta iner, 3 kart yatay |
| <1024 px | Giriş ekranında sol panel gizlenir, üstte küçük logo |
| <768 px | Tek kolon; tablolar yatay kaydırılır; üst bar arama + butonlar alt satıra geçer |
