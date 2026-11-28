/**
 * WhatsApp mesaj taslağı — saf (pure) durum mantığı.
 *
 * NEDEN AYRI MODÜL:
 * Kullanıcı mesajı elle düzenlediğinde, otomatik şablonun bu düzenlemeyi
 * EZMEMESİ gerekir. Bu kural tek yerde, DOM'dan bağımsız tutulur; böylece
 * birim testleriyle doğrulanabilir.
 *
 * Kurallar:
 *  - Taslak "temiz" (isDirty=false) ise seçim değişince şablondan yeniden üretilir.
 *  - Taslak "kirli" (isDirty=true) ise kullanıcının metni KORUNUR.
 *  - "Sıfırla" ile her zaman şablona dönülebilir.
 */

import type { ProductionItem } from "./types";
import { buildWhatsAppMessage, type WhatsAppMessageContext } from "./whatsappMessage";

export interface WhatsAppDraft {
  /** Kullanıcının gördüğü/düzenleyebileceği metin */
  text: string;
  /** Kullanıcı elle değiştirdi mi? */
  isDirty: boolean;
}

/** Otomatik (şablon) metni üretir. */
export function buildTemplateText(
  item: ProductionItem | null,
  context: WhatsAppMessageContext = {},
): string {
  return item ? buildWhatsAppMessage(item, context) : "";
}

/** Yeni taslak: şablondan üretilmiş, temiz. */
export function createDraft(
  item: ProductionItem | null,
  context: WhatsAppMessageContext = {},
): WhatsAppDraft {
  return { text: buildTemplateText(item, context), isDirty: false };
}

/**
 * Kayıt seçimi değiştiğinde yeni taslak.
 * - Temiz taslak → şablondan yeniden üretilir.
 * - Kirli taslak → kullanıcının metni korunur (isDirty=true kalır).
 */
export function draftForSelection(
  previous: WhatsAppDraft,
  item: ProductionItem | null,
  context: WhatsAppMessageContext = {},
): WhatsAppDraft {
  if (previous.isDirty) {
    return previous;
  }
  return createDraft(item, context);
}

/** Kullanıcı metni düzenledi. */
export function applyEdit(draft: WhatsAppDraft, text: string): WhatsAppDraft {
  // Aynı metin gelirse gereksiz yeni nesne üretme (gereksiz render önlenir).
  if (draft.text === text) return draft;
  return { text, isDirty: true };
}

/** Şablona geri dön (kullanıcı düzenlemesini at). */
export function resetToTemplate(
  item: ProductionItem | null,
  context: WhatsAppMessageContext = {},
): WhatsAppDraft {
  return createDraft(item, context);
}

/** Boşluklardan oluşan mesaj gönderilemez. */
export function isDraftSendable(draft: WhatsAppDraft): boolean {
  return draft.text.trim().length > 0;
}

/** Gönderim için kullanılacak nihai metin (baş/son boşluk temizlenir). */
export function draftPayload(draft: WhatsAppDraft): string {
  return draft.text.trim();
}
