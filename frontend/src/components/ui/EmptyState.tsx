import type { ReactNode } from "react";

interface EmptyStateProps {
  message: string;
  action?: ReactNode;
}

export function EmptyState({ message, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 px-3 py-6 text-center">
      <p className="text-[12px] text-muted">{message}</p>
      {action}
    </div>
  );
}

export function SkeletonRows({ rows = 3, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className="space-y-1.5 px-3 py-2" aria-hidden>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex items-center gap-3">
          {Array.from({ length: columns }).map((__, columnIndex) => (
            <div
              key={columnIndex}
              className="h-3 animate-pulse rounded bg-cream-deep"
              style={{ width: columnIndex === 0 ? "42%" : `${14 + columnIndex * 4}%` }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
