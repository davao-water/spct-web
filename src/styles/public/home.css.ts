import { createVar, fallbackVar, globalStyle, keyframes, style, styleVariants } from "@vanilla-extract/css";
import { PUBLIC_COLORS as C, PUBLIC_FONTS as F } from "../../store/common/theme.store";
import { PHONE } from "./public.css";

// The public home page (pre-event). Desktop sizes are the web design's 2560px
// canvas divided by 1.6; phone sizes are the 390px design's own.

const WIDE = "screen and (min-width: 900px)";
/** Small desktops, where the design's side-by-side art needs to shrink. */
const NARROW_WIDE = "screen and (min-width: 900px) and (max-width: 1199px)";
const REDUCE = "(prefers-reduced-motion: reduce)";

// `.page *` sets font-family: inherit, so faces need !important to stick.
const DISPLAY = `${F.display} !important`;
const BODY = `${F.body} !important`;
const SCRIPT = `"Dancing Script", cursive !important`;

const CREAM = "#FBF3E4";
const CREAM_LINE = "#EBD9BC";
const EASE = "cubic-bezier(.2,.7,.2,1)";

export const srOnly = style({
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
});

export const loading = style({ paddingBlock: 48 });

// ─── Scroll reveal ───────────────────────────────────────────────────────────

export const reveal = style({
  opacity: 0,
  transform: "translateY(28px)",
  transition: `opacity 650ms ${EASE}, transform 650ms ${EASE}`,
  "@media": { [REDUCE]: { opacity: 1, transform: "none", transition: "none" } },
});

export const revealCard = style({ transform: "translateY(36px) scale(.96)" });

export const revealShown = style({ opacity: 1, transform: "none" });

// ─── Links styled as pills ───────────────────────────────────────────────────

export const pill = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  borderRadius: 999,
  whiteSpace: "nowrap",
  textDecoration: "none !important",
  cursor: "pointer",
});

export const pillArrow = style({ width: 18, height: 18, flex: "none" });

/** Maroon ring on transparent: "View full program", "All sponsors". */
export const outlinePill = style({
  height: 44,
  padding: "0 20px",
  fontSize: 14,
  fontWeight: 700,
  color: `${C.maroon} !important`,
  border: `1.5px solid ${C.maroon}`,
  transition: "transform 120ms ease, background 120ms ease",
  selectors: {
    "&:hover": { background: C.tint },
    "&:active": { transform: "scale(.97)" },
  },
  "@media": { [REDUCE]: { transition: "none" } },
});

export const linkRow = style({
  display: "flex",
  justifyContent: "center",
  flexWrap: "wrap",
  gap: 10,
  marginTop: 5,
  "@media": { [PHONE]: { gap: 8, marginTop: 0 } },
});

// ─── Hero ────────────────────────────────────────────────────────────────────

export const hero = style({
  position: "relative",
  zIndex: 1,
  overflow: "hidden",
  minHeight: 775,
  display: "flex",
  justifyContent: "center",
  padding: "181px 24px 96px",
  color: "#FFFFFF",
  background: `radial-gradient(ellipse at 50% 46%, #7A2433 0%, ${C.maroon} 38%, #4A1420 78%)`,
  "@media": {
    [PHONE]: {
      minHeight: 660,
      padding: "150px 28px 60px",
      background: `radial-gradient(ellipse at 50% 46%, #7A2433 0%, ${C.maroon} 42%, #4A1420 85%)`,
    },
  },
});

export const heroPhoto = style({
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  objectFit: "cover",
  opacity: 0.12,
  mixBlendMode: "luminosity",
  "@media": { [PHONE]: { objectPosition: "62% center" } },
});

const frameIn = keyframes({
  from: { opacity: 0, transform: "scale(1.06)" },
  to: { opacity: 1, transform: "none" },
});

export const heroFrame = style({
  position: "absolute",
  inset: 0,
  zIndex: 1,
  pointerEvents: "none",
  animation: `${frameIn} 1100ms ${EASE} both`,
  "@media": { [REDUCE]: { animation: "none" } },
});

export const heroCluster = style({ position: "absolute", display: "block" });

export const heroClusterTop = style({
  top: 0,
  width: 375,
  height: 475,
  "@media": {
    [NARROW_WIDE]: { width: 262, height: 332 },
    [PHONE]: { width: 156, height: 198 },
  },
});

export const heroClusterBottom = style({
  bottom: 0,
  width: 325,
  height: 350,
  "@media": {
    [NARROW_WIDE]: { width: 228, height: 245 },
    [PHONE]: { width: 151, height: 162 },
  },
});

