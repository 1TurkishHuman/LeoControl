import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  FileText,
  LogOut,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  UserRound,
  X,
} from "lucide-react";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { useAuth } from "../contexts/AuthContext";
import { BRAND } from "../services/brand";

interface TopBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  day: string;
  onDayChange: (value: string) => void;
  onRefresh: () => void;
  refreshing?: boolean;
  onAdd?: () => void;
  onWhatsApp?: () => void;
  onManageAdmins?: () => void;
  /** Günlük rapor ekranına geçiş bağlantısı gösterilsin mi */
  showReportsLink?: boolean;
}

export function TopBar({
  search,
  onSearchChange,
  day,
  onDayChange,
  onRefresh,
  refreshing = false,
  onAdd,
  onWhatsApp,
  onManageAdmins,
  showReportsLink = false,
}: TopBarProps) {
  const { user, isAdmin, logout } = useAuth();
  const [confirmLogout, setConfirmLogout] = useState(false);

  if (!user) return null;

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-cream-deep">
        <div className="mx-auto flex w-full flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 sm:px-4">
          {/* Sol: profil + karşılama */}
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full"
              style={{
                background: isAdmin ? "var(--accent-soft)" : "var(--green-soft)",
                color: isAdmin ? "var(--accent-hover)" : "var(--green)",
              }}
              aria-hidden
            >
              {isAdmin ? <Star size={15} fill="currentColor" /> : <UserRound size={15} strokeWidth={2.4} />}
            </span>

            <div className="min-w-0 leading-tight">
              <p className="flex items-center gap-1.5 truncate text-[12px] font-bold text-ink">
                {user.display_name}
                <span className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-muted">
                  {isAdmin ? "Yönetici" : "Misafir"}
                </span>
              </p>
              <p className="truncate text-[10.5px] text-muted">
                {isAdmin ? (
                  <>
                    Yönetici olarak giriş yapıldı, hoş geldin{" "}
                    <strong className="font-semibold text-ink">{user.display_name}</strong>.
                  </>
                ) : (
                  "Misafir olarak giriş yapıldı. Sadece görüntüleme modundasınız."
                )}
              </p>
            </div>

            {!isAdmin && (
              <span className="ml-1 hidden items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.05em] text-ok sm:inline-flex">
                <ShieldCheck size={11} aria-hidden />
                Salt görüntüleme
              </span>
            )}
          </div>

          {/* Orta: arama + tarih */}
          <div className="order-3 flex w-full items-center gap-2 sm:order-2 sm:ml-auto sm:w-auto sm:flex-1 sm:max-w-[440px]">
            <div className="relative min-w-0 flex-1">
              <Search
                size={13}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <input
                value={search}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder="Model ya da tarih ara..."
                aria-label="Model ya da tarih ara"
                className="h-8 w-full rounded-full border border-line bg-surface pl-7 pr-7 text-[12px] text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="Aramayı temizle"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted hover:bg-cream-deep hover:text-ink"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <label className="flex h-8 shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-2 text-muted focus-within:border-accent">
              <CalendarDays size={13} aria-hidden />
              <input
                type="date"
                value={day}
                onChange={(event) => onDayChange(event.target.value)}
                aria-label="Tarih filtresi"
                className="w-[104px] bg-transparent text-[11px] text-ink focus:outline-none"
              />
              {day && (
                <button
                  type="button"
                  onClick={() => onDayChange("")}
                  aria-label="Tarih filtresini temizle"
                  className="rounded-full p-0.5 hover:text-ink"
                >
                  <X size={11} />
                </button>
              )}
            </label>
          </div>

          {/* Sağ: aksiyonlar */}
          <div className="order-2 ml-auto flex items-center gap-1.5 sm:order-3 sm:ml-0">
            <button
              type="button"
              onClick={onRefresh}
              aria-label="Verileri yenile"
              title="Verileri yenile"
              className="rounded-full border border-line bg-surface p-1.5 text-muted transition-colors hover:text-ink"
            >
              <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
            </button>

            {showReportsLink && (
              <Link
                to="/raporlar"
                title="Günlük raporlar"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[12px] font-semibold text-ink transition-colors hover:bg-cream-deep"
              >
                <FileText size={13} aria-hidden />
                <span className="hidden sm:inline">Raporlar</span>
              </Link>
            )}

            {isAdmin && onWhatsApp && (
              <span className="hidden md:inline-flex">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onWhatsApp}
                  icon={<MessageCircle size={13} />}
                >
                  Gönder
                </Button>
              </span>
            )}

            {isAdmin && onManageAdmins && (
              <span className="hidden lg:inline-flex">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onManageAdmins}
                  icon={<ShieldCheck size={13} />}
                  title="Yönetici ekle / sil"
                >
                  Yöneticiler
                </Button>
              </span>
            )}

            {isAdmin && onAdd && (
              <Button size="sm" onClick={onAdd} icon={<Plus size={14} />}>
                Ekle
              </Button>
            )}

            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              aria-label="Çıkış yap"
              title="Çıkış yap"
              className="rounded-full border border-line bg-surface p-1.5 text-muted transition-colors hover:text-bad"
            >
              <LogOut size={13} />
            </button>
          </div>
        </div>
      </header>

      <ConfirmDialog
        open={confirmLogout}
        title="Çıkış yap"
        message={`${BRAND.name} oturumunuzu kapatmak istediğinize emin misiniz?`}
        confirmLabel="Çıkış Yap"
        cancelLabel="Vazgeç"
        onConfirm={() => {
          setConfirmLogout(false);
          void logout();
        }}
        onClose={() => setConfirmLogout(false)}
      />
    </>
  );
}
