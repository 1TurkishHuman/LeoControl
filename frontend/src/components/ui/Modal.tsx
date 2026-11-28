import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

interface ModalProps {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Maks genişlik sınıfı (Tailwind) */
  widthClass?: string;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Erişilebilir modal: Esc ve dış tık kapatır, odak tuzağı uygular,
 * kapanınca odağı tetikleyen öğeye döndürür.
 *
 * ÖNEMLİ (düzeltilen hata): Effect yalnızca `open` değişince çalışır.
 * `onClose` bir ref üzerinden okunur; aksi halde üst bileşen her render
 * ettiğinde (örn. saniyelik saat) effect yeniden çalışıp odağı kapatma
 * butonuna zorluyor ve `body` kaydırma kilidini aç/kapa yaparak sayfayı
 * titretiyordu.
 */
export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  widthClass = "max-w-[560px]",
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  // Güncel onClose'u her zaman ref'ten oku → effect bağımlılığı olmaktan çıkar.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const getFocusable = () =>
      Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? []);

    const timer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      // Kullanıcı bu arada bir alana tıkladıysa odağını ÇALMA.
      if (panel.contains(document.activeElement)) return;
      const preferred = panel.querySelector<HTMLElement>("[data-autofocus]");
      (preferred ?? panel).focus();
    }, 30);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;

      const items = getFocusable();
      if (items.length === 0) return;

      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === firstItem || active === panelRef.current)) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && active === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      const target = previouslyFocused.current;
      if (target && document.contains(target)) {
        target.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[rgba(31,27,24,0.38)] p-4 py-8 sm:items-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        tabIndex={-1}
        className={`w-full ${widthClass} rounded-2xl border border-line bg-surface shadow-[0_18px_50px_rgba(31,27,24,.18)] focus:outline-none`}
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <h2 id="modal-title" className="text-[15px] font-bold text-ink">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-[12px] text-muted">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Pencereyi kapat"
            className="rounded-full p-1.5 text-muted transition-colors hover:bg-cream-deep hover:text-ink"
          >
            <X size={16} />
          </button>
        </header>
        <div className="max-h-[70vh] overflow-y-auto px-4 py-3.5">{children}</div>
        {footer && (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-4 py-3">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
