import { globalStyle, style } from "@vanilla-extract/css";
import {
  colorBorderSecondary,
  colorFillTertiary,
  colorPrimaryText,
  colorText,
  colorTextSecondary,
  colorWarning,
} from "../common/vars.css";

/** The Reports section: stat tiles, single-series bar charts, tables. */

export const tiles = style({
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: 16,
  marginBottom: 16,
  "@media": { "screen and (max-width: 1000px)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" } },
});

export const tile = style({ padding: "16px 20px" });

export const tileLabel = style({ fontSize: 13, color: colorTextSecondary });

export const tileValue = style({
  display: "flex",
  alignItems: "baseline",
  gap: 8,
  marginTop: 6,
  fontSize: 28,
  lineHeight: "34px",
  fontWeight: 700,
  letterSpacing: "-0.01em",
  color: colorText,
  fontVariantNumeric: "tabular-nums",
});

export const tileAside = style({ fontSize: 13, fontWeight: 500, color: colorTextSecondary, letterSpacing: 0 });

export const tileWarn = style({ color: colorWarning });

export const grid2 = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 3fr) minmax(0, 2fr)",
  gap: 16,
  alignItems: "start",
  "@media": { "screen and (max-width: 1100px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});

/** Columns: one per week or hour, value above, label below. */
export const columns = style({
  display: "flex",
  alignItems: "flex-end",
  // The 2px surface gap between adjacent bars.
  gap: 2,
  height: 220,
  padding: "8px 20px 0",
});

export const column = style({
  flex: 1,
  minWidth: 0,
  height: "100%",
  display: "flex",
  flexDirection: "column",
  justifyContent: "flex-end",
  alignItems: "center",
  gap: 4,
  cursor: "default",
});

export const columnValue = style({ fontSize: 12, fontWeight: 600, color: colorText, fontVariantNumeric: "tabular-nums" });

export const columnBar = style({
  width: "100%",
  maxWidth: 44,
  minHeight: 2,
  // 4px rounded data end; the base sits flat on the baseline.
  borderRadius: "4px 4px 0 0",
  background: colorPrimaryText,
  transition: "opacity 120ms",
});

globalStyle(`${column}:hover ${columnBar}`, { opacity: 0.8 });

export const axis = style({
  display: "flex",
  gap: 2,
  padding: "6px 20px 16px",
  borderTop: `1px solid ${colorBorderSecondary}`,
  margin: "0 0 0",
});

export const axisLabel = style({
  flex: 1,
  minWidth: 0,
  textAlign: "center",
  fontSize: 11.5,
  color: colorTextSecondary,
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
});

/** Horizontal bars: label, track, value. */
export const bars = style({ display: "flex", flexDirection: "column", gap: 14, padding: 20 });

export const barRow = style({
  display: "grid",
  gridTemplateColumns: "130px minmax(0, 1fr) auto",
  alignItems: "center",
  gap: 12,
  fontSize: 13.5,
  color: colorText,
});

export const barTrack = style({ height: 10, borderRadius: 4, background: colorFillTertiary, overflow: "hidden" });

export const barFill = style({ height: "100%", borderRadius: "0 4px 4px 0", background: colorPrimaryText, minWidth: 2 });

export const barValue = style({ fontWeight: 600, fontVariantNumeric: "tabular-nums", textAlign: "right", minWidth: 64 });

export const empty = style({ padding: "40px 20px", textAlign: "center", fontSize: 13.5, color: colorTextSecondary });

export const notice = style({ marginBottom: 16 });

export const number = style({ fontVariantNumeric: "tabular-nums" });
