import { globalStyle, style, styleVariants } from "@vanilla-extract/css";
import {
  colorBorderSecondary,
  colorError,
  colorFillTertiary,
  colorPrimary,
  colorPrimaryBg,
  colorPrimaryText,
  colorSuccess,
  colorText,
  colorTextSecondary,
  colorWarning,
} from "../common/vars.css";

/** The Registrants section and the Payments screen. */

/** The figures above the Guests and Batches tables. */
export const stats = style({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
  gap: 12,
  marginBottom: 16,
});

export const stat = style({ padding: "14px 18px" });

export const statLabel = style({ fontSize: 12.5, fontWeight: 600, color: colorTextSecondary });

export const statValue = style({
  display: "flex",
  alignItems: "baseline",
  gap: 8,
  marginTop: 4,
  fontSize: 24,
  fontWeight: 700,
  color: colorText,
  letterSpacing: "-0.01em",
});

export const statNote = style({ fontSize: 12.5, fontWeight: 500, color: colorTextSecondary, letterSpacing: 0 });

/** A table row that opens a record. */
export const clickableRow = style({ cursor: "pointer" });

export const selectedRow = style({});
globalStyle(`${selectedRow} > td`, { background: `${colorPrimaryBg} !important` });

/** Share of the top batch: a thin bar in the brand colour. */
export const bar = style({
  display: "block",
  width: "100%",
  minWidth: 80,
  height: 8,
  borderRadius: 999,
  background: colorFillTertiary,
  overflow: "hidden",
});

export const barFill = style({ display: "block", height: "100%", borderRadius: 999, background: colorPrimary });

export const footer = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  flexWrap: "wrap",
  padding: "12px 16px",
  borderTop: `1px solid ${colorBorderSecondary}`,
  fontSize: 13,
  color: colorTextSecondary,
});

// ─── A registrant's record ───────────────────────────────────────────────────

export const header = style({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 16,
  padding: 20,
  marginBottom: 16,
});

export const headerAvatar = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: 56,
  height: 56,
  flex: "none",
  borderRadius: 999,
  background: colorFillTertiary,
  fontSize: 18,
  fontWeight: 700,
  color: colorText,
});

export const headerText = style({ flex: 1, minWidth: 220 });

export const headerName = style({ margin: 0, fontSize: 22, fontWeight: 700, color: colorText });

export const headerMeta = style({ marginTop: 2, fontSize: 13.5, color: colorTextSecondary });

export const pills = style({ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 });

export const headerActions = style({
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "flex-end",
  gap: 8,
  maxWidth: 620,
});

/** The tab's content beside the activity card; one column on smaller screens. */
export const detailGrid = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)",
  gap: 14,
  alignItems: "start",
  "@media": { "screen and (max-width: 1100px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});

/** Label and value, one per line. */
export const def = style({
  display: "grid",
  gridTemplateColumns: "180px minmax(0, 1fr)",
  gap: 12,
  padding: "10px 0",
  borderBottom: `1px solid ${colorBorderSecondary}`,
  fontSize: 14,
  color: colorText,
  selectors: { "&:last-child": { borderBottom: 0 } },
  "@media": { "screen and (max-width: 600px)": { gridTemplateColumns: "minmax(0, 1fr)", gap: 2 } },
});

export const defLabel = style({ color: colorTextSecondary });

/** One payment submission in the Payment tab. */
export const submission = style({
  padding: "6px 20px 14px",
  borderTop: `1px solid ${colorBorderSecondary}`,
  selectors: { "&:first-child": { borderTop: 0 } },
});

export const submissionActions = style({ display: "flex", flexWrap: "wrap", gap: 8, paddingTop: 10 });

export const totals = style({
  display: "flex",
  flexWrap: "wrap",
  gap: "4px 20px",
  padding: "12px 20px",
  borderBottom: `1px solid ${colorBorderSecondary}`,
  fontSize: 13.5,
  color: colorTextSecondary,
});

export const totalsStrong = style({ color: colorText, fontWeight: 700 });

export const activity = style({ display: "flex", gap: 12, padding: "10px 0" });

const dotBase = style({ width: 8, height: 8, marginTop: 6, borderRadius: 999, flex: "none" });

/** The dot's colour repeats what the title says; it is never the only cue. */
export const activityDot = styleVariants({
  success: [dotBase, { background: colorSuccess }],
  warning: [dotBase, { background: colorWarning }],
  error: [dotBase, { background: colorError }],
  brand: [dotBase, { background: colorPrimaryText }],
  neutral: [dotBase, { background: colorTextSecondary }],
});

export const activityTitle = style({ fontSize: 14, fontWeight: 600, color: colorText });

export const activityMeta = style({ fontSize: 12.5, color: colorTextSecondary });

export const activityNote = style({ marginTop: 2, fontSize: 13.5, color: colorText, whiteSpace: "pre-line" });

export const noteBox = style({ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 });

/** Guest rows in the add form. */
export const guestRow = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1.3fr) minmax(0, 1fr) auto",
  gap: 8,
  alignItems: "start",
  marginBottom: 8,
  "@media": { "screen and (max-width: 600px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const formGrid = style({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  columnGap: 12,
  "@media": { "screen and (max-width: 600px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const formSection = style({
  margin: "4px 0 10px",
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: "0.04em",
  textTransform: "uppercase",
  color: colorTextSecondary,
});

// ─── Payments ────────────────────────────────────────────────────────────────

/** The queue beside the payment under review; stacked on smaller screens. */
export const reviewGrid = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 380px",
  gap: 16,
  alignItems: "start",
  "@media": { "screen and (max-width: 1200px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const panel = style({ position: "sticky", top: 16, overflow: "hidden" });

export const panelBody = style({ display: "flex", flexDirection: "column", gap: 14, padding: 18 });

export const panelWho = style({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 });

export const short = style({ color: colorError, fontWeight: 600 });

export const proofCheck = style({ color: colorSuccess, fontWeight: 700 });

export const panelActions = style({ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 });

export const filterTag = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  height: 28,
  padding: "0 10px",
  borderRadius: 999,
  background: colorPrimaryBg,
  color: colorPrimaryText,
  fontSize: 13,
  fontWeight: 600,
});
