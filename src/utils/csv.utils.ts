type ICell = string | number | boolean | null | undefined;

/** One CSV field: quoted when it holds a comma, quote or line break. */
const field = (value: ICell) => {
  const text = value == null ? "" : String(value);
  // A leading =, +, - or @ makes spreadsheets run the cell as a formula.
  const safe = /^[=+\-@]/.test(text) && Number.isNaN(Number(text)) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export const toCsv = (columns: string[], rows: ICell[][]) =>
  [columns, ...rows].map((row) => row.map(field).join(",")).join("\r\n");

/** Saves a CSV in the browser; the BOM makes Excel read ₱ and ñ correctly. */
export const downloadCsv = (fileName: string, columns: string[], rows: ICell[][]) => {
  const blob = new Blob(["﻿", toCsv(columns, rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
