import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Eye, EyeOff, LogIn, Star, UserRound, UserPlus } from "lucide-react";
import { Logo } from "../components/Logo";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { AdminManageModal } from "../components/AdminManageModal";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { ApiError } from "../services/api";
import { authApi } from "../services/authApi";
import { BRAND } from "../services/brand";
import type { LoginAccount } from "../services/types";

export function LoginPage() {
  const { login, guestLogin } = useAuth();
  const toast = useToast();

  const [accounts, setAccounts] = useState<LoginAccount[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [selected, setSelected] = useState<LoginAccount | null>(null);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manageOpen, setManageOpen] = useState(false);

  const passwordRef = useRef<HTMLInputElement>(null);

  const loadAccounts = useMemo(
    () => async () => {
      try {
        const response = await authApi.accounts();
        setAccounts(response.accounts);
      } catch {
        toast.error("Kullanıcı listesi yüklenemedi. Sayfayı yenileyin.");
      } finally {
        setLoadingAccounts(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  useEffect(() => {
    if (selected) {
      const timer = window.setTimeout(() => passwordRef.current?.focus(), 60);
      return () => window.clearTimeout(timer);
    }
  }, [selected]);

  const admins = accounts.filter((account) => account.role === "admin");
  const guest = accounts.find((account) => account.role === "guest");

  async function handleAdminSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!selected) return;

    if (!password.trim()) {
      setError("Şifre girin.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await login(selected.username, password);
      toast.success(`Hoş geldin, ${selected.display_name}.`);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Giriş yapılamadı. Lütfen tekrar deneyin.";
      setError(message);
      setPassword("");
      passwordRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGuest() {
    setGuestBusy(true);
    try {
      await guestLogin();
      toast.success("Görüntüleme moduna geçildi.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Misafir girişi yapılamadı.");
    } finally {
      setGuestBusy(false);
    }
  }

  function selectAdmin(account: LoginAccount) {
    setSelected(account);
    setPassword("");
    setError(null);
  }

  function clearSelection() {
    setSelected(null);
    setPassword("");
    setError(null);
  }

  return (
    <div className="flex min-h-0 flex-1 overflow-y-auto bg-cream">
      {/* Sol panel — marka */}
      <aside className="hidden w-[40%] min-w-[320px] shrink-0 items-center justify-center bg-brand lg:flex">
        <Logo size="clamp(180px, 26vh, 260px)" />
      </aside>

      {/* Sağ panel — giriş */}
      <main className="flex min-h-full flex-1 flex-col items-center justify-center px-5 py-8">
        <div className="w-full max-w-[420px]">
          <div className="mb-6 text-center lg:hidden">
            <Logo size={92} />
          </div>

          <header className="mb-6 text-center">
            <h1 className="text-[30px] font-extrabold leading-tight tracking-[-0.5px] text-ink">
              {BRAND.name}
            </h1>
            <h2 className="mt-1 text-[18px] font-bold text-ink">
              {selected ? "Yönetici şifrenizi girin" : "Hesabınızı seçin"}
            </h2>
            <p className="mt-1 text-[12px] text-muted">{BRAND.tagline}</p>
          </header>

          {loadingAccounts ? (
            <div className="space-y-2.5" aria-hidden>
              {[0, 1].map((key) => (
                <div key={key} className="h-[62px] animate-pulse rounded-xl border border-line bg-surface" />
              ))}
            </div>
          ) : accounts.length === 0 ? (
            <p className="rounded-xl border border-line bg-surface px-4 py-6 text-center text-[12.5px] text-muted">
              Kullanıcı listesi kapalı. Yönetici bilgilerinizle giriş yapın.
            </p>
          ) : (
            <div className="space-y-2.5">
              {admins.map((account) => {
                const isSelected = selected?.username === account.username;
                return (
                  <div key={`${account.role}-${account.username}`}>
                    <AccountRow
                      account={account}
                      selected={isSelected}
                      onClick={() => (isSelected ? clearSelection() : selectAdmin(account))}
                    />

                    {isSelected && (
                      <form
                        onSubmit={handleAdminSubmit}
                        className="mt-2 rounded-xl border-2 border-accent bg-surface p-3.5"
                      >
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <AdminAvatar />
                            <div className="leading-tight">
                              <p className="text-[13px] font-semibold text-ink">
                                {account.display_name}
                              </p>
                              <p className="text-[10.5px] text-muted">Yönetici</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={clearSelection}
                            className="text-[11px] font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
                          >
                            — Değiştir
                          </button>
                        </div>

                        <div className="mb-2.5">
                          <Input
                            ref={passwordRef}
                            type={showPassword ? "text" : "password"}
                            label="Şifre"
                            value={password}
                            onChange={(event) => {
                              setPassword(event.target.value);
                              setError(null);
                            }}
                            error={error}
                            autoComplete="current-password"
                            placeholder="••••••••"
                            trailing={
                              <button
                                type="button"
                                onClick={() => setShowPassword((value) => !value)}
                                aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                                className="rounded p-1.5 text-muted hover:text-ink"
                              >
                                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                              </button>
                            }
                          />
                        </div>

                        <Button type="submit" fullWidth loading={submitting} icon={<LogIn size={15} />}>
                          Giriş Yap
                        </Button>
                      </form>
                    )}
                  </div>
                );
              })}

              {guest && (
                <AccountRow account={guest} onClick={handleGuest} busy={guestBusy} />
              )}
            </div>
          )}

          <div className="mt-5 flex justify-center">
            <Button
              variant="primary"
              size="lg"
              icon={<UserPlus size={16} />}
              onClick={() => setManageOpen(true)}
              className="min-w-[200px]"
            >
              Yönetici Ekle +
            </Button>
          </div>

          <p className="mt-4 text-center text-[11px] text-muted">
            Bu sistem yalnızca fabrika yerel ağında çalışır.
          </p>
        </div>
      </main>

      <AdminManageModal
        open={manageOpen}
        onClose={() => setManageOpen(false)}
        onChanged={() => void loadAccounts()}
        admins={admins}
      />
    </div>
  );
}

function AdminAvatar() {
  return (
    <span
      className="flex h-9 w-9 items-center justify-center rounded-full"
      style={{ background: "var(--accent-soft)", color: "var(--accent-hover)" }}
      aria-hidden
    >
      <Star size={16} fill="currentColor" />
    </span>
  );
}

function GuestAvatar() {
  return (
    <span
      className="flex h-9 w-9 items-center justify-center rounded-full"
      style={{ background: "var(--green-soft)", color: "var(--green)" }}
      aria-hidden
    >
      <UserRound size={16} strokeWidth={2.4} />
    </span>
  );
}

interface AccountRowProps {
  account: LoginAccount;
  selected?: boolean;
  busy?: boolean;
  onClick: () => void;
}

function AccountRow({ account, selected = false, busy = false, onClick }: AccountRowProps) {
  const isAdmin = account.role === "admin";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-current={selected ? "true" : undefined}
      className={[
        "flex w-full items-center gap-3 rounded-xl border bg-surface px-3.5 py-2.5 text-left transition-all",
        "hover:border-accent hover:bg-[#FFFDF6] disabled:opacity-60",
        selected ? "border-2 border-accent" : "border-line",
      ].join(" ")}
    >
      {isAdmin ? <AdminAvatar /> : <GuestAvatar />}

      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-semibold text-ink">
          {account.display_name}
        </span>
        <span className="block text-[11px] text-muted">
          {isAdmin ? "Yönetici · Şifre gerekli" : "Misafir · Salt görüntüleme"}
        </span>
      </span>

      <ChevronRight
        size={16}
        className="shrink-0"
        style={{ color: isAdmin ? "var(--brand-red)" : "var(--green)" }}
        aria-hidden
      />
    </button>
  );
}
