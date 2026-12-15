"use client"

import React, { useEffect, useMemo, useState, isValidElement } from "react"
import { ChevronLeft, ChevronRight, Download, Inbox, Rows3 } from "lucide-react"

import { cn } from "@/lib/utils"
import { downloadCsv, extractPlainText } from "@/lib/csv-export"

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100]

function renderSafeCell(content) {
  if (content === null || content === undefined) return "—";
  if (isValidElement(content)) return content;
  if (typeof content === "object") {
    if (content.street || content.city || content.state || content.pincode) {
      return [content.street, content.city, content.state, content.pincode].filter(Boolean).join(", ");
    }
    if (content.name) return content.name;
    return JSON.stringify(content);
  }
  return content;
}

export function DataTable({
  columns = [],
  rows,
  data,
  empty = "No records yet.",
  emptyMessage,
  pagination = true,
  initialPageSize = 10,
  loading = false,
  showIndex = false,
  enableExport = true,
  exportFileName = "tms-records",
}) {
  const tableRows = rows || data || [];
  const emptyContent = emptyMessage || empty;
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [compact, setCompact] = useState(false);
  const totalRows = tableRows?.length || 0;
  const shouldPaginate = pagination && totalRows > initialPageSize;
  const totalPages = shouldPaginate ? Math.max(1, Math.ceil(totalRows / pageSize)) : 1;

  useEffect(() => {
    setPage(1);
  }, [totalRows, pageSize]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const visibleRows = useMemo(() => {
    if (!shouldPaginate) return tableRows || [];
    const start = (page - 1) * pageSize;
    return tableRows.slice(start, start + pageSize);
  }, [page, pageSize, tableRows, shouldPaginate]);

  const startRow = shouldPaginate ? (page - 1) * pageSize + 1 : totalRows > 0 ? 1 : 0;
  const endRow = shouldPaginate ? Math.min(page * pageSize, totalRows) : totalRows;

  const handleExportCsv = () => {
    if (!tableRows?.length) return;
    const exportCols = columns.filter((col) => {
      const lbl = String(col.label || col.header || col.name || "").toLowerCase();
      return !lbl.includes("action") && col.exportable !== false;
    });
    const headers = exportCols.map(
      (col, idx) => col.label || col.header || col.name || `Col ${idx + 1}`
    );
    const matrix = tableRows.map((row) =>
      exportCols.map((col) => {
        if (typeof col.exportValue === "function") return col.exportValue(row);
        const colKey = col.key || col.accessor || col.id;
        const rendered = col.render
          ? col.render(row)
          : col.cell
          ? col.cell(row)
          : colKey
          ? row[colKey]
          : "";
        return extractPlainText(rendered);
      })
    );
    downloadCsv(exportFileName, headers, matrix);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-md shadow-slate-900/5 transition-all">
      {/* Top indeterminate loader bar during active fetching */}
      {loading && (
        <div className="absolute top-0 left-0 right-0 z-30 h-1 overflow-hidden bg-blue-100">
          <div className="h-full w-full bg-blue-600 animate-pulse origin-left" />
        </div>
      )}

      {/* Subtle Enterprise Toolbar Strip */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/90 px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#0f1d40] px-2.5 py-1 text-[11px] font-bold text-white tabular-nums">
            {totalRows} {totalRows === 1 ? "Record" : "Records"}
          </span>
          {shouldPaginate && totalRows > 0 && (
            <span className="text-[11px] font-medium text-slate-500 hidden sm:inline tabular-nums">
              Page {page} of {totalPages}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {enableExport && totalRows > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              title="Export all filtered rows to CSV (Excel)"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition cursor-pointer"
            >
              <Download className="size-3.5 text-blue-600" />
              Export CSV
            </button>
          )}
          <button
            type="button"
            onClick={() => setCompact((v) => !v)}
            title={compact ? "Switch to comfortable row height" : "Switch to compact row height"}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
          >
            <Rows3 className="size-3.5 text-slate-500" />
            {compact ? "Compact" : "Comfortable"}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm border-collapse">
          <thead>
            <tr className="bg-[#0f1d40] text-slate-100 border-b border-[#1b2e5e]">
              {showIndex && (
                <th className="w-12 px-3 py-3 text-center text-[10px] font-extrabold uppercase tracking-wider text-slate-300 border-r border-white/10">
                  #
                </th>
              )}
              {columns.map((col, idx) => {
                const colKey = col.key || col.accessor || col.id || idx;
                const colLabel = col.label || col.header || col.name || "";
                return (
                  <th
                    key={`th-${colKey}-${idx}`}
                    className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-200 select-none whitespace-nowrap border-r border-white/10 last:border-r-0"
                  >
                    {colLabel}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody
            className={cn(
              "transition-opacity duration-150 divide-y divide-slate-200/80",
              loading && tableRows.length > 0 && "opacity-60"
            )}
          >
            {loading && !tableRows.length ? (
              Array.from({ length: 5 }).map((_, rIdx) => (
                <tr key={`skeleton-${rIdx}`} className="animate-pulse">
                  {showIndex && (
                    <td className="px-3 py-3.5 border-r border-slate-100">
                      <div className="h-3.5 w-4 mx-auto rounded bg-slate-100" />
                    </td>
                  )}
                  {columns.map((col, cIdx) => (
                    <td key={`skeleton-cell-${cIdx}`} className="px-4 py-3.5 align-middle border-r border-slate-100 last:border-r-0">
                      <div className="h-4 w-3/4 rounded bg-slate-100 animate-pulse" />
                    </td>
                  ))}
                </tr>
              ))
            ) : !tableRows.length ? null : (
              visibleRows.map((row, i) => {
                const rowNum = (page - 1) * pageSize + i + 1;
                return (
                  <tr
                    key={row._id ? `row-${row._id}` : row.id ? `row-${row.id}` : `row-idx-${i}`}
                    className="group bg-white even:bg-slate-50/70 hover:bg-blue-50/60 hover:shadow-[inset_3px_0_0_#2563eb] transition-all"
                  >
                    {showIndex && (
                      <td className="px-3 py-3 text-center text-[11px] font-bold text-slate-400 tabular-nums border-r border-slate-100">
                        {rowNum}
                      </td>
                    )}
                    {columns.map((col, cIdx) => {
                      const colKey = col.key || col.accessor || col.id;
                      const cellContent = col.render
                        ? col.render(row)
                        : col.cell
                        ? col.cell(row)
                        : colKey
                        ? row[colKey]
                        : undefined;
                      return (
                        <td
                          key={`td-${colKey || cIdx}-${cIdx}`}
                          className={cn(
                            "px-4 align-middle text-[13px] text-slate-700 tabular-nums border-r border-slate-100/90 last:border-r-0 [&_button:not([class*='bg-'])]:inline-flex [&_button:not([class*='bg-'])]:items-center [&_button:not([class*='bg-'])]:justify-center [&_button:not([class*='bg-'])]:rounded-lg [&_button:not([class*='bg-'])]:border [&_button:not([class*='bg-'])]:border-slate-200 [&_button:not([class*='bg-'])]:bg-white [&_button:not([class*='bg-'])]:p-1.5 [&_button:not([class*='bg-'])]:shadow-2xs [&_button:not([class*='bg-'])]:transition-colors [&_button:not([class*='bg-']):hover]:border-blue-300 [&_button:not([class*='bg-']):hover]:bg-blue-50 [&_button:not([class*='bg-']):hover]:text-blue-600",
                            compact ? "py-2" : "py-3.5"
                          )}
                        >
                          {renderSafeCell(cellContent)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Empty state centered cleanly in visible container */}
      {!loading && !tableRows.length && (
        <div className="flex w-full flex-col items-center justify-center gap-2.5 px-6 py-14 text-center text-sm text-slate-500 bg-slate-50/40">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-white border border-slate-200 text-slate-400 shadow-xs">
            <Inbox className="size-5" />
          </div>
          <div className="max-w-md font-medium text-slate-600">{emptyContent}</div>
        </div>
      )}

      {shouldPaginate && totalRows > 0 && (
        <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/90 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <div className="tabular-nums">
            Showing <span className="font-bold text-slate-900">{startRow}–{endRow}</span> of{" "}
            <span className="font-bold text-slate-900">{totalRows}</span> entries
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Rows
              <select
                value={pageSize}
                onChange={(event) => setPageSize(Number(event.target.value))}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 shadow-xs cursor-pointer"
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page === 1}
                className={cn(
                  "flex h-8 w-8 items-center justify-center text-slate-600 transition-colors hover:bg-slate-100 cursor-pointer",
                  page === 1 && "opacity-35 cursor-not-allowed hover:bg-transparent"
                )}
              >
                <ChevronLeft className="size-4" />
              </button>
              <span className="border-x border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-800 tabular-nums bg-slate-50/60">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                disabled={page === totalPages}
                className={cn(
                  "flex h-8 w-8 items-center justify-center text-slate-600 transition-colors hover:bg-slate-100 cursor-pointer",
                  page === totalPages && "opacity-35 cursor-not-allowed hover:bg-transparent"
                )}
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
