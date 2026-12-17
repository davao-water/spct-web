import { globalStyle, style } from "@vanilla-extract/css";
import { PUBLIC_COLORS as C, PUBLIC_FONTS as F } from "../../store/common/theme.store";
import { PHONE } from "./public.css";

// v2 passes: one QR card per attending person, the emailed-code form, the rehearsal mail box,
// and the print sheet behind "Print all / Save as PDF".

export const stack = style({ display: "flex", flexDirection: "column", gap: 20 });

/** Reference and counts at the top of the passes step and My Registration. */
export const summary = style({
  display: "flex",
  flexDirection: "column",
  gap: 6,
  padding: "18px 20px",
  borderRadius: 18,
  background: "#FBF3E4",
  boxShadow: "inset 0 0 0 1.5px #EBD9BC",
});

export const summaryLabel = style({ fontSize: 12, fontWeight: 900, letterSpacing: "0.16em", color: C.maroon });

export const reference = style({
  fontFamily: `${F.display} !important`,
  fontWeight: 900,
  fontSize: 30,
  letterSpacing: "0.06em",
  color: C.ink,
  overflowWrap: "anywhere",
  "@media": { [PHONE]: { fontSize: 24 } },
});

export const facts = style({ display: "flex", flexWrap: "wrap", gap: "4px 18px", margin: 0, fontSize: 15 });

export const fact = style({ display: "flex", gap: 6 });
globalStyle(`${fact} dt`, { color: C.muted, fontWeight: 600 });
globalStyle(`${fact} dd`, { margin: 0, fontWeight: 800 });

export const note = style({
  display: "flex",
  gap: 10,
  alignItems: "flex-start",
  padding: 14,
  borderRadius: 16,
  background: "#FBF1DC",
  boxShadow: "inset 0 0 0 1.5px #EBCB8B",
  color: "#5E3E00",
  fontSize: 15,
  lineHeight: 1.45,
});

export const toolbar = style({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 });

export const textLink = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  minHeight: 44,
  fontSize: 15,
  fontWeight: 800,
  color: `${C.maroon} !important`,
  textDecoration: "none",
});

// ─── Code form ───────────────────────────────────────────────────────────────

export const codeForm = style({ display: "flex", flexDirection: "column", gap: 10 });

export const codeLabel = style({ fontSize: 14, fontWeight: 800 });

export const codeRow = style({ display: "flex", flexWrap: "wrap", gap: 10 });

export const codeInput = style({
  width: "min(220px, 100%) !important",
  fontFamily: `${F.display} !important`,
  fontSize: "24px !important",
  fontWeight: 800,
  letterSpacing: "0.3em",
  textAlign: "center",
});

export const fieldError = style({ fontSize: 14, fontWeight: 700, color: "#A3261F" });

export const linkButton = style({
  alignSelf: "flex-start",
  minHeight: 44,
  padding: 0,
  border: 0,
  background: "transparent",
  fontSize: 15,
  fontWeight: 800,
  color: C.maroon,
  cursor: "pointer",
  selectors: {
    "&:disabled": { color: C.muted, cursor: "default" },
    "&:focus-visible": { outline: `2px solid ${C.maroon}`, outlineOffset: 2 },
  },
});

// ─── Rehearsal mail ──────────────────────────────────────────────────────────

/** Deliberately unlike the rest of the site, so nobody mistakes it for a live feature. */
export const rehearsal = style({
  display: "flex",
  flexDirection: "column",
  gap: 6,
  padding: 14,
  borderRadius: 12,
  border: "2px dashed #3B1F5C",
  background: "#F1ECF7",
  color: "#2B1844",
  fontSize: 14,
});

export const rehearsalTag = style({
  alignSelf: "flex-start",
  padding: "2px 10px",
  borderRadius: 999,
  background: "#3B1F5C",
  color: "#FFFFFF",
  fontSize: 12,
  fontWeight: 900,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
});

export const rehearsalBody = style({
  margin: 0,
  whiteSpace: "pre-wrap",
  fontFamily: "ui-monospace, Consolas, monospace !important",
  fontSize: 13,
});

export const rehearsalCode = style({
  fontFamily: `${F.display} !important`,
  fontSize: 22,
  fontWeight: 900,
  letterSpacing: "0.2em",
});