export const heroClusterLeft = style({ left: 0 });
export const heroClusterRight = style({ right: 0, transform: "scaleX(-1)" });

const buntIn = keyframes({
  from: { opacity: 0, transform: "translateY(-60px)" },
  to: { opacity: 1, transform: "none" },
});

const swayKeyframes = keyframes({
  "0%, 100%": { transform: "rotate(0deg)" },
  "50%": { transform: "rotate(.3deg)" },
});

export const heroBunting = style({
  position: "absolute",
  inset: "0 0 auto 0",
  zIndex: 2,
  pointerEvents: "none",
  animation: `${buntIn} 900ms ${EASE} 300ms both`,
  "@media": { [REDUCE]: { animation: "none" } },
});

export const sway = style({
  display: "block",
  transformOrigin: "50% 0",
  filter: "drop-shadow(0 3px 3px rgba(0,0,0,.25))",
  animation: `${swayKeyframes} 6s ease-in-out infinite`,
  "@media": { [REDUCE]: { animation: "none" } },
});

export const heroBuntingWide = style({
  width: "100%",
  height: 150,
  "@media": { [PHONE]: { display: "none" } },
});

export const heroBuntingPhone = style({
  width: "100%",
  height: 90,
  "@media": { [WIDE]: { display: "none" } },
});

const riseIn = keyframes({
  from: { opacity: 0, transform: "translateY(16px)" },
  to: { opacity: 1, transform: "none" },
});

export const heroInner = style({
  position: "relative",
  zIndex: 3,
  width: "min(812px, 100%)",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 14,
  textAlign: "center",
  animation: `${riseIn} 320ms ${EASE} 60ms both`,
  "@media": { [PHONE]: { gap: 12 }, [REDUCE]: { animation: "none" } },
});

export const heroOverline = style({
  fontSize: 14,
  fontWeight: 800,
  letterSpacing: "0.26em",
  color: C.goldLight,
  "@media": { [PHONE]: { fontSize: 11, letterSpacing: "0.2em" } },
});

/** The host batch's logo and the SPCT seal, above the title line as on the poster. */
export const heroLogos = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 22,
  marginBottom: 4,
  "@media": { [PHONE]: { gap: 14, marginBottom: 0 } },
});

// Both badges share a size and a gold ring, which lifts their dark rims off the maroon.
const badge = style({
  display: "block",
  flex: "none",
  width: 112,
  height: 112,
  borderRadius: "50%",
  boxShadow: `0 0 0 3px rgba(229, 194, 122, .6), 0 10px 24px rgba(0, 0, 0, .35)`,
  "@media": { [PHONE]: { width: 76, height: 76 } },
});

export const heroHost = badge;

/** The seal isn't round-edged on its own, so it sits on a white disc like the host logo's. */
export const heroSealDisc = style([
  badge,
  { display: "grid", placeItems: "center", boxSizing: "border-box", padding: 6, background: "#FFFFFF" },
]);

export const heroSeal = style({ width: "100%", height: "100%", objectFit: "contain" });

export const heroTitle = style({ margin: 0, lineHeight: 0, display: "flex", justifyContent: "center", width: "100%" });

const write = keyframes({ to: { clipPath: "inset(-30% -2% -30% -2%)" } });
const ink = keyframes({ to: { strokeDashoffset: 0 } });
const fillIn = keyframes({ to: { fillOpacity: 1 } });
const draw = keyframes({ to: { strokeDashoffset: 0 } });

/**
 * How much wider than "Mindanaoan" (1100 units) the title is drawn (`width / 1100`),
 * so a longer title keeps the same letter height until it meets the edge.
 */
export const scriptScale = createVar();
const SCALE = fallbackVar(scriptScale, "1");

/** The script title, written in: a left-to-right wipe while the outline inks. */
export const heroScript = style({
  display: "block",
  width: `min(calc(687px * ${SCALE}), 100%)`,
  height: "auto",
  overflow: "visible",
  filter: "drop-shadow(0 4px 0 rgba(0,0,0,.18))",
  clipPath: "inset(-30% 100% -30% -2%)",
  animation: `${write} 3000ms cubic-bezier(.45,.05,.4,1) 500ms forwards`,
  "@media": {
    [PHONE]: { width: `min(calc(344px * ${SCALE}), 100%)`, filter: "drop-shadow(0 3px 0 rgba(0,0,0,.18))" },
    [REDUCE]: { clipPath: "none", animation: "none" },
  },
});

