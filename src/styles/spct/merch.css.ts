import { style } from "@vanilla-extract/css";
import {
  colorBgContainer,
  colorBgContainerAlt,
  colorBorder,
  colorBorderSecondary,
  colorPrimary,
  colorText,
  colorTextSecondary,
} from "../common/vars.css";

/** Version 2 merchandise desk: orders, products, inventory, collections and releasing. */

const phone = "screen and (max-width: 766px)";

// ─── Metric cards ────────────────────────────────────────────────────────────

export const metrics = style({
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: 16,
  marginBottom: 16,
  "@media": {
    "screen and (max-width: 1280px)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
    [phone]: { gridTemplateColumns: "minmax(0, 1fr)" },
  },
});

/** A metric card is also a shortcut to the tab and filter it counts. */
export const metricLink = style({
  display: "flex",
  flexDirection: "column",
  gap: 8,
  padding: 16,
  minHeight: 104,
  textAlign: "left",
  font: "inherit",
  cursor: "pointer",
  border: `1px solid ${colorBorderSecondary}`,
  borderRadius: 12,
  background: colorBgContainer,
  color: colorText,
  transition: "border-color 120ms ease",
  selectors: {
    "&:hover": { borderColor: colorPrimary },
    "&:focus-visible": { outline: `2px solid ${colorPrimary}`, outlineOffset: 2 },
  },
});

// ─── Pass strip ──────────────────────────────────────────────────────────────

export const strip = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: 12,
  padding: "12px 16px",
  marginBottom: 16,
});

export const stripLabel = style({ display: "flex", flexDirection: "column", minWidth: 180 });

export const stripTitle = style({ fontSize: 14, fontWeight: 700, color: colorText });

export const stripNote = style({ fontSize: 12.5, color: colorTextSecondary });

export const stripForm = style({ display: "flex", gap: 8, flex: "1 1 320px", maxWidth: 520 });

export const stripActor = style({ marginLeft: "auto", fontSize: 12.5, color: colorTextSecondary });

// ─── Tables ──────────────────────────────────────────────────────────────────

export const cellStack = style({ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 });

export const cellMain = style({ fontWeight: 600, color: colorText });

export const cellSub = style({ display: "block", fontSize: 12.5, color: colorTextSecondary });

export const money = style({ fontWeight: 600, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" });

export const struck = style({ textDecoration: "line-through", color: colorTextSecondary });

export const nowrap = style({ whiteSpace: "nowrap" });

// ─── Order drawer ────────────────────────────────────────────────────────────

export const lineList = style({ listStyle: "none", margin: 0, padding: 0 });

export const lineRow = style({
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  padding: "10px 0",
  borderTop: `1px solid ${colorBorderSecondary}`,
  fontSize: 13.5,
  color: colorText,
  selectors: { "&:first-child": { borderTop: 0 } },
});

export const partList = style({ listStyle: "none", margin: "4px 0 0", padding: 0, fontSize: 12.5, color: colorTextSecondary });

export const totalRow = style({
  display: "flex",
  justifyContent: "space-between",
  padding: "10px 0 0",
  marginTop: 4,
  borderTop: `1px solid ${colorBorder}`,
  fontSize: 15,
  fontWeight: 700,
  color: colorText,
});

export const evidence = style({
  display: "flex",
  flexDirection: "column",
  gap: 4,
  padding: "10px 12px",
  marginBottom: 8,
  borderRadius: 8,
  background: colorBgContainerAlt,
  fontSize: 13,
  color: colorText,
});

export const evidenceHead = style({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, fontWeight: 600 });

export const pills = style({ display: "flex", flexWrap: "wrap", gap: 6 });

export const note = style({
  padding: "8px 12px",
  borderRadius: 8,
  background: colorBgContainerAlt,
  fontSize: 13,
  color: colorTextSecondary,
  marginBottom: 12,
});

export const dialogWho = style({ margin: "0 0 12px", fontSize: 13.5, color: colorText });

// ─── New order ───────────────────────────────────────────────────────────────

export const buyerRow = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  padding: "10px 14px",
  borderTop: `1px solid ${colorBorderSecondary}`,
  selectors: { "&:first-child": { borderTop: 0 } },
});

export const buyerList = style({
  listStyle: "none",
  margin: "8px 0 0",
  padding: 0,
  border: `1px solid ${colorBorderSecondary}`,
  borderRadius: 8,
  overflow: "hidden",
});

export const picker = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
  gap: "0 12px",
  padding: 12,
  borderRadius: 8,
  background: colorBgContainerAlt,
  marginBottom: 12,
  "@media": { [phone]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const pickerWide = style({ gridColumn: "1 / -1" });

// ─── Collections ─────────────────────────────────────────────────────────────

export const reconcileFilters = style({ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end", padding: "0 20px 16px" });

export const filterField = style({ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, color: colorTextSecondary });

export const methodTotals = style({
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: 12,
  padding: "0 20px 16px",
  "@media": { [phone]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" } },
});

export const methodTotal = style({
  display: "flex",
  flexDirection: "column",
  gap: 2,
  padding: "10px 12px",
  borderRadius: 8,
  background: colorBgContainerAlt,
  fontSize: 12.5,
  color: colorTextSecondary,
});

export const methodNet = style({ fontSize: 18, fontWeight: 700, color: colorText, fontVariantNumeric: "tabular-nums" });

export const boxNote = style({ padding: "0 20px 16px", margin: 0, fontSize: 12.5, color: colorTextSecondary });
