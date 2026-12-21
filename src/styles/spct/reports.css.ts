import { globalStyle, style, type CSSProperties } from "@vanilla-extract/css";
import {
  colorBgContainer,
  colorBorderSecondary,
  colorFillTertiary,
  colorPrimary,
  colorPrimaryBg,
  colorPrimaryText,
  colorText,
  colorTextSecondary,
} from "../common/vars.css";

/** Version 2 reports: area and report switchers, one filter row, cards, bar lists, the table and its printout. */

const phone = "screen and (max-width: 766px)";
const focus = { outline: `2px solid ${colorPrimary}`, outlineOffset: 2 } as const;

// ─── Area and report switchers ───────────────────────────────────────────────

export const areas = style({ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 });

export const area = style({
  padding: "6px 14px",
  font: "inherit",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
  color: colorText,
  background: colorBgContainer,
  border: `1px solid ${colorBorderSecondary}`,
  borderRadius: 999,
  selectors: {
    "&:hover": { borderColor: colorPrimary },
    "&:focus-visible": focus,
  },
});

export const areaActive = style({
  color: colorPrimaryText,
  background: colorPrimaryBg,
  borderColor: colorPrimary,
});

export const reports = style({
  display: "flex",
  flexWrap: "wrap",
  gap: 4,
  marginBottom: 16,
  borderBottom: `1px solid ${colorBorderSecondary}`,
});

export const report = style({
  padding: "8px 12px",
  marginBottom: -1,
  font: "inherit",
  fontSize: 13.5,
  fontWeight: 600,
  cursor: "pointer",
  color: colorTextSecondary,
  background: "transparent",
  border: "none",
  borderBottom: "2px solid transparent",
  selectors: {
    "&:hover": { color: colorText },
    "&:focus-visible": focus,
  },
});

export const reportActive = style({ color: colorPrimaryText, borderBottomColor: colorPrimary });

// ─── Filter row ──────────────────────────────────────────────────────────────

export const filters = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "flex-end",
  gap: 12,
  padding: "12px 16px",
  marginBottom: 8,
});

export const field = style({ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, color: colorTextSecondary });

/** Stands where a filter would be when the report doesn't take it. */
export const fieldNote = style({ display: "inline-flex", alignItems: "center", minHeight: 32, fontSize: 13, color: colorText });

export const basis = style({ margin: "0 0 16px", fontSize: 12.5, color: colorTextSecondary });

export const exportNotice = style({ marginBottom: 16 });

// ─── Cards ───────────────────────────────────────────────────────────────────

export const cards = style({
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: 16,
  marginBottom: 16,
  "@media": {
    "screen and (max-width: 1280px)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
    [phone]: { gridTemplateColumns: "minmax(0, 1fr)" },
  },
});

/** A big standalone figure keeps proportional digits; tabular ones are for columns. */
export const cardValue = style({ fontSize: 28, lineHeight: "32px", fontWeight: 700, letterSpacing: "-0.02em", color: colorText });

// ─── Bar lists ───────────────────────────────────────────────────────────────

export const charts = style({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: 16,
  marginBottom: 16,
  "@media": { "screen and (max-width: 900px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const chart = style({ padding: 16, minWidth: 0 });

export const chartTitle = style({ margin: "0 0 8px", fontSize: 14, fontWeight: 700, color: colorText });

export const chartEmpty = style({ margin: 0, fontSize: 13, color: colorTextSecondary });

export const bars = style({ listStyle: "none", margin: 0, padding: 0 });

/** The whole row is the hit target, larger than the bar, and opens the report it counts. */
export const bar = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 132px) minmax(0, 1fr) auto",
  alignItems: "center",
  gap: 12,
  width: "100%",
  padding: "6px 8px",
  font: "inherit",
  fontSize: 13,
  textAlign: "left",
  cursor: "pointer",
  color: colorText,
  background: "transparent",
  border: "none",
  borderRadius: 8,
  selectors: {
    "&:hover": { background: colorFillTertiary },
    "&:focus-visible": focus,
  },
});

