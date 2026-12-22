import { style, styleVariants } from "@vanilla-extract/css";
import { PUBLIC_COLORS as C, PUBLIC_FONTS as F } from "../../store/common/theme.store";
import { CREAM, CREAM_LINE } from "./info.css";
import { PHONE } from "./public.css";

// The Sponsors page. Desktop sizes are the web design's 2560px canvas divided
// by 1.6; phone sizes are the 390px design's own.

const NARROW_WIDE = "screen and (min-width: 900px) and (max-width: 1199px)";
const DISPLAY = `${F.display} !important`;
const SILVER = "#8C93A3";

export const tier = style({
  marginTop: 62,
  display: "flex",
  flexDirection: "column",
  gap: 30,
  selectors: { "&:first-of-type": { marginTop: 75 } },
  "@media": { [PHONE]: { marginTop: 32, gap: 14, selectors: { "&:first-of-type": { marginTop: 28 } } } },
});

// ─── Tier heading ────────────────────────────────────────────────────────────

export const tierHead = style({ display: "flex", alignItems: "center", gap: 18, "@media": { [PHONE]: { gap: 12 } } });

export const tierRibbon = style({
  display: "inline-flex",
  alignItems: "center",
  height: 48,
  margin: 0,
  padding: "0 40px",
  fontFamily: DISPLAY,
  fontWeight: 900,
  fontSize: 25,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  whiteSpace: "nowrap",
  clipPath: "polygon(0 0, 100% 0, calc(100% - 20px) 50%, 100% 100%, 0 100%, 20px 50%)",
  filter: "drop-shadow(0 4px 0 rgba(58,30,36,.18))",
  "@media": {
    [PHONE]: {
      height: 30,
      padding: "0 28px",
      fontSize: 16,
      clipPath: "polygon(0 0, 100% 0, calc(100% - 13px) 50%, 100% 100%, 0 100%, 13px 50%)",
    },
  },
});

const TONE = { gold: C.gold, silver: SILVER, bronze: C.orange, maroon: C.maroon };

export const ribbonTone = styleVariants({
  gold: { background: TONE.gold, color: "#3A1E24" },
  // White on this silver is about 3:1; dark ink reads and still looks silver.
  silver: { background: TONE.silver, color: "#1E2330" },
  bronze: { background: TONE.bronze, color: "#FFFFFF" },
  maroon: { background: TONE.maroon, color: "#FFFFFF" },
});

export const tierLine = style({ flex: 1, height: 2 });

export const lineTone = styleVariants(TONE, (color) => ({
  background: `linear-gradient(to right, ${color}, rgba(0,0,0,0))`,
}));

export const tierCount = style({ fontSize: 13, fontWeight: 700, color: C.muted, "@media": { [PHONE]: { display: "none" } } });

// ─── Logos ───────────────────────────────────────────────────────────────────

/** A white box holding the logo, or the sponsor's initials until there is one. */
export const logo = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  overflow: "hidden",
  borderRadius: 16,
  background: "#FFFFFF",
  boxShadow: `inset 0 0 0 1.5px ${CREAM_LINE}`,
  fontFamily: DISPLAY,
  fontWeight: 900,
  letterSpacing: "0.08em",
  color: "#9C8F82",
});

export const logoImage = style({ width: "100%", height: "100%", objectFit: "contain", padding: "12%", boxSizing: "border-box" });

// ─── Top tier: full cards ────────────────────────────────────────────────────

export const featuredGrid = style({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: 25,
  "@media": { [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 14 } },
});

export const featured = style({
  height: "100%",
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
  gap: 18,
  padding: "28px 30px 30px",
  borderRadius: 20,
  background: CREAM,
  boxShadow: "0 14px 34px rgba(58,30,36,.1), inset 0 0 0 2px #E8C77E",
  "@media": { [PHONE]: { gap: 14, padding: "18px 18px 20px", borderRadius: 22, boxShadow: "0 8px 20px rgba(58,30,36,.08), inset 0 0 0 1.5px #E8C77E" } },
});