export const heroHand = style({
  fillOpacity: 0,
  strokeDasharray: 1400,
  strokeDashoffset: 1400,
  animation: `${ink} 3000ms cubic-bezier(.45,.05,.4,1) 500ms forwards, ${fillIn} 700ms ease 3200ms forwards`,
  "@media": { [REDUCE]: { fillOpacity: 1, strokeDashoffset: 0, animation: "none" } },
});

export const swash = style({
  display: "block",
  width: 475,
  maxWidth: "100%",
  height: 25,
  marginTop: -11,
  "@media": { [PHONE]: { width: 230, height: 12, marginTop: -6 } },
});

export const swashPath = style({
  strokeDasharray: 800,
  strokeDashoffset: 800,
  animation: `${draw} 900ms ease-out 3500ms forwards`,
  "@media": { [REDUCE]: { strokeDashoffset: 0, animation: "none" } },
});

export const swashPathSecond = style({
  animationDelay: "3900ms",
  "@media": { [PHONE]: { display: "none" } },
});

/** "Balik. | Magkita. | Magsadya." — the poster's three words, each with its icon. */
export const heroPillars = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexWrap: "wrap",
  // Column gap = the space on each side of the gold rule (see heroPillar).
  gap: "8px 14px",
  margin: "4px 0 0",
  padding: 0,
  listStyle: "none",
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 17,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color: "#FFF6E4",
  // Phones drop the rules (see heroPillar), so the words space themselves.
  "@media": { [PHONE]: { gap: "6px 16px", fontSize: 13, letterSpacing: "0.08em" } },
});

export const heroPillar = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  selectors: {
    // The poster's thin gold rule between the words.
    "& + &::before": {
      content: '""',
      width: 1.5,
      height: 20,
      // Plus the pillar's own 8px gap, matching the 14px before the rule.
      marginRight: 6,
      background: C.goldLight,
      opacity: 0.6,
    },
  },
  "@media": {
    // On a narrow phone the words wrap, and a rule would start the second line.
    [PHONE]: { gap: 6, selectors: { "& + &::before": { display: "none" } } },
  },
});

export const heroPillarIcon = styleVariants({
  // Gold, green and orange as on the poster, lightened to read on maroon.
  gold: { width: 20, height: 20, flex: "none", color: "#E8B931" },
  green: { width: 20, height: 20, flex: "none", color: "#8CC084" },
  orange: { width: 20, height: 20, flex: "none", color: "#F0A060" },
});

export const heroWhen = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexWrap: "wrap",
  columnGap: 25,
  marginTop: 6,
  fontSize: 15,
  color: "rgba(255,255,255,.92)",
  "@media": { [PHONE]: { flexDirection: "column", marginTop: 0, fontSize: 14, lineHeight: "21px" } },
});

export const heroDiamond = style({ color: C.gold, fontSize: 11, "@media": { [PHONE]: { display: "none" } } });

export const heroActions = style({
  display: "flex",
  justifyContent: "center",
  gap: 11,
  marginTop: 11,
  "@media": { [PHONE]: { flexDirection: "column", alignSelf: "stretch", gap: 10, marginTop: 6 } },
});

export const heroCta = style({
  height: 52,
  padding: "0 32px",
  fontSize: 15,
  "@media": { [PHONE]: { height: 54, fontSize: 16 } },
});

export const heroGhost = style({
  height: 52,
  padding: "0 28px",
  fontSize: 15,
  fontWeight: 700,
  color: "#FFFFFF !important",
  border: "1.5px solid rgba(255,255,255,.85)",
  transition: "background 120ms ease",
  selectors: { "&:hover": { background: "rgba(255,255,255,.08)" } },
  "@media": { [PHONE]: { height: 50 } },
});

export const heroEdge = style({
  position: "absolute",
  left: 0,
  bottom: -1,
  zIndex: 3,
  display: "block",
  width: "100%",
});

// ─── Countdown & stats ───────────────────────────────────────────────────────

export const latticeBand = style({
  position: "relative",
  overflow: "hidden",
  background: CREAM,
  padding: "69px 0 75px",
  "@media": { [PHONE]: { padding: "44px 0 48px" } },
});

export const countdownInner = style({
  position: "relative",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 35,
  "@media": { [PHONE]: { gap: 22 } },
});

export const headingBlock = style({ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 });

export const headingNote = style({ margin: "2px 0 0", fontSize: 14, color: C.muted, textAlign: "center" });

export const tiles = style({
  display: "flex",
  justifyContent: "center",
  gap: 18,
  margin: 0,
  padding: 0,
  listStyle: "none",
  "@media": { [PHONE]: { gap: 8 } },
});

