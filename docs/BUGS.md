# Bilinen Hatalar ve Çözümleri (vaka kaydı)

Bu dosya, kullanıcının bildirdiği hataların **kök nedenini** ve uygulanan düzeltmeyi kaydeder.
Benzer bir belirti tekrar görülürse buradan başlayın — tahmin etmeyin, ölçün.

---

## H-1 · Model adı alanında "boşluk yanıp sönüyor" (27 Kasım 2026)

### Bildirim
> Model Adı input alanında caret görünür olduğunda imlecin bulunduğu konumdaki boşluk
> açılıyor; caret kaybolduğunda boşluk kapanıyor.

### İlk şüpheler (YANLIŞ çıktı)
- Font yüklenmiyor / fallback fonta düşüyor → **çürütüldü**: `document.fonts.check('13px Poppins')` = true,
  canvas ölçümü Poppins 67.51 px vs Segoe UI 67.81 px (0.3 px fark, görünür kayma yapmaz).
- `letter-spacing` / `font-kerning` / `text-rendering` → **çürütüldü**: hepsi `normal` / `auto`.
- CSS `:focus` kaynaklı genişlik değişimi → **çürütüldü**: yalnızca `ring` ve `border-color` değişiyor,
  `box-sizing` sabit, genişlik hesapları etkilenmiyor.
- Tarayıcı caret rendering hatası → **çürütüldü**: Playwright ekran görüntülerinde metin sınırları
  8 karede birebir aynı (sol=15, sağ=79).

### Gerçek kök neden
`components/ui/Modal.tsx` içindeki effect bağımlılığı:

```ts
useEffect(() => { ... focus yönetimi ... }, [open, onClose]);
```

`onClose` üst bileşende **her render'da yeni bir fonksiyon** olarak üretiliyordu.
Panelde saniyede bir çalışan saat bileşeni (`useLiveClock`) tüm ağacı yeniden render edince
`onClose` kimliği değişiyor → effect temizlenip yeniden kuruluyordu. Her kurulumda:

1. odak zorla modal panelin içine (kapatma butonuna) çekiliyordu,
2. `document.body.style.overflow` sırayla `"hidden"` → `""` → `"hidden"` yapılıyordu.

Ölçüm kanıtı (`focusin`/`focusout` dinleyicisi):

```
OUT INPUT → IN BUTTON|Pencereyi kapat → OUT BUTTON → IN INPUT → ...  (saniyede birkaç kez)
```

Sayfa kaydırma çubuğu her aç/kapada yer değiştirdiği için kullanıcı bunu
"imleçle senkron boşluk yanıp sönmesi" olarak gördü.

### Düzeltme (`components/ui/Modal.tsx`)
- `onClose` bir **ref** üzerinden okunur; effect bağımlılığı yalnızca `[open]` oldu.
- Effect kurulumunda `previouslyFocused` ve `previousOverflow` saklanıp temizlikte **aynen geri** konur.
- Odağı çalma koruması: panel zaten odak içeriyorsa ilk odaklama atlanır.
- `[data-autofocus]` işaretli alan varsa ona odaklanır (üretim formunda Model adı).
- `ProductionFormModal`'daki `autoFocus` yerine `data-autofocus` kullanılır (React StrictMode
  çift mount'unda da tutarlı).

### Doğrulama
| Ölçüm | Önce | Sonra |
|---|---|---|
| 3 sn'de odak kaybı | 4+ | **0** |
| Modal açılışında odak | kapatma butonu | **Model adı alanı** |
| `body.overflow` | sürekli değişiyor | açıkken `hidden`, kapanınca eski değer |
| Kapatınca odak dönüşü | rastgele | tetikleyen butona döner |

---

## H-2 · Tam ekranda sağda boşluk kalması (28 Kasım 2026)

### Bildirim
> Tam ekran yapınca sağ tarafta boşluk kalıyor.

### Kök neden
İki ayrı etken:

1. **Sert genişlik sınırı.** `main` ve üst bar sarmalayıcısı `max-w-[1400px]` ile sınırlıydı.
   1920 px ekranda içerik 1400 px'te kilitleniyor, her iki yanda 260 px boşluk kalıyordu.
2. **Kaydırma çubuğu asimetrisi.** `html` için `scrollbar-gutter` tanımlı değildi; dikey kaydırma
   çubuğu yalnızca sağda 10 px yer kapladığı için sağ boşluk soldan **10 px fazla** görünüyordu.
   Modal açılıp `body.overflow = hidden` olunca bu 10 px geri geliyor, içerik yana zıplıyordu.

### Düzeltme
```css
/* index.css */
html { scrollbar-gutter: stable both-edges; }
```
```tsx
// TopBar.tsx, DashboardPage.tsx, ReportsPage.tsx
className="mx-auto w-full max-w-[1920px] ..."
```

### Doğrulama (ölçülen)
| Ekran | Sol boşluk | Sağ boşluk | Simetrik |
|---|---|---|---|
| 1366 px | 10 | 10 | ✅ |
| 1920 px | 10 | 10 | ✅ |
| 2560 px | 320 | 320 | ✅ |

---

## H-3 · Grafik noktaları her yenilemede kayboluyor (28 Kasım 2026)

### Belirti
Ekran görüntüsünde "20 kayıt" yazıyor ama noktalar görünmüyor; bir süre sonra beliriyor.

### Kök neden
Recharts varsayılan olarak giriş animasyonu uygular. 20 saniyelik otomatik yenilemede
(`refetchInterval`) veri referansı değiştiği için animasyon her seferinde yeniden başlıyor,
noktalar kısa süreliğine görünmez oluyordu.

### Düzeltme
`ScatterCard.tsx` → `<Scatter isAnimationActive={false} ... />`

Sürekli güncellenen bir izleme panosunda animasyon bilgi kaybı yaratıyordu; kapatıldı.

---

## Metodoloji notu

Bu üç hatada da ilk akla gelen neden yanlış çıktı. İşe yarayan yaklaşım:

1. **Yeniden üret** — hatayı tarayıcıda tetikle, varsayma.
2. **Ölç** — `getComputedStyle`, canvas `measureText`, `document.fonts.check`,
   olay dinleyicileri (`focusin`/`focusout`), `getBoundingClientRect`.
3. **Şüpheyi tek tek çürüt** — hangi hipotez ölçümle düşüyorsa bırak.
4. **Düzelt, sonra aynı ölçümle doğrula** — "olmuştur" deme, sayı göster.

Özellikle: Playwright ekran görüntüleri varsayılan olarak **caret'i gizler**
(`caret: 'hide'`). Caret davranışı incelenirken `caret: 'initial'` verilmelidir,
aksi halde hata görünmez ve yanlış sonuca varılır.
