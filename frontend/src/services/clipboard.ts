/**
 * Panoya kopyalama — LAN'da HTTPS olmadığı için dikkatli.
 *
 * `navigator.clipboard` yalnızca "secure context" (HTTPS veya localhost) çalışır.
 * Fabrikada adres http://192.168.x.x olduğu için bu API çoğu zaman YOKTUR.
 * Bu yüzden sırasıyla:
 *   1) navigator.clipboard.writeText
 *   2) gizli textarea + document.execCommand("copy")
 *   3) başarısız → false (arayüz "metni elle kopyalayın" moduna geçer)
 */

export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // izin reddedilmiş olabilir; fallback'e devam
    }
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "0";
    textarea.style.left = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
