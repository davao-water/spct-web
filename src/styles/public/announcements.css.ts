import { globalStyle, style, styleVariants } from "@vanilla-extract/css";
import { PUBLIC_COLORS as C, PUBLIC_FONTS as F } from "../../store/common/theme.store";
import { PHONE } from "./public.css";

// Announcements: the list, the article, and the card the home page shares.
// Desktop sizes are the web design's 2560px canvas divided by 1.6; phone
// sizes are the 390px design's own.

const WIDE = "screen and (min-width: 900px)";
/** Small desktops: two cards a row, and the article's sidebar drops below. */
const NARROW_WIDE = "screen and (min-width: 900px) and (max-width: 1199px)";
const REDUCE = "(prefers-reduced-motion: reduce)";

// `.page *` sets font-family: inherit, so faces need !important to stick.
const DISPLAY = `${F.display} !important`;
const BODY = `${F.body} !important`;

const CARD_SHADOW = `0 10px 24px rgba(58,30,36,.08), inset 0 0 0 1px ${C.lineSoft}`;
const CREAM = "#FBF3E4";
const CREAM_LINE = "#EBD9BC";

const pressable = style({
  transition: "transform 120ms ease",
  selectors: {
    "&:hover": { transform: "translateY(-2px)" },
    "&:active": { transform: "scale(.98)" },
  },
  "@media": { [REDUCE]: { transition: "none", transform: "none !important" } },
});

export const layer = style({ position: "absolute", inset: 0, pointerEvents: "none" });

export const fullHeight = style({ height: "100%" });

// ─── Category tag ────────────────────────────────────────────────────────────

/** The notched ribbon tag, in its category's colour. */
export const tag = style({
  alignSelf: "flex-start",
  padding: "6px 11px",
  color: "#FFFFFF",
  fontSize: 10,
  fontWeight: 900,
  letterSpacing: "0.12em",
  lineHeight: 1.2,
  textTransform: "uppercase",
  whiteSpace: "nowrap",
  clipPath: "polygon(0 0, 100% 0, 92% 50%, 100% 100%, 0 100%, 8% 50%)",
});

export const tagColor = styleVariants({
  important: { background: "#A3261F" },
  registration: { background: C.maroon },
  program: { background: C.green },
  sponsors: { background: "#8A5A00" },
  "event-update": { background: C.orange },
  general: { background: C.muted },
});

/** The tag pinned to a cover's top-right corner. */
export const tagOnCover = style({ position: "absolute", right: 14, top: 14, zIndex: 1 });

// ─── Cover ───────────────────────────────────────────────────────────────────

export const cover = style({
  position: "relative",
  display: "block",
  flex: "none",
  overflow: "hidden",
  background: "#EFE6D8",
});

export const coverFill = style({ position: "absolute", inset: 0, width: "100%", height: "100%" });

export const coverImage = style([coverFill, { objectFit: "cover" }]);

export const placeholder = style({
  position: "absolute",
  inset: 0,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 10,
  fontSize: 11,
  fontWeight: 800,
  letterSpacing: "0.12em",
  color: "#9C8A72",
});

export const placeholderIcon = style({ width: 69, height: 55 });

export const placeholderSmall = style({ gap: 5, fontSize: 10 });

export const placeholderIconSmall = style({ width: 34, height: 27 });

// ─── Card (the list's grid and the home page's latest news) ──────────────────

export const grid = style({
  margin: 0,
  padding: 0,
  listStyle: "none",
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: 22,
  "@media": {
    [NARROW_WIDE]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
    [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 14 },
  },
});

export const card = style([
  pressable,
  {
    position: "relative",
    height: "100%",
    boxSizing: "border-box",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
    borderRadius: 18,
    background: "#FFFFFF",
    boxShadow: CARD_SHADOW,
    color: `${C.ink} !important`,
    textDecoration: "none",
    "@media": { [PHONE]: { flexDirection: "row", gap: 14, padding: 12, borderRadius: 20 } },
  },
]);

