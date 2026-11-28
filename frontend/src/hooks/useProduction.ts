/** Üretim verisi sorguları ve mutasyonları (TanStack Query). */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../services/api";
import type {
  HistoryEntry,
  ProductionCreatePayload,
  ProductionItem,
  ProductionListResponse,
  ProductionUpdatePayload,
  Status,
} from "../services/types";

export interface ProductionQueryParams {
  status?: Status;
  q?: string;
  day?: string;
}

/** Tüm üretimle ilgili sorgular bu anahtar altında toplanır. */
export const productionKeys = {
  all: ["production"] as const,
  list: (params: ProductionQueryParams) => ["production", "list", params] as const,
  history: (id: number) => ["production", "history", id] as const,
};

function buildQuery(params: ProductionQueryParams): string {
  const search = new URLSearchParams();
  if (params.status) search.set("status", params.status);
  if (params.q) search.set("q", params.q);
  if (params.day) search.set("day", params.day);
  const query = search.toString();
  return query ? `?${query}` : "";
}

export function useProductionList(params: ProductionQueryParams) {
  return useQuery({
    queryKey: productionKeys.list(params),
    queryFn: () => api.get<ProductionListResponse>(`/production${buildQuery(params)}`),
    // Farklı bilgisayarlardaki değişiklikler ~20 sn içinde görünür.
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
  });
}

export function useItemHistory(itemId: number | null) {
  return useQuery({
    queryKey: productionKeys.history(itemId ?? 0),
    queryFn: () => api.get<{ items: HistoryEntry[] }>(`/production/${itemId}/history`),
    enabled: itemId !== null,
  });
}

/** Mutasyon sonrası ilgili tüm listeleri ve istatistikleri tazele. */
function useInvalidateAll() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["production"] });
    void queryClient.invalidateQueries({ queryKey: ["stats"] });
    void queryClient.invalidateQueries({ queryKey: ["reports"] });
    void queryClient.invalidateQueries({ queryKey: ["item-report"] });
    void queryClient.invalidateQueries({ queryKey: ["activity"] });
  };
}

export function useCreateProduction() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (payload: ProductionCreatePayload) =>
      api.post<ProductionItem>("/production", payload),
    onSuccess: invalidate,
  });
}

export function useUpdateProduction() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: ProductionUpdatePayload }) =>
      api.patch<ProductionItem>(`/production/${id}`, payload),
    onSuccess: invalidate,
  });
}

/**
 * Yapılacaklar tablosundaki checkbox.
 * İyimser güncelleme: satır anında doğru tabloya geçer; hata olursa önceki hâle döner.
 */
export function useSetCompleted() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateAll();

  return useMutation({
    mutationFn: ({ id, completed }: { id: number; completed: boolean }) =>
      api.patch<ProductionItem>(`/production/${id}/completed`, { completed }),

    onMutate: async ({ id, completed }) => {
      await queryClient.cancelQueries({ queryKey: ["production", "list"] });

      const nextStatus: Status = completed ? "bitmis" : "yapilacak";
      const snapshots: Array<[readonly unknown[], ProductionListResponse | undefined]> = [];

      queryClient
        .getQueriesData<ProductionListResponse>({ queryKey: ["production", "list"] })
        .forEach(([key, data]) => {
          snapshots.push([key, data]);
          if (!data) return;

          const params = (key as unknown[])[2] as ProductionQueryParams | undefined;
          const listStatus = params?.status;

          // Durum filtresi varsa ve yeni durumla uyuşmuyorsa satırı listeden çıkar.
          const items =
            listStatus && listStatus !== nextStatus
              ? data.items.filter((item) => item.id !== id)
              : data.items.map((item) =>
                  item.id === id
                    ? {
                        ...item,
                        status: nextStatus,
                        completed_date: completed ? new Date().toISOString() : null,
                      }
                    : item,
                );

          queryClient.setQueryData<ProductionListResponse>(key, {
            ...data,
            items,
            total: listStatus && listStatus !== nextStatus ? Math.max(0, data.total - 1) : data.total,
          });
        });

      return { snapshots };
    },

    onError: (_error, _variables, context) => {
      context?.snapshots.forEach(([key, data]) => queryClient.setQueryData(key, data));
    },

    onSettled: invalidate,
  });
}

export function useDeleteProduction() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/production/${id}`),
    onSuccess: invalidate,
  });
}
