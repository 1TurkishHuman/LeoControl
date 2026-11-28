import { useEffect, useState } from "react";
import { KeyRound, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { Button } from "./ui/Button";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { Input } from "./ui/Input";
import { Modal } from "./ui/Modal";
import { useToast } from "../contexts/ToastContext";
import { useAdminList, useCreateAdmin, useDeleteAdmin } from "../hooks/useAdmins";
import { ApiError } from "../services/api";
import { authApi } from "../services/authApi";
import { formatDate } from "../services/format";
import type { AdminListItem, LoginAccount } from "../services/types";
import { useQueryClient } from "@tanstack/react-query";

interface AdminManageModalProps {
  open: boolean;
  onClose: () => void;
  onChanged?: () => void;
  /** Giriş ekranındaki yönetici listesi (onay adımında ipucu olarak kullanılır) */
  admins: LoginAccount[];
}

type Step = "verify" | "manage";

/**
 * Yönetici ekleme/silme: ÖNCE mevcut bir yönetici kimliğini doğrular,
 * sonra 5 dakikalık onay penceresi içinde işlem yapılır.
 */
export function AdminManageModal({ open, onClose, onChanged, admins }: AdminManageModalProps) {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<Step>("verify");
  const [tab, setTab] = useState<"add" | "delete">("add");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [approvedBy, setApprovedBy] = useState<string | null>(null);

  const [verifyUsername, setVerifyUsername] = useState("");
  const [verifyPassword, setVerifyPassword] = useState("");
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRepeat, setNewRepeat] = useState("");
  const [addErrors, setAddErrors] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<AdminListItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const adminList = useAdminList(open && step === "manage");
  const createAdmin = useCreateAdmin();
  const deleteAdmin = useDeleteAdmin();

  // Modal her açıldığında onay adımına dön
  useEffect(() => {
    if (!open) {
      setStep("verify");
      setVerifyUsername("");
      setVerifyPassword("");
      setVerifyError(null);
      setNewUsername("");
      setNewPassword("");
      setNewRepeat("");
      setAddErrors({});
      setTab("add");
      setApprovedBy(null);
      setSecondsLeft(0);
    }
  }, [open]);

  // Onay sayacı
  useEffect(() => {
    if (step !== "manage" || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((value) => {
        if (value <= 1) {
          window.clearInterval(timer);
          setStep("verify");
          setApprovedBy(null);
          toast.error("Onay süresi doldu. Lütfen yönetici bilgilerini yeniden girin.");
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, secondsLeft, toast]);

  async function handleVerify(event: React.FormEvent) {
    event.preventDefault();
    if (!verifyUsername.trim() || !verifyPassword) {
      setVerifyError("Kullanıcı adı ve şifre girin.");
      return;
    }

    setVerifying(true);
    setVerifyError(null);
    try {
      const status = await authApi.verifyAdmin(verifyUsername.trim(), verifyPassword);
      setApprovedBy(status.approved_by);
      setSecondsLeft(status.seconds_left);
      setStep("manage");
      setVerifyPassword("");
      void queryClient.invalidateQueries({ queryKey: ["admins"] });
    } catch (error) {
      setVerifyError(
        error instanceof ApiError ? error.message : "Doğrulama yapılamadı.",
      );
    } finally {
      setVerifying(false);
    }
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();

    const errors: Record<string, string> = {};
    if (newUsername.trim().length < 3) {
      errors.username = "Kullanıcı adı en az 3 karakter olmalıdır.";
    }
    if (newPassword.length < 8) {
      errors.password = "Şifre en az 8 karakter olmalıdır.";
    }
    if (newPassword !== newRepeat) {
      errors.repeat = "Şifreler uyuşmuyor.";
    }
    setAddErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setCreating(true);
    try {
      const created = await createAdmin.mutateAsync({
        username: newUsername.trim(),
        password: newPassword,
      });
      toast.success(`"${created.username}" yöneticisi eklendi.`);
      setNewUsername("");
      setNewPassword("");
      setNewRepeat("");
      onChanged?.();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Yönetici eklenemedi.");
    } finally {
      setCreating(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteAdmin.mutateAsync(pendingDelete.id);
      toast.success(`"${pendingDelete.username}" yöneticisi devre dışı bırakıldı.`);
      setPendingDelete(null);
      onChanged?.();
    } catch (error) {
      const message = error instanceof ApiError ? error.message : "Yönetici silinemedi.";
      toast.error(message);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  async function handleClose() {
    if (step === "manage") {
      try {
        await authApi.exitAdminMode();
      } catch {
        // onay cookie'si zaten süresi dolmuş olabilir
      }
    }
    onClose();
  }

  const remaining = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`;

  return (
    <>
      <Modal
        open={open}
        onClose={() => void handleClose()}
        title="Yönetici İşlemleri"
        description={
          step === "verify"
            ? "Devam etmek için mevcut bir yönetici bilgilerini girin."
            : `Onaylayan: ${approvedBy ?? "—"} · kalan süre ${remaining}`
        }
        widthClass="max-w-[520px]"
        footer={
          step === "verify" ? (
            <Button variant="secondary" onClick={() => void handleClose()}>
              İptal
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => void handleClose()}>
              Kapat
            </Button>
          )
        }
      >
        {step === "verify" ? (
          <form onSubmit={handleVerify} className="space-y-3" noValidate>
            <div className="flex items-start gap-2 rounded-lg bg-cream-deep px-3 py-2 text-[11.5px] text-muted">
              <KeyRound size={14} className="mt-0.5 shrink-0" aria-hidden />
              <p>
                Yönetici ekleme ve silme yalnızca başka bir yöneticinin onayıyla yapılabilir.
                {admins.length > 0 && (
                  <span className="block pt-1">
                    Mevcut yöneticiler: {admins.map((admin) => admin.username).join(", ")}
                  </span>
                )}
              </p>
            </div>

            <Input
              label="Yönetici kullanıcı adı"
              value={verifyUsername}
              onChange={(event) => {
                setVerifyUsername(event.target.value);
                setVerifyError(null);
              }}
              autoComplete="username"
              autoFocus
            />
            <Input
              label="Yönetici şifresi"
              type="password"
              value={verifyPassword}
              onChange={(event) => {
                setVerifyPassword(event.target.value);
                setVerifyError(null);
              }}
              error={verifyError}
              autoComplete="current-password"
            />

            <Button
              type="submit"
              fullWidth
              loading={verifying}
              icon={<ShieldCheck size={16} />}
            >
              Onayla ve Devam Et
            </Button>
          </form>
        ) : (
          <div>
            <div className="mb-3 flex gap-1 rounded-lg bg-cream-deep p-1" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "add"}
                onClick={() => setTab("add")}
                className={[
                  "flex-1 rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors",
                  tab === "add" ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
                ].join(" ")}
              >
                Yönetici Ekle
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "delete"}
                onClick={() => setTab("delete")}
                className={[
                  "flex-1 rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors",
                  tab === "delete" ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
                ].join(" ")}
              >
                Yönetici Sil
              </button>
            </div>

            {tab === "add" ? (
              <form onSubmit={handleCreate} className="space-y-3" noValidate>
                <Input
                  label="Yeni kullanıcı adı"
                  value={newUsername}
                  onChange={(event) => setNewUsername(event.target.value)}
                  error={addErrors.username ?? null}
                  autoComplete="off"
                  placeholder="ornek: mehmet"
                  autoFocus
                />
                <Input
                  label="Şifre"
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  error={addErrors.password ?? null}
                  hint="En az 8 karakter."
                  autoComplete="new-password"
                />
                <Input
                  label="Şifre (tekrar)"
                  type="password"
                  value={newRepeat}
                  onChange={(event) => setNewRepeat(event.target.value)}
                  error={addErrors.repeat ?? null}
                  autoComplete="new-password"
                />
                <Button
                  type="submit"
                  fullWidth
                  loading={creating}
                  icon={<UserPlus size={16} />}
                >
                  Yönetici Ekle
                </Button>
              </form>
            ) : (
              <AdminDeleteList
                loading={adminList.isLoading}
                items={adminList.data?.items ?? []}
                activeCount={adminList.data?.active_count ?? 0}
                onDelete={(item) => setPendingDelete(item)}
              />
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Yöneticiyi sil"
        message={
          pendingDelete
            ? `"${pendingDelete.username}" yöneticisini silmek istediğinize emin misiniz? Bu kişi artık giriş yapamayacak.`
            : ""
        }
        confirmLabel="Sil"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => setPendingDelete(null)}
      />
    </>
  );
}

interface AdminDeleteListProps {
  loading: boolean;
  items: AdminListItem[];
  activeCount: number;
  onDelete: (item: AdminListItem) => void;
}

function AdminDeleteList({ loading, items, activeCount, onDelete }: AdminDeleteListProps) {
  if (loading) {
    return (
      <div className="space-y-2" aria-hidden>
        {[0, 1].map((key) => (
          <div key={key} className="h-12 animate-pulse rounded-lg bg-cream-deep" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-[11px] text-muted">
        Aktif yönetici sayısı: <strong className="text-ink">{activeCount}</strong>
      </p>

      {items.map((item) => {
        const isLastAdmin = activeCount <= 1 && item.is_active;
        const disabled = !item.can_delete;

        return (
          <div
            key={item.id}
            className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-semibold text-ink">
                {item.username}
                {item.is_current && (
                  <span className="ml-1.5 text-[10.5px] font-medium text-muted">(siz)</span>
                )}
              </p>
              <p className="text-[10.5px] text-muted">
                {item.is_active ? "Aktif" : "Devre dışı"} · {formatDate(item.created_date)}
              </p>
            </div>

            <Button
              variant="danger"
              size="sm"
              disabled={disabled}
              onClick={() => onDelete(item)}
              icon={<Trash2 size={13} />}
              title={
                item.is_current
                  ? "Kendi hesabınızı silemezsiniz"
                  : isLastAdmin
                    ? "Uygulamada en az bir yönetici bulunmalıdır"
                    : "Yöneticiyi sil"
              }
            >
              Sil
            </Button>
          </div>
        );
      })}

      {activeCount <= 1 && (
        <p className="rounded-lg bg-[#FFF6D6] px-3 py-2 text-[11.5px] font-medium text-[#8A6D1F]">
          Uygulamada en az bir yönetici bulunmalıdır. Son yönetici silinemez.
        </p>
      )}
    </div>
  );
}
