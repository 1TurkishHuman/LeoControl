import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { Modal } from "./ui/Modal";
import { useToast } from "../contexts/ToastContext";
import { useCreateProduction, useUpdateProduction } from "../hooks/useProduction";
import { ApiError } from "../services/api";
import type { ProductionItem } from "../services/types";

interface ProductionFormModalProps {
  open: boolean;
  /** null → yeni kayıt, dolu → düzenleme */
  item: ProductionItem | null;
  onClose: () => void;
}

interface FormState {
  modelName: string;
  quantity: string;
  secondQuality: string;
}

const emptyForm: FormState = { modelName: "", quantity: "", secondQuality: "0" };

export function ProductionFormModal({ open, item, onClose }: ProductionFormModalProps) {
  const toast = useToast();
  const createItem = useCreateProduction();
  const updateItem = useUpdateProduction();

  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  const isEdit = item !== null;
  const busy = createItem.isPending || updateItem.isPending;

  useEffect(() => {
    if (!open) return;
    if (item) {
      setForm({
        modelName: item.model_name,
        quantity: String(item.quantity),
        secondQuality: String(item.second_quality_count),
      });
    } else {
      setForm(emptyForm);
    }
    setErrors({});
    setGeneralError(null);
  }, [open, item]);

  function validate(): boolean {
    const nextErrors: Record<string, string> = {};
    const quantity = Number(form.quantity);
    const secondQuality = Number(form.secondQuality);

    if (!form.modelName.trim()) {
      nextErrors.modelName = "Model adı boş bırakılamaz.";
    }
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isInteger(quantity)) {
      nextErrors.quantity = "Üretim adedi pozitif bir tam sayı olmalıdır.";
    }
    if (!Number.isFinite(secondQuality) || secondQuality < 0 || !Number.isInteger(secondQuality)) {
      nextErrors.secondQuality = "2. kalite adedi negatif olamaz.";
    } else if (Number.isFinite(quantity) && secondQuality > quantity) {
      nextErrors.secondQuality = "2. kalite adedi toplam üretim adedinden fazla olamaz.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setGeneralError(null);
    if (!validate()) return;

    const payload = {
      model_name: form.modelName.trim(),
      quantity: Number(form.quantity),
      second_quality_count: Number(form.secondQuality),
    };

    try {
      if (isEdit && item) {
        await updateItem.mutateAsync({ id: item.id, payload });
        toast.success("Üretim kaydı güncellendi.");
      } else {
        await createItem.mutateAsync(payload);
        toast.success("Üretim kaydı eklendi.");
      }
      onClose();
    } catch (error) {
      setGeneralError(
        error instanceof ApiError ? error.message : "Kayıt işlemi tamamlanamadı.",
      );
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Üretim kaydını düzenle" : "Yeni üretim kaydı"}
      description={
        isEdit
          ? "Author bilgisi değişmez; son düzenleyen olarak siz kaydedilirsiniz."
          : "Yeni kayıt varsayılan olarak Yapılacaklar listesine eklenir."
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Vazgeç
          </Button>
          <Button
            type="submit"
            form="production-form"
            loading={busy}
            icon={<Save size={15} />}
          >
            {isEdit ? "Kaydet" : "Ekle"}
          </Button>
        </>
      }
    >
      <form id="production-form" onSubmit={handleSubmit} className="space-y-3" noValidate>
        <Input
          label="Model adı"
          value={form.modelName}
          onChange={(event) => setForm((current) => ({ ...current, modelName: event.target.value }))}
          error={errors.modelName ?? null}
          data-autofocus
          maxLength={120}
          placeholder="ornek: Klasik 3 Kapaklı"
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Üretim adedi"
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            value={form.quantity}
            onChange={(event) =>
              setForm((current) => ({ ...current, quantity: event.target.value }))
            }
            error={errors.quantity ?? null}
          />
          <Input
            label="2. kalite adedi"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={form.secondQuality}
            onChange={(event) =>
              setForm((current) => ({ ...current, secondQuality: event.target.value }))
            }
            error={errors.secondQuality ?? null}
          />
        </div>

        {form.quantity && form.secondQuality && Number(form.quantity) > 0 && (
          <p className="rounded-lg bg-cream-deep px-3 py-2 text-[11.5px] text-muted">
            Defo oranı:{" "}
            <strong className="text-ink">
              %
              {(
                (Number(form.secondQuality) / Math.max(1, Number(form.quantity))) *
                100
              )
                .toFixed(2)
                .replace(".", ",")}
            </strong>
          </p>
        )}

        {generalError && (
          <p className="rounded-lg bg-bad-soft px-3 py-2 text-[12px] font-medium text-bad">
            {generalError}
          </p>
        )}
      </form>
    </Modal>
  );
}