export const tile = style({
  width: 127,
  overflow: "hidden",
  borderRadius: 17,
  background: C.maroon,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  paddingBottom: 13,
  boxShadow: "0 10px 24px rgba(107,30,42,.25)",
  "@media": {
    [PHONE]: { width: 76, borderRadius: 14, paddingBottom: 8, boxShadow: "0 8px 18px rgba(107,30,42,.25)" },
  },
});

export const tileSeconds = style({ background: C.burgundy });

export const tileBand = style({ display: "block", width: "100%", height: 5, "@media": { [PHONE]: { height: 4 } } });

export const tileNumber = style({
  marginTop: 13,
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 54,
  lineHeight: "60px",
  color: "#FFFFFF",
  fontVariantNumeric: "tabular-nums",
  "@media": { [PHONE]: { marginTop: 8, fontSize: 30, lineHeight: "34px" } },
});

export const tileLabel = style({
  fontSize: 12,
  fontWeight: 800,
  letterSpacing: "0.12em",
  color: C.goldLight,
  "@media": { [PHONE]: { fontSize: 9 } },
});

export const stats = style({
  alignSelf: "stretch",
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: 25,
  "@media": { [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 22 } },
});

export const statCard = style({
  position: "relative",
  overflow: "hidden",
  height: "100%",
  boxSizing: "border-box",
  borderRadius: 18,
  background: CREAM,
  boxShadow: `0 10px 24px rgba(58,30,36,.08), inset 0 0 0 1px ${CREAM_LINE}`,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  textAlign: "center",
  padding: "26px 19px 25px",
  "@media": {
    [PHONE]: { flexDirection: "row", textAlign: "left", gap: 12, borderRadius: 22, padding: "22px 18px 18px" },
  },
});

export const statArt = style({
  flex: "none",
  display: "flex",
  justifyContent: "center",
  "@media": { [PHONE]: { width: 116 } },
});

export const statSvg = style({ display: "block", width: 150, height: 111, "@media": { [PHONE]: { width: 115, height: 85 } } });

export const statSvgFlags = style({ display: "block", width: 171, height: 111, "@media": { [PHONE]: { width: 117, height: 76 } } });

export const statText = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  "@media": { [PHONE]: { alignItems: "flex-start" } },
});

export const statNumber = style({
  marginTop: 9,
  fontFamily: DISPLAY,
  fontWeight: 900,
  fontSize: 48,
  lineHeight: "50px",
  color: C.maroon,
  fontVariantNumeric: "tabular-nums",
  "@media": { [PHONE]: { marginTop: 0, fontSize: 38, lineHeight: "40px" } },
});

export const statLabel = style({
  marginTop: 4,
  fontWeight: 800,
  fontSize: 15,
  letterSpacing: "0.04em",
  "@media": { [PHONE]: { marginTop: 0, letterSpacing: 0 } },
});

export const statSub = style({ marginTop: 2, fontSize: 13, color: C.muted });

// ─── Top batches & program ───────────────────────────────────────────────────

export const stack = style({
  display: "flex",
  flexDirection: "column",
  gap: 30,
  marginTop: 75,
  "@media": { [PHONE]: { gap: 20, marginTop: 44 } },
});

const card = style({
  position: "relative",
  overflow: "hidden",
  borderRadius: 20,
  display: "flex",
  flexDirection: "column",
  "@media": { [PHONE]: { borderRadius: 24 } },
});

export const batchesCard = style([
  card,
  {
    background: CREAM,
    boxShadow: `0 10px 24px rgba(58,30,36,.08), inset 0 0 0 1px ${CREAM_LINE}`,
    padding: "19px 35px 0",
    gap: 18,
    "@media": { [PHONE]: { padding: "10px 16px 0", gap: 16 } },
  },
]);

export const programCard = style([
  card,
  {
    background: "#FFFFFF",
    boxShadow: `0 10px 24px rgba(58,30,36,.08), inset 0 0 0 1px ${C.lineSoft}`,
    padding: "19px 35px 30px",
    gap: 15,
    "@media": { [PHONE]: { padding: "10px 18px 22px", gap: 12 } },
  },
]);

export const podium = style({
  width: "min(750px, 100%)",
  margin: "6px auto 0",
  padding: 0,
  listStyle: "none",
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: 18,
  alignItems: "end",
  "@media": { [PHONE]: { gap: 8, marginTop: 0 } },
});

export const podiumPlace = style({ display: "flex", flexDirection: "column", justifyContent: "flex-end" });

