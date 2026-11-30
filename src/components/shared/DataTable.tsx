"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Provide to make the column sortable. */
  sortValue?: (row: T) => string | number;
  className?: string;
}

type SortState = { key: string; dir: "asc" | "desc" } | null;

/**
 * Client-side table for dashboard widgets. Module list pages will swap the
 * in-memory search/sort for server-side pagination once the API lands.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  searchText,
  searchPlaceholder = "Search…",
  highlightKeys,
  emptyMessage = "No records",
  toolbar,
  maxHeight,
  onRowClick,
  rowMuted,
  pageSize,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  /** Text a row is matched against; omit to hide the search box. */
  searchText?: (row: T) => string;
  searchPlaceholder?: string;
  /** Row keys to flash (realtime updates). */
  highlightKeys?: ReadonlySet<string>;
  emptyMessage?: string;
  toolbar?: ReactNode;
  maxHeight?: string;
  /** Makes rows navigable (click + Enter). */
  onRowClick?: (row: T) => void;
  /** Dim inactive/soft-deleted rows. */
  rowMuted?: (row: T) => boolean;
  /** Enables client-side pagination. */
  pageSize?: number;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortState>(null);
  const [page, setPage] = useState(0);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = q && searchText ? rows.filter((r) => searchText(r).toLowerCase().includes(q)) : rows;
    const col = sort && columns.find((c) => c.key === sort.key);
    if (sort && col?.sortValue) {
      const get = col.sortValue;
      const mul = sort.dir === "asc" ? 1 : -1;
      out = [...out].sort((a, b) => {
        const av = get(a);
        const bv = get(b);
        return (av < bv ? -1 : av > bv ? 1 : 0) * mul;
      });
    }
    return out;
  }, [rows, query, sort, columns, searchText]);

  const pageCount = pageSize ? Math.max(1, Math.ceil(visible.length / pageSize)) : 1;
  // Clamp when filters shrink the result set below the current page.
  const current = Math.min(page, pageCount - 1);
  const shown = pageSize ? visible.slice(current * pageSize, (current + 1) * pageSize) : visible;

  const toggleSort = (key: string) =>
    setSort((s) =>
      !s || s.key !== key ? { key, dir: "asc" } : s.dir === "asc" ? { key, dir: "desc" } : null
    );

  return (
    <div className="flex flex-col gap-3">
      {searchText || toolbar ? (
        <div className="flex flex-wrap items-center gap-2 px-(--card-spacing)">
          {searchText ? (
            <div className="relative w-full max-w-64">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
                placeholder={searchPlaceholder}
                className="h-8 rounded-lg bg-background/40 pl-8"
                aria-label={searchPlaceholder}
              />
            </div>
          ) : null}
          {toolbar}
        </div>
      ) : null}
      <div className="overflow-auto" style={maxHeight ? { maxHeight } : undefined}>
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-background/70 backdrop-blur-md">
            <TableRow className="hover:bg-transparent">
              {columns.map((c) => {
                const active = sort?.key === c.key;
                const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
                return (
                  <TableHead
                    key={c.key}
                    className={cn("text-xs font-medium text-muted-foreground first:pl-(--card-spacing) last:pr-(--card-spacing)", c.className)}
                    aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                  >
                    {c.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(c.key)}
                        className="-mx-1 inline-flex items-center gap-1 rounded px-1 hover:text-foreground"
                      >
                        {c.header}
                        <Icon className={cn("size-3", !active && "opacity-40")} />
                      </button>
                    ) : (
                      c.header
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length} className="py-10 text-center text-sm text-muted-foreground">
                  {query ? `No results for “${query}”` : emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              shown.map((row) => {
                const k = rowKey(row);
                return (
                  <TableRow
                    key={k}
                    className={cn(
                      "border-border/60",
                      highlightKeys?.has(k) && "live-flash",
                      onRowClick && "cursor-pointer focus-visible:bg-muted focus-visible:outline-none",
                      rowMuted?.(row) && "opacity-55"
                    )}
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={
                      onRowClick
                        ? (e) => {
                            if (e.key === "Enter") onRowClick(row);
                          }
                        : undefined
                    }
                  >
                    {columns.map((c) => (
                      <TableCell
                        key={c.key}
                        className={cn("py-2.5 first:pl-(--card-spacing) last:pr-(--card-spacing)", c.className)}
                      >
                        {c.cell(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
      {pageSize ? (
        <div className="flex items-center justify-between gap-2 px-(--card-spacing) text-xs text-muted-foreground">
          <span className="tabular">
            {visible.length === 0
              ? "0 results"
              : `${current * pageSize + 1}–${Math.min((current + 1) * pageSize, visible.length)} of ${visible.length}`}
          </span>
          {pageCount > 1 ? (
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Previous page"
                disabled={current === 0}
                onClick={() => setPage(current - 1)}
              >
                <ChevronLeft />
              </Button>
              <span className="tabular px-1">
                {current + 1} / {pageCount}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Next page"
                disabled={current >= pageCount - 1}
                onClick={() => setPage(current + 1)}
              >
                <ChevronRight />
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
