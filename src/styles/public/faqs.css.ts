import { style } from "@vanilla-extract/css";
import { PUBLIC_COLORS as C, PUBLIC_FONTS as F } from "../../store/common/theme.store";
import { PHONE } from "./public.css";

// The FAQs page. Desktop sizes are the web design's 2560px canvas divided by
// 1.6; phone sizes are the 390px design's own.

const NARROW_WIDE = "screen and (min-width: 900px) and (max-width: 1199px)";
const DISPLAY = `${F.display} !important`;

/** The hero's ribbon keeps the design's lower-case "s" in FAQs. */
export const heroTitle = style({ textTransform: "none" });

export const layout = style({
  marginTop: 75,
  display: "grid",
  gridTemplateColumns: "325px minmax(0, 1fr)",
  gap: 35,
  alignItems: "start",
  "@media": {
    [NARROW_WIDE]: { gridTemplateColumns: "260px minmax(0, 1fr)", gap: 24 },
    [PHONE]: { marginTop: 24, gridTemplateColumns: "minmax(0, 1fr)", gap: 14 },
  },
});

/** No topics to pick from: the questions take the full width. */
export const layoutSingle = style({ gridTemplateColumns: "minmax(0, 1fr) !important" });

// ─── Topics ──────────────────────────────────────────────────────────────────

export const topicsCard = style({
  gap: "12px !important",
  padding: "28px 22px 22px !important",
});

export const topicsLabel = style({
  fontSize: 11,
  fontWeight: 900,
  letterSpacing: "0.18em",
  color: C.maroon,
  textTransform: "uppercase",
});

export const topics = style({ display: "flex", flexDirection: "column", gap: 6 });

const chipBase = style({
  border: 0,
  cursor: "pointer",
  fontFamily: "inherit",
  fontWeight: 800,
  background: "#FFFFFF",
  color: C.ink,
  boxShadow: `inset 0 0 0 1.5px ${C.line}`,
  transition: "background-color 160ms ease, color 160ms ease, box-shadow 160ms ease",
  selectors: {
    "&:hover": { boxShadow: `inset 0 0 0 1.5px ${C.maroon}` },
    "&:focus-visible": { outline: `2px solid ${C.maroon}`, outlineOffset: 2 },
    '&[aria-pressed="true"]': { background: C.maroon, color: "#FFFFFF", boxShadow: `inset 0 0 0 1.5px ${C.maroon}` },
  },
});

/** A topic in the side card: its name and how many questions it holds. */
export const topic = style([
  chipBase,
  {
    height: 40,
    padding: "0 16px",
    borderRadius: 11,
    fontSize: 13,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    textAlign: "left",
  },
]);

export const topicCount = style({ fontSize: 11, fontWeight: 700, opacity: 0.7 });

/** Phones: the topics as one scrolling row of pills, edge to edge. */
export const chipRow = style({
  display: "none",
  "@media": {
    [PHONE]: {
      display: "flex",
      gap: 8,
      overflowX: "auto",
      margin: "0 -16px",
      padding: "0 16px 4px",
      scrollbarWidth: "none",
    },
  },
});

export const chip = style([
  chipBase,
  { flex: "none", height: 40, padding: "0 16px", borderRadius: 999, fontSize: 14, whiteSpace: "nowrap" },
]);

// ─── Questions ───────────────────────────────────────────────────────────────

export const main = style({ display: "flex", flexDirection: "column", gap: 30, "@media": { [PHONE]: { gap: 24 } } });

export const groups = style({ display: "flex", flexDirection: "column", gap: 22, "@media": { [PHONE]: { gap: 14 } } });

export const group = style({
  padding: "0 30px 11px",
  borderRadius: 18,
  background: "#FFFFFF",
  boxShadow: `0 12px 30px rgba(58,30,36,.08), inset 0 0 0 1px ${C.lineSoft}`,
  "@media": { [PHONE]: { padding: "0 16px 6px", borderRadius: 20, boxShadow: `0 8px 20px rgba(58,30,36,.07), inset 0 0 0 1px ${C.lineSoft}` } },
});

export const groupLabel = style({
  margin: 0,
  paddingTop: 18,
  display: "flex",
  alignItems: "center",
  gap: 10,
  fontSize: 11,
  fontWeight: 900,
  letterSpacing: "0.18em",
  color: C.maroon,
  textTransform: "uppercase",
  "@media": { [PHONE]: { paddingTop: 14, letterSpacing: "0.16em" } },
});

export const questions = style({ margin: 0, padding: 0, listStyle: "none" });

export const question = style({
  borderBottom: `1px solid ${C.lineSoft}`,
  selectors: { "&:last-child": { borderBottom: 0 } },
});

export const toggle = style({
  width: "100%",
  minHeight: 60,
  padding: "15px 0",
  border: 0,
  background: "transparent",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 19,
  textAlign: "left",
  cursor: "pointer",
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 17,
  lineHeight: "23px",
  color: C.ink,
  borderRadius: 8,
  selectors: { "&:focus-visible": { outline: `2px solid ${C.maroon}`, outlineOffset: 2 } },
  "@media": {
    [PHONE]: { minHeight: 56, padding: "14px 0", gap: 14, fontFamily: "inherit !important", fontSize: 16, lineHeight: "22px" },
  },
});

export const toggleOpen = style({ color: C.maroon });

/** The open question's + fills maroon. */
export const plusOpen = style({ background: `${C.maroon} !important`, color: "#FFFFFF !important" });

export const answer = style({
  margin: 0,
  padding: "0 56px 19px 0",
  fontSize: 15,
  lineHeight: "23px",
  color: "#4A4450",
  "@media": { [PHONE]: { padding: "0 40px 16px 0" } },
});

// ─── Still stuck ─────────────────────────────────────────────────────────────

export const stuck = style({
  position: "relative",
  overflow: "hidden",
  display: "flex",
  alignItems: "center",
  gap: 25,
  padding: "35px 44px",
  borderRadius: 20,
  background: C.maroon,
  color: "#FFFFFF",
  boxShadow: "0 16px 40px rgba(58,30,36,.16)",
  "@media": { [PHONE]: { flexDirection: "column", alignItems: "stretch", gap: 14, padding: "24px 20px", borderRadius: 22 } },
});

export const cornerLayer = style({ position: "absolute", inset: 0, pointerEvents: "none" });

export const stuckText = style({ position: "relative", flex: 1 });

export const stuckTitle = style({
  margin: 0,
  fontFamily: DISPLAY,
  fontWeight: 900,
  fontSize: 29,
  lineHeight: "34px",
  "@media": { [PHONE]: { fontSize: 22, lineHeight: "27px" } },
});

export const stuckSub = style({ margin: "5px 0 0", fontSize: 15, color: "rgba(255,255,255,.82)", "@media": { [PHONE]: { margin: "2px 0 0", fontSize: 14 } } });

export const stuckButton = style({
  position: "relative",
  marginRight: 87,
  height: 45,
  padding: "0 26px",
  fontSize: 14,
  "@media": { [PHONE]: { alignSelf: "flex-start", marginRight: 0, height: 48, fontSize: 15 } },
});

export const mailIcon = style({ width: 18, height: 18, flex: "none" });
