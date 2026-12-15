"use client";
import { useState, useRef } from "react";
import {
  FileSpreadsheet,
  Download,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  X,
  FileText,
  Loader2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

// Standard CSV parser handling quotes & commas
export function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return { headers: [], rows: [] };

  const parseLine = (line) => {
    const entries = [];
    let insideQuotes = false;
    let entry = "";

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        insideQuotes = !insideQuotes;
      } else if (char === "," && !insideQuotes) {
        entries.push(entry.trim());
        entry = "";
      } else {
        entry += char;
      }
    }
    entries.push(entry.trim());
    return entries;
  };

  const headers = parseLine(lines[0]).map((h) => h.replace(/^["']|["']$/g, "").trim());
  const rows = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseLine(lines[i]).map((v) => v.replace(/^["']|["']$/g, "").trim());
    if (values.every((v) => !v)) continue; // skip empty line
    const rowObj = {};
    headers.forEach((h, idx) => {
      rowObj[h] = values[idx] || "";
    });
    rows.push(rowObj);
  }

  return { headers, rows };
}

// Download CSV file helper
export function exportToCSV(filename, data) {
  if (!data || data.length === 0) {
    toast.error("No data available to export.");
    return;
  }
  const headers = Object.keys(data[0]);
  const csvRows = [headers.join(",")];

  for (const row of data) {
    const values = headers.map((h) => {
      const val = row[h] === null || row[h] === undefined ? "" : String(row[h]);
      const escaped = val.replace(/"/g, '""');
      return `"${escaped}"`;
    });
    csvRows.push(values.join(","));
  }

  const csvString = csvRows.join("\n");
  const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function BulkImportModal({
  open,
  onOpenChange,
  title = "Bulk Import Data",
  description = "Upload a CSV file to import multiple records in batch.",
  sampleHeaders = [],
  sampleRows = [],
  templateFilename = "import_template",
  validateRow,
  onImport,
  onSuccess,
}) {
  const [file, setFile] = useState(null);
  const [parsedData, setParsedData] = useState([]);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef(null);

  if (!open) return null;

  const handleDownloadTemplate = () => {
    const headers = sampleHeaders.join(",");
    const rows = sampleRows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","));
    const content = [headers, ...rows].join("\n");
    const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${templateFilename}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    if (!selectedFile.name.endsWith(".csv")) {
      toast.error("Please upload a valid .csv file");
      return;
    }

    setFile(selectedFile);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result;
      if (typeof text === "string") {
        const { rows } = parseCSV(text);
        const validated = rows.map((row, idx) => {
          const validation = validateRow ? validateRow(row) : { valid: true };
          return {
            rowIdx: idx + 1,
            data: row,
            valid: validation.valid,
            error: validation.error,
          };
        });
        setParsedData(validated);
      }
    };
    reader.readAsText(selectedFile);
  };

  const validRows = parsedData.filter((r) => r.valid);
  const invalidRows = parsedData.filter((r) => !r.valid);

  const handleSubmit = async () => {
    if (validRows.length === 0) {
      toast.error("No valid rows to import.");
      return;
    }

    try {
      setLoading(true);
      const payload = validRows.map((r) => r.data);
      const res = await onImport(payload);
      toast.success(res?.message || `Successfully imported ${validRows.length} records!`);
      if (onSuccess) onSuccess();
      handleClose();
    } catch (err) {
      console.error(err);
      toast.error(err?.response?.data?.message || "Failed to import records.");
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setFile(null);
    setParsedData([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
    onOpenChange(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="flex w-full max-w-3xl flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-orange-100 text-orange-600 shadow-sm">
              <FileSpreadsheet className="size-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">{title}</h3>
              <p className="text-xs text-slate-500">{description}</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="flex size-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto sleek-scrollbar p-6 space-y-5">
          {/* Step 1: Download Template */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-xl border border-blue-200/80 bg-blue-50/50 p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-lg bg-blue-100 text-blue-600 shrink-0">
                <FileText className="size-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-blue-950">Step 1: Download Pre-formatted CSV Template</p>
                <p className="text-[11px] text-blue-700">Contains standard headers and example data rows for zero-error import.</p>
              </div>
            </div>
            <button
              onClick={handleDownloadTemplate}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition shrink-0"
            >
              <Download className="size-3.5" /> Download Template
            </button>
          </div>

          {/* Step 2: File Upload Zone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="group relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/40 p-8 text-center hover:border-orange-500 hover:bg-orange-50/20 transition cursor-pointer"
          >
            <input
              type="file"
              ref={fileInputRef}
              accept=".csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="flex size-12 items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-200 text-slate-600 group-hover:scale-105 group-hover:text-orange-600 transition">
              <UploadCloud className="size-6" />
            </div>
            <p className="mt-3 text-xs font-bold text-slate-800">
              {file ? file.name : "Click to select or drag and drop your completed CSV file"}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Accepts .csv format (UTF-8). Max 500 rows per batch.
            </p>
          </div>

          {/* Step 3: Verification & Preview Table */}
          {parsedData.length > 0 && (
            <div className="space-y-3">
              {/* Summary KPIs */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                  <span className="text-[10px] font-bold uppercase text-slate-500">Total Rows</span>
                  <p className="text-base font-extrabold text-slate-900">{parsedData.length}</p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-center">
                  <span className="text-[10px] font-bold uppercase text-emerald-600 flex items-center justify-center gap-1">
                    <CheckCircle2 className="size-3" /> Ready to Import
                  </span>
                  <p className="text-base font-extrabold text-emerald-700">{validRows.length}</p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-center">
                  <span className="text-[10px] font-bold uppercase text-rose-600 flex items-center justify-center gap-1">
                    <AlertTriangle className="size-3" /> Errors (Skipped)
                  </span>
                  <p className="text-base font-extrabold text-rose-700">{invalidRows.length}</p>
                </div>
              </div>

              {/* Data Table */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="max-h-56 overflow-y-auto sleek-scrollbar">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-[11px] font-bold text-slate-700 sticky top-0 z-10">
                      <tr>
                        <th className="px-3 py-2">Row</th>
                        <th className="px-3 py-2">Primary Identifier</th>
                        <th className="px-3 py-2">Secondary Field</th>
                        <th className="px-3 py-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {parsedData.slice(0, 50).map((r) => {
                        const firstKey = Object.keys(r.data)[0];
                        const secondKey = Object.keys(r.data)[1];
                        return (
                          <tr key={r.rowIdx} className={r.valid ? "hover:bg-slate-50" : "bg-rose-50/30"}>
                            <td className="px-3 py-2 font-mono text-[11px] text-slate-500">#{r.rowIdx}</td>
                            <td className="px-3 py-2 font-bold text-slate-900 truncate max-w-[200px]">
                              {r.data[firstKey] || "-"}
                            </td>
                            <td className="px-3 py-2 text-slate-600 truncate max-w-[200px]">
                              {r.data[secondKey] || "-"}
                            </td>
                            <td className="px-3 py-2 text-right">
                              {r.valid ? (
                                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                  <CheckCircle2 className="size-2.5" /> Valid
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800" title={r.error}>
                                  <AlertTriangle className="size-2.5" /> {r.error || "Invalid"}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {parsedData.length > 50 && (
                  <div className="bg-slate-50 px-3 py-2 text-center text-[11px] text-slate-500 border-t border-slate-200">
                    Showing first 50 rows of {parsedData.length} records.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-6 py-4">
          <button
            onClick={handleClose}
            disabled={loading}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading || validRows.length === 0}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2 text-xs font-bold text-white shadow-md hover:from-orange-600 hover:to-amber-600 disabled:opacity-50 transition cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Importing Records...
              </>
            ) : (
              <>
                <Sparkles className="size-4" /> Import {validRows.length} Valid Records
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

