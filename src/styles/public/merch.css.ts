import { globalStyle, style } from "@vanilla-extract/css";
import { PUBLIC_COLORS as C, PUBLIC_FONTS as F } from "../../store/common/theme.store";
import { PHONE } from "./public.css";

const TABLET = "screen and (max-width: 960px)";
const SMALL = "screen and (max-width: 620px)";

const focusRing = { outline: `2px solid ${C.maroon}`, outlineOffset: 2 } as const;

// ─── Shop ────────────────────────────────────────────────────────────────────

export const shop = style({ padding: "8px 0 64px" });

/** Filters and the bag, held under the header while the list scrolls. */
export const rack = style({
  position: "sticky",
  top: 68,
  zIndex: 5,
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  padding: "14px 0",
  background: "#FFFFFF",
  borderBottom: `1px solid ${C.lineSoft}`,
});

export const filters = style({ display: "flex", flexWrap: "wrap", gap: 8 });

export const filter = style({
  minHeight: 44,
  padding: "0 18px",
  border: 0,
  borderRadius: 999,
  background: "#FFFFFF",
  boxShadow: `inset 0 0 0 1.5px ${C.line}`,
  color: C.ink,
  fontSize: 15,
  fontWeight: 800,
  cursor: "pointer",
  selectors: {
    "&:hover": { background: C.mist },
    "&[aria-pressed='true']": { background: C.maroon, color: "#FFFFFF", boxShadow: "none" },
    "&:focus-visible": focusRing,
  },
  "@media": { [SMALL]: { padding: "0 12px", fontSize: 14 } },
});

export const bagButton = style({
  minHeight: 44,
  padding: "0 18px",
  border: 0,
  borderRadius: 999,
  background: C.maroon,
  color: "#FFFFFF",
  fontSize: 15,
  fontWeight: 800,
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  selectors: { "&:hover": { background: C.burgundy }, "&:focus-visible": focusRing },
  "@media": { [SMALL]: { width: "100%" } },
});

export const countLine = style({ margin: "16px 0 0", fontSize: 15, color: C.muted });

export const collection = style({ marginTop: 34, display: "flex", flexDirection: "column", gap: 6 });

export const collectionIntro = style({ margin: "0 0 12px", fontSize: 16, color: C.muted });

export const products = style({
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: 24,
  "@media": {
    [TABLET]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 18 },
    [SMALL]: { gridTemplateColumns: "minmax(0, 1fr)" },
  },
});

export const card = style({
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
  borderRadius: 18,
  background: "#FFFFFF",
  boxShadow: `inset 0 0 0 1.5px ${C.line}, 0 8px 22px rgba(42, 26, 18, 0.06)`,
});

export const art = style({
  display: "grid",
  placeItems: "center",
  width: "100%",
  height: "clamp(170px, 16vw, 232px)",
  padding: 0,
  border: 0,
  background: "#EFE6D8",
  overflow: "hidden",
  cursor: "pointer",
  selectors: { "&:focus-visible": { ...focusRing, outlineOffset: -3 } },
  "@media": { [SMALL]: { height: 190 } },
});

/** The product's crop of a sheet: its own ratio, as tall as the frame allows. */
export const photo = style({ display: "block", height: "100%", width: "auto", maxWidth: "100%" });

export const photoBlank = style({ display: "grid", placeItems: "center", width: "100%", height: "100%", color: "#B9A88F" });

export const copy = style({ display: "flex", flexDirection: "column", gap: 8, flex: 1, padding: 20, "@media": { [SMALL]: { padding: 16 } } });

export const kicker = style({ fontSize: 11, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: C.green });

export const cardTitle = style({ margin: 0, fontFamily: `${F.display} !important`, fontSize: 22, fontWeight: 800, lineHeight: 1.15 });

export const nameButton = style({
  padding: 0,
  border: 0,
  background: "transparent",
  font: "inherit",
  color: C.ink,
  textAlign: "left",
  cursor: "pointer",
  selectors: { "&:hover": { color: C.maroon }, "&:focus-visible": focusRing },
});

export const description = style({ margin: "0 0 8px", flex: 1, fontSize: 15, lineHeight: 1.5, color: C.muted });

export const cardLine = style({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" });

export const price = style({
  fontFamily: `${F.display} !important`,
  fontSize: 22,
  fontWeight: 900,
  color: C.maroon,
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
});

export const soldOut = style({
  display: "inline-flex",
  alignItems: "center",
  height: 30,
  padding: "0 12px",
  borderRadius: 999,
  background: "#EFEAE2",
  color: "#3A3633",
  fontSize: 13,
  fontWeight: 800,
});

// ─── Dialogs ─────────────────────────────────────────────────────────────────

export const dialogPhoto = style({
  display: "grid",
  placeItems: "center",
  height: "min(42vh, 300px)",
  margin: "4px 0 14px",
  borderRadius: 14,
  background: "#EFE6D8",
  overflow: "hidden",
});

export const dialogText = style({ margin: "0 0 14px", fontSize: 16, lineHeight: 1.5 });

export const partsList = style({ margin: "0 0 14px", paddingLeft: 20, fontSize: 15, color: C.muted });

export const bagLines = style({ listStyle: "none", margin: "0 0 14px", padding: 0, display: "flex", flexDirection: "column", gap: 10 });

export const bagLine = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: 12,
  padding: "12px 12px 12px 16px",
  borderRadius: 16,
  boxShadow: `inset 0 0 0 1.5px ${C.line}`,
});

