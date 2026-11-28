import {
  Activity,
  CheckCircle2,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UserCog,
} from "lucide-react";
import { EmptyState, SkeletonRows } from "./ui/EmptyState";
import { useActivity, type ActivityItem } from "../hooks/useActivity";

/**
 * Hareketler — kim giriş yaptı, ne ekledi/değiştirdi/sildi.
 * Yalnızca görüntüleme; herkes görebilir.
 */

const ACTION_META: Record<
  ActivityItem["action"],
  { label: string; icon: typeof Plus; color: string }
> = {
  giris: { label: "giriş yaptı", icon: LogIn, color: "var(--green)" },
  cikis: { label: "çıkış yaptı", icon: LogOut, color: "var(--text-muted)" },
  ekleme: { label: "ekledi", icon: Plus, color: "var(--accent)" },
  guncelleme: { label: "güncelledi", icon: Pencil, color: "var(--accent)" },
  silme: { label: "sildi", icon: Trash2, color: "var(--danger)" },
  tamamlama: { label: "tamamladı", icon: CheckCircle2, color: "var(--green)" },
  geri_alma: { label: "geri aldı", icon: RotateCcw, color: "var(--text-muted)" },
};

const ENTITY_LABEL: Record<ActivityItem["entity"], string> = {
  oturum: "",
  uretim: "üretim",
  not: "not",
  yonetici: "yönetici",
};

/** "5 dk önce" biçiminde kısa zaman. */
function relativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diffSec = Math.round((Date.now() - date.getTime()) / 1000);

  if (diffSec < 60) return "az önce";
  const min = Math.round(diffSec / 60);
  if (min < 60) return `${min} dk önce`;
  const hour = Math.round(min / 60);
  if (hour < 24) return `${hour} sa önce`;

  const sameYear = date.getFullYear() === new Date().getFullYear();
  const day = new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    ...(sameYear ? {} : { year: "2-digit" }),
  }).format(date);
  return day;
}

export function ActivityCard() {
  const query = useActivity(8);
  const items = query.data?.items ?? [];

  return (
    <section className="flex shrink-0 flex-col overflow-hidden rounded-card border border-line bg-surface shadow-[var(--shadow)]">
      <header className="flex items-center gap-2 border-b border-line px-3 py-2">
        <Activity size={14} className="text-accent" aria-hidden />
        <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink">Hareketler</h3>
        <span className="ml-auto text-[10px] font-medium text-muted">
          {items.length > 0 ? `${items.length} kayıt` : ""}
        </span>
      </header>

      {query.isLoading ? (
        <SkeletonRows rows={3} columns={2} />
      ) : items.length === 0 ? (
        <EmptyState message="Henüz hareket kaydı yok." />
      ) : (
        <ul className="max-h-[clamp(66px,9dvh,118px)] divide-y divide-line/50 overflow-y-auto">
          {items.map((item) => {
            const meta = ACTION_META[item.action];
            const Icon = meta.icon;
            const entity = ENTITY_LABEL[item.entity];

            return (
              <li key={item.id} className="flex items-start gap-2 px-3 py-1.5">
                <span
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                  style={{ background: "var(--cream-deep)", color: meta.color }}
                  aria-hidden
                >
                  <Icon size={11} />
                </span>

                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate text-[11.5px] text-ink">
                    <strong className="font-semibold">{item.username}</strong>{" "}
                    {item.action === "giris" || item.action === "cikis" ? (
                      meta.label
                    ) : (
                      <>
                        {entity && <span className="text-muted">{entity} </span>}
                        {meta.label}
                      </>
                    )}
                  </p>
                  {item.detail && (
                    <p className="truncate text-[10px] text-muted" title={item.detail}>
                      {item.detail}
                    </p>
                  )}
                </div>

                <time
                  className="shrink-0 text-[9.5px] text-muted"
                  dateTime={item.created_date}
                  title={new Date(item.created_date).toLocaleString("tr-TR")}
                >
                  {relativeTime(item.created_date)}
                </time>
              </li>
            );
          })}
        </ul>
      )}

      <footer className="flex items-center gap-1.5 border-t border-line/60 px-3 py-1">
        <UserCog size={10} className="text-muted" aria-hidden />
        <p className="text-[9.5px] text-muted">Girişler ve tüm değişiklikler kaydedilir.</p>
      </footer>
    </section>
  );
}
