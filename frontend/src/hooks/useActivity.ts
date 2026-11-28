/** Hareket kaydı (audit log) sorgusu. */

import { useQuery } from "@tanstack/react-query";
import { api } from "../services/api";

export interface ActivityItem {
  id: number;
  username: string;
  action: "giris" | "cikis" | "ekleme" | "guncelleme" | "silme" | "tamamlama" | "geri_alma";
  entity: "oturum" | "uretim" | "not" | "yonetici";
  entity_id: number | null;
  detail: string | null;
  created_date: string;
}

export function useActivity(limit = 12) {
  return useQuery({
    queryKey: ["activity", limit],
    queryFn: () => api.get<{ items: ActivityItem[] }>(`/activity?limit=${limit}`),
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
  });
}