export const podiumItem = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 4,
  color: `${C.ink} !important`,
  textDecoration: "none",
  "@media": { [PHONE]: { gap: 3 } },
});

export const podiumCrown = style({ display: "block", width: 25, height: 18, "@media": { [PHONE]: { width: 22, height: 16 } } });

export const podiumOverline = style({
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.16em",
  color: C.muted,
  "@media": { [PHONE]: { fontSize: 10, letterSpacing: "0.14em" } },
});

export const podiumBatch = style({
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 28,
  lineHeight: 1,
  color: C.ink,
  "@media": { [PHONE]: { fontSize: 22 } },
});

export const podiumBatchFirst = style({ fontSize: 35, color: C.maroon, "@media": { [PHONE]: { fontSize: 28 } } });

export const podiumCount = style({
  marginBottom: 9,
  fontSize: 13,
  color: C.muted,
  "@media": { [PHONE]: { marginBottom: 8, fontSize: 12 } },
});

globalStyle(`${podiumCount} strong`, { color: C.ink });

const grow = keyframes({ from: { transform: "scaleY(0)" }, to: { transform: "none" } });

export const podiumBar = style({
  alignSelf: "stretch",
  display: "flex",
  justifyContent: "center",
  paddingTop: 14,
  boxSizing: "border-box",
  borderRadius: "12px 12px 4px 4px",
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 32,
  lineHeight: 1.2,
  color: C.maroon,
  transformOrigin: "bottom",
  "@media": { [PHONE]: { paddingTop: 10, fontSize: 24 } },
});

// The bars rise once their card has scrolled into view.
globalStyle(`${revealShown} ${podiumBar}`, {
  animation: `${grow} 700ms ${EASE} 150ms both`,
  "@media": { [REDUCE]: { animation: "none" } },
});

export const podiumBarRank = styleVariants({
  1: { height: 162, background: C.maroon, color: C.goldLight, fontSize: 40, "@media": { [PHONE]: { height: 124, fontSize: 30 } } },
  2: { height: 119, background: C.tint, "@media": { [PHONE]: { height: 90 } } },
  3: { height: 87, background: "#FFFFFF", "@media": { [PHONE]: { height: 70 } } },
});

export const timeline = style({
  width: "min(875px, 100%)",
  margin: "6px auto 0",
  padding: 0,
  listStyle: "none",
  "@media": { [PHONE]: { marginTop: 0 } },
});

export const timelineItem = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 25px minmax(0, 1fr)",
  columnGap: 25,
  "@media": {
    [PHONE]: {
      gridTemplateColumns: "70px 14px minmax(0, 1fr)",
      columnGap: 10,
      alignItems: "center",
      padding: "12px 0",
      borderBottom: `1px solid ${C.lineSoft}`,
    },
  },
});

export const timelineTime = style({
  padding: "16px 0",
  textAlign: "right",
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 18,
  lineHeight: "21px",
  color: C.maroon,
  fontVariantNumeric: "tabular-nums",
  "@media": { [PHONE]: { padding: 0, textAlign: "left", fontSize: 14 } },
});

export const timelineRail = style({
  position: "relative",
  display: "flex",
  justifyContent: "center",
  "@media": { [PHONE]: { justifyContent: "flex-start" } },
});

export const timelineLine = style({
  position: "absolute",
  left: "50%",
  top: 0,
  bottom: 0,
  width: 2,
  marginLeft: -1,
  background: C.lineSoft,
  "@media": { [PHONE]: { display: "none" } },
});

export const timelineLineFirst = style({ top: 27 });
export const timelineLineLast = style({ bottom: "calc(100% - 27px)" });

export const timelineDot = style({
  position: "relative",
  marginTop: 19,
  width: 16,
  height: 16,
  boxSizing: "border-box",
  borderRadius: 999,
  border: `2.5px solid ${C.gold}`,
  background: "#FFFFFF",
  "@media": { [PHONE]: { marginTop: 0, width: 10, height: 10, borderWidth: 2 } },
});

export const timelineDotFirst = style({ borderColor: C.orange, background: C.orange });

export const timelineBody = style({
  padding: "14px 0",
  display: "flex",
  flexDirection: "column",
  gap: 2,
  "@media": { [PHONE]: { padding: 0, gap: 0 } },
});

export const timelineTitle = style({
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 19,
  lineHeight: "24px",
  "@media": { [PHONE]: { fontFamily: BODY, fontWeight: 700, fontSize: 15, lineHeight: "20px" } },
});

