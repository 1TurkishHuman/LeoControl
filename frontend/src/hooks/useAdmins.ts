/** Yönetici yönetimi (onaylı ekleme/silme) sorgu ve mutasyonları. */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../services/api";
import type { AdminListResponse } from "../services/types";

export const adminKeys = {
  list: ["admins", "list"] as const,
  approvals: ["admins", "approvals"] as const,
};

/** Onay penceresi açıkken yönetici listesini getirir. */
export function useAdminList(enabled: boolean) {
  return useQuery({
    queryKey: adminKeys.list,
    queryFn: () => api.get<AdminListResponse>("/users/admins"),
    enabled,
    retry: false,
  });
}

function useRefreshAdmins() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["admins"] });
    void queryClient.invalidateQueries({ queryKey: ["auth", "accounts"] });
    void queryClient.invalidateQueries({ queryKey: ["activity"] });
  };
}

export function useCreateAdmin() {
  const refresh = useRefreshAdmins();
  return useMutation({
    mutationFn: (payload: { username: string; password: string }) =>
      api.post<{ id: number; username: string }>("/users/admins", payload),
    onSuccess: refresh,
  });
}

export function useDeleteAdmin() {
  const refresh = useRefreshAdmins();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/users/admins/${id}`),
    onSuccess: refresh,
  });
}
