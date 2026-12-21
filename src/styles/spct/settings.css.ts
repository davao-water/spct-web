import { style } from "@vanilla-extract/css";
import {
  colorBgContainerAlt,
  colorBorder,
  colorBorderSecondary,
  colorError,
  colorPrimary,
  colorSuccess,
  colorText,
  colorTextSecondary,
} from "../common/vars.css";

/** Version 2 event settings (v29's cfgPage) and the activity log. */

const narrow = "screen and (max-width: 640px)";

// ─── Banner ──────────────────────────────────────────────────────────────────
// The band itself is eventday.css's banner; these are only its right-hand side.

export const bannerSide = style({ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, textAlign: "right" });

export const bannerCount = style({ fontSize: 20, fontWeight: 700 });

// ─── Tab card ────────────────────────────────────────────────────────────────

export const panel = style({ padding: 20, marginBottom: 16 });

export const panelTitle = style({ margin: 0, fontSize: 16, fontWeight: 700, color: colorText });

export const panelInfo = style({ margin: "6px 0 16px", fontSize: 13.5, color: colorTextSecondary, maxWidth: 760 });

export const fields = style({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "4px 16px",
  "@media": { [narrow]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});

/** A field that takes the whole row (the slogan, the state choice). */
export const wide = style({ gridColumn: "1 / -1" });

/** v29's switch25: a bordered row whose whole area toggles the switch. */
export const switchRow = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  minHeight: 44,
  padding: "14px 16px",
  marginBottom: 12,
  border: `1px solid ${colorBorderSecondary}`,
  borderRadius: 12,
  background: colorBgContainerAlt,
  cursor: "pointer",
  selectors: { "&:hover": { borderColor: colorBorder } },
});

export const switchText = style({ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 });

export const switchTitle = style({ fontSize: 14.5, fontWeight: 600, color: colorText });

export const switchCaption = style({ fontSize: 12.5, color: colorTextSecondary });

export const changedMark = style({ fontSize: 12, fontWeight: 600, color: colorPrimary });

export const footer = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  paddingTop: 16,
  marginTop: 4,
  borderTop: `1px solid ${colorBorderSecondary}`,
});

export const footerNote = style({ display: "flex", flexDirection: "column", gap: 2, fontSize: 12.5, color: colorTextSecondary, minWidth: 0 });

export const footerActions = style({ display: "flex", flexWrap: "wrap", gap: 8 });

// ─── Read-only details ───────────────────────────────────────────────────────

export const fixed = style({
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: 12,
  margin: "0 0 8px",
  "@media": { [narrow]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const fixedItem = style({ margin: 0, padding: "10px 12px", border: `1px dashed ${colorBorder}`, borderRadius: 8 });

export const fixedLabel = style({ fontSize: 12, color: colorTextSecondary });

export const fixedValue = style({ margin: 0, fontSize: 14, fontWeight: 600, color: colorText });

// ─── State choice ────────────────────────────────────────────────────────────

export const stateChoice = style({ display: "flex", flexDirection: "column", gap: 10 });

export const stateHelp = style({ display: "block", fontSize: 12.5, color: colorTextSecondary });

// ─── Current availability ────────────────────────────────────────────────────

export const availability = style({ padding: 20 });

export const availabilityHead = style({ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 12 });

export const availabilityList = style({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
  gap: 12,
  listStyle: "none",
  margin: 0,
  padding: 0,
});

export const availabilityItem = style({
  display: "flex",
  flexDirection: "column",
  gap: 4,
  padding: "12px 14px",
  border: `1px solid ${colorBorderSecondary}`,
  borderRadius: 10,
});

export const availabilityLabel = style({ fontSize: 13, fontWeight: 600, color: colorText });

export const open = style({ fontWeight: 700, color: colorSuccess });

export const closed = style({ fontWeight: 700, color: colorError });

export const availabilityWhy = style({ fontSize: 12.5, color: colorTextSecondary });

// ─── Review dialog ───────────────────────────────────────────────────────────

export const reviewGroup = style({ margin: "12px 0 0" });

export const reviewTab = style({ margin: "0 0 4px", fontSize: 12, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", color: colorTextSecondary });

export const reviewList = style({ listStyle: "none", margin: 0, padding: 0 });

export const reviewRow = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 2fr) minmax(0, 3fr)",
  gap: 12,
  padding: "8px 0",
  borderTop: `1px solid ${colorBorderSecondary}`,
  "@media": { [narrow]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 2 } },
});

export const reviewLabel = style({ fontWeight: 600, color: colorText });

export const reviewValue = style({ overflowWrap: "anywhere", color: colorText });

export const reviewBefore = style({ color: colorTextSecondary });

// ─── Activity log ────────────────────────────────────────────────────────────

export const logTime = style({ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" });

export const logWrap = style({ overflowWrap: "anywhere" });
