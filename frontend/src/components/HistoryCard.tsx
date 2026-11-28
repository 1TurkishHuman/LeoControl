import { useMemo, useState } from "react";
import { History } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { DataTable, type Column } from "./ui/DataTable";
import { api } from "../services/api";
import { addDays, formatDate, toIsoDay } from "../services/format";
import type { DailyReport, ProductionItem, ProductionListResponse } from "../services/types";

type Range = "yesterday" | "today" | "month";

const RANGE_LABELS: Record<Range, string> = {
  yesterday: "Dün",
  today: "Bugün",
  month: "1 Ay",
};

const MONTH_DAYS = 30;

/**
 * Geçmiş kartı: Dün / Bugün / 1 Ay.
 * - Dün, Bugün → GET /reports/daily?tab=completed (tek istek)
 * - 1 Ay       → bitmiş kayıtlar tek istekte alınır, son 30 gün istemcide süzülür
 */
export function HistoryCard() {
  const [range, setRange] = useState<Range>("today");

  const query = useQuery({
    queryKey: ["reports", "history", range],
    queryFn: async (): Promise<{ items: ProductionItem[] }> => {
      const today = new Date();

      if (range === "month") {
        const response = await api.get<ProductionListResponse>(
          "/production?status=bitmis&limit=500",
        );
        const threshold = addDays(today, -(MONTH_DAYS - 1));
        threshold.setHours(0, 0, 0, 0);
        const items = response.items
          .filter((item) => {
            if (!item.completed_date) return false;
            return new Date(item.completed_date) >= threshold;
          })
          .sort((a, b) => (b.completed_date ?? "").localeCompare(a.completed_date ?? ""));
        return { items };
      }

      const day = range === "yesterday" ? toIsoDay(addDays(today, -1)) : toIsoDay(today);
      const report = await api.get<DailyReport>(`/reports/daily?day=${day}&tab=completed`);
      return { items: report.items };
    },
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const columns = useMemo<Column<ProductionItem>[]>(
    () => [
      {
        key: "model",
        header: "Model",
        render: (row) => (
          <span className="block max-w-[190px] truncate font-medium text-ink" title={row.model_name}>
            {row.model_name}
          </span>
        ),
      },
      { key: "quantity", header: "Adet", numeric: true, render: (row) => row.quantity },
      {
        key: "second",
        header: "2. Kal",
        numeric: true,
        render: (row) => (row.second_quality_count === 0 ? "—" : row.second_quality_count),
      },
      {
        key: "completed",
        header: "Tamamlanma",
        render: (row) => <span className="tnum">{formatDate(row.completed_date)}</span>,
      },
    ],
    [],
  );

  return (
    <section className="shrink-0 overflow-hidden rounded-card border border-line bg-surface shadow-[var(--shadow)]">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
        <div className="flex items-center gap-2">
          <History size={14} className="text-accent" aria-hidden />
          <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink">Geçmiş</h3>
          <span className="text-[11px] font-medium text-muted">
            ({query.data?.items.length ?? 0})
          </span>
        </div>

        <div className="flex gap-1 rounded-full bg-cream-deep p-0.5" role="tablist" aria-label="Geçmiş aralığı">
          {(Object.keys(RANGE_LABELS) as Range[]).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={range === key}
              onClick={() => setRange(key)}
              className={[
                "rounded-full px-2.5 py-1 text-[10.5px] font-semibold transition-colors",
                range === key ? "bg-accent text-white" : "text-muted hover:bg-surface hover:text-ink",
              ].join(" ")}
            >
              {RANGE_LABELS[key]}
            </button>
          ))}
        </div>
      </header>

      <DataTable
        columns={columns}
        rows={query.data?.items ?? []}
        rowKey={(row) => row.id}
        loading={query.isLoading}
        maxHeightClass="max-h-[clamp(64px,8dvh,110px)] overflow-y-auto"
        emptyMessage={
          range === "month"
            ? "Son 30 günde tamamlanan kayıt yok."
            : "Bu tarihte tamamlanan kayıt yok."
        }
      />
    </section>
  );
}