// ─── Pass cards ──────────────────────────────────────────────────────────────

export const grid = style({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
  gap: 18,
});

export const card = style({
  display: "flex",
  flexDirection: "column",
  background: "#FFFFFF",
  borderRadius: 20,
  overflow: "hidden",
  boxShadow: "0 10px 24px rgba(58, 30, 36, 0.14)",
  breakInside: "avoid",
  pageBreakInside: "avoid",
});

export const cardHead = style({
  padding: "14px 16px 12px",
  textAlign: "center",
  color: "#FFFFFF",
  background: `radial-gradient(ellipse at 50% 0%, #7A2433 0%, ${C.maroon} 60%, #4A1420 100%)`,
  printColorAdjust: "exact",
  WebkitPrintColorAdjust: "exact",
});

export const cardOverline = style({ fontSize: 11, fontWeight: 800, letterSpacing: "0.16em", color: C.goldLight });

export const cardTheme = style({
  fontFamily: '"Dancing Script", cursive !important',
  fontWeight: 700,
  fontSize: 30,
  lineHeight: 1.1,
  color: "#FFF6E4",
});

export const cardTear = style({ height: 0, margin: "0 16px", borderTop: `2px dashed ${C.line}` });

export const cardBody = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 6,
  padding: "16px 14px 16px",
  textAlign: "center",
});

export const qrFrame = style({
  width: 188,
  height: 188,
  display: "grid",
  placeItems: "center",
  padding: 10,
  borderRadius: 14,
  background: "#FFFFFF",
  boxShadow: "inset 0 0 0 2px #EBD9BC",
  lineHeight: 0,
  fontSize: 14,
  color: C.muted,
});

export const cardName = style({
  margin: "6px 0 0",
  fontFamily: `${F.display} !important`,
  fontWeight: 800,
  fontSize: 20,
  lineHeight: 1.2,
  overflowWrap: "anywhere",
});

export const cardMeta = style({ fontSize: 14, color: C.muted });

export const cardRef = style({
  fontFamily: `${F.display} !important`,
  fontWeight: 800,
  fontSize: 13,
  letterSpacing: "0.08em",
  color: C.maroon,
});

export const hidden = style({ display: "none" });

// ─── Attendee list (My Registration) ─────────────────────────────────────────

export const attendees = style({ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 });

export const attendee = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "8px 12px",
  padding: "12px 14px",
  borderRadius: 16,
  background: "#FFFFFF",
  boxShadow: `inset 0 0 0 1.5px ${C.line}`,
});

export const attendeeText = style({ flex: "1 1 200px", minWidth: 0, display: "flex", flexDirection: "column", gap: 2 });
export const attendeeName = style({ fontSize: 16, fontWeight: 800, overflowWrap: "anywhere" });
export const attendeeActions = style({ display: "flex", flexWrap: "wrap", gap: 6 });

const pillBase = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  alignSelf: "flex-start",
  height: 26,
  padding: "0 10px",
  borderRadius: 999,
  fontSize: 13,
  fontWeight: 800,
} as const;

export const pillActive = style({ ...pillBase, background: "#E6F0E7", color: "#2F6B3A" });
export const pillReview = style({ ...pillBase, background: "#FBF1DC", color: "#8A5A00" });
export const pillCancelled = style({ ...pillBase, background: "#EFEAE2", color: "#3A3633" });

// ─── Print ───────────────────────────────────────────────────────────────────

/** Rendered at the end of <body>; on paper it is the only thing shown. */
export const printSheet = style({
  display: "none",
  "@media": { print: { display: "block", padding: 0, color: "#000" } },
});

export const printGrid = style({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: 18,
});

// Only while a print sheet is on the page, so printing anything else is unaffected.
globalStyle(`body:has(> ${printSheet}) > *:not(${printSheet})`, {
  "@media": { print: { display: "none !important" } },
});
globalStyle(`html:has(${printSheet}), body:has(> ${printSheet})`, {
  "@media": { print: { height: "auto !important", overflow: "visible !important", background: "#FFFFFF" } },
});
globalStyle(`${printSheet} ${card}`, { "@media": { print: { boxShadow: `0 0 0 1px ${C.line}` } } });