export const featuredLogo = style({ height: 162, fontSize: 40, "@media": { [PHONE]: { height: 110, fontSize: 30, borderRadius: 12 } } });

export const featuredName = style({
  margin: 0,
  fontFamily: DISPLAY,
  fontWeight: 900,
  fontSize: 26,
  lineHeight: "31px",
  "@media": { [PHONE]: { fontSize: 20, lineHeight: "25px" } },
});

export const featuredText = style({
  margin: "5px 0 0",
  fontSize: 14,
  lineHeight: "21px",
  color: C.muted,
  "@media": { [PHONE]: { margin: "4px 0 0", lineHeight: "20px" } },
});

export const links = style({ display: "flex", flexWrap: "wrap", gap: 9, marginTop: "auto", "@media": { [PHONE]: { gap: 8 } } });

export const linkPill = style({
  height: 36,
  padding: "0 16px",
  borderRadius: 999,
  background: "#FFFFFF",
  boxShadow: `inset 0 0 0 1.5px ${C.maroon}`,
  color: `${C.maroon} !important`,
  fontSize: 12,
  fontWeight: 800,
  textDecoration: "none",
  display: "inline-flex",
  alignItems: "center",
  transition: "background 120ms ease",
  selectors: { "&:hover": { background: C.tint } },
  "@media": { [PHONE]: { height: 40, fontSize: 13 } },
});

// ─── Second tier: logo cards ─────────────────────────────────────────────────

export const cardGrid = style({
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: 20,
  "@media": {
    [NARROW_WIDE]: { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" },
    [PHONE]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 },
  },
});

export const card = style({
  height: "100%",
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
  gap: 11,
  padding: 15,
  borderRadius: 16,
  background: "#FFFFFF",
  boxShadow: "0 10px 24px rgba(58,30,36,.07), inset 0 0 0 1.5px #E3E3EA",
  color: `${C.ink} !important`,
  textDecoration: "none",
  transition: "box-shadow 120ms ease, transform 120ms ease",
  "@media": { [PHONE]: { gap: 9, padding: 12 } },
});

export const cardLink = style({
  selectors: {
    "&:hover": { boxShadow: `0 10px 24px rgba(58,30,36,.1), inset 0 0 0 1.5px ${C.maroon}` },
    "&:active": { transform: "scale(.98)" },
  },
});

export const cardLogo = style({ height: 94, borderRadius: 11, fontSize: 26, "@media": { [PHONE]: { height: 64, borderRadius: 10, fontSize: 20 } } });

export const cardName = style({
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 16,
  lineHeight: "21px",
  "@media": { [PHONE]: { fontSize: 14, lineHeight: "19px" } },
});

// ─── Other tiers: name chips ─────────────────────────────────────────────────

export const nameGrid = style({
  margin: 0,
  padding: 0,
  listStyle: "none",
  display: "grid",
  gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
  gap: 15,
  "@media": {
    [NARROW_WIDE]: { gridTemplateColumns: "repeat(4, minmax(0, 1fr))" },
    [PHONE]: { gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 },
  },
});

export const nameChip = style({
  height: "100%",
  minHeight: 52,
  boxSizing: "border-box",
  padding: "8px 12px",
  borderRadius: 12,
  background: "#FFFFFF",
  boxShadow: "inset 0 0 0 1.5px #EED2BE",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  textAlign: "center",
  fontSize: 13,
  fontWeight: 700,
  lineHeight: "18px",
  color: `${C.ink} !important`,
  textDecoration: "none",
  "@media": { [PHONE]: { minHeight: 0, padding: "12px 6px", borderRadius: 14 } },
});

export const nameChipLink = style({ selectors: { "&:hover": { boxShadow: `inset 0 0 0 1.5px ${C.orange}` } } });

export const empty = style({ marginTop: 75, "@media": { [PHONE]: { marginTop: 28 } } });
