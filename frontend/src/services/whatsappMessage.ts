/**
 * WhatsApp mesaj şablonu — TEK DEĞİŞTİRİLEBİLİR NOKTA.
 *
 * Mesajın içeriği/biçimi ileride değişecek. Bu yüzden şablon burada,
 * ayrı bir fonksiyonda tutulur; arayüz sadece bu fonksiyonu çağırır.
 * Şablonu değiştirmek için yalnızca `buildWhatsAppMessage` gövdesini düzenleyin.
 */

import type { ProductionItem } from "./types";

export interface WhatsAppMessageContext {
  /** Mesajı gönderen kullanıcının adı (imza için). */
  senderName?: string;
  /** Mesajın üretildiği an; test edilebilirlik için dışarıdan verilebilir. */
  now?: Date;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("tr-TR").format(value);
}

function formatDate(value: Date): string {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(value);
}

/**
 * Seçilen üretim kaydı için WhatsApp mesaj metnini üretir.
 * Şablonu değiştirmek istediğinizde SADECE bu fonksiyonun gövdesini düzenleyin.
 */
export function buildWhatsAppMessage(
  item: ProductionItem,
  context: WhatsAppMessageContext = {},
): string {
  const now = context.now ?? new Date();
  const lines = [
    `Merhaba, üretim durumu hakkında bilgi:`,
    ``,
    `Model: ${item.model_name}`,
    `Adet: ${formatNumber(item.quantity)}`,
    `2. Kalite: ${formatNumber(item.second_quality_count)}`,
    `Defo Oranı: %${item.defect_rate.toFixed(2).replace(".", ",")}`,
    `Durum: ${item.status === "bitmis" ? "Tamamlandı" : "Yapılacak"}`,
    ``,
    `Tarih: ${formatDate(now)}`,
  ];

  if (context.senderName) {
    lines.push(`Bilgi veren: ${context.senderName}`);
  }

  return lines.join("\n");
}

/** WhatsApp Web/uygulama bağlantısı (mesaj otomatik gönderilmez). */
export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
