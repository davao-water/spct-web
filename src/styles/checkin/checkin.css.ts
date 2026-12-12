import { style } from "@vanilla-extract/css";
import {
  colorBgContainerAlt,
  colorBorderSecondary,
  colorFillTertiary,
  colorPrimaryText,
  colorText,
  colorTextSecondary,
} from "../common/vars.css";

/** The Check-In Station screens: the monitor's lists and the check-in dialog. */

export const gateSwitch = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  height: 32,
  padding: "0 12px",
  borderRadius: 8,
  border: `1px solid ${colorBorderSecondary}`,
  fontSize: 13,
  fontWeight: 600,
  color: colorText,
  whiteSpace: "nowrap",
});

/** One person per row: initials, name with a line under it, and a time or action. */
export const list = style({ listStyle: "none", margin: 0, padding: 0 });

export const listRow = style({
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "10px 20px",
  borderTop: `1px solid ${colorBorderSecondary}`,
  selectors: { "&:first-child": { borderTop: 0 } },
});

export const avatar = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 32,
  height: 32,
  flex: "none",
  borderRadius: 999,
  background: colorFillTertiary,
  color: colorTextSecondary,
  fontSize: 12,
  fontWeight: 700,
});

export const listText = style({ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" });

export const listName = style({
  padding: 0,
  border: 0,
  background: "none",
  font: "inherit",
  textAlign: "left",
  fontWeight: 600,
  color: colorText,
  cursor: "pointer",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  ":hover": { color: colorPrimaryText },
});

export const listMeta = style({ fontSize: 12.5, color: colorTextSecondary });

export const listTime = style({ fontSize: 12.5, color: colorTextSecondary, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" });

/** The desk's search: a box, then what it found. */
export const searchBody = style({ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 12 });

export const results = style({
  listStyle: "none",
  margin: 0,
  padding: 0,
  border: `1px solid ${colorBorderSecondary}`,
  borderRadius: 8,
  overflow: "hidden",
});

export const result = style({
  display: "flex",
  alignItems: "center",
  gap: 12,
  width: "100%",
  padding: "10px 14px",
  border: 0,
  borderTop: `1px solid ${colorBorderSecondary}`,
  background: "transparent",
  font: "inherit",
  textAlign: "left",
  color: colorText,
  cursor: "pointer",
  selectors: { "li:first-child > &": { borderTop: 0 } },
  ":hover": { background: colorBgContainerAlt },
});

/** The dialog's person and their facts, label beside value. */
export const who = style({ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 });

export const whoName = style({ margin: 0, fontSize: 17, fontWeight: 700, color: colorText });

export const facts = style({
  display: "grid",
  gridTemplateColumns: "120px minmax(0, 1fr)",
  gap: "10px 12px",
  alignItems: "center",
  margin: "0 0 16px",
  padding: 14,
  borderRadius: 8,
  background: colorBgContainerAlt,
  fontSize: 13,
});

export const factLabel = style({ color: colorTextSecondary });

export const factValue = style({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, color: colorText, margin: 0 });

export const sectionLabel = style({ margin: "0 0 8px", fontSize: 13, fontWeight: 600, color: colorText });

export const guestRow = style({
  display: "flex",
  alignItems: "center",
  gap: 8,
  padding: "8px 0",
  borderTop: `1px solid ${colorBorderSecondary}`,
  fontSize: 13.5,
});

/** "By batch": label and percent over a thin bar. */
export const batchRow = style({ padding: "10px 20px", display: "flex", flexDirection: "column", gap: 6, fontSize: 13 });

export const batchHead = style({ display: "flex", justifyContent: "space-between", gap: 8, color: colorText });

export const footer = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  padding: "12px 16px",
  borderTop: `1px solid ${colorBorderSecondary}`,
  fontSize: 13,
  color: colorTextSecondary,
});
