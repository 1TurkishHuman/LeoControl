import { Activity } from "lucide-react";
import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { EmptyState, SkeletonRows } from "./ui/EmptyState";
import { useAuth } from "../contexts/AuthContext";
import { useLastSevenDays } from "../hooks/useStats";
import { formatNumber, formatPercent, formatShortDay } from "../services/format";
import { chartColors } from "../services/theme";
import type { ScatterPoint } from "../services/types";

interface ScatterCardProps {
  onSelect: (itemId: number) => void;
}

interface TooltipPayloadItem {
  payload?: ScatterPoint;
}

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-lg border border-line bg-surface px-2.5 py-2 shadow-md">
      <p className="text-[12px] font-semibold text-ink">{point.model_name}</p>
      <p className="mt-0.5 text-[11px] text-muted">
        Adet: <span className="tnum font-semibold text-ink">{formatNumber(point.quantity)}</span>
      </p>
      <p className="text-[11px] text-muted">
        2. Kalite: <span className="tnum font-semibold text-ink">{point.second_quality_count}</span>
      </p>
      <p className="text-[11px] text-muted">
        Defo: <span className="tnum font-semibold text-accent">{formatPercent(point.defect_rate)}</span>
      </p>
      <p className="mt-1 text-[10px] text-muted">Detay için tıklayın</p>
    </div>
  );
}

/**
 * Son 7 günlük üretim — her üretim kaydı ayrı bir nokta.
 * X: defo oranı (%), Y: üretim adedi.
 *
 * NOT: Renkler `var(--...)` yerine theme.ts'ten somut değer olarak verilir;
 * CSS değişkenleri SVG sunum özniteliğinde çözümlenmez.
 */
export function ScatterCard({ onSelect }: ScatterCardProps) {
  const { user } = useAuth();
  const query = useLastSevenDays();
  const points = query.data?.points ?? [];
  const days = query.data?.days ?? [];
  const colors = chartColors(user?.role);

  return (
    <section className="flex shrink-0 flex-col overflow-hidden rounded-card border border-line bg-surface shadow-[var(--shadow)]">
      <header className="flex items-center gap-2 border-b border-line px-3 py-2">
        <Activity size={14} className="text-accent" aria-hidden />
        <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink">
          Son 7 Günlük Üretim
        </h3>
        <span className="ml-auto text-[10px] font-medium text-muted">{points.length} kayıt</span>
      </header>

      {query.isLoading ? (
        <SkeletonRows rows={3} columns={3} />
      ) : points.length === 0 ? (
        <EmptyState message="Son 7 günde üretim kaydı yok." />
      ) : (
        <div className="px-1 pb-2 pt-2">
          <div className="h-[clamp(88px,11dvh,140px)] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 14, bottom: 2, left: -16 }}>
                <CartesianGrid stroke={colors.grid} strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  dataKey="defect_rate"
                  name="Defo"
                  unit="%"
                  tick={{ fontSize: 10, fill: colors.muted }}
                  stroke={colors.axis}
                  tickLine={false}
                  domain={[0, "dataMax + 2"]}
                />
                <YAxis
                  type="number"
                  dataKey="quantity"
                  name="Adet"
                  tick={{ fontSize: 10, fill: colors.muted }}
                  stroke={colors.axis}
                  tickLine={false}
                  width={46}
                  domain={[0, "dataMax + 20"]}
                />
                <ZAxis range={[70, 70]} />
                <Tooltip content={<ChartTooltip />} cursor={{ strokeDasharray: "3 3" }} />
                <Scatter
                  data={points}
                  name="Üretim"
                  fill={colors.accent}
                  fillOpacity={0.9}
                  stroke={colors.accentHover}
                  strokeWidth={1}
                  // Animasyon kapalı: 20 sn'lik otomatik yenilemede noktalar
                  // kaybolup yeniden "uçuşmaz", grafik sabit kalır.
                  isAnimationActive={false}
                  onClick={(entry) => {
                    const payload = entry as { payload?: ScatterPoint; id?: number } | undefined;
                    const id = payload?.payload?.id ?? payload?.id;
                    if (typeof id === "number") onSelect(id);
                  }}
                  style={{ cursor: "pointer" }}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-between px-3 pt-1">
            {days.map((day) => (
              <span key={day} className="text-[9.5px] font-medium text-muted">
                {formatShortDay(day)}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