export const timelinePlace = style({ fontSize: 13, color: C.muted, "@media": { [PHONE]: { fontSize: 12 } } });

// ─── The night ───────────────────────────────────────────────────────────────

export const night = style({
  position: "relative",
  overflow: "hidden",
  marginTop: 88,
  minHeight: 388,
  boxSizing: "border-box",
  borderRadius: 22,
  background: CREAM,
  boxShadow: "0 10px 25px rgba(58,30,36,.12)",
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "space-between",
  gap: 24,
  padding: "80px 69px 60px",
  "@media": {
    [NARROW_WIDE]: { padding: "64px 40px 48px" },
    [PHONE]: { marginTop: 44, minHeight: 0, borderRadius: 26, flexDirection: "column", gap: 0, padding: 0 },
  },
});

export const nightDiagonal = style({
  position: "absolute",
  top: 0,
  right: 0,
  bottom: 0,
  width: "52%",
  background: `repeating-linear-gradient(135deg, rgba(255,255,255,.04) 0 11px, transparent 11px 22px), ${C.maroon}`,
  clipPath: "polygon(22% 0, 100% 0, 100% 100%, 0 100%)",
  "@media": { [PHONE]: { display: "none" } },
});

export const nightText = style({
  position: "relative",
  zIndex: 1,
  flex: "1 1 auto",
  minWidth: 0,
  maxWidth: 562,
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: 16,
  "@media": { [PHONE]: { maxWidth: "none", padding: "30px 20px 20px", gap: 12 } },
});

export const nightOverline = style({
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 16,
  letterSpacing: "0.24em",
  color: C.maroon,
  "@media": { [PHONE]: { fontSize: 12, letterSpacing: "0.22em" } },
});

export const nightRibbon = style({
  margin: 0,
  display: "inline-flex",
  alignItems: "center",
  height: 66,
  padding: "0 50px",
  background: C.maroon,
  color: "#FFFFFF",
  fontFamily: DISPLAY,
  fontWeight: 900,
  fontSize: 35,
  lineHeight: 1,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  whiteSpace: "nowrap",
  clipPath: "polygon(0 0, 100% 0, calc(100% - 25px) 50%, 100% 100%, 0 100%, 25px 50%)",
  "@media": {
    [PHONE]: {
      height: 46,
      padding: "0 36px",
      fontSize: 24,
      clipPath: "polygon(0 0, 100% 0, calc(100% - 18px) 50%, 100% 100%, 0 100%, 18px 50%)",
    },
  },
});

export const nightLead = style({
  margin: 0,
  fontSize: 16,
  lineHeight: "24px",
  color: "#4A4450",
  "@media": { [PHONE]: { fontSize: 15, lineHeight: "22px" } },
});

export const chips = style({
  display: "flex",
  flexWrap: "wrap",
  gap: 9,
  margin: "5px 0 0",
  padding: 0,
  listStyle: "none",
  "@media": { [PHONE]: { gap: 8, marginTop: 0 } },
});

export const chip = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  height: 40,
  padding: "0 16px",
  borderRadius: 999,
  background: "#FFFFFF",
  boxShadow: "0 4px 10px rgba(58,30,36,.08), inset 0 0 0 1.25px rgba(107,30,42,.13)",
  fontSize: 14,
  fontWeight: 800,
  color: "#2A2421",
  whiteSpace: "nowrap",
  "@media": { [PHONE]: { height: 38, padding: "0 14px", fontSize: 13, boxShadow: "0 4px 10px rgba(58,30,36,.08)" } },
});

export const chipIcon = style({ display: "block", flex: "none", width: 19, height: 19, "@media": { [PHONE]: { width: 18, height: 18 } } });

export const nightArt = style({
  position: "relative",
  zIndex: 1,
  flex: "none",
  display: "flex",
  alignItems: "flex-end",
  gap: 11,
  "@media": {
    [PHONE]: {
      alignSelf: "stretch",
      height: 170,
      boxSizing: "border-box",
      overflow: "hidden",
      gap: 6,
      padding: "0 0 14px 22px",
      background: C.maroon,
      clipPath: "polygon(0 26%, 100% 0, 100% 100%, 0 100%)",
    },
  },
});

export const nightArtItem = style({ position: "relative", display: "block" });

export const nightDinner = style({
  width: 200,
  height: 154,
  "@media": { [NARROW_WIDE]: { width: 120, height: 93 }, [PHONE]: { width: 123, height: 95 } },
});

