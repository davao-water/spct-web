import { keyframes, style, styleVariants } from "@vanilla-extract/css";
import { PUBLIC_COLORS as C, PUBLIC_FONTS as F } from "../../store/common/theme.store";
import { CREAM, CREAM_LINE, SHADOW } from "./info.css";
import { PHONE } from "./public.css";

// The Homecoming page. Desktop sizes are the web design's 2560px canvas
// divided by 1.6; phone sizes are the 390px design's own.

/** Small desktops: two detail cards a row, and the venue column stacks. */
const NARROW_WIDE = "screen and (min-width: 900px) and (max-width: 1199px)";
const REDUCE = "(prefers-reduced-motion: reduce)";

// `.page *` sets font-family: inherit, so faces need !important to stick.
const DISPLAY = `${F.display} !important`;
const SCRIPT = `"Dancing Script", cursive !important`;

const TEAL = "#1F6F78";

// ─── Hero ────────────────────────────────────────────────────────────────────

export const theme = style({
  margin: 0,
  fontFamily: SCRIPT,
  fontWeight: 700,
  fontSize: "clamp(64px, 8vw, 116px)",
  lineHeight: 1.05,
  color: "#FFF6E4",
  filter: "drop-shadow(0 4px 0 rgba(0,0,0,.18))",
  textWrap: "balance",
  "@media": { [PHONE]: { fontSize: 52 } },
});

/** The motto on a gold notched ribbon; it wraps on phones. */
export const motto = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: 31,
  padding: "4px 38px",
  background: C.gold,
  color: "#3A1E24",
  fontFamily: DISPLAY,
  fontWeight: 900,
  fontSize: 16,
  lineHeight: "20px",
  letterSpacing: "0.04em",
  textAlign: "center",
  clipPath: "polygon(0 0, 100% 0, calc(100% - 19px) 50%, 100% 100%, 0 100%, 19px 50%)",
  filter: "drop-shadow(0 4px 0 rgba(58,30,36,.18))",
  "@media": {
    [PHONE]: {
      maxWidth: 260,
      padding: "8px 22px",
      fontSize: 13,
      fontWeight: 800,
      lineHeight: "18px",
      clipPath: "polygon(0 0, 100% 0, calc(100% - 12px) 50%, 100% 100%, 0 100%, 12px 50%)",
    },
  },
});

// ─── Sections ────────────────────────────────────────────────────────────────

export const section = style({
  marginTop: 75,
  display: "flex",
  flexDirection: "column",
  gap: 30,
  "@media": { [PHONE]: { marginTop: 28, gap: 20 } },
});

export const lead = style({
  margin: "0 auto",
  maxWidth: 940,
  textAlign: "center",
  fontFamily: DISPLAY,
  fontWeight: 600,
  fontSize: 25,
  lineHeight: "35px",
  color: "#2A2421",
  textWrap: "balance",
  "@media": { [PHONE]: { fontSize: 19, lineHeight: "27px" } },
});

// ─── Key details ─────────────────────────────────────────────────────────────

export const details = style({
  margin: 0,
  padding: 0,
  listStyle: "none",
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: 20,
  "@media": {
    [NARROW_WIDE]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
    [PHONE]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 },
  },
});

export const detail = style({
  height: "100%",
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
  gap: 14,
  padding: "14px 22px 25px",
  borderRadius: 18,
  background: "#FFFFFF",
  boxShadow: `${SHADOW}, inset 0 0 0 1px ${CREAM_LINE}`,
  "@media": {
    [PHONE]: { gap: 10, padding: "8px 14px 16px", boxShadow: `0 6px 14px rgba(58,30,36,.07), inset 0 0 0 1px ${CREAM_LINE}` },
  },
});

const circle = style({
  flex: "none",
  borderRadius: 999,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
});

export const detailIcon = style([
  circle,
  {
    width: 52,
    height: 52,
    color: "#FFFFFF",
    fontSize: 24,
    "@media": { [PHONE]: { width: 40, height: 40, fontSize: 18 } },
  },
]);

export const detailColor = styleVariants({
  date: { background: C.maroon },
  time: { background: C.orange },
  venue: { background: C.green },
  registerBy: { background: TEAL },
});

