import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Copy, MessageCircle, RotateCcw, Send } from "lucide-react";
import { Button } from "./ui/Button";
import { EmptyState, SkeletonRows } from "./ui/EmptyState";
import { Modal } from "./ui/Modal";
import { useToast } from "../contexts/ToastContext";
import { useProductionList } from "../hooks/useProduction";
import { copyToClipboard } from "../services/clipboard";
import { formatNumber } from "../services/format";
import type { ProductionItem } from "../services/types";
import { buildWhatsAppUrl } from "../services/whatsappMessage";
import {
  applyEdit,
  createDraft,
  draftForSelection,
  draftPayload,
  isDraftSendable,
  resetToTemplate,
  type WhatsAppDraft,
} from "../services/whatsappDraft";

interface WhatsAppModalProps {
  open: boolean;
  onClose: () => void;
  senderName?: string;
}

/**
 * WhatsApp gönderim paneli (yalnızca yönetici).
 *
 * - Sol: yapılacaklar listesi, kayıt seçimi
 * - Sağ: DÜZENLENEBİLİR mesaj alanı (textarea)
 *
 * Mesaj otomatik GÖNDERİLMEZ: panoya kopyalanır, WhatsApp Web açılır,
 * gönderimi kullanıcı kendisi yapar.
 *
 * Kullanıcı mesajı elle düzenlerse, kayıt değiştirildiğinde bu düzenleme
 * korunur (bkz. services/whatsappDraft.ts). İstenirse "Şablondan yenile" ile
 * otomatik metne dönülür.
 */