export const nightMedal = style({
  width: 118,
  height: 143,
  "@media": { [NARROW_WIDE]: { width: 71, height: 86 }, [PHONE]: { width: 75, height: 91 } },
});

export const nightGift = style({
  width: 138,
  height: 138,
  "@media": { [NARROW_WIDE]: { width: 83, height: 83 }, [PHONE]: { width: 85, height: 85 } },
});

// ─── Latest news ─────────────────────────────────────────────────────────────

export const section = style({
  marginTop: 88,
  display: "flex",
  flexDirection: "column",
  gap: 30,
  "@media": { [PHONE]: { marginTop: 44, gap: 14 } },
});

export const newsGrid = style({
  margin: 0,
  padding: 0,
  listStyle: "none",
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: 22,
  "@media": { [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 14 } },
});

export const newsCard = style({
  position: "relative",
  height: "100%",
  boxSizing: "border-box",
  overflow: "hidden",
  display: "flex",
  flexDirection: "column",
  borderRadius: 18,
  background: "#FFFFFF",
  boxShadow: `0 10px 24px rgba(58,30,36,.08), inset 0 0 0 1px ${C.lineSoft}`,
  color: `${C.ink} !important`,
  textDecoration: "none",
  transition: "transform 120ms ease",
  selectors: {
    "&:hover": { transform: "translateY(-2px)" },
    "&:active": { transform: "scale(.98)" },
  },
  "@media": {
    [PHONE]: { flexDirection: "row", gap: 14, padding: 12, borderRadius: 20 },
    [REDUCE]: { transition: "none" },
  },
});

export const newsCover = style({
  position: "relative",
  flex: "none",
  height: 188,
  overflow: "hidden",
  background: "#EFE6D8",
  "@media": { [PHONE]: { width: 96, height: 96, borderRadius: 14 } },
});

export const fill = style({ position: "absolute", inset: 0, width: "100%", height: "100%" });

export const fullHeight = style({ height: "100%" });

export const newsCoverImage = style([fill, { objectFit: "cover" }]);

export const newsPlaceholder = style({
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
  "@media": { [PHONE]: { gap: 5, fontSize: 10 } },
});

export const newsPlaceholderIcon = style({ width: 69, height: 55, "@media": { [PHONE]: { width: 34, height: 27 } } });

export const newsTag = style({
  padding: "6px 11px",
  color: "#FFFFFF",
  fontSize: 10,
  fontWeight: 900,
  letterSpacing: "0.12em",
  lineHeight: 1.2,
  clipPath: "polygon(0 0, 100% 0, 92% 50%, 100% 100%, 0 100%, 8% 50%)",
});

export const newsTagOnCover = style({ position: "absolute", right: 14, top: 14, "@media": { [PHONE]: { display: "none" } } });

export const newsTagInline = style({
  alignSelf: "flex-start",
  padding: "4px 10px",
  letterSpacing: "0.1em",
  "@media": { [WIDE]: { display: "none" } },
});

export const newsTagColor = styleVariants({
  IMPORTANT: { background: "#A3261F" },
  REGISTRATION: { background: C.maroon },
  PROGRAM: { background: C.green },
  NEWS: { background: C.maroon },
});

export const newsRule = style({ flex: "none", height: 3, background: C.gold, "@media": { [PHONE]: { display: "none" } } });

export const newsBody = style({
  flex: 1,
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  gap: 8,
  padding: "15px 20px 21px",
  "@media": { [PHONE]: { gap: 6, padding: 0 } },
});

export const newsDate = style({ fontSize: 13, color: C.muted, "@media": { [PHONE]: { order: 2, fontSize: 12 } } });

export const newsTitle = style({
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 20,
  lineHeight: "25px",
  "@media": { [PHONE]: { order: 1, fontFamily: BODY, fontSize: 16, lineHeight: "21px" } },
});

export const newsExcerpt = style({ fontSize: 14, lineHeight: "21px", color: C.muted, "@media": { [PHONE]: { display: "none" } } });

export const newsMore = style({
  marginTop: "auto",
  paddingTop: 4,
  fontSize: 14,
  fontWeight: 800,
  color: C.maroon,
  "@media": { [PHONE]: { display: "none" } },
});

// ─── Sponsors ────────────────────────────────────────────────────────────────

export const sponsors = style([latticeBand, { marginTop: 88, "@media": { [PHONE]: { marginTop: 44 } } }]);

export const sponsorCorner = style({
  position: "absolute",
  pointerEvents: "none",
  width: 262,
  height: 262,
  "@media": { [NARROW_WIDE]: { width: 180, height: 180 }, [PHONE]: { width: 126, height: 126 } },
});