export const detailLabel = style({
  fontSize: 11,
  fontWeight: 800,
  letterSpacing: "0.14em",
  textTransform: "uppercase",
  color: C.muted,
  "@media": { [PHONE]: { letterSpacing: "0.12em" } },
});

export const detailValue = style({
  marginTop: 5,
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 25,
  lineHeight: "29px",
  color: C.maroon,
  "@media": {
    [NARROW_WIDE]: { fontSize: 22, lineHeight: "26px" },
    [PHONE]: { marginTop: 2, fontSize: 17, lineHeight: "21px" },
  },
});

// ─── Venue and reminders ─────────────────────────────────────────────────────

export const venueGrid = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)",
  gap: 30,
  alignItems: "start",
  "@media": {
    [NARROW_WIDE]: { gridTemplateColumns: "minmax(0, 1fr)" },
    [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 20 },
  },
});

export const column = style({
  display: "flex",
  flexDirection: "column",
  gap: 30,
  "@media": { [PHONE]: { gap: 20 } },
});

export const map = style({
  position: "relative",
  height: 262,
  borderRadius: 15,
  overflow: "hidden",
  background: CREAM,
  "@media": { [PHONE]: { height: 180 } },
});

export const mapArt = style({ position: "absolute", inset: 0, width: "100%", height: "100%" });

const pulse = keyframes({
  "0%, 100%": { boxShadow: "0 0 0 0 rgba(107,30,42,.45)" },
  "50%": { boxShadow: "0 0 0 12px rgba(107,30,42,0)" },
});

export const mapPin = style([
  circle,
  {
    position: "absolute",
    left: "50%",
    top: "42%",
    transform: "translate(-50%, -50%)",
    width: 52,
    height: 52,
    background: C.maroon,
    color: "#FFFFFF",
    fontSize: 25,
    animation: `${pulse} 1.6s ease-in-out infinite`,
    "@media": {
      [PHONE]: { width: 46, height: 46, fontSize: 22 },
      [REDUCE]: { animation: "none", boxShadow: "0 0 0 8px rgba(107,30,42,.15)" },
    },
  },
]);

const mapChip = style({
  position: "absolute",
  padding: "6px 11px",
  borderRadius: 999,
  fontSize: 12,
  fontWeight: 800,
  whiteSpace: "nowrap",
});

export const mapStreet = style([
  mapChip,
  { left: 15, bottom: 15, background: "#FFFFFF", boxShadow: "0 4px 9px rgba(58,30,36,.12)", "@media": { [PHONE]: { left: 10, bottom: 10 } } },
]);

export const mapVenue = style([
  mapChip,
  { right: 15, top: 15, background: C.maroon, color: "#FFFFFF", "@media": { [PHONE]: { display: "none" } } },
]);

export const venueRow = style({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 19,
  "@media": { [PHONE]: { flexDirection: "column", alignItems: "stretch", gap: 14 } },
});

export const venueName = style({ display: "block", fontSize: 17, fontWeight: 800, "@media": { [PHONE]: { fontSize: 15 } } });

export const venueAddress = style({ display: "block", fontSize: 14, lineHeight: "21px", color: C.muted });

export const mapsButton = style({
  flex: "none",
  height: "45px !important",
  paddingInline: "28px !important",
  borderRadius: "999px !important",
  fontSize: "14px !important",
  display: "inline-flex !important",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  textDecoration: "none",
  "@media": { [PHONE]: { height: "52px !important", fontSize: "15px !important" } },
});

export const buttonIcon = style({ width: 18, height: 18, flex: "none" });

export const tips = style({ margin: 0, padding: 0, listStyle: "none" });

export const tip = style({
  display: "flex",
  alignItems: "flex-start",
  gap: 14,
  padding: "16px 0",
  borderBottom: `1px solid ${C.lineSoft}`,
  "@media": { [PHONE]: { padding: "14px 0" } },
});

export const tipIcon = style([
  circle,
  { width: 40, height: 40, background: C.tint, color: C.maroon, fontSize: 18 },
]);

export const tipTitle = style({ fontSize: 15, fontWeight: 800, "@media": { [PHONE]: { fontSize: 16 } } });

