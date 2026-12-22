import { globalStyle, keyframes, style, styleVariants } from "@vanilla-extract/css";
import { PUBLIC_COLORS as C, PUBLIC_FONTS as F } from "../../store/common/theme.store";

// The public site is light-only (the design has no dark mode), so its colours
// are the design's fixed palette rather than theme vars.

/** Below this the site switches to its phone layout (hamburger, one column). */
export const PHONE = "screen and (max-width: 899px)";
const WIDE = "screen and (min-width: 900px)";

/** The scroller: the body is overflow-hidden for the staff app's layout. */
export const page = style({
  height: "100vh",
  overflowY: "auto",
  overflowX: "hidden",
  background: "#FFFFFF",
  color: C.ink,
  fontFamily: F.body,
  display: "flex",
  flexDirection: "column",
});

globalStyle(`${page} *`, { fontFamily: "inherit" });
globalStyle(`${page} a`, { color: C.maroon });
globalStyle(`${page} a:hover`, { color: C.burgundy });

export const main = style({ flex: 1 });

/** Centred content column: 1350px wide on the web, gutters on phones. */
export const container = style({
  width: "min(1350px, calc(100% - 32px))",
  marginInline: "auto",
});

export const display = style({ fontFamily: `${F.display} !important` });

// ─── Header ──────────────────────────────────────────────────────────────────

export const headerWrap = style({
  position: "sticky",
  top: 0,
  zIndex: 20,
  boxShadow: "0 6px 18px rgba(42, 26, 18, 0.18)",
});

export const header = style({
  height: 60,
  background: C.maroon,
  color: "#FFFFFF",
  display: "flex",
  alignItems: "center",
  gap: 28,
  padding: "0 75px",
  "@media": { [PHONE]: { padding: "0 16px", gap: 12 } },
});

export const brand = style({
  display: "flex",
  alignItems: "center",
  gap: 10,
  color: "#FFFFFF !important",
  textDecoration: "none",
  flex: "none",
});

export const seal = style({
  width: 40,
  height: 40,
  borderRadius: 999,
  background: "#FFFFFF",
  objectFit: "contain",
  flex: "none",
  "@media": { [PHONE]: { width: 36, height: 36 } },
});

export const brandName = style({
  fontFamily: `${F.display} !important`,
  fontWeight: 800,
  fontSize: 15,
  letterSpacing: "0.06em",
  lineHeight: 1.1,
  "@media": { [PHONE]: { fontSize: 14 } },
});

export const brandSub = style({
  fontSize: 11,
  color: "rgba(255, 255, 255, 0.72)",
  "@media": { [PHONE]: { display: "none" } },
});

export const nav = style({
  flex: 1,
  display: "flex",
  justifyContent: "center",
  gap: 28,
  "@media": { [PHONE]: { display: "none" } },
});

export const navLink = style({
  position: "relative",
  fontSize: 14,
  fontWeight: 600,
  color: "rgba(255, 255, 255, 0.82) !important",
  textDecoration: "none",
  whiteSpace: "nowrap",
  ":hover": { color: "#FFFFFF !important" },
});

/** The gold diamond under the current page's nav item. */
export const navLinkActive = style({
  color: "#FFFFFF !important",
  selectors: {
    "&::after": {
      content: "",
      position: "absolute",
      left: "50%",
      bottom: -10,
      width: 7,
      height: 7,
      background: C.gold,
      transform: "translateX(-50%) rotate(45deg)",
    },
  },
});

export const headerActions = style({
  display: "flex",
  alignItems: "center",
  gap: 18,
  flex: "none",
  "@media": { [PHONE]: { display: "none" } },
});

export const headerLink = style({
  fontSize: 14,
  fontWeight: 700,
  color: "#FFFFFF !important",
  textDecoration: "none",
});

export const menuButton = style({
  marginLeft: "auto",
  width: 44,
  height: 44,
  border: 0,
  background: "transparent",
  color: "#FFFFFF",
  display: "none",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  "@media": { [PHONE]: { display: "inline-flex" } },
});

// ─── Calls to action ─────────────────────────────────────────────────────────

/**
 * The design's gold call to action: warm gold with a hard burnt-orange press
 * shadow. Used for REGISTER NOW, Continue and the sign-in button.
 */
export const goldButton = style({
  background: "#E8B931 !important",
  color: "#3A1E24 !important",
  border: "0 !important",
  fontWeight: "900 !important",
  letterSpacing: "0.03em",
  boxShadow: "0 4px 0 #B8541F !important",
  transition: "transform 120ms cubic-bezier(.2,.7,.2,1), filter 120ms",
  selectors: {
    "&:hover:not(:disabled)": { filter: "brightness(1.05)" },
    "&:active:not(:disabled)": { transform: "translateY(2px) scale(0.98)", boxShadow: "0 2px 0 #B8541F !important" },
    "&:disabled": { opacity: 0.5 },
  },
});

