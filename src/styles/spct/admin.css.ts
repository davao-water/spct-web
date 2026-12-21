import { globalStyle, style } from "@vanilla-extract/css";
import {
  colorBgContainer,
  colorBgContainerAlt,
  colorBorderSecondary,
  colorPrimary,
  colorSuccess,
  colorText,
  colorTextSecondary,
} from "../common/vars.css";

/** Milestone E: user management and My profile. */

const coarse = "(pointer: coarse)";

/** Row actions stay compact on desktop and grow to a 44px target under a finger. */
export const iconAction = style({
  "@media": { [coarse]: { minWidth: 44, minHeight: 44 } },
});

export const you = style({ fontSize: 12, fontWeight: 600, color: colorTextSecondary, marginLeft: 6 });

export const roleLines = style({ display: "flex", flexDirection: "column", gap: 2 });

// ─── Phone record cards (tables become a list below 767px) ──────────────────

export const records = style({ listStyle: "none", margin: 0, padding: 0 });

export const record = style({
  display: "flex",
  flexDirection: "column",
  gap: 8,
  padding: "14px 16px",
  borderBottom: `1px solid ${colorBorderSecondary}`,
});

export const recordHead = style({ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 });

export const recordFacts = style({
  display: "grid",
  gridTemplateColumns: "max-content minmax(0, 1fr)",
  gap: "4px 12px",
  margin: 0,
  fontSize: 13,
});

globalStyle(`${recordFacts} dt`, { color: colorTextSecondary, margin: 0 });
globalStyle(`${recordFacts} dd`, { margin: 0, overflowWrap: "anywhere", color: colorText });

export const recordPager = style({ display: "flex", justifyContent: "center", padding: 12 });

// ─── Member dialog ───────────────────────────────────────────────────────────

export const facts = style({
  display: "grid",
  gridTemplateColumns: "max-content minmax(0, 1fr)",
  gap: "8px 16px",
  margin: "12px 0 16px",
  fontSize: 13.5,
  color: colorText,
});

globalStyle(`${facts} dt`, { color: colorTextSecondary, margin: 0 });
globalStyle(`${facts} dd`, { margin: 0, overflowWrap: "anywhere" });

export const sectionTitle = style({ margin: "16px 0 8px", fontSize: 14, fontWeight: 700, color: colorText });

export const roleList = style({ listStyle: "none", margin: 0, padding: 0, border: `1px solid ${colorBorderSecondary}`, borderRadius: 8 });

export const roleItem = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
  minHeight: 44,
  padding: "4px 8px 4px 12px",
  selectors: { "& + &": { borderTop: `1px solid ${colorBorderSecondary}` } },
});

export const grantRow = style({ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 8, marginTop: 12 });

export const grantField = style({ flex: "1 1 200px", minWidth: 0, marginBottom: "0 !important" });

export const note = style({
  padding: "8px 12px",
  borderRadius: 8,
  background: colorBgContainerAlt,
  fontSize: 13,
  color: colorTextSecondary,
  margin: "8px 0",
});

export const accountActions = style({ display: "flex", flexWrap: "wrap", gap: 8 });

export const dialogFooter = style({ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 8, marginTop: 20 });

export const steps = style({ margin: "8px 0 16px", paddingLeft: 20, fontSize: 13.5, color: colorText, lineHeight: 1.6 });

// ─── Roles matrix ────────────────────────────────────────────────────────────

/** The matrix keeps its comparison at any width: it scrolls sideways, with the permission column held. */
export const matrixWrap = style({
  overflowX: "auto",
  selectors: { "&:focus-visible": { outline: `2px solid ${colorPrimary}`, outlineOffset: -2 } },
});

export const matrix = style({ width: "100%", borderCollapse: "separate", borderSpacing: 0, fontSize: 13 });

globalStyle(`${matrix} th, ${matrix} td`, {
  padding: "10px 12px",
  borderBottom: `1px solid ${colorBorderSecondary}`,
  textAlign: "center",
  color: colorText,
});

globalStyle(`${matrix} thead th`, {
  fontSize: 12,
  fontWeight: 600,
  color: colorTextSecondary,
  verticalAlign: "bottom",
  minWidth: 96,
  background: colorBgContainer,
});

globalStyle(`${matrix} th[scope="row"], ${matrix} thead th:first-child`, {
  position: "sticky",
  left: 0,
  zIndex: 1,
  textAlign: "left",
  minWidth: 200,
  fontWeight: 600,
  background: colorBgContainer,
  borderRight: `1px solid ${colorBorderSecondary}`,
});

export const allowed = style({ color: colorSuccess, verticalAlign: "middle" });

export const denied = style({ color: colorTextSecondary });

export const roleCards = style({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
  gap: 12,
  padding: 16,
});

export const roleCard = style({ border: `1px solid ${colorBorderSecondary}`, borderRadius: 8, padding: "12px 14px" });

export const roleCardTitle = style({ margin: "0 0 4px", fontSize: 14, fontWeight: 700, color: colorText });

export const plainList = style({ margin: "8px 0 0", paddingLeft: 18, fontSize: 13, color: colorText, lineHeight: 1.6 });

// ─── Security policy ─────────────────────────────────────────────────────────

export const policy = style({
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: 16,
  "@media": { "screen and (max-width: 1100px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});

// ─── My profile ──────────────────────────────────────────────────────────────

export const signIns = style({ listStyle: "none", margin: 0, padding: 0 });

export const signIn = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
  padding: "8px 0",
  fontSize: 13.5,
  selectors: { "& + &": { borderTop: `1px solid ${colorBorderSecondary}` } },
});

export const permissionList = style({ listStyle: "none", margin: 0, padding: 0, fontSize: 13.5, color: colorText });

export const permissionItem = style({ display: "flex", alignItems: "center", gap: 8, padding: "6px 0" });
