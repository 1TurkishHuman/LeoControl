import { useMemo, useState } from "react";
import { ArrowLeft, FileText, PackageSearch } from "lucide-react";
import { Link } from "react-router-dom";
import { TopBar } from "../layouts/TopBar";
import { DataTable, type Column } from "../components/ui/DataTable";
import { EmptyState, SkeletonRows } from "../components/ui/EmptyState";
import { StatusBadge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { useAuth } from "../contexts/AuthContext";
import { useDailyReport, useItemReport } from "../hooks/useStats";
import { addDays, formatDate, formatDateTime, formatNumber, formatPercent, toIsoDay } from "../services/format";
import type { ProductionItem } from "../services/types";

type Tab = "completed" | "created";

const TAB_LABELS: Record<Tab, string> = {
  completed: "Tamamlananlar",
  created: "Oluşturulanlar",
};

/**
 * Günlük rapor ekranı: aynı ekranda iki sekme + seçili öğe raporu.
 * Özet ve istatistikler tamamlanma tarihine göre hesaplanır.
 */
export function ReportsPage() {
  const { isAdmin } = useAuth();
  const [day, setDay] = useState(() => toIsoDay(new Date()));
  const [tab, setTab] = useState<Tab>("completed");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const reportQuery = useDailyReport(day, tab);
  const itemQuery = useItemReport(selectedId);

  const columns = useMemo<Column<ProductionItem>[]>(
    () => [
      {
        key: "model",
        header: "Model",
        render: (row) => (
          <span className="block max-w-[220px] truncate font-semibold text-ink" title={row.model_name}>
            {row.model_name}
          </span>
        ),
      },
      { key: "quantity", header: "Adet", numeric: true, render: (row) => formatNumber(row.quantity) },
      {
        key: "second",
        header: "2. Kalite",
        numeric: true,
        render: (row) => (row.second_quality_count === 0 ? "—" : row.second_quality_count),
      },
      { key: "status", header: "Durum", render: (row) => <StatusBadge status={row.status} /> },
      {
        key: "created",
        header: "Oluşturulma",
        render: (row) => <span className="tnum text-[11.5px]">{formatDateTime(row.created_date)}</span>,
      },
      {
        key: "completed",
        header: "Tamamlanma",
        render: (row) => <span className="tnum text-[11.5px]">{formatDateTime(row.completed_date)}</span>,
      },
      {
        key: "author",
        header: "Author",
        render: (row) => <span className="text-[11.5px] text-muted">{row.created_by_name}</span>,
      },
    ],
    [],
  );

  const report = reportQuery.data;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-cream">
      <TopBar
        search=""
        onSearchChange={() => undefined}
        day=""
        onDayChange={() => undefined}
        onRefresh={() => void reportQuery.refetch()}
        refreshing={reportQuery.isFetching}
      />

      <main className="mx-auto w-full px-3 py-3 sm:px-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-cream-deep"
          >
            <ArrowLeft size={12} aria-hidden />
            Panele dön
          </Link>

          <div>
            <h1 className="text-[18px] font-extrabold leading-tight tracking-[-0.3px] text-ink">
              Günlük Rapor
            </h1>
            <p className="text-[11px] text-muted">
              Seçilen günde tamamlanan ve oluşturulan üretim kayıtları
            </p>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDay(toIsoDay(new Date()))}
            >
              Bugün
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDay(toIsoDay(addDays(new Date(), -1)))}
            >
              Dün
            </Button>
            <label className="flex h-8 items-center gap-1 rounded-full border border-line bg-surface px-2 text-muted focus-within:border-accent">
              <input
                type="date"
                value={day}
                onChange={(event) => setDay(event.target.value)}
                aria-label="Rapor tarihi"
                className="bg-transparent text-[11px] text-ink focus:outline-none"
              />
            </label>
          </div>
        </div>

        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_320px]">
          <section className="overflow-hidden rounded-card border border-line bg-surface shadow-[var(--shadow)]">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
              <div className="flex items-center gap-2">
                <FileText size={14} className="text-accent" aria-hidden />
                <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink">
                  {TAB_LABELS[tab]}
                </h2>
                <span className="text-[11px] font-medium text-muted">
                  ({report?.items.length ?? 0})
                </span>
              </div>

              <div className="flex gap-1 rounded-full bg-cream-deep p-0.5" role="tablist">
                {(Object.keys(TAB_LABELS) as Tab[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={tab === key}
                    onClick={() => setTab(key)}
                    className={[
                      "rounded-full px-3 py-1 text-[11px] font-semibold transition-colors",
                      tab === key ? "bg-accent text-white" : "text-muted hover:bg-surface hover:text-ink",
                    ].join(" ")}
                  >
                    {TAB_LABELS[key]}
                  </button>
                ))}
              </div>
            </header>

            <div className="flex flex-wrap items-center gap-4 border-b border-line bg-cream-deep/40 px-3 py-1.5">
              <span className="text-[11px] text-muted">
                Toplam adet:{" "}
                <strong className="tnum font-semibold text-ink">
                  {formatNumber(report?.total_quantity ?? 0)}
                </strong>
              </span>
              <span className="text-[11px] text-muted">
                2. kalite:{" "}
                <strong className="tnum font-semibold text-ink">
                  {formatNumber(report?.total_second_quality ?? 0)}
                </strong>
              </span>
              <span className="text-[11px] text-muted">
                Defo oranı:{" "}
                <strong className="tnum font-semibold text-accent">
                  {formatPercent(
                    report && report.total_quantity > 0
                      ? (report.total_second_quality / report.total_quantity) * 100
                      : 0,
                  )}
                </strong>
              </span>
            </div>

            <DataTable
              columns={columns}
              rows={report?.items ?? []}
              rowKey={(row) => row.id}
              loading={reportQuery.isLoading}
              onRowClick={(row) => setSelectedId(row.id)}
              emptyMessage={
                tab === "completed"
                  ? "Bu tarihte tamamlanan kayıt yok."
                  : "Bu tarihte oluşturulan kayıt yok."
              }
            />
          </section>

          <aside className="rounded-card border border-line bg-surface p-3 shadow-[var(--shadow)]">
            <div className="mb-2 flex items-center gap-2">
              <PackageSearch size={14} className="text-accent" aria-hidden />
              <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink">
                Öğe Raporu
              </h2>
            </div>

            {selectedId === null ? (
              <EmptyState message="Detayını görmek için tablodan bir kayıt seçin." />
            ) : itemQuery.isLoading || !itemQuery.data ? (
              <SkeletonRows rows={5} columns={2} />
            ) : (
              <div className="space-y-2">
                <div className="rounded-lg bg-cream-deep px-2.5 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.05em] text-muted">
                    Model
                  </p>
                  <p className="text-[13px] font-bold text-ink">{itemQuery.data.model_name}</p>
                </div>

                <dl className="space-y-1.5">
                  <Row label="Üretim adedi" value={formatNumber(itemQuery.data.quantity)} />
                  <Row
                    label="2. kalite adedi"
                    value={formatNumber(itemQuery.data.second_quality_count)}
                  />
                  <Row
                    label="Defo oranı"
                    value={formatPercent(itemQuery.data.defect_rate)}
                    accent
                  />
                  <Row
                    label="Durum"
                    value={itemQuery.data.status === "bitmis" ? "Tamamlandı" : "Yapılacak"}
                  />
                  <Row label="Oluşturulma" value={formatDateTime(itemQuery.data.created_date)} />
                  <Row label="Tamamlanma" value={formatDateTime(itemQuery.data.completed_date)} />
                  <Row label="Oluşturan" value={itemQuery.data.created_by_name} />
                  <Row label="Son düzenleyen" value={itemQuery.data.updated_by_name ?? "—"} />
                </dl>

                {itemQuery.data.is_completed_today && (
                  <p className="rounded-lg bg-ok-soft px-2.5 py-1.5 text-[11px] font-medium text-ok">
                    Bu kayıt bugün tamamlandı.
                  </p>
                )}

                {isAdmin && (
                  <p className="text-[10px] text-muted">
                    Düzenlemek için panele dönüp ilgili satırdaki kalem simgesini kullanın.
                  </p>
                )}
              </div>
            )}
          </aside>
        </div>

        <p className="mt-3 text-[10px] text-muted">
          Raporlanan gün: <strong className="text-ink">{formatDate(day)}</strong> · Özet ve
          istatistikler tamamlanma tarihine göre hesaplanır.
        </p>
      </main>
    </div>
  );
}

function Row({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2 border-b border-line/50 pb-1 last:border-b-0">
      <dt className="text-[11px] text-muted">{label}</dt>
      <dd className={`tnum text-[12px] font-semibold ${accent ? "text-accent" : "text-ink"}`}>
        {value}
      </dd>
    </div>
  );
}