/** The header's smaller gold pill. */
export const headerCta = style([
  goldButton,
  { height: "40px !important", paddingInline: "18px !important", fontSize: "13px !important", boxShadow: "0 3px 0 #B8541F !important" },
]);

/** White pill with a maroon ring — the secondary choice beside a gold one. */
export const outlineButton = style({
  background: "#FFFFFF !important",
  color: `${C.maroon} !important`,
  border: "0 !important",
  boxShadow: `inset 0 0 0 1.5px ${C.maroon} !important`,
  fontWeight: "900 !important",
});

// ─── Drawer (phones) ─────────────────────────────────────────────────────────

export const drawerLinks = style({
  display: "flex",
  flexDirection: "column",
  padding: "8px 20px",
});

export const drawerLink = style({
  minHeight: 48,
  display: "flex",
  alignItems: "center",
  fontSize: 17,
  fontWeight: 600,
  color: `${C.ink} !important`,
  textDecoration: "none",
  borderBottom: `1px solid ${C.lineSoft}`,
});

export const drawerLinkActive = style({ color: `${C.maroon} !important`, fontWeight: 800 });

export const drawerFoot = style({
  display: "flex",
  flexDirection: "column",
  gap: 14,
  padding: "20px",
});

export const drawerMyReg = style({
  textAlign: "center",
  fontSize: 15,
  fontWeight: 700,
});

// ─── Bands & ornaments ───────────────────────────────────────────────────────

export const band = style({ display: "block", width: "100%", flex: "none" });

// ─── Hero band ───────────────────────────────────────────────────────────────

const dropIn = keyframes({
  from: { transform: "translateY(-40px)", opacity: 0 },
  to: { transform: "none", opacity: 1 },
});

const fadeUp = keyframes({
  from: { opacity: 0, transform: "translateY(16px)" },
  to: { opacity: 1, transform: "none" },
});

export const hero = style({
  position: "relative",
  overflow: "hidden",
  color: "#FFFFFF",
  background: `radial-gradient(ellipse at 50% 30%, #7A2433 0%, ${C.maroon} 45%, #4A1420 90%)`,
  padding: "56px 16px 72px",
  textAlign: "center",
  "@media": { [PHONE]: { padding: "36px 16px 52px" } },
});

export const heroBunting = style({
  position: "absolute",
  top: 0,
  left: 0,
  width: "100%",
  height: 36,
  animation: `${dropIn} 700ms cubic-bezier(.2,.7,.2,1) both`,
  "@media": { "(prefers-reduced-motion: reduce)": { animation: "none" } },
});

export const heroInner = style({
  position: "relative",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 14,
  maxWidth: 1060,
  marginInline: "auto",
  animation: `${fadeUp} 320ms cubic-bezier(.2,.7,.2,1) both`,
  "@media": { "(prefers-reduced-motion: reduce)": { animation: "none" } },
});

export const overline = style({
  fontSize: 14,
  fontWeight: 800,
  letterSpacing: "0.22em",
  color: C.goldLight,
  textTransform: "uppercase",
  "@media": { [PHONE]: { fontSize: 11, letterSpacing: "0.2em" } },
});

export const heroText = style({
  margin: 0,
  maxWidth: 750,
  fontSize: 17,
  lineHeight: 1.5,
  color: "rgba(255, 255, 255, 0.9)",
  "@media": { [PHONE]: { fontSize: 14 } },
});

export const heroEdge = style({
  position: "absolute",
  left: 0,
  bottom: -1,
  width: "100%",
  height: 18,
  "@media": { [PHONE]: { height: 14 } },
});

// ─── Ribbon titles ───────────────────────────────────────────────────────────

const ribbonBase = style({
  display: "inline-flex",
  alignItems: "center",
  margin: 0,
  fontFamily: `${F.display} !important`,
  fontWeight: 900,
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  lineHeight: 1,
  whiteSpace: "nowrap",
  clipPath:
    "polygon(0 0, 100% 0, calc(100% - var(--notch)) 50%, 100% 100%, 0 100%, var(--notch) 50%)",
});

export const ribbon = styleVariants({
  /** Gold on the maroon hero (web pages). */
  hero: [
    ribbonBase,
    {
      vars: { "--notch": "28px" },
      height: 76,
      padding: "0 56px",
      fontSize: 40,
      background: C.gold,
      color: "#3A1E24",
      filter: "drop-shadow(0 5px 0 rgba(0,0,0,.25))",
      "@media": {
        [PHONE]: { vars: { "--notch": "20px" }, height: 49, padding: "0 40px", fontSize: 26 },
      },
    },
  ],
  /** Maroon on white (in-page section titles). */
  section: [
    ribbonBase,
    {
      vars: { "--notch": "22px" },
      height: 48,
      padding: "0 44px",
      fontSize: 25,
      background: C.maroon,
      color: "#FFFFFF",
      filter: "drop-shadow(0 3px 0 rgba(58,30,36,.18))",
      "@media": {
        // A long title wraps rather than running off a 320px screen; the notches still fit a taller ribbon.
        [PHONE]: {
          vars: { "--notch": "16px" },
          height: "auto",
          minHeight: 38,
          maxWidth: "100%",
          boxSizing: "border-box",
          padding: "8px 32px",
          fontSize: 20,
          lineHeight: 1.15,
          whiteSpace: "normal",
        },
      },
    },
  ],
});

