# Varlık Dosyaları

Bu klasöre kullanıcı tarafından sağlanan görseller eklenir. Kod, dosya varsa otomatik kullanır.

## logo/

- `leo-lion.png` **veya** `leo-lion.svg` — aslan başı logosu.
- Saydam veya düz arka planlı, **kare** (1:1) olmalı.
- Önerilen boyut: 512×512 px (2× çözünürlük için).
- Beyaz daire arka planı CSS ile eklenir; dosyada daire olmasına gerek yok.
- Dosya yoksa `Logo` bileşeni nötr yer tutucu (metin markası) gösterir.

> **Durum:** Logo sohbet eki olarak gönderildi ancak dosya olarak diske yazılmadı.
> Dosyayı bu klasöre `leo-lion.png` adıyla bıraktığınızda kod değişikliği gerekmeden devreye girer.

## reference/

Tasarım şablonları (sadece dokümantasyon amaçlı, build'e dahil edilmez):

- `login-01.png` — hesap seçimi ekranı
- `login-02.png` — yönetici şifre paneli
- `dashboard-01.png` — üretim takip paneli

## fonts/

Poppins `woff2` dosyaları (`latin` + `latin-ext` alt kümeleri; Türkçe karakter desteği):

```
Poppins-400-latin.woff2        Poppins-400-latin-ext.woff2
Poppins-500-latin.woff2        Poppins-500-latin-ext.woff2
Poppins-600-latin.woff2        Poppins-600-latin-ext.woff2
Poppins-700-latin.woff2        Poppins-700-latin-ext.woff2
Poppins-800-latin.woff2        Poppins-800-latin-ext.woff2
```

CDN kullanılmaz; internet kesintisinde tipografi bozulmaz. Lisans: SIL Open Font License 1.1.
