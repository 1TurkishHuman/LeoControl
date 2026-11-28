/** İstatistik ve günlük rapor sorguları. */

import { useQuery } from "@tanstack/react-query";
import { api } from "../services/api";
import type { DailyReport, ItemReport, ScatterResponse, SummaryStats } from "../services/types";

export const statsKeys = {
  summary: ["stats", "summary"] as const,
  scatter: ["stats", "last-7-days"] as const,
};

export function useSummaryStats() {
  return useQuery({
    queryKey: statsKeys.summary,
    queryFn: () => api.get<SummaryStats>("/stats/summary"),
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
  });
}

export function useLastSevenDays() {
  return useQuery({
    queryKey: statsKeys.scatter,
    queryFn: () => api.get<ScatterResponse>("/stats/last-7-days"),
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
  });
}

export function useDailyReport(day: string, tab: "created" | "completed") {
  return useQuery({
    queryKey: ["reports", "daily", day, tab],
    queryFn: () => api.get<DailyReport>(`/reports/daily?day=${day}&tab=${tab}`),
    refetchInterval: 30_000,
  });
}

export function useItemReport(itemId: number | null) {
  return useQuery({
    queryKey: ["item-report", itemId],
    queryFn: () => api.get<ItemReport>(`/reports/items/${itemId}`),
    enabled: itemId !== null,
  });
}
