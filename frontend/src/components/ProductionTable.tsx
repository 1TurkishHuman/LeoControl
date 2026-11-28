import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { DataTable, type Column } from "./ui/DataTable";
import { StatusBadge } from "./ui/Badge";
import { useToast } from "../contexts/ToastContext";
import { useDeleteProduction, useSetCompleted } from "../hooks/useProduction";
import { ApiError } from "../services/api";
import { formatDate } from "../services/format";
import type { ProductionItem } from "../services/types";

interface ProductionTableProps {
  title: string;
  /** Yapılacaklar → kırmızı nokta, Bitmişler → yeşil nokta */
  tone: "pending" | "completed";
  items: ProductionItem[];
  total: number;
  loading: boolean;
  isAdmin: boolean;
  onEdit: (item: ProductionItem) => void;
  emptyAction?: React.ReactNode;
  /** true → kalan yüksekliği doldurur ve kendi içinde kayar (lg ve üstü) */
  fill?: boolean;
}

export function ProductionTable({
  title,
  tone,
  items,
  total,
  loading,
  isAdmin,
  onEdit,
  emptyAction,
  fill = false,
}: ProductionTableProps) {
  const toast = useToast();
  const setCompleted = useSetCompleted();
  const deleteItem = useDeleteProduction();

  const [pendingDelete, setPendingDelete] = useState<ProductionItem | null>(null);

  const dotColor = tone === "pending" ? "var(--danger)" : "var(--green)";

  async function toggle(item: ProductionItem, completed: boolean) {
    try {
      await setCompleted.mutateAsync({ id: item.id, completed });
      toast.success(
        completed
          ? `"${item.model_name}" tamamlandı olarak işaretlendi.`
          : `"${item.model_name}" yeniden yapılacaklara alındı.`,
      );
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Durum güncellenemedi.");
    }
  }

  async function handleDelete() {
    if (!pendingDelete) return;
    try {
      await deleteItem.mutateAsync(pendingDelete.id);
      toast.success(`"${pendingDelete.model_name}" kaydı silindi.`);
      setPendingDelete(null);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Kayıt silinemedi.");
      setPendingDelete(null);
    }
  }

  const columns: Column<ProductionItem>[] = [];

  if (isAdmin && tone === "pending") {
    columns.push({
      key: "check",
      header: "Bitti",
      className: "w-10",
      render: (row) => (
        <input
          type="checkbox"
          checked={false}
          disabled={setCompleted.isPending}
          onChange={() => void toggle(row, true)}
          aria-label={`${row.model_name} kaydını tamamlandı olarak işaretle`}
          className="h-[17px] w-[17px] cursor-pointer rounded-[5px] accent-[var(--accent)]"
        />
      ),
    });
  }

  columns.push(
    {
      key: "model",
      header: "Model",
      render: (row) => (
        <span className="block max-w-[220px] truncate font-semibold text-ink" title={row.model_name}>
          {row.model_name}
        </span>
      ),
    },
    {
      key: "quantity",
      header: "Adet",
      numeric: true,
      render: (row) => row.quantity,
    },
    {
      key: "second",
      header: "2. Kal",
      numeric: true,
      render: (row) => (row.second_quality_count === 0 ? "—" : row.second_quality_count),
    },
    {
      key: "status",
      header: "Durum",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "date",
      header: tone === "pending" ? "Tarih" : "Bitiş",
      render: (row) =>
        tone === "pending" ? formatDate(row.created_date) : formatDate(row.completed_date),
    },
    {
      key: "author",
      header: "Author",
      render: (row) => (
        <span className="text-[11.5px] text-muted" title={`Oluşturan: ${row.created_by_name}`}>
          {row.created_by_name}
        </span>
      ),
    },
  );

  if (isAdmin) {
    columns.push({
      key: "actions",
      header: "",
      className: "w-[74px]",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => onEdit(row)}
            aria-label={`${row.model_name} kaydını düzenle`}
            title="Düzenle"
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-cream-deep hover:text-ink"
          >
            <Pencil size={14} />
          </button>
          <button
            type="button"
            onClick={() => setPendingDelete(row)}
            aria-label={`${row.model_name} kaydını sil`}
            title="Sil"
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-bad-soft hover:text-bad"
          >
            <Trash2 size={14} />
          </button>
        </div>
      ),
    });
  }

  return (
    <section
      className={[
        "flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-[var(--shadow)]",
        fill ? "lg:min-h-0 lg:flex-1" : "shrink-0",
      ].join(" ")}
    >
      <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
        <div className="flex items-center gap-2">
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: dotColor }}
            aria-hidden
          />
          <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink">{title}</h3>
          <span className="text-[11px] font-medium text-muted">({total})</span>
        </div>

        <div className="flex items-center gap-2">{emptyAction}</div>
      </header>

      <DataTable
        columns={columns}
        rows={items}
        rowKey={(row) => row.id}
        loading={loading}
        maxHeightClass={
          fill
            ? "max-h-[clamp(120px,22dvh,320px)] overflow-y-auto lg:min-h-0 lg:max-h-none lg:flex-1 lg:overflow-y-auto"
            : "max-h-[clamp(120px,24dvh,240px)] overflow-y-auto"
        }
        emptyMessage={tone === "pending" ? "Yapılacak kayıt yok." : "Henüz tamamlanmış kayıt yok."}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Üretim kaydını sil"
        message={
          pendingDelete
            ? `"${pendingDelete.model_name}" (${pendingDelete.quantity} adet) kaydını silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`
            : ""
        }
        busy={deleteItem.isPending}
        onConfirm={() => void handleDelete()}
        onClose={() => setPendingDelete(null)}
      />
    </section>
  );
}