export function WhatsAppModal({ open, onClose, senderName }: WhatsAppModalProps) {
  const toast = useToast();
  const pendingQuery = useProductionList({ status: "yapilacak" });

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [draft, setDraft] = useState<WhatsAppDraft>({ text: "", isDirty: false });
  const [manualCopy, setManualCopy] = useState<string | null>(null);
  const [showEmptyWarning, setShowEmptyWarning] = useState(false);

  const items = pendingQuery.data?.items ?? [];
  const selected: ProductionItem | null =
    items.find((item) => item.id === selectedId) ?? items[0] ?? null;

  const context = useMemo(() => ({ senderName }), [senderName]);

  // Modal ilk açıldığında: seçili kayda göre taslağı üret
  useEffect(() => {
    if (!open) {
      setSelectedId(null);
      setDraft({ text: "", isDirty: false });
      setManualCopy(null);
      setShowEmptyWarning(false);
      return;
    }

    const first = pendingQuery.data?.items?.[0] ?? null;
    if (first && selectedId === null) {
      setSelectedId(first.id);
      setDraft(createDraft(first, context));
    }
    // pendingQuery.data geldiginde bir kez kur
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pendingQuery.data]);

  // Seçim değişince: kirli değilse şablondan yenile, kirliyse koru
  useEffect(() => {
    if (!open || !selected) return;
    setDraft((previous) => {
      const next = draftForSelection(previous, selected, context);
      return next === previous ? previous : next;
    });
    setManualCopy(null);
  }, [open, selected, context]);

  const sendable = isDraftSendable(draft);

  const handleReset = useCallback(() => {
    setDraft(resetToTemplate(selected, context));
    setShowEmptyWarning(false);
    toast.success("Mesaj şablondan yeniden oluşturuldu.");
  }, [selected, context, toast]);

  async function handleSend() {
    // Boş mesaj kontrolü — anlaşılır uyarı
    if (!sendable) {
      setShowEmptyWarning(true);
      toast.error("Mesaj boş. Göndermeden önce bir metin yazın.");
      return;
    }

    const payload = draftPayload(draft);

    const copied = await copyToClipboard(payload);
    if (!copied) {
      setManualCopy(payload);
      toast.error(
        "Panoya kopyalama tarayıcı tarafından engellendi. Metni aşağıdan elle kopyalayın.",
      );
      return;
    }

    const url = buildWhatsAppUrl(payload);

    // "noopener" ile window.open null döner (spec). Bu yüzden normal açıp
    // opener'ı null yapıyoruz: hem engelleme tespiti hem izolasyon sağlanır.
    const opened = window.open(url, "_blank");
    if (opened) {
      opened.opener = null;
    } else {
      setManualCopy(payload);
      toast.error(
        "WhatsApp Web açılamadı (açılır pencere engellenmiş olabilir). Mesaj panoya kopyalandı.",
      );
      return;
    }

    toast.success("Mesaj panoya kopyalandı ve WhatsApp Web açıldı. Gönderimi siz onaylayın.");
  }

  function selectItem(item: ProductionItem) {
    setSelectedId(item.id);
    setManualCopy(null);
    setShowEmptyWarning(false);
  }

  const charCount = draft.text.length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="WhatsApp mesajı gönder"
      description="Mesajı düzenleyebilirsiniz. Otomatik gönderilmez; kopyalanır ve WhatsApp Web açılır."
      widthClass="max-w-[760px]"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Kapat
          </Button>
          <Button
            onClick={() => void handleSend()}
            disabled={!selected || !sendable}
            icon={<Send size={15} />}
          >
            Kopyala ve WhatsApp'ı Aç
          </Button>
        </>
      }
    >
      {items.length === 0 && !pendingQuery.isLoading ? (
        <EmptyState message="Yapılacak üretim kaydı yok. Gönderilecek mesaj bulunmuyor." />
      ) : (
        <div className="grid gap-3 md:grid-cols-[210px_1fr]">
          {/* Sol: yapılacaklar listesi */}
          <div className="min-w-0">
            <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.05em] text-muted">
              Yapılacaklar
            </p>
            <div className="max-h-[260px] overflow-y-auto rounded-lg border border-line">
              {pendingQuery.isLoading ? (
                <SkeletonRows rows={3} columns={2} />
              ) : (
                <ul className="divide-y divide-line/60">
                  {items.map((item) => {
                    const active = selected?.id === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => selectItem(item)}
                          aria-pressed={active}
                          className={[
                            "w-full px-2.5 py-2 text-left transition-colors",
                            active ? "bg-accent-soft/50" : "hover:bg-cream-deep/60",
                          ].join(" ")}
                        >
                          <span className="block truncate text-[12px] font-semibold text-ink">
                            {item.model_name}
                          </span>
                          <span className="tnum block text-[10.5px] text-muted">
                            {formatNumber(item.quantity)} adet
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Sağ: düzenlenebilir mesaj */}
          <div className="min-w-0">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
              <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.05em] text-muted">
                <MessageCircle size={12} aria-hidden />
                Mesaj (düzenlenebilir)
              </p>

              <div className="flex items-center gap-2">
                <span className="tnum text-[10px] text-muted">{charCount} karakter</span>
                {draft.isDirty && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-accent transition-colors hover:bg-accent-soft/40"
                    title="Otomatik oluşturulan metne dön"
                  >
                    <RotateCcw size={10} aria-hidden />
                    Şablondan yenile
                  </button>
                )}
              </div>
            </div>

            <textarea
              value={draft.text}
              onChange={(event) => {
                setDraft((previous) => applyEdit(previous, event.target.value));
                setManualCopy(null);
                if (showEmptyWarning && event.target.value.trim()) setShowEmptyWarning(false);
              }}
              aria-label="WhatsApp mesaj metni"
              spellCheck={false}
              className={[
                "min-h-[168px] w-full resize-y rounded-lg border p-2.5 font-sans text-[12.5px] leading-relaxed text-ink",
                "focus:outline-none focus:ring-2",
                showEmptyWarning
                  ? "border-bad bg-bad-soft/20 focus:border-bad focus:ring-bad/20"
                  : "border-line bg-cream-deep/40 focus:border-accent focus:ring-accent/20",
              ].join(" ")}
            />

            {showEmptyWarning && (
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-bad">
                <AlertTriangle size={12} aria-hidden />
                Mesaj boş olamaz. Lütfen bir metin yazın veya şablondan yenileyin.
              </p>
            )}

            {draft.isDirty && (
              <p className="mt-1.5 rounded-lg bg-accent-soft/40 px-2.5 py-1.5 text-[10.5px] leading-snug text-ink">
                Mesajı siz düzenlediniz. Farklı bir kayıt seçseniz bile bu metin korunur.
                Otomatik metne dönmek için <strong>Şablondan yenile</strong>'ye basın.
              </p>
            )}

            {manualCopy && (
              <div className="mt-2 rounded-lg bg-bad-soft p-2">
                <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-bad">
                  <Copy size={12} aria-hidden />
                  Panoya kopyalanamadı — metni seçip elle kopyalayın
                </p>
                <textarea
                  readOnly
                  value={manualCopy}
                  onFocus={(event) => event.currentTarget.select()}
                  aria-label="Elle kopyalanacak mesaj"
                  className="h-24 w-full resize-none rounded border border-bad/30 bg-surface p-2 text-[11.5px] text-ink"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