export const cardCover = style({
  height: 188,
  "@media": { [PHONE]: { width: 96, height: 96, borderRadius: 14 } },
});

export const cardTagOnCover = style({ "@media": { [PHONE]: { display: "none" } } });

export const cardTagInline = style({
  padding: "4px 10px",
  letterSpacing: "0.1em",
  "@media": { [WIDE]: { display: "none" } },
});

/** The gold bar between a card's cover and its words. */
export const goldRule = style({ flex: "none", height: 3, background: C.gold });

export const cardRule = style({ "@media": { [PHONE]: { display: "none" } } });

export const cardBody = style({
  flex: 1,
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  gap: 8,
  padding: "15px 20px 21px",
  "@media": { [PHONE]: { gap: 6, padding: 0 } },
});

export const cardDate = style({ fontSize: 13, color: C.muted, "@media": { [PHONE]: { order: 2, fontSize: 12 } } });

export const cardTitle = style({
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 20,
  lineHeight: "25px",
  "@media": { [PHONE]: { order: 1, fontFamily: BODY, fontSize: 16, lineHeight: "21px" } },
});

export const cardSummary = style({ fontSize: 14, lineHeight: "21px", color: C.muted, "@media": { [PHONE]: { display: "none" } } });

export const readMore = style({
  marginTop: "auto",
  paddingTop: 4,
  fontSize: 14,
  fontWeight: 800,
  color: C.maroon,
});

export const cardReadMore = style({ "@media": { [PHONE]: { display: "none" } } });

// ─── List page ───────────────────────────────────────────────────────────────

export const listSection = style({
  marginTop: 62,
  display: "flex",
  flexDirection: "column",
  gap: 30,
  "@media": { [PHONE]: { marginTop: 24, gap: 20 } },
});

export const chips = style({
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "center",
  gap: 9,
  "@media": {
    // One scrolling row on phones, running to the screen's edges.
    [PHONE]: {
      flexWrap: "nowrap",
      justifyContent: "flex-start",
      gap: 8,
      overflowX: "auto",
      marginInline: -16,
      paddingInline: 16,
      scrollbarWidth: "none",
    },
  },
});

export const chip = style({
  flex: "none",
  height: 40,
  padding: "0 19px",
  border: 0,
  borderRadius: 999,
  background: "#FFFFFF",
  color: C.ink,
  boxShadow: `inset 0 0 0 1.5px ${C.line}`,
  fontFamily: BODY,
  fontSize: 14,
  fontWeight: 800,
  whiteSpace: "nowrap",
  cursor: "pointer",
  transition: "background-color 160ms ease, color 160ms ease, box-shadow 160ms ease, transform 120ms ease",
  selectors: {
    "&:hover": { boxShadow: `inset 0 0 0 1.5px ${C.maroon}` },
    "&:active": { transform: "scale(.97)" },
    "&:focus-visible": { outline: `3px solid ${C.gold}`, outlineOffset: 3 },
  },
  "@media": { [PHONE]: { padding: "0 16px" }, [REDUCE]: { transition: "none" } },
});

export const chipOn = style({
  background: C.maroon,
  color: "#FFFFFF",
  boxShadow: `inset 0 0 0 1.5px ${C.maroon}`,
});

/** The newest announcement, drawn large. */
export const featured = style([
  pressable,
  {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1.25fr) minmax(0, 1fr)",
    borderRadius: 20,
    overflow: "hidden",
    background: "#FFFFFF",
    boxShadow: CARD_SHADOW,
    color: `${C.ink} !important`,
    textDecoration: "none",
    "@media": {
      [NARROW_WIDE]: { gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)" },
      [PHONE]: { display: "flex", flexDirection: "column", borderRadius: 22 },
    },
  },
]);

export const featuredCoverWrap = style({ position: "relative", display: "block" });

export const featuredCover = style({
  height: 350,
  "@media": { [NARROW_WIDE]: { height: "100%", minHeight: 300 }, [PHONE]: { height: 200 } },
});

