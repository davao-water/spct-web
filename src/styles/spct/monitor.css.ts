import { style } from "@vanilla-extract/css";
import {
  colorBgContainerAlt,
  colorBorderSecondary,
  colorPrimary,
  colorText,
  colorTextSecondary,
} from "../common/vars.css";

/** Live event monitor: the audience preview, display controls and venue screens (v29 `livePanel`). */

const narrow = "screen and (max-width: 1100px)";

/** Preview and screens on the left; controls and batches on the right; one column below 1100 px. */
export const layout = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)",
  gap: 16,
  alignItems: "start",
  "@media": { [narrow]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const column = style({ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 });

export const body = style({ display: "flex", flexDirection: "column", gap: 12, padding: 16 });

export const previewMeta = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "baseline",
  justifyContent: "space-between",
  gap: 8,
  fontSize: 14,
});

export const sceneLabel = style({ fontWeight: 700, color: colorText });

export const timing = style({ color: colorTextSecondary, fontVariantNumeric: "tabular-nums" });

export const controls = style({ display: "flex", flexWrap: "wrap", gap: 8 });

export const sceneSet = style({ display: "flex", flexWrap: "wrap", gap: 6 });

export const note = style({ margin: 0, fontSize: 12.5, color: colorTextSecondary });

// ─── Venue screens ───────────────────────────────────────────────────────────

export const pairForm = style({ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 8 });

export const issued = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 6,
  padding: "16px 12px",
  borderRadius: 12,
  border: `1px dashed ${colorPrimary}`,
  background: colorBgContainerAlt,
  textAlign: "center",
});

export const code = style({
  fontFamily: 'ui-monospace, "Cascadia Mono", Consolas, monospace',
  fontSize: 44,
  fontWeight: 700,
  letterSpacing: ".1em",
  lineHeight: 1.1,
  color: colorText,
  userSelect: "all",
  "@media": { "screen and (max-width: 480px)": { fontSize: 32 } },
});

export const countdown = style({ fontSize: 13.5, fontWeight: 600, fontVariantNumeric: "tabular-nums", color: colorText });

export const url = style({ fontWeight: 600, overflowWrap: "anywhere", color: colorText });

export const screens = style({ listStyle: "none", margin: 0, padding: 0 });

export const screen = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "6px 12px",
  padding: "10px 0",
  borderTop: `1px solid ${colorBorderSecondary}`,
  selectors: { "&:first-child": { borderTop: 0 } },
});

export const screenText = style({ display: "flex", flexDirection: "column", gap: 2, flex: "1 1 200px", minWidth: 0 });

export const screenName = style({ fontWeight: 600, color: colorText });

export const screenMeta = style({ fontSize: 12.5, color: colorTextSecondary });

// ─── Arrivals ────────────────────────────────────────────────────────────────

export const arrivals = style({ listStyle: "none", margin: 0, padding: 0 });

export const arrival = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto auto",
  alignItems: "center",
  gap: 12,
  padding: "9px 0",
  borderTop: `1px solid ${colorBorderSecondary}`,
  fontSize: 13.5,
  color: colorText,
  selectors: { "&:first-child": { borderTop: 0 } },
});

export const arrivalName = style({ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });

export const arrivalTime = style({ color: colorTextSecondary, fontVariantNumeric: "tabular-nums" });

export const help = style({ fontSize: 13, color: colorTextSecondary });

export const helpSummary = style({ cursor: "pointer", fontWeight: 600, color: colorText });

// ─── Full-screen preview ─────────────────────────────────────────────────────

export const overlay = style({ position: "fixed", inset: 0, zIndex: 1100, background: "#07111f" });

export const overlayLabel = style({
  position: "absolute",
  top: 12,
  left: 12,
  zIndex: 2,
  padding: "6px 12px",
  borderRadius: 8,
  background: "#11213ae6",
  color: "#fff",
  fontSize: 14,
  fontWeight: 600,
});

export const overlayTools = style({
  position: "absolute",
  right: 12,
  bottom: 12,
  zIndex: 2,
  display: "flex",
  flexWrap: "wrap",
  gap: 6,
  padding: 6,
  borderRadius: 12,
  background: "#11213a",
});
