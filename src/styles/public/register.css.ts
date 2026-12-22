import { globalStyle, style } from "@vanilla-extract/css";
import { PUBLIC_COLORS as C, PUBLIC_FONTS as F } from "../../store/common/theme.store";
import { PHONE } from "./public.css";

// ─── Phone step strip ────────────────────────────────────────────────────────

export const strip = style({
  display: "none",
  flexDirection: "column",
  gap: 10,
  padding: "14px 16px 12px",
  background: "#FBF3E4",
  borderBottom: "1px solid #EBD9BC",
  "@media": { [PHONE]: { display: "flex" } },
});

export const stripRow = style({ display: "flex", alignItems: "center", justifyContent: "space-between" });

export const stripLabel = style({
  fontSize: 12,
  fontWeight: 900,
  letterSpacing: "0.16em",
  color: C.maroon,
});

export const leaveX = style({
  width: 36,
  height: 36,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  color: `${C.muted} !important`,
});

export const segments = style({ display: "flex", gap: 4 });

export const segment = style({ flex: 1, height: 6, borderRadius: 3, background: "#E9DCCB" });
export const segmentDone = style({ background: C.green });
export const segmentCurrent = style({ background: C.maroon });

export const phoneTitle = style({
  display: "none",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: 10,
  padding: "22px 16px 0",
  "@media": { [PHONE]: { display: "flex" } },
});

export const phoneHelper = style({ margin: 0, fontSize: 14, lineHeight: "21px", color: C.muted });

// ─── Body ────────────────────────────────────────────────────────────────────

export const grid = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1.65fr) minmax(0, 1fr)",
  gap: 35,
  alignItems: "start",
  marginTop: 56,
  "@media": {
    [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)", marginTop: 22, gap: 0 },
  },
});

/** The form card on the web; on phones the form sits on the page. */
export const card = style({
  display: "flex",
  flexDirection: "column",
  gap: 28,
  padding: "34px 36px 28px",
  background: "#FFFFFF",
  borderRadius: 20,
  boxShadow: `0 12px 30px rgba(58, 30, 36, 0.08), inset 0 0 0 1px ${C.lineSoft}`,
  "@media": {
    [PHONE]: { padding: 0, background: "transparent", boxShadow: "none", borderRadius: 0, gap: 22 },
  },
});

export const side = style({
  position: "sticky",
  top: 96,
  display: "flex",
  flexDirection: "column",
  gap: 14,
  padding: "26px 26px 24px",
  background: "#FBF3E4",
  borderRadius: 20,
  boxShadow: "inset 0 0 0 1px #EBD9BC",
  "@media": { [PHONE]: { display: "none" } },
});

export const sideTitle = style({
  margin: 0,
  fontSize: 13,
  fontWeight: 900,
  letterSpacing: "0.18em",
  color: C.maroon,
});

export const steps = style({ listStyle: "none", margin: 0, padding: 0 });

// Upcoming steps and "optional": #958677 was about 3:1 on the cream panel; this warm grey is 4.9:1 or better.
export const stepItem = style({
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "8px 0",
  fontSize: 14,
  fontWeight: 700,
  color: "#736456",
});

export const stepCircle = style({
  width: 30,
  height: 30,
  flex: "none",
  borderRadius: 999,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  fontFamily: `${F.display} !important`,
  fontWeight: 900,
  fontSize: 13,
  background: "#FFFFFF",
  boxShadow: `inset 0 0 0 2px ${C.line}`,
  color: "#736456",
});

export const stepDone = style({ color: "#2A2421" });
globalStyle(`${stepDone} ${stepCircle}`, { background: C.green, color: "#FFFFFF", boxShadow: "none" });

export const stepCurrent = style({ color: C.maroon, fontWeight: 900 });
globalStyle(`${stepCurrent} ${stepCircle}`, {
  background: C.maroon,
  color: "#FFFFFF",
  boxShadow: "0 0 0 4px rgba(107, 30, 42, 0.14)",
});

export const sideRule = style({ height: 1, background: "#EBD9BC", border: 0, margin: "4px 0" });

