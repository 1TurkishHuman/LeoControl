import { BarChart3 } from "lucide-react";
import { SkeletonRows } from "./ui/EmptyState";
import { useSummaryStats } from "../hooks/useStats";
import { formatNumber, formatPercent } from "../services/format";

/** Rapor özeti — tüm değerler backend'den (gerçek veriler). */
export function SummaryCard() {
  const summaryQuery = useSummaryStats();
  const stats = summaryQuery.data;

  return (
    <section className="flex shrink-0 flex-col overflow-hidden rounded-card border border-line bg-surface shadow-[var(--shadow)]">
      <header className="flex items-center gap-2 border-b border-line px-3 py-2">
        <BarChart3 size={14} className="text-accent" aria-hidden />
        <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink">Günlük Rapor</h3>
      </header>

      {summaryQuery.isLoading || !stats ? (
        <SkeletonRows rows={3} columns={2} />
      ) : (
        <div className="space-y-2 px-3 py-2">
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium text-muted">Hatalı ürünler</span>
              <span className="tnum text-[15px] font-bold text-accent">
                {formatPercent(stats.defect_rate)}
              </span>
            </div>
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-cream-deep"
              role="progressbar"
              aria-valuenow={Math.min(100, stats.defect_rate)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Defo oranı"
            >
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{
                  width: `${Math.min(100, stats.defect_rate)}%`,
                  background: "linear-gradient(90deg, var(--accent), var(--brand-red))",
                }}
              />
            </div>
          </div>

          <dl className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[11.5px] font-medium text-muted">Toplam Üretim (Adet)</dt>
              <dd className="tnum text-[13px] font-bold text-ink">
                {formatNumber(stats.total_production)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[11.5px] font-medium text-muted">2. Kalite Oranı</dt>
              <dd className="tnum text-[13px] font-bold text-accent">
                {formatPercent(stats.defect_rate)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[11.5px] font-medium text-muted">Bugün Tamamlanan</dt>
              <dd className="tnum text-[13px] font-bold text-ink">
                {formatNumber(stats.today_production)}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  );
}
