# API Sözleşmesi (taslak)

Temel yol: `/api/v1` · Kimlik: HttpOnly cookie (`access_token`) · Hata formatı: `{ "detail": string, "code"?: string }`

## Auth
| Metot | Yol | Yetki | Açıklama |
|---|---|---|---|
| GET | `/auth/setup-status` | herkes | `{needs_setup}` — hiç aktif admin yoksa true |
| POST | `/auth/setup` | herkes (yalnızca needs_setup) | `{username,password}` → ilk yönetici; zaten varsa `409` |
| POST | `/auth/login` | herkes | `{username,password}` → kullanıcı + cookie |
| POST | `/auth/guest-login` | herkes | Şifresiz misafir oturumu (yalnızca `guest` rolü) |
| GET | `/auth/users` | herkes | Giriş ekranı listesi: aktif yönetici adları + sabit Misafir (parola/başka bilgi yok) |
| POST | `/auth/logout` | oturum | cookie siler |
| GET | `/auth/me` | oturum | giriş yapan kullanıcı (role, username) |
| POST | `/auth/admin-mode/verify` | herkes | Onaylayan adminin kimliği → 5 dk `admin_approval` cookie |
| GET | `/auth/admin-mode/status` | — | Onay penceresinin kalan süresi |
| POST | `/auth/admin-mode/exit` | — | Onay cookie'sini siler |

## Kullanıcı / yönetici yönetimi
| Metot | Yol | Yetki | Açıklama |
|---|---|---|---|
| GET | `/users?role=admin` | onay cookie'si | Aktif + pasif yönetici listesi (ad, durum, oluşturulma) |
| POST | `/users/admin` | onay cookie'si | `{username,password}` → yeni yönetici; `409 USERNAME_EXISTS` |
| DELETE | `/users/{id}` | onay cookie'si | `is_active=false`; son aktif admin ise `409 LAST_ADMIN`; kendisi ise `400 SELF_DELETE` |
| GET | `/admin-approvals` | admin | Onay/denetim geçmişi |

> Not: Onay cookie'si (`admin_approval`, 5 dk, HttpOnly) oturum cookie'sinden bağımsızdır. Misafir oturumuyla bu uçlara erişilemez.

## Üretim
| Metot | Yol | Yetki | Açıklama |
|---|---|---|---|
| GET | `/production` | herkes | `?status=&q=&date=&limit=&offset=` (q: model adı, date: gün) |
| GET | `/production/{id}` | herkes | detay + created_by/updated_by isimleri |
| POST | `/production` | admin | `{model_name,quantity,second_quality_count}` → yapılacak |
| PATCH | `/production/{id}` | admin | alan güncelleme + history |
| PATCH | `/production/{id}/status` | admin | `{status:'bitmis'|'yapilacak'}`; bitmişte completed_date set, geri alınca null + history |
| DELETE | `/production/{id}` | admin | onay frontend'de; history'ye 'silindi' yazılır |
| GET | `/production/{id}/history` | herkes | değişiklik geçmişi |

## Notlar
| Metot | Yol | Yetki |
|---|---|---|
| GET | `/notes` | herkes |
| POST | `/notes` | admin |
| PATCH | `/notes/{id}` | admin (`note_text` ve/veya `is_completed`) |
| DELETE | `/notes/{id}` | admin |

## Raporlar
| Metot | Yol | Yetki | Açıklama |
|---|---|---|---|
| GET | `/reports/daily?date=YYYY-MM-DD&tab=created|completed` | herkes | Aynı ekranda iki sekme: o gün **oluşturulanlar** ve o gün **tamamlananlar** |
| GET | `/reports/items/{id}` | herkes | Seçilen öğenin günlük rapor kartı (defo oranı dahil) |

## İstatistik
| Metot | Yol | Yetki | Açıklama |
|---|---|---|---|
| GET | `/stats/summary` | herkes | `{total_production, total_second_quality, defect_rate, today_production, pending_count, completed_count}` — `today_production` **tamamlanma tarihine** göre |
| GET | `/stats/last-7-days` | herkes | `[{id, model_name, quantity, second_quality_count, defect_rate, date, status}]` — scatter noktaları |

## Hareketler (denetim kaydı)
| Metot | Yol | Yetki | Açıklama |
|---|---|---|---|
| GET | `/activity?limit=15` | oturum | Son hareketler: giriş/çıkış, ekleme, güncelleme, silme, tamamlama |

Kayıt alanları: `{id, username, action, entity, entity_id, detail, created_date}`.
`action`: `giris | cikis | ekleme | guncelleme | silme | tamamlama | geri_alma`
`entity`: `oturum | uretim | not | yonetici`

## Sağlık / sistem
| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/health` | DB bağlantısı dahil sağlık kontrolü (auth gerektirmez) |

## Sözleşme notları
- Silme yanıtı `204`. Tüm liste yanıtları `{items, total, limit, offset}`.
- Tarih parametreleri `YYYY-MM-DD`, sunucu `Europe/Istanbul` gün sınırına çevrilir.
- `403` yalnızca yetki, `401` oturum yok/geçersiz, `422` doğrulama, `409` eşzamanlılık/çakışma.
- WhatsApp için backend ucu **yok**: mesaj istemcide üretilir ve düzenlenir, veri mevcut `/production` yanıtından gelir.
  - Şablon: `frontend/src/services/whatsappMessage.ts` (tek fonksiyon)
  - Düzenleme/koruma mantığı: `frontend/src/services/whatsappDraft.ts`
  - Kullanıcı mesajı elle düzenlerse, kayıt seçimi değişse bile metin korunur;
    "Şablondan yenile" ile otomatik metne dönülür.
