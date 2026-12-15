import { isValidElement } from "react";

export function extractPlainText(node) {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) {
    return node.map(extractPlainText).filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  }
  if (isValidElement(node)) {
    return extractPlainText(node.props?.children);
  }
  if (typeof node === "object") {
    if (node.street || node.city || node.state || node.pincode) {
      return [node.street, node.city, node.state, node.pincode].filter(Boolean).join(", ");
    }
    if (node.name) return String(node.name);
    if (node.label) return String(node.label);
    return "";
  }
  return "";
}

function escapeCsvCell(value) {
  const str = String(value ?? "").replace(/\r?\n|\r/g, " ").trim();
  if (str.includes('"') || str.includes(",") || str.includes(";")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Downloads an array of rows as a UTF-8 BOM CSV file (Excel-safe for ₹ and Unicode).
 * @param {string} filename - Base filename without .csv
 * @param {string[]} headers - Column header labels
 * @param {Array<Array<string|number>>} matrix - 2D array of cell values
 */
export function downloadCsv(filename, headers, matrix) {
  if (typeof window === "undefined") return;
  const csvLines = [
    headers.map(escapeCsvCell).join(","),
    ...matrix.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  const csvContent = "\uFEFF" + csvLines.join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const dateTag = new Date().toISOString().slice(0, 10);
  link.setAttribute("download", `${filename}-${dateTag}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