export const featuredRule = style({ "@media": { [WIDE]: { display: "none" } } });

export const featuredBody = style({
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  gap: 14,
  padding: "38px 44px",
  "@media": {
    [NARROW_WIDE]: { padding: "28px 30px" },
    [PHONE]: { gap: 8, padding: "16px 18px 20px" },
  },
});

export const featuredTag = style({ "@media": { [PHONE]: { display: "none" } } });

export const featuredTagOnCover = style({ "@media": { [WIDE]: { display: "none" } } });

export const featuredDate = style({ fontSize: 13, color: C.muted, "@media": { [PHONE]: { fontSize: 12 } } });

export const featuredTitle = style({
  fontFamily: DISPLAY,
  fontWeight: 900,
  fontSize: 36,
  lineHeight: "40px",
  "@media": { [NARROW_WIDE]: { fontSize: 28, lineHeight: "32px" }, [PHONE]: { fontSize: 24, lineHeight: "28px" } },
});

export const featuredSummary = style({
  fontSize: 15,
  lineHeight: "23px",
  color: C.muted,
  "@media": { [PHONE]: { fontSize: 14, lineHeight: "21px" } },
});

/** Straight under the summary, not pushed to the bottom as on the grid cards. */
export const featuredReadMore = style({ marginTop: 4 });

export const empty = style({
  margin: 0,
  padding: "40px 16px",
  textAlign: "center",
  fontSize: 15,
  color: C.muted,
});

// ─── Article ─────────────────────────────────────────────────────────────────

export const heroMeta = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexWrap: "wrap",
  gap: 11,
  fontSize: 13,
  color: "rgba(255,255,255,.85)",
  "@media": { [PHONE]: { gap: 8, fontSize: 12 } },
});

export const heroTitle = style({
  margin: 0,
  maxWidth: 900,
  fontFamily: DISPLAY,
  fontWeight: 900,
  fontSize: 57,
  lineHeight: "61px",
  color: "#FFF6E4",
  textWrap: "balance",
  "@media": { [NARROW_WIDE]: { fontSize: 44, lineHeight: "48px" }, [PHONE]: { fontSize: 30, lineHeight: "34px" } },
});

export const articleSection = style({
  marginTop: 38,
  display: "flex",
  flexDirection: "column",
  gap: 22,
  "@media": { [PHONE]: { marginTop: 16, gap: 12 } },
});

export const backLink = style({
  alignSelf: "flex-start",
  minHeight: 40,
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  fontSize: 15,
  fontWeight: 800,
  color: `${C.maroon} !important`,
  textDecoration: "none",
});

export const backIcon = style({ width: 18, height: 18, flex: "none" });

export const articleGrid = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1.7fr) minmax(0, 1fr)",
  gap: 50,
  alignItems: "start",
  "@media": {
    [NARROW_WIDE]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 40 },
    [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 32 },
  },
});

export const article = style({
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  gap: 21,
  "@media": { [PHONE]: { gap: 16 } },
});

export const articleCover = style({
  height: 400,
  borderRadius: 20,
  "@media": { [NARROW_WIDE]: { height: 340 }, [PHONE]: { height: 200, borderRadius: 16 } },
});

export const lead = style({
  margin: 0,
  fontSize: 18,
  lineHeight: "28px",
  "@media": { [PHONE]: { fontSize: 16, lineHeight: "25px" } },
});

export const paragraph = style({
  margin: 0,
  fontSize: 16,
  lineHeight: "26px",
  "@media": { [PHONE]: { fontSize: 15, lineHeight: "24px" } },
});

globalStyle(`${article} strong`, { fontWeight: 800 });
globalStyle(`${article} a`, { fontWeight: 800 });

export const steps = style({
  listStyle: "none",
  margin: 0,
  padding: 0,
  display: "flex",
  flexDirection: "column",
  gap: 10,
});