export const barLabel = style({ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: colorTextSecondary });

export const barTrack = style({ display: "block", height: 12, minWidth: 0 });

/** One series, one hue: square at the baseline, a 4px rounded data end. */
export const barFill = style({ display: "block", height: "100%", minWidth: 2, background: colorPrimary, borderRadius: "0 4px 4px 0" });

export const barValue = style({ fontWeight: 600, fontVariantNumeric: "tabular-nums", minWidth: 32, textAlign: "right" });

// ─── Table ───────────────────────────────────────────────────────────────────

export const tableHead = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "baseline",
  gap: "4px 12px",
  padding: "14px 16px",
  borderBottom: `1px solid ${colorBorderSecondary}`,
});

export const tableTitle = style({ margin: 0, fontSize: 15, fontWeight: 700, color: colorText });

export const tableNote = style({ fontSize: 12.5, color: colorTextSecondary });

export const num = style({ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" });

export const nowrap = style({ whiteSpace: "nowrap" });

export const totalCell = style({ fontWeight: 700, color: colorText });

// ─── Print preview ───────────────────────────────────────────────────────────

/** Given to the preview modal's root, so the print rules below touch nothing else. */
export const printRoot = style({});

export const sheet = style({ color: colorText, fontSize: 12.5 });

export const sheetHead = style({ marginBottom: 12, paddingBottom: 10, borderBottom: `2px solid ${colorPrimary}` });

export const sheetKicker = style({ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: colorPrimaryText });

export const sheetTitle = style({ margin: "2px 0 4px", fontSize: 18, fontWeight: 700 });

export const sheetLine = style({ margin: 0, color: colorTextSecondary });

export const sheetCards = style({ display: "flex", flexWrap: "wrap", gap: "4px 24px", margin: "0 0 12px" });

export const sheetTable = style({ width: "100%", borderCollapse: "collapse", fontSize: 11.5 });

globalStyle(`${sheetTable} th, ${sheetTable} td`, {
  padding: "4px 6px",
  textAlign: "left",
  verticalAlign: "top",
  borderBottom: `1px solid ${colorBorderSecondary}`,
});
globalStyle(`${sheetTable} th`, { fontWeight: 700, borderBottomWidth: 2 });
globalStyle(`${sheetTable} thead`, { display: "table-header-group" });
globalStyle(`${sheetTable} tr`, { breakInside: "avoid" });

export const sheetNum = style({ textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" });

export const sheetTotal = style({ fontWeight: 700 });

/*
 * Printing: only the preview prints. The app (#root) is hidden while the preview is open, and the
 * modal loses its mask, chrome and position so the sheet starts at the top of the page. Paper is
 * white whatever the screen mode, so the sheet prints black on white.
 */
const print = (styles: CSSProperties) => ({ "@media": { print: styles } });
globalStyle(`body:has(${printRoot}) #root`, print({ display: "none" }));
globalStyle(`${printRoot} .ant-modal-mask, ${printRoot} .ant-modal-close, ${printRoot} .ant-modal-footer`, print({ display: "none" }));
globalStyle(`${printRoot} .ant-modal-wrap`, print({ position: "static", overflow: "visible" }));
globalStyle(`${printRoot} .ant-modal`, print({ width: "auto !important", maxWidth: "none", top: 0, margin: 0, padding: 0 }));
globalStyle(`${printRoot} .ant-modal-content`, print({ boxShadow: "none", padding: 0, background: "#FFFFFF" }));
globalStyle(`${printRoot} .ant-modal-header`, print({ display: "none" }));
globalStyle(`${printRoot} ${sheet}, ${printRoot} ${sheet} *`, print({ color: "#000000" }));
globalStyle(`${printRoot} ${sheetTable} th, ${printRoot} ${sheetTable} td`, print({ borderColor: "#999999" }));

/** Screen-only parts of the preview (the row-limit warning, the loading state). */
export const screenOnly = style(print({ display: "none" }));