export const sideHelp = style({ display: "flex", flexDirection: "column", gap: 2, fontSize: 14 });

export const leaveLink = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  fontSize: 14,
  fontWeight: 800,
  color: `${C.muted} !important`,
  textDecoration: "none",
});

// ─── Form pieces ─────────────────────────────────────────────────────────────

export const section = style({ display: "flex", flexDirection: "column", gap: 4 });

export const row2 = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
  columnGap: 18,
  "@media": { [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const rowWideNarrow = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 160px",
  columnGap: 18,
  "@media": { [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});

globalStyle(`${card} .ant-form-item-label > label`, {
  fontSize: 14,
  fontWeight: 800,
  color: "#2A2421",
});

globalStyle(`${card} .ant-input-lg, ${card} .ant-input-affix-wrapper-lg, ${card} .ant-select-lg .ant-select-selector, ${card} .ant-picker-large, ${card} .ant-input-number-lg`, {
  borderRadius: "12px !important",
});

export const optional = style({ fontWeight: 600, color: "#736456", marginLeft: 4 });

export const hint = style({ fontSize: 13, color: C.muted });

/** A cream tile with a check or an upload: secondary choices in the form. */
export const tile = style({
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: 14,
  borderRadius: 16,
  background: "#FBF3E4",
  boxShadow: "inset 0 0 0 1.5px #EBD9BC",
  cursor: "pointer",
  textAlign: "left",
  border: 0,
  width: "100%",
});

export const tileTitle = style({ fontSize: 15, fontWeight: 700, color: C.ink });
export const tileSub = style({ fontSize: 13, color: C.muted });

// ─── Choice cards (radio) ────────────────────────────────────────────────────

export const choices = style({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: 12,
  "@media": { [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 10 } },
});

export const choices4 = style({
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: 10,
  "@media": { [PHONE]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 } },
});

export const choice = style({
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: 14,
  border: 0,
  borderRadius: 18,
  background: "#FFFFFF",
  boxShadow: `inset 0 0 0 1.5px ${C.line}`,
  textAlign: "left",
  cursor: "pointer",
  color: C.ink,
  transition: "box-shadow 120ms, background 120ms",
  selectors: {
    "&:focus-visible": { outline: `2px solid ${C.maroon}`, outlineOffset: 2 },
    "&[aria-disabled='true']": { opacity: 0.5, cursor: "not-allowed" },
  },
});

export const choiceOn = style({ background: C.mist, boxShadow: `inset 0 0 0 3px ${C.maroon}` });

export const radioDot = style({
  width: 22,
  height: 22,
  flex: "none",
  borderRadius: 999,
  border: `2px solid ${C.line}`,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  boxSizing: "border-box",
});

globalStyle(`${choiceOn} ${radioDot}`, { borderColor: C.maroon });
globalStyle(`${choiceOn} ${radioDot}::after`, {
  content: "",
  width: 10,
  height: 10,
  borderRadius: 999,
  background: C.maroon,
});

export const choiceText = style({ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 });
export const choiceName = style({ fontSize: 16, fontWeight: 700 });
export const choiceSub = style({ fontSize: 13, color: C.muted });
export const choiceFee = style({
  fontFamily: `${F.display} !important`,
  fontWeight: 900,
  fontSize: 18,
  color: C.maroon,
});

export const pills = style({ display: "flex", flexWrap: "wrap", gap: 8 });

export const pill = style({
  minWidth: 52,
  height: 44,
  padding: "0 12px",
  borderRadius: 999,
  border: 0,
  background: "#FFFFFF",
  boxShadow: `inset 0 0 0 1.5px ${C.line}`,
  fontSize: 14,
  fontWeight: 800,
  color: C.ink,
  cursor: "pointer",
  selectors: { "&:focus-visible": { outline: `2px solid ${C.maroon}`, outlineOffset: 2 } },
});

export const pillOn = style({ background: C.maroon, color: "#FFFFFF", boxShadow: "none" });

// ─── Totals & notes ──────────────────────────────────────────────────────────

export const totalBar = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  padding: "14px 18px",
  borderRadius: 16,
  background: C.maroon,
  color: "#FFFFFF",
  fontSize: 15,
  fontWeight: 700,
});

