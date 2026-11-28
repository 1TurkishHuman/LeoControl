import { useState } from "react";
import { ClipboardList, Plus, Trash2 } from "lucide-react";
import { Button } from "./ui/Button";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { EmptyState, SkeletonRows } from "./ui/EmptyState";
import { useToast } from "../contexts/ToastContext";
import { useCreateNote, useDeleteNote, useNotes, useToggleNote } from "../hooks/useNotes";
import { ApiError } from "../services/api";
import { formatDate } from "../services/format";
import type { Note } from "../services/types";

export function NotesCard({ isAdmin }: { isAdmin: boolean }) {
  const toast = useToast();
  const notesQuery = useNotes();
  const createNote = useCreateNote();
  const toggleNote = useToggleNote();
  const deleteNote = useDeleteNote();

  const [text, setText] = useState("");
  const [pendingDelete, setPendingDelete] = useState<Note | null>(null);

  async function handleAdd(event: React.FormEvent) {
    event.preventDefault();
    const value = text.trim();
    if (!value) return;

    try {
      await createNote.mutateAsync(value);
      setText("");
      toast.success("Not eklendi.");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Not eklenemedi.");
    }
  }

  async function handleToggle(note: Note) {
    try {
      await toggleNote.mutateAsync({ id: note.id, isCompleted: !note.is_completed });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Not güncellenemedi.");
    }
  }

  async function handleDelete() {
    if (!pendingDelete) return;
    try {
      await deleteNote.mutateAsync(pendingDelete.id);
      toast.success("Not silindi.");
      setPendingDelete(null);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Not silinemedi.");
      setPendingDelete(null);
    }
  }

  const notes = notesQuery.data?.items ?? [];

  return (
    <section className="flex shrink-0 flex-col overflow-hidden rounded-card border border-line bg-surface shadow-[var(--shadow)]">
      <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
        <div className="flex items-center gap-2">
          <ClipboardList size={14} className="text-accent" aria-hidden />
          <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink">Notlar</h3>
          <span className="text-[11px] font-medium text-muted">({notes.length})</span>
        </div>
        {!isAdmin && (
          <span className="text-[10.5px] font-medium text-muted">Salt görüntüleme</span>
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-col">
        {isAdmin && (
          <form onSubmit={handleAdd} className="flex gap-1.5 border-b border-line px-3 py-2">
            <input
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={1000}
              placeholder="Yeni not..."
              aria-label="Yeni not metni"
              className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 text-[12.5px] text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
            <Button
              type="submit"
              size="sm"
              loading={createNote.isPending}
              disabled={!text.trim()}
              icon={<Plus size={14} />}
            >
              Ekle
            </Button>
          </form>
        )}

        <div className="max-h-[clamp(52px,7dvh,100px)] overflow-y-auto">
          {notesQuery.isLoading ? (
            <SkeletonRows rows={3} columns={2} />
          ) : notes.length === 0 ? (
            <EmptyState message={isAdmin ? "Henüz not eklenmedi." : "Not bulunmuyor."} />
          ) : (
            <ul className="divide-y divide-line/60">
              {notes.map((note) => (
                <li key={note.id} className="flex items-start gap-2 px-3 py-2">
                  <input
                    type="checkbox"
                    checked={note.is_completed}
                    disabled={!isAdmin || toggleNote.isPending}
                    onChange={() => void handleToggle(note)}
                    aria-label={`${note.note_text} notunu tamamlandı olarak işaretle`}
                    className="mt-0.5 h-[15px] w-[15px] shrink-0 rounded-[4px] accent-[var(--accent)] disabled:cursor-not-allowed"
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={[
                        "text-[12px] leading-snug",
                        note.is_completed ? "text-muted line-through" : "text-ink",
                      ].join(" ")}
                    >
                      {note.note_text}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {note.created_by_name} · {formatDate(note.created_date)}
                    </p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setPendingDelete(note)}
                      aria-label="Notu sil"
                      title="Notu sil"
                      className="shrink-0 rounded p-1 text-muted transition-colors hover:bg-bad-soft hover:text-bad"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Notu sil"
        message={pendingDelete ? `"${pendingDelete.note_text}" notunu silmek istediğinize emin misiniz?` : ""}
        busy={deleteNote.isPending}
        onConfirm={() => void handleDelete()}
        onClose={() => setPendingDelete(null)}
      />
    </section>
  );
}
