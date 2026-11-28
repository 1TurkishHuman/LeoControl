import type { ReactNode } from "react";

interface Column<T> {
  key: string;
  header: ReactNode;
  /** Hücre içeriği */
  render: (row: T) => ReactNode;
  /** Sayısal sütunlar sağa hizalanır */
  numeric?: boolean;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  emptyMessage: string;
  emptyAction?: ReactNode;
  loading?: boolean;
  onRowClick?: (row: T) => void;
  /** masaüstünde max yükseklik (scroll) */
  maxHeightClass?: string;
}

/**
 * Ferah, dikey çizgisiz tablo. Dar ekranda yatay kaydırılır.
 * Başlık satırı yapışkan kalır.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  emptyMessage,
  emptyAction,
  loading = false,
  onRowClick,
  maxHeightClass = "",
}: DataTableProps<T>) {
  return (
    <div className={`overflow-x-auto ${maxHeightClass} ${maxHeightClass.includes("flex-1") ? "lg:min-h-0" : ""}`}>
      <table className="w-full min-w-[480px] border-collapse text-left">
        <thead className="sticky top-0 z-10 bg-surface">
          <tr className="border-b border-line">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={[
                  "whitespace-nowrap px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.05em] text-muted",
                  column.numeric ? "text-right" : "",
                  column.className ?? "",
                ].join(" ")}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            Array.from({ length: 3 }).map((_, index) => (
              <tr key={`skeleton-${index}`} className="border-b border-line/60">
                {columns.map((column) => (
                  <td key={column.key} className="px-3 py-3">
                    <div className="h-3 animate-pulse rounded bg-cream-deep" style={{ width: "70%" }} />
                  </td>
                ))}
              </tr>
            ))
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-3 py-6 text-center">
                <p className="text-[12px] text-muted">{emptyMessage}</p>
                {emptyAction && <div className="mt-2 flex justify-center">{emptyAction}</div>}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={[
                  "border-b border-line/60 transition-colors last:border-b-0",
                  onRowClick ? "cursor-pointer hover:bg-cream-deep/60" : "hover:bg-cream-deep/40",
                ].join(" ")}
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={[
                      "px-3 py-2 text-[12.5px] text-ink",
                      column.numeric ? "tnum text-right" : "",
                      column.className ?? "",
                    ].join(" ")}
                  >
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export type { Column };