// ─── Footer ──────────────────────────────────────────────────────────────────

export const footer = style({
  marginTop: 100,
  background: C.maroon,
  color: "#FFFFFF",
  position: "relative",
  "@media": { [PHONE]: { marginTop: 48 } },
});

export const footerGrid = style({
  display: "grid",
  gridTemplateColumns: "1.4fr 1fr 1fr 1.2fr",
  gap: 50,
  padding: "50px 0 30px",
  "@media": {
    [PHONE]: { gridTemplateColumns: "1fr 1fr", gap: "28px 20px", padding: "28px 0 20px" },
  },
});

export const footerBrand = style({
  display: "flex",
  flexDirection: "column",
  gap: 12,
  "@media": { [PHONE]: { gridColumn: "1 / -1" } },
});

export const footerBrandRow = style({ display: "flex", alignItems: "center", gap: 12 });

export const footerSeal = style({
  width: 52,
  height: 52,
  borderRadius: 999,
  background: "#FFFFFF",
  objectFit: "contain",
});

export const footerMotto = style({
  margin: 0,
  fontFamily: `${F.display} !important`,
  fontWeight: 600,
  fontSize: 15,
  lineHeight: 1.45,
  color: C.goldLight,
});

export const footerHeading = style({
  margin: "0 0 10px",
  fontSize: 11,
  fontWeight: 800,
  letterSpacing: "0.16em",
  color: "rgba(255, 255, 255, 0.6)",
});

export const footerLinks = style({ display: "flex", flexDirection: "column", gap: 8 });

export const footerLink = style({
  color: "#FFFFFF !important",
  textDecoration: "none",
  fontSize: 15,
  ":hover": { textDecoration: "underline" },
});

export const footerAddress = style({
  display: "flex",
  gap: 8,
  fontSize: 14,
  lineHeight: 1.5,
  color: "rgba(255, 255, 255, 0.85)",
  "@media": { [PHONE]: { gridColumn: "1 / -1" } },
});

export const footerBottom = style({
  display: "flex",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: 12,
  padding: "16px 0 24px",
  borderTop: "1px solid rgba(255, 255, 255, 0.16)",
  fontSize: 13,
  color: "rgba(255, 255, 255, 0.75)",
});

export const footerLegal = style({ display: "flex", gap: 18 });

// ─── Toast ───────────────────────────────────────────────────────────────────

const toastIn = keyframes({
  from: { opacity: 0, transform: "translate(-50%, 8px)" },
  to: { opacity: 1, transform: "translate(-50%, 0)" },
});

export const toast = style({
  position: "fixed",
  left: "50%",
  bottom: 32,
  zIndex: 1100,
  transform: "translateX(-50%)",
  maxWidth: "calc(100vw - 48px)",
  padding: "12px 22px",
  borderRadius: 999,
  background: "#2A1A12",
  color: "#FFFFFF",
  fontSize: 15,
  fontWeight: 700,
  textAlign: "center",
  boxShadow: "0 10px 30px rgba(42, 26, 18, 0.3)",
  animation: `${toastIn} 180ms ease-out both`,
  "@media": {
    [PHONE]: { bottom: 28, fontSize: 14 },
    "(prefers-reduced-motion: reduce)": { animation: "none" },
  },
});

// ─── Cards, panels, misc ─────────────────────────────────────────────────────

export const panel = style({
  background: "#FFFFFF",
  borderRadius: 20,
  boxShadow: `0 12px 30px rgba(58, 30, 36, 0.08), inset 0 0 0 1px ${C.lineSoft}`,
  "@media": { [PHONE]: { borderRadius: 22 } },
});

export const creamPanel = style({
  background: "#FBF3E4",
  borderRadius: 20,
  boxShadow: "inset 0 0 0 1px #EBD9BC",
});

/** Gold diamond + caps label: the design's section head inside forms. */
export const sectionHead = style({
  display: "flex",
  alignItems: "center",
  gap: 10,
  margin: 0,
  fontSize: 12,
  fontWeight: 900,
  letterSpacing: "0.16em",
  color: C.maroon,
  textTransform: "uppercase",
});

export const sectionDiamond = style({
  width: 8,
  height: 8,
  flex: "none",
  background: C.gold,
  transform: "rotate(45deg)",
});

export const muted = style({ color: C.muted });

export const onlyWide = style({ "@media": { [PHONE]: { display: "none !important" } } });
export const onlyPhone = style({ "@media": { [WIDE]: { display: "none !important" } } });
