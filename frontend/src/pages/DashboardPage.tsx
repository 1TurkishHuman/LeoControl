import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Clock, MessageCircle } from "lucide-react";
import { TopBar } from "../layouts/TopBar";
import { ProductionFormModal } from "../components/ProductionFormModal";
import { ProductionTable } from "../components/ProductionTable";
import { HistoryCard } from "../components/HistoryCard";
import { NotesCard } from "../components/NotesCard";
import { SummaryCard } from "../components/SummaryCard";
import { ScatterCard } from "../components/ScatterCard";
import { ActivityCard } from "../components/ActivityCard";
import { WhatsAppModal } from "../components/WhatsAppModal";
import { AdminManageModal } from "../components/AdminManageModal";
import { Button } from "../components/ui/Button";
import { useAuth } from "../contexts/AuthContext";
import { useProductionList } from "../hooks/useProduction";
import { api } from "../services/api";
import { authApi } from "../services/authApi";
import { formatLongDate } from "../services/format";
import type { LoginAccount, ProductionItem } from "../services/types";

/** Saniyede bir güncellenen tarih-saat (mockup'taki saat kartı). */
function useLiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

export function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const now = useLiveClock();

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [day, setDay] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProductionItem | null>(null);
  const [whatsAppOpen, setWhatsAppOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [adminAccounts, setAdminAccounts] = useState<LoginAccount[]>([]);

  // Arama yazarken 300 ms debounce (her tuşta istek atmasın)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const pendingParams = useMemo(
    () => ({
      status: "yapilacak" as const,
      q: debouncedSearch || undefined,
      day: day || undefined,
    }),
    [debouncedSearch, day],
  );

  const completedParams = useMemo(
    () => ({
      status: "bitmis" as const,
      q: debouncedSearch || undefined,
      day: day || undefined,
    }),
    [debouncedSearch, day],
  );

  const pendingQuery = useProductionList(pendingParams);
  const completedQuery = useProductionList(completedParams);
  const refreshing = pendingQuery.isFetching || completedQuery.isFetching;

  function handleRefresh() {
    void queryClient.invalidateQueries({ queryKey: ["production"] });
    void queryClient.invalidateQueries({ queryKey: ["notes"] });
    void queryClient.invalidateQueries({ queryKey: ["stats"] });
    void queryClient.invalidateQueries({ queryKey: ["reports"] });
  }

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(item: ProductionItem) {
    setEditing(item);
    setFormOpen(true);
  }

  /**
   * Grafikteki bir noktaya tıklanınca ilgili kaydı açar.
   * Kayıt liste önbelleğinde yoksa (örn. 7 gün dışı) API'den tek kayıt çekilir.
   */
  async function openItemById(itemId: number) {
    const cachedLists = queryClient.getQueriesData<{ items: ProductionItem[] }>({
      queryKey: ["production", "list"],
    });
    for (const [, data] of cachedLists) {
      const found = data?.items.find((item) => item.id === itemId);
      if (found) {
        openEdit(found);
        return;
      }
    }
    try {
      const item = await api.get<ProductionItem>(`/production/${itemId}`);
      openEdit(item);
    } catch {
      // kayıt silinmiş olabilir; sessiz geç
    }
  }

  async function openAdminManage() {
    try {
      const response = await authApi.accounts();
      setAdminAccounts(response.accounts.filter((account) => account.role === "admin"));
    } catch {
      setAdminAccounts([]);
    }
    setManageOpen(true);
  }

  const clockText = `${formatLongDate(now)} ${now.toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })}`;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-cream lg:overflow-hidden">
      <TopBar
        search={search}
        onSearchChange={setSearch}
        day={day}
        onDayChange={setDay}
        onRefresh={handleRefresh}
        refreshing={refreshing}
        onAdd={isAdmin ? openCreate : undefined}
        onWhatsApp={isAdmin ? () => setWhatsAppOpen(true) : undefined}
        onManageAdmins={isAdmin ? () => void openAdminManage() : undefined}
        showReportsLink
      />

      <main className="mx-auto flex w-full min-h-0 flex-1 flex-col px-3 py-3 sm:px-4">
        <div className="mb-3 flex flex-none flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-[20px] font-extrabold leading-tight tracking-[-0.4px] text-ink sm:text-[22px]">
              Üretim Takip Paneli
            </h1>
            <p className="text-[11.5px] text-muted">Günlük üretim akışınızın özeti</p>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 shadow-[var(--shadow)]">
            <Clock size={13} className="text-muted" aria-hidden />
            <span className="tnum text-[11px] font-medium text-ink">{clockText}</span>
          </div>
        </div>

        <div className="grid gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_340px]">
          {/* Sol kolon: Yapılacaklar sabit, Bitmişler kalanı doldurur ve içinde kayar */}
          <div className="flex min-w-0 flex-col gap-3 lg:min-h-0">
            <ProductionTable
              title="Yapılacaklar"
              tone="pending"
              items={pendingQuery.data?.items ?? []}
              total={pendingQuery.data?.total ?? 0}
              loading={pendingQuery.isLoading}
              isAdmin={isAdmin}
              onEdit={openEdit}
              emptyAction={
                isAdmin ? (
                  <Button variant="ghost" size="sm" onClick={openCreate}>
                    + Ekle
                  </Button>
                ) : undefined
              }
            />

            <ProductionTable
              title="Bitmişler"
              tone="completed"
              fill
              items={completedQuery.data?.items ?? []}
              total={completedQuery.data?.total ?? 0}
              loading={completedQuery.isLoading}
              isAdmin={isAdmin}
              onEdit={openEdit}
            />

            <HistoryCard />
          </div>

          {/* Sağ kolon: kendi içinde kayar */}
          <div className="flex min-w-0 flex-col gap-2.5 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
            <NotesCard isAdmin={isAdmin} />
            <SummaryCard />
            <ScatterCard onSelect={(itemId) => void openItemById(itemId)} />
            <ActivityCard />

            {isAdmin && (
              <Button
                size="lg"
                fullWidth
                onClick={() => setWhatsAppOpen(true)}
                icon={<MessageCircle size={16} />}
              >
                WhatsApp Gönder
              </Button>
            )}

            <p className="hidden px-1 text-[10px] leading-relaxed text-muted 2xl:block">
              Veriler 20 saniyede bir otomatik yenilenir. Aynı kayıt üzerinde eşzamanlı işlem
              sunucu tarafında engellenir.
            </p>
          </div>
        </div>
      </main>

      <ProductionFormModal
        open={formOpen}
        item={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
      />

      <WhatsAppModal
        open={whatsAppOpen}
        onClose={() => setWhatsAppOpen(false)}
        senderName={user?.display_name}
      />

      <AdminManageModal
        open={manageOpen}
        onClose={() => setManageOpen(false)}
        admins={adminAccounts}
      />
    </div>
  );
}