export const totalValue = style({
  fontFamily: `${F.display} !important`,
  fontWeight: 900,
  fontSize: 24,
  color: C.goldLight,
  fontVariantNumeric: "tabular-nums",
});

export const chips = style({ display: "flex", flexWrap: "wrap", gap: 8 });

export const chip = style({
  display: "inline-flex",
  alignItems: "center",
  height: 32,
  padding: "0 12px",
  borderRadius: 999,
  background: C.mist,
  fontSize: 14,
  fontWeight: 800,
  color: "#2A2421",
});

export const chipGreen = style({ background: "#E8F0E5", color: C.green });

/** Warning box: the possible-duplicate notice, soft payment warnings. */
export const warn = style({
  display: "flex",
  flexDirection: "column",
  gap: 12,
  padding: 14,
  borderRadius: 16,
  background: "#FBF1DC",
  boxShadow: "inset 0 0 0 1.5px #EBCB8B",
  color: "#5E3E00",
});

export const warnHead = style({ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 15, fontWeight: 700 });

export const warnActions = style({ display: "flex", flexWrap: "wrap", gap: 8 });

// ─── Actions ─────────────────────────────────────────────────────────────────

export const actions = style({
  display: "flex",
  alignItems: "center",
  gap: 16,
  marginTop: 4,
  paddingTop: 22,
  borderTop: `1px solid ${C.lineSoft}`,
  "@media": {
    [PHONE]: {
      position: "sticky",
      bottom: 0,
      zIndex: 12,
      margin: "8px -16px 0",
      padding: "12px 16px 16px",
      gap: 10,
      borderTop: 0,
      background: "rgba(255, 255, 255, 0.96)",
      boxShadow: "0 -8px 20px rgba(42, 26, 18, 0.08)",
    },
  },
});

export const backLink = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  padding: 0,
  border: 0,
  background: "transparent",
  fontSize: 15,
  fontWeight: 800,
  color: C.maroon,
  cursor: "pointer",
  "@media": { [PHONE]: { display: "none" } },
});

export const backRound = style({
  display: "none !important",
  width: "52px !important",
  height: "52px !important",
  flex: "none",
  "@media": { [PHONE]: { display: "inline-flex !important" } },
});

export const actionsSpacer = style({
  flex: 1,
  "@media": { [PHONE]: { display: "none" } },
});

export const continueButton = style({
  height: "52px !important",
  paddingInline: "32px !important",
  fontSize: "16px !important",
  "@media": { [PHONE]: { flex: 1 } },
});

export const laterLink = style({
  padding: 0,
  border: 0,
  background: "transparent",
  fontSize: 14,
  fontWeight: 800,
  color: C.muted,
  cursor: "pointer",
  minHeight: 44,
});

// ─── v2 wizard: details, classmates, review ─────────────────────────────────

export const requiredNote = style({ margin: 0, fontSize: 14, color: C.muted });

/** The "*" after a required field's label; the field itself carries aria-required. */
export const requiredStar = style({ marginLeft: 4, color: "#A3261F", fontWeight: 800 });

export const fieldset = style({ border: 0, padding: 0, margin: 0, minWidth: 0 });

// !important: antd's reset gives every legend a 24px size and a bottom rule.
export const legend = style({
  width: "auto !important",
  padding: 0,
  marginBottom: "10px !important",
  border: "0 !important",
  fontSize: "14px !important",
  lineHeight: "1.4 !important",
  fontWeight: 800,
  color: "#2A2421 !important",
});

/** Radio answers as cream tiles, one per line, the whole tile clickable. */
export const radioTiles = style({ display: "flex !important", flexDirection: "column", gap: 10, width: "100%" });

export const radioTile = style({
  display: "flex !important",
  alignItems: "center",
  minHeight: 52,
  margin: "0 !important",
  padding: "12px 14px",
  borderRadius: 16,
  background: "#FBF3E4",
  boxShadow: "inset 0 0 0 1.5px #EBD9BC",
  fontSize: 16,
  fontWeight: 600,
});

