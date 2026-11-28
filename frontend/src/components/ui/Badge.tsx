import type { Status } from "../../services/types";

/**
 * Durum rozetleri — renkler TEMADAN BAĞIMSIZDIR.
 *
 * NEDEN: Misafir temasında vurgu rengi yeşildir. Tema tokenları kullanılsaydı
 * "Yapılacak" ve "Bitti" rozetleri ikisi de yeşil görünür, durum ayrımı
 * kaybolurdu. Bu yüzden durum her zaman kendi anlamsal rengini korur.
 */
const STATUS_STYLES: Record<Status, { bg: string; color: string; dot: string; label: string }> = {
  yapilacak: { bg: "#FFE7DC", color: "#B24A18", dot: "#FB7036", label: "Yapılacak" },
  bitmis: { bg: "#DEF2E4", color: "#2C7A46", dot: "#3E9E5B", label: "Bitti" },
};

export function StatusBadge({ status }: { status: Status }) {
  const style = STATUS_STYLES[status];
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
      style={{ background: style.bg, color: style.color }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ background: style.dot }}
        aria-hidden
      />
      {style.label}
    </span>
  );
}

export function RoleBadge({ role }: { role: "admin" | "guest" }) {
  const isAdmin = role === "admin";
  return (
    <span
      className={[
        "inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
        isAdmin ? "bg-accent-soft text-accent-hover" : "bg-ok-soft text-ok",
      ].join(" ")}
    >
      {isAdmin ? "Yönetici" : "Misafir"}
    </span>
  );
}
