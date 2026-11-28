import { useState } from "react";
import { LogIn, ShieldCheck } from "lucide-react";
import { Logo } from "../components/Logo";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { useAuth } from "../contexts/AuthContext";
import { ApiError } from "../services/api";
import { BRAND } from "../services/brand";

/**
 * İlk açılış sihirbazı — sistemde hiç yönetici yokken gösterilir.
 * Varsayılan şifre yoktur; ilk yönetici burada belirlenir.
 */
export function SetupPage() {
  const { setup } = useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    const errors: Record<string, string> = {};
    if (username.trim().length < 3) {
      errors.username = "Kullanıcı adı en az 3 karakter olmalıdır.";
    }
    if (password.length < 8) {
      errors.password = "Şifre en az 8 karakter olmalıdır.";
    }
    if (password !== repeat) {
      errors.repeat = "Şifreler birbiriyle uyuşmuyor.";
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setBusy(true);
    setGeneralError(null);
    try {
      await setup(username.trim(), password);
    } catch (error) {
      setGeneralError(
        error instanceof ApiError
          ? error.message
          : "Kurulum tamamlanamadı. Lütfen tekrar deneyin.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 overflow-y-auto bg-cream">
      <aside className="hidden w-[40%] min-w-[320px] shrink-0 items-center justify-center bg-brand lg:flex">
        <Logo size="clamp(180px, 26vh, 260px)" />
      </aside>

      <main className="flex min-h-full flex-1 flex-col items-center justify-center px-5 py-8">
        <div className="w-full max-w-[420px]">
          <div className="mb-6 text-center lg:hidden">
            <Logo size={92} />
          </div>

          <header className="mb-6 text-center">
            <h1 className="text-[30px] font-extrabold leading-tight tracking-[-0.5px] text-ink">
              {BRAND.name}
            </h1>
            <h2 className="mt-1 text-[18px] font-bold text-ink">İlk yönetici kurulumu</h2>
            <p className="mt-1 text-[12px] text-muted">
              Sistemi kullanmaya başlamak için ilk yönetici hesabını oluşturun.
            </p>
          </header>

          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-line bg-surface p-4"
            noValidate
          >
            <div className="space-y-3">
              <Input
                label="Kullanıcı adı"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                error={fieldErrors.username ?? null}
                autoComplete="username"
                autoFocus
                placeholder="ornek: ayse"
              />
              <Input
                label="Şifre"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                error={fieldErrors.password ?? null}
                hint="En az 8 karakter."
                autoComplete="new-password"
              />
              <Input
                label="Şifre (tekrar)"
                type="password"
                value={repeat}
                onChange={(event) => setRepeat(event.target.value)}
                error={fieldErrors.repeat ?? null}
                autoComplete="new-password"
              />
            </div>

            {generalError && (
              <p className="mt-3 rounded-lg bg-bad-soft px-3 py-2 text-[12px] font-medium text-bad">
                {generalError}
              </p>
            )}

            <div className="mt-4">
              <Button
                type="submit"
                fullWidth
                size="lg"
                loading={busy}
                icon={<ShieldCheck size={16} />}
              >
                Yönetici Hesabı Oluştur
              </Button>
            </div>
          </form>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] text-muted">
            <LogIn size={13} aria-hidden />
            Kurulum tamamlandıktan sonra bu ekran bir daha gösterilmez.
          </p>
        </div>
      </main>
    </div>
  );
}