export const step = style({
  display: "flex",
  alignItems: "center",
  gap: 15,
  padding: "16px 19px",
  borderRadius: 15,
  background: CREAM,
  boxShadow: `inset 0 0 0 1px ${CREAM_LINE}`,
  fontSize: 16,
  lineHeight: "24px",
  "@media": { [PHONE]: { gap: 12, padding: "12px 14px", fontSize: 15, lineHeight: "22px" } },
});

export const stepNumber = style({
  width: 40,
  height: 40,
  flex: "none",
  borderRadius: 999,
  background: C.maroon,
  color: "#FFFFFF",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontFamily: DISPLAY,
  fontWeight: 900,
  fontSize: 17,
  "@media": { [PHONE]: { width: 32, height: 32, fontSize: 15 } },
});

export const bullets = style({
  margin: 0,
  paddingLeft: 22,
  display: "flex",
  flexDirection: "column",
  gap: 6,
  fontSize: 16,
  lineHeight: "26px",
  "@media": { [PHONE]: { fontSize: 15, lineHeight: "24px" } },
});

/** The gold callout for a "> " note ("Paid by cash?…"). */
export const note = style({
  display: "flex",
  alignItems: "center",
  gap: 14,
  padding: "19px 21px",
  borderRadius: 15,
  background: "#F7EDD8",
  boxShadow: "inset 0 0 0 2px #EBD3A2",
  color: "#5E3E00",
  fontSize: 15,
  lineHeight: "22px",
  "@media": { [PHONE]: { gap: 12, padding: "14px 16px", fontSize: 14, lineHeight: "21px" } },
});

globalStyle(`${note} a`, { color: "#5E3E00" });

export const noteIcon = style({
  width: 40,
  height: 40,
  flex: "none",
  borderRadius: 999,
  background: C.gold,
  color: "#FFFFFF",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 18,
  "@media": { [PHONE]: { width: 34, height: 34, fontSize: 16 } },
});

export const shareRow = style({ display: "flex", flexWrap: "wrap", gap: 11, marginTop: 4 });

export const shareButton = style({
  height: "45px !important",
  paddingInline: "28px !important",
  borderRadius: "999px !important",
  fontSize: "15px !important",
  display: "inline-flex !important",
  alignItems: "center",
  gap: 8,
  "@media": { [PHONE]: { height: "44px !important", paddingInline: "22px !important", fontSize: "14px !important" } },
});

/** "Keep reading": a cream card that stays in view beside the article. */
export const sidebar = style({
  position: "sticky",
  top: 88,
  overflow: "hidden",
  borderRadius: 20,
  background: CREAM,
  boxShadow: `0 10px 24px rgba(58,30,36,.08), inset 0 0 0 1px ${CREAM_LINE}`,
  padding: "30px 35px 30px",
  display: "flex",
  flexDirection: "column",
  gap: 22,
  "@media": {
    [NARROW_WIDE]: { position: "static" },
    [PHONE]: { position: "static", padding: "22px 18px 24px", borderRadius: 22, gap: 18 },
  },
});

export const moreList = style({
  margin: 0,
  padding: 0,
  listStyle: "none",
  display: "flex",
  flexDirection: "column",
  gap: 25,
  "@media": {
    [NARROW_WIDE]: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 22 },
    [PHONE]: { gap: 18 },
  },
});

export const moreItem = style([
  pressable,
  {
    display: "flex",
    flexDirection: "column",
    gap: 9,
    color: `${C.ink} !important`,
    textDecoration: "none",
  },
]);

export const moreCover = style({
  height: 138,
  borderRadius: 12,
  "@media": { [PHONE]: { height: 150 } },
});

export const moreTitle = style({
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 18,
  lineHeight: "22px",
});

export const moreDate = style({ fontSize: 13, color: C.muted });

export const sidebarFoot = style({ display: "flex", justifyContent: "center" });

export const missing = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 16,
  padding: "48px 16px 0",
  textAlign: "center",
  color: C.muted,
});
