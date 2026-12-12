import { style, styleVariants } from "@vanilla-extract/css";
import { PUBLIC_COLORS as C, PUBLIC_FONTS as F } from "../../store/common/theme.store";
import { CREAM, CREAM_LINE } from "./info.css";
import { PHONE } from "./public.css";

// The Program page. Desktop sizes are the web design's 2560px canvas divided
// by 1.6; phone sizes are the 390px design's own.

const NARROW_WIDE = "screen and (min-width: 900px) and (max-width: 1199px)";
const DISPLAY = `${F.display} !important`;
const FADED = "#9A949F";

// ─── Hero ────────────────────────────────────────────────────────────────────

export const live = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 9,
  padding: "8px 16px",
  borderRadius: 999,
  background: "rgba(255,255,255,.12)",
  fontSize: 13,
  fontWeight: 700,
  "@media": { [PHONE]: { gap: 8, padding: "6px 14px", fontSize: 12 } },
});

export const liveDot = style({
  width: 8,
  height: 8,
  flex: "none",
  borderRadius: 999,
  background: C.orange,
});

// ─── Layout ──────────────────────────────────────────────────────────────────

export const layout = style({
  marginTop: 75,
  display: "grid",
  gridTemplateColumns: "minmax(0, 1.75fr) minmax(0, 1fr)",
  gap: 30,
  alignItems: "start",
  "@media": {
    [NARROW_WIDE]: { gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)", gap: 24 },
    [PHONE]: { marginTop: 28, gridTemplateColumns: "minmax(0, 1fr)", gap: 20 },
  },
});

export const timelineCard = style({
  "@media": { [PHONE]: { gap: 10 } },
});

// ─── Timeline ────────────────────────────────────────────────────────────────

export const timeline = style({ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column" });

export const item = style({
  display: "grid",
  gridTemplateColumns: "92px 28px minmax(0, 1fr)",
  columnGap: 16,
  padding: "0 14px",
  margin: "0 -14px",
  borderRadius: 14,
  "@media": {
    [PHONE]: { gridTemplateColumns: "62px 18px minmax(0, 1fr)", columnGap: 10, padding: "0 8px", margin: "0 -8px" },
  },
});

export const itemNow = style({ background: "#FFF6EC" });

export const time = style({
  paddingTop: 22,
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 17,
  color: C.maroon,
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
  "@media": { [PHONE]: { paddingTop: 20, fontSize: 13 } },
});

/** Done and cancelled items fade back; cancelled ones are struck out too. */
export const faded = style({ color: FADED });
export const struck = style({ textDecoration: "line-through" });

export const rail = style({ position: "relative", display: "flex", justifyContent: "center" });

export const line = style({
  position: "absolute",
  top: 0,
  bottom: 0,
  width: 2,
  background: C.lineSoft,
});

// The line starts at the first dot and ends at the last.
export const lineFirst = style({ background: `linear-gradient(to bottom, transparent 50%, ${C.lineSoft} 50%)` });
export const lineLast = style({ background: `linear-gradient(to bottom, ${C.lineSoft} 50%, transparent 50%)` });
export const lineOnly = style({ background: "transparent" });

export const dot = style({
  position: "relative",
  marginTop: 24,
  width: 15,
  height: 15,
  boxSizing: "border-box",
  borderRadius: 999,
  borderWidth: 3,
  borderStyle: "solid",
  "@media": { [PHONE]: { marginTop: 22, width: 12, height: 12, borderWidth: 2.5 } },
});

export const dotTone = styleVariants({
  done: { background: "#C9B79C", borderColor: "#C9B79C" },
  now: { background: C.orange, borderColor: C.orange },
  upcoming: { background: "#FFFFFF", borderColor: C.maroon },
  cancelled: { background: "#FFFFFF", borderColor: C.line },
});

export const body = style({
  padding: "11px 0",
  borderBottom: `1px solid ${C.lineSoft}`,
  "@media": { [PHONE]: { padding: "8px 0" } },
});

export const toggle = style({
  width: "100%",
  padding: "8px 0",
  border: 0,
  background: "transparent",
  textAlign: "left",
  cursor: "pointer",
  font: "inherit",
  color: "inherit",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 15,
  borderRadius: 8,
  selectors: { "&:focus-visible": { outline: `2px solid ${C.maroon}`, outlineOffset: 2 } },
  "@media": { [PHONE]: { gap: 10 } },
});

export const heading = style({ display: "flex", flexDirection: "column", gap: 6 });

export const title = style({
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 20,
  lineHeight: "24px",
  color: C.ink,
  "@media": { [PHONE]: { fontSize: 16, lineHeight: "21px" } },
});

export const titleFaded = style({ color: C.muted });

export const status = style({
  alignSelf: "flex-start",
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
  height: 24,
  padding: "0 11px",
  borderRadius: 999,
  fontSize: 11,
  fontWeight: 800,
  "@media": { [PHONE]: { height: 24, padding: "0 10px", fontSize: 11 } },
});

export const statusTone = styleVariants({
  done: { background: "#F1E9DE", color: C.muted },
  now: { background: "#FBE7D8", color: "#9A4416" },
  upcoming: { background: C.tint, color: C.maroon },
  cancelled: { background: "#FBEDEC", color: "#A3261F" },
});

export const details = style({
  margin: "4px 0 6px",
  padding: "15px 18px",
  borderRadius: 12,
  background: CREAM,
  boxShadow: `inset 0 0 0 1px ${CREAM_LINE}`,
  display: "flex",
  flexDirection: "column",
  gap: 8,
  fontSize: 14,
  lineHeight: "21px",
  "@media": { [PHONE]: { margin: "4px 0 8px", padding: "12px 14px", gap: 6, fontSize: 14 } },
});

export const detailLabel = style({ color: C.muted });

// ─── Good to know ────────────────────────────────────────────────────────────

export const art = style({
  display: "flex",
  justifyContent: "center",
  alignItems: "flex-end",
  gap: 9,
  marginTop: 4,
  "@media": { [PHONE]: { gap: 6 } },
});

export const dinnerArt = style({ width: 130, height: 100, "@media": { [PHONE]: { width: 110, height: 85 } } });
export const medalArt = style({ width: 79, height: 96, "@media": { [PHONE]: { width: 66, height: 80 } } });
export const giftArt = style({ width: 90, height: 90, "@media": { [PHONE]: { width: 76, height: 76 } } });

export const reminders = style({
  margin: 0,
  padding: 0,
  listStyle: "none",
  display: "flex",
  flexDirection: "column",
  gap: 12,
  "@media": { [PHONE]: { gap: 10 } },
});

export const reminder = style({
  display: "flex",
  alignItems: "flex-start",
  gap: 12,
  fontSize: 14,
  lineHeight: "21px",
});

/** Lines the diamond up with the first line of text. */
export const reminderDiamond = style({ marginTop: 6 });
