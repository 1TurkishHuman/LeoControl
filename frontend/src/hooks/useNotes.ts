/** Not sorguları ve mutasyonları. */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../services/api";
import type { Note, NoteListResponse } from "../services/types";

export const noteKeys = {
  all: ["notes"] as const,
};

export function useNotes() {
  return useQuery({
    queryKey: noteKeys.all,
    queryFn: () => api.get<NoteListResponse>("/notes"),
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
  });
}

function useRefreshNotes() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: noteKeys.all });
    void queryClient.invalidateQueries({ queryKey: ["activity"] });
  };
}

export function useCreateNote() {
  const refresh = useRefreshNotes();
  return useMutation({
    mutationFn: (noteText: string) => api.post<Note>("/notes", { note_text: noteText }),
    onSuccess: refresh,
  });
}

export function useToggleNote() {
  const refresh = useRefreshNotes();
  return useMutation({
    mutationFn: ({ id, isCompleted }: { id: number; isCompleted: boolean }) =>
      api.patch<Note>(`/notes/${id}`, { is_completed: isCompleted }),
    onSuccess: refresh,
  });
}

export function useDeleteNote() {
  const refresh = useRefreshNotes();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/notes/${id}`),
    onSuccess: refresh,
  });
}