export const sponsorCornerStart = style({ left: 0, top: 0 });
export const sponsorCornerEnd = style({ right: 0, bottom: 0 });

export const sponsorsInner = style({
  position: "relative",
  display: "flex",
  flexDirection: "column",
  gap: 30,
  "@media": { [PHONE]: { gap: 16 } },
});

export const sponsorGrid = style({
  margin: 0,
  padding: 0,
  listStyle: "none",
  display: "grid",
  gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
  gap: 15,
  "@media": { [PHONE]: { gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 } },
});

export const sponsorTile = style({
  height: 81,
  boxSizing: "border-box",
  borderRadius: 14,
  background: "#FFFFFF",
  boxShadow: `0 8px 18px rgba(58,30,36,.07), inset 0 0 0 1px ${CREAM_LINE}`,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0 12px",
  textAlign: "center",
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.1em",
  lineHeight: 1.3,
  textTransform: "uppercase",
  color: "#9C8F82",
  "@media": { [PHONE]: { height: 64, padding: "0 6px", fontSize: 10 } },
});

export const sponsorLogo = style({ maxWidth: "80%", maxHeight: "64%", objectFit: "contain" });

// ─── Register call to action ─────────────────────────────────────────────────

export const cta = style({
  position: "relative",
  overflow: "hidden",
  marginTop: 88,
  minHeight: 288,
  boxSizing: "border-box",
  borderRadius: 22,
  background: C.green,
  color: "#FFFFFF",
  boxShadow: "0 10px 25px rgba(58,30,36,.14)",
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "space-between",
  gap: 24,
  "@media": { [PHONE]: { display: "block", marginTop: 40, minHeight: 330, borderRadius: 26 } },
});

export const ctaMaroon = style({
  position: "absolute",
  top: 0,
  bottom: 0,
  left: 0,
  width: "58%",
  background: C.maroon,
  clipPath: "polygon(0 0, 100% 0, 78% 100%, 0 100%)",
  "@media": {
    [PHONE]: { bottom: "auto", width: "100%", height: "66%", clipPath: "polygon(0 0, 100% 0, 100% 74%, 0 100%)" },
  },
});

export const ctaBunting = style([
  sway,
  {
    position: "absolute",
    right: 0,
    top: 0,
    width: 625,
    maxWidth: "70%",
    height: 94,
    pointerEvents: "none",
    "@media": { [PHONE]: { display: "none" } },
  },
]);

export const ctaText = style({
  position: "relative",
  alignSelf: "flex-start",
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: 11,
  padding: "69px 0 40px 162px",
  "@media": {
    [NARROW_WIDE]: { paddingLeft: 60 },
    [PHONE]: { gap: 8, padding: "46px 24px 0" },
  },
});

export const ctaCloses = style({
  fontSize: 13,
  fontWeight: 800,
  letterSpacing: "0.2em",
  color: C.goldLight,
  "@media": { [PHONE]: { fontSize: 11, letterSpacing: "0.18em" } },
});

export const ctaTitle = style({
  margin: 0,
  fontFamily: SCRIPT,
  fontWeight: 700,
  fontSize: 69,
  lineHeight: "65px",
  color: "#FFF6E4",
  "@media": {
    [NARROW_WIDE]: { fontSize: 52, lineHeight: "52px" },
    [PHONE]: { fontSize: 46, lineHeight: "46px" },
  },
});

export const ctaButton = style({ height: 48, marginTop: 4, padding: "0 29px", fontSize: 15, "@media": { [PHONE]: { padding: "0 22px" } } });

export const ctaArt = style({
  position: "relative",
  flex: "none",
  display: "flex",
  alignItems: "flex-end",
  gap: 12,
  padding: "0 100px 25px 0",
  "@media": {
    [NARROW_WIDE]: { paddingRight: 30 },
    [PHONE]: { position: "absolute", right: 18, bottom: 14, gap: 4, padding: 0 },
  },
});

export const ctaArch = style({
  display: "block",
  width: 253,
  height: 206,
  "@media": { [NARROW_WIDE]: { width: 180, height: 147 }, [PHONE]: { width: 135, height: 110 } },
});

export const ctaCaps = style({
  display: "block",
  width: 138,
  height: 138,
  "@media": { [NARROW_WIDE]: { width: 100, height: 100 }, [PHONE]: { width: 81, height: 81 } },
});

/** Wrapper for an ornament that only shows at one breakpoint. */
export const layer = style({ position: "absolute", inset: 0, pointerEvents: "none" });