export const bagLineProblem = style({ boxShadow: "inset 0 0 0 2px #C9473F" });

export const lineText = style({ flex: "1 1 180px", minWidth: 0, display: "flex", flexDirection: "column", gap: 2 });
export const lineName = style({ fontSize: 16, fontWeight: 800, overflowWrap: "anywhere" });
export const lineSub = style({ fontSize: 14, color: C.muted });
export const lineProblem = style({ fontSize: 14, fontWeight: 700, color: "#A3261F" });

export const lineAmount = style({ fontSize: 16, fontWeight: 900, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" });

export const stepper = style({ display: "inline-flex", alignItems: "center", gap: 4 });

export const stepButton = style({
  width: 44,
  height: 44,
  border: 0,
  borderRadius: 999,
  background: C.mist,
  color: C.maroon,
  fontSize: 20,
  fontWeight: 900,
  cursor: "pointer",
  display: "grid",
  placeItems: "center",
  selectors: {
    "&:hover:not(:disabled)": { background: "#EFE2D1" },
    "&:disabled": { opacity: 0.4, cursor: "default" },
    "&:focus-visible": focusRing,
  },
});

export const stepValue = style({ minWidth: 34, textAlign: "center", fontSize: 17, fontWeight: 900, fontVariantNumeric: "tabular-nums" });

export const totalRow = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  padding: "12px 0",
  borderTop: `1px solid ${C.lineSoft}`,
  fontSize: 16,
  fontWeight: 800,
});

export const totalAmount = style({ fontFamily: `${F.display} !important`, fontSize: 22, fontWeight: 900, color: C.maroon, fontVariantNumeric: "tabular-nums" });

export const honest = style({ margin: "0 0 14px", fontSize: 15, lineHeight: 1.5, color: C.muted });

export const dialogActions = style({ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" });

// ─── Picker ──────────────────────────────────────────────────────────────────

export const pickerGrid = style({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "12px 16px",
  "@media": { [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const wide = style({ gridColumn: "1 / -1" });

export const field = style({ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 });

export const fieldLabel = style({ fontSize: 14, fontWeight: 800, color: C.ink });

export const select = style({
  width: "100%",
  minHeight: 48,
  padding: "0 40px 0 14px",
  border: 0,
  borderRadius: 12,
  boxShadow: `inset 0 0 0 1.5px ${C.line}`,
  background: "#FFFFFF",
  color: C.ink,
  fontSize: 16,
  cursor: "pointer",
  selectors: {
    "&:focus-visible": { boxShadow: `inset 0 0 0 2px ${C.maroon}`, outline: "none" },
    "&[aria-invalid='true']": { boxShadow: "inset 0 0 0 2px #C9473F" },
  },
});

export const fieldError = style({ fontSize: 14, fontWeight: 700, color: "#A3261F" });

// ─── Orders (wizard, passes, My Registration) ───────────────────────────────

export const callout = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 10,
  padding: "12px 14px 12px 16px",
  borderRadius: 16,
  background: "#FBF1DC",
  boxShadow: "inset 0 0 0 1.5px #EBCB8B",
  color: "#5E3E00",
  fontSize: 15,
  fontWeight: 700,
});

export const orders = style({ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12 });

export const order = style({
  display: "flex",
  flexDirection: "column",
  gap: 8,
  padding: 16,
  borderRadius: 16,
  background: "#FFFFFF",
  boxShadow: `inset 0 0 0 1.5px ${C.line}`,
});

export const orderHead = style({ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 });

export const orderNumber = style({ fontSize: 16, fontWeight: 900, letterSpacing: "0.04em", fontVariantNumeric: "tabular-nums" });

export const orderLines = style({ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6, fontSize: 15 });

export const orderLine = style({ display: "flex", justifyContent: "space-between", gap: 12 });

export const partList = style({ margin: "2px 0 0", paddingLeft: 18, fontSize: 14, color: C.muted });

export const groupSummary = style({ display: "flex", flexDirection: "column", gap: 6, fontSize: 14 });

export const groupRow = style({ display: "flex", justifyContent: "space-between", gap: 12 });

globalStyle(`${groupRow} strong`, { fontVariantNumeric: "tabular-nums" });