globalStyle(`${radioTile}.ant-radio-wrapper-checked`, { background: C.mist, boxShadow: `inset 0 0 0 2.5px ${C.maroon}` });
globalStyle(`${radioTile}:has(input:focus-visible)`, { outline: `2px solid ${C.maroon}`, outlineOffset: 2 });

/** The step's server-side errors, above the form. */
export const errorBox = style({
  display: "flex",
  gap: 10,
  alignItems: "flex-start",
  padding: 14,
  borderRadius: 16,
  background: "#FBEDEC",
  boxShadow: "inset 0 0 0 1.5px #E9B4AE",
  color: "#7A1F18",
  fontSize: 15,
  fontWeight: 600,
});

export const batchLine = style({ margin: 0, fontSize: 16, lineHeight: 1.5 });

export const people = style({ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 });

export const person = style({
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "8px 8px 8px 14px",
  borderRadius: 16,
  background: "#FFFFFF",
  boxShadow: `inset 0 0 0 1.5px ${C.line}`,
});

export const personError = style({ boxShadow: "inset 0 0 0 2px #C9473F" });

export const personBadge = style({
  width: 36,
  height: 36,
  flex: "none",
  borderRadius: 999,
  display: "grid",
  placeItems: "center",
  background: C.mist,
  color: C.maroon,
  fontWeight: 900,
  fontSize: 14,
});

export const personText = style({ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" });
export const personName = style({ fontSize: 16, fontWeight: 700, overflowWrap: "anywhere" });
export const personSub = style({ fontSize: 13, color: C.muted });
export const personErrorText = style({ fontSize: 13, fontWeight: 700, color: "#A3261F" });

export const iconButton = style({
  minWidth: 44,
  height: 44,
  padding: "0 10px",
  border: 0,
  borderRadius: 999,
  background: "transparent",
  color: C.maroon,
  fontSize: 14,
  fontWeight: 800,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  selectors: {
    "&:hover": { background: C.mist },
    "&:focus-visible": { outline: `2px solid ${C.maroon}`, outlineOffset: 2 },
  },
});

export const toolRow = style({ display: "flex", flexWrap: "wrap", gap: 10 });

/** The add / edit / paste box under the list. */
export const editor = style({
  display: "flex",
  flexDirection: "column",
  gap: 4,
  padding: 18,
  borderRadius: 18,
  background: "#FBF3E4",
  boxShadow: "inset 0 0 0 1.5px #EBD9BC",
});

export const editorTitle = style({ margin: "0 0 10px", fontSize: 16, fontWeight: 800 });

export const editorActions = style({ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "flex-end" });

export const preview = style({ listStyle: "none", margin: "6px 0 12px", padding: 0, display: "flex", flexDirection: "column", gap: 6 });

export const previewRow = style({
  display: "grid",
  gridTemplateColumns: "28px minmax(0, 1fr)",
  gap: 8,
  alignItems: "start",
  padding: "8px 10px",
  borderRadius: 12,
  background: "#FFFFFF",
  fontSize: 15,
});

export const previewOk = style({ color: C.green, fontWeight: 900 });
export const previewBad = style({ color: "#A3261F", fontWeight: 900 });

/** Review: one block per section with an Edit link. */
export const reviewBlock = style({
  display: "flex",
  flexDirection: "column",
  gap: 6,
  paddingBottom: 18,
  borderBottom: `1px solid ${C.lineSoft}`,
});

export const reviewHead = style({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 });

export const reviewLabel = style({ margin: 0, fontSize: 13, fontWeight: 900, letterSpacing: "0.14em", color: C.maroon, textTransform: "uppercase" });

export const reviewValue = style({ margin: 0, fontSize: 16, lineHeight: 1.5, overflowWrap: "anywhere" });

export const freeBar = style([
  totalBar,
  { background: C.green },
]);

export const checks = style({ display: "flex", flexDirection: "column", gap: 10 });
