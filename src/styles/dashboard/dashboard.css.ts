import { globalStyle, style } from "@vanilla-extract/css";
import {
  colorBgContainer,
  colorBorderSecondary,
  colorFillTertiary,
  colorPrimary,
  colorPrimaryBg,
  colorPrimaryBorder,
  colorPrimaryText,
  colorSuccess,
  colorSuccessBg,
  colorText,
  colorTextSecondary,
  colorWarning,
} from "../common/vars.css";

const phone = "screen and (max-width: 766px)";

// ─── Title row ───────────────────────────────────────────────────────────────

export const synced = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  height: 32,
  padding: "0 12px",
  borderRadius: 8,
  border: `1px solid ${colorBorderSecondary}`,
  background: colorBgContainer,
  fontSize: 12.5,
  color: colorTextSecondary,
  whiteSpace: "nowrap",
});

export const liveDot = style({
  width: 7,
  height: 7,
  flex: "none",
  borderRadius: 999,
  background: colorSuccess,
});

// ─── Stat cards ──────────────────────────────────────────────────────────────

export const stats = style({
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: 16,
  alignItems: "stretch",
  marginBottom: 16,
  "@media": {
    "screen and (max-width: 1280px)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
    [phone]: { gridTemplateColumns: "minmax(0, 1fr)" },
  },
});

export const stat = style({
  padding: 16,
  display: "flex",
  flexDirection: "column",
  gap: 8,
  minHeight: 104,
});

export const statHead = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
});

export const statTitle = style({
  margin: 0,
  fontSize: 12.5,
  fontWeight: 600,
  color: colorTextSecondary,
});

export const statValueRow = style({
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "space-between",
  gap: 12,
});

export const statValue = style({
  fontSize: 28,
  lineHeight: "32px",
  fontWeight: 700,
  letterSpacing: "-0.02em",
  fontVariantNumeric: "tabular-nums",
  color: colorText,
});

export const statUnit = style({
  fontSize: 15,
  fontWeight: 600,
  color: colorTextSecondary,
});

export const statAside = style({
  fontSize: 12,
  color: colorTextSecondary,
  paddingBottom: 4,
});

export const statFoot = style({
  marginTop: "auto",
  fontSize: 12,
  color: colorTextSecondary,
});

export const statFootRow = style({
  display: "flex",
  justifyContent: "space-between",
  gap: 8,
  marginBottom: 6,
});

export const meter = style({
  display: "block",
  height: 4,
  borderRadius: 4,
  background: colorFillTertiary,
  overflow: "hidden",
});

export const meterFill = style({
  display: "block",
  height: "100%",
  borderRadius: 4,
  background: colorPrimary,
});

/** Confirmed and pending side by side, a 2px surface gap between them. */
export const split = style({
  display: "flex",
  gap: 2,
  height: 6,
  borderRadius: 6,
  overflow: "hidden",
  marginBottom: 6,
});

export const splitConfirmed = style({ background: colorSuccess });
export const splitPending = style({ background: colorWarning });

export const legend = style({ display: "flex", flexWrap: "wrap", gap: "4px 16px" });

export const legendItem = style({ display: "inline-flex", alignItems: "center", gap: 6 });

export const legendSwatch = style({ width: 8, height: 8, borderRadius: 2, flex: "none" });

export const deltaChip = style({
  display: "inline-flex",
  alignItems: "center",
  height: 20,
  padding: "0 6px",
  borderRadius: 6,
  background: colorSuccessBg,
  color: colorSuccess,
  fontSize: 12,
  fontWeight: 700,
  whiteSpace: "nowrap",
});

export const awaiting = style({ color: colorWarning, fontWeight: 600 });

export const live = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  fontSize: 12,
  fontWeight: 700,
  color: colorSuccess,
});

globalStyle(`${live} ${liveDot}`, { boxShadow: `0 0 0 3px ${colorSuccessBg}` });

export const sparkline = style({ display: "block", overflow: "visible", flex: "none" });

// ─── Registrants table ───────────────────────────────────────────────────────

export const tableCard = style({ overflow: "hidden" });

export const toolbar = style({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 8,
  padding: "8px 16px",
  borderBottom: `1px solid ${colorBorderSecondary}`,
});

export const toolbarSpacer = style({ flex: 1 });

export const tableSearch = style({
  width: 260,
  "@media": { [phone]: { width: "100%" } },
});

export const statusFilter = style({
  maxWidth: "100%",
  overflowX: "auto",
});

export const statusCount = style({
  marginLeft: 4,
  fontWeight: 500,
  color: colorTextSecondary,
  fontVariantNumeric: "tabular-nums",
});

export const filterRow = style({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 8,
  padding: "8px 16px",
  borderBottom: `1px solid ${colorBorderSecondary}`,
  fontSize: 12.5,
});

export const filterLabel = style({
  fontWeight: 600,
  color: colorTextSecondary,
  marginRight: 4,
});

export const chip = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  height: 28,
  padding: "0 4px 0 10px",
  borderRadius: 999,
  background: colorPrimaryBg,
  color: colorPrimaryText,
  fontWeight: 600,
  boxShadow: `inset 0 0 0 1px ${colorPrimaryBorder}`,
});

export const chipDiamond = style({
  width: 5,
  height: 5,
  transform: "rotate(45deg)",
  border: `1px solid currentColor`,
});

export const chipRemove = style({
  width: 20,
  height: 20,
  padding: 0,
  border: 0,
  borderRadius: 999,
  background: "transparent",
  color: "inherit",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  ":hover": { background: colorPrimaryBorder },
});

export const muted = style({ color: colorTextSecondary });

/** Named for screen readers, invisible on screen. */
export const visuallyHidden = style({
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
});

export const linkButton = style({
  padding: 0,
  border: 0,
  background: "transparent",
  color: colorPrimaryText,
  fontWeight: 600,
  fontSize: 12.5,
  cursor: "pointer",
});

/* The design's header: small caps-style labels on a tinted band. */
globalStyle(`${tableCard} .ant-table-thead > tr > th`, {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  whiteSpace: "nowrap",
});

globalStyle(`${tableCard} .ant-table-tbody > tr > td`, {
  fontVariantNumeric: "tabular-nums",
});

export const person = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 10,
  minWidth: 0,
});

export const personAvatar = style({
  flex: "none",
  background: `${colorFillTertiary} !important`,
  color: `${colorTextSecondary} !important`,
  fontSize: "12px !important",
  fontWeight: 700,
});

export const personText = style({ display: "flex", flexDirection: "column", minWidth: 0 });

export const personName = style({
  color: `${colorText} !important`,
  fontWeight: 600,
  whiteSpace: "nowrap",
  ":hover": { color: `${colorPrimaryText} !important` },
  ":focus-visible": { outline: `2px solid ${colorPrimaryText}`, outlineOffset: 2, borderRadius: 2 },
});

export const personRef = style({ fontSize: 12, color: colorTextSecondary });

export const amount = style({ fontWeight: 600 });

export const rowActions = style({
  display: "inline-flex",
  justifyContent: "flex-end",
  gap: 4,
  whiteSpace: "nowrap",
});

/** Review is the row's call to action, so it wears the brand edge. */
export const reviewButton = style({
  height: "28px !important",
  color: `${colorPrimaryText} !important`,
  borderColor: `${colorPrimaryBorder} !important`,
});

export const footer = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: 8,
  padding: "8px 16px",
  fontSize: 12.5,
  color: colorTextSecondary,
});

export const footerStrong = style({ color: colorText });