export const tipText = style({ marginTop: 2, fontSize: 13, lineHeight: "20px", color: C.muted, "@media": { [PHONE]: { fontSize: 14, lineHeight: "21px" } } });

/** The maroon "Remember" card. */
export const remember = style({
  position: "relative",
  overflow: "hidden",
  display: "flex",
  flexDirection: "column",
  gap: 18,
  padding: "35px 35px 38px",
  borderRadius: 20,
  background: C.maroon,
  color: "#FFFFFF",
  boxShadow: "0 16px 40px rgba(58,30,36,.16)",
  "@media": { [PHONE]: { gap: 14, padding: "26px 20px", borderRadius: 22 } },
});

/** Holds the woven corner out of the card's flow (and its gaps). */
export const cornerLayer = style({ position: "absolute", inset: 0, pointerEvents: "none" });

export const rememberRibbon = style({
  position: "relative",
  alignSelf: "flex-start",
  display: "inline-flex",
  alignItems: "center",
  height: 36,
  padding: "0 30px",
  background: C.gold,
  color: "#3A1E24",
  fontFamily: DISPLAY,
  fontWeight: 900,
  fontSize: 19,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  clipPath: "polygon(0 0, 100% 0, calc(100% - 15px) 50%, 100% 100%, 0 100%, 15px 50%)",
  "@media": { [PHONE]: { height: 30, padding: "0 28px", fontSize: 16 } },
});

export const reminders = style({
  position: "relative",
  margin: 0,
  padding: 0,
  listStyle: "none",
  display: "flex",
  flexDirection: "column",
  gap: 14,
  // Clear of the woven corner at the bottom right.
  paddingRight: 40,
  "@media": { [PHONE]: { paddingRight: 36 } },
});

export const reminder = style({
  display: "flex",
  alignItems: "center",
  gap: 14,
  fontSize: 15,
  lineHeight: "22px",
  "@media": { [PHONE]: { gap: 12 } },
});

export const reminderNumber = style([
  circle,
  {
    width: 38,
    height: 38,
    background: "#E8B931",
    color: "#3A1E24",
    fontFamily: DISPLAY,
    fontWeight: 900,
    fontSize: 16,
    "@media": { [PHONE]: { width: 32, height: 32, fontSize: 15 } },
  },
]);

// ─── Contact ─────────────────────────────────────────────────────────────────

export const contactGrid = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  alignItems: "center",
  gap: 38,
  "@media": { [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 14 } },
});

export const contactMain = style({ display: "flex", flexDirection: "column", gap: 15, "@media": { [PHONE]: { gap: 14 } } });

export const mailCard = style({
  maxWidth: 512,
  display: "flex",
  alignItems: "center",
  gap: 14,
  padding: "15px 18px",
  borderRadius: 15,
  background: "#FFFFFF",
  boxShadow: `inset 0 0 0 1.5px ${CREAM_LINE}`,
  color: `${C.ink} !important`,
  textDecoration: "none",
  transition: "box-shadow 120ms ease",
  selectors: { "&:hover": { boxShadow: `inset 0 0 0 1.5px ${C.maroon}` } },
  "@media": { [PHONE]: { maxWidth: "none", padding: 14 } },
});

export const mailIcon = style([circle, { width: 40, height: 40, background: C.maroon, color: "#FFFFFF", fontSize: 18 }]);

export const mailText = style({ flex: 1, minWidth: 0 });

export const mailName = style({ display: "block", fontSize: 15, fontWeight: 800 });

export const mailAddress = style({ display: "block", fontSize: 13, color: C.muted, overflowWrap: "anywhere" });

export const mailArrow = style({ width: 18, height: 18, flex: "none", color: C.maroon });

export const contactSide = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 12,
  "@media": { [PHONE]: { alignItems: "stretch" } },
});

export const arch = style({ width: 202, height: 165, alignSelf: "center", "@media": { [PHONE]: { width: 162, height: 132 } } });

export const registerButton = style({
  height: 45,
  padding: "0 28px",
  fontSize: 14,
  "@media": { [PHONE]: { height: 52, fontSize: 15 } },
});
