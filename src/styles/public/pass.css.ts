import { keyframes, style, styleVariants } from "@vanilla-extract/css";
import { PUBLIC_COLORS as C, PUBLIC_FONTS as F } from "../../store/common/theme.store";
import { PHONE } from "./public.css";

export const pass = style({
  position: "relative",
  background: "#FFFFFF",
  borderRadius: 22,
  overflow: "hidden",
  boxShadow: "0 12px 30px rgba(58, 30, 36, 0.18)",
});

export const head = style({
  position: "relative",
  overflow: "hidden",
  padding: "26px 60px 28px",
  textAlign: "center",
  color: "#FFFFFF",
  background: `radial-gradient(ellipse at 50% 0%, #7A2433 0%, ${C.maroon} 55%, #4A1420 100%)`,
  "@media": { [PHONE]: { padding: "22px 46px 26px" } },
});

export const headOverline = style({
  fontSize: 12,
  fontWeight: 800,
  letterSpacing: "0.2em",
  color: C.goldLight,
});

export const script = style({
  fontFamily: '"Dancing Script", cursive !important',
  fontWeight: 700,
  fontSize: 52,
  lineHeight: 1.05,
  color: "#FFF6E4",
  "@media": { [PHONE]: { fontSize: 46 } },
});

export const headWhen = style({ fontSize: 14, color: "rgba(255, 255, 255, 0.85)" });

/** The tear line, with half-circle notches cut out at each end. */
export const perforation = style({
  position: "relative",
  height: 0,
  margin: "0 22px",
  borderTop: `3px dashed ${C.line}`,
  selectors: {
    "&::before, &::after": {
      content: "",
      position: "absolute",
      top: -14,
      width: 26,
      height: 26,
      borderRadius: 999,
      background: "var(--notch, #F3EBDF)",
    },
    "&::before": { left: -36 },
    "&::after": { right: -36 },
  },
});

export const body = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 10,
  padding: "22px 20px 20px",
  textAlign: "center",
});

export const qrFrame = style({
  padding: 12,
  borderRadius: 16,
  background: "#FFFFFF",
  boxShadow: "inset 0 0 0 2px #EBD9BC",
  lineHeight: 0,
});

export const caption = style({ fontSize: 13, fontWeight: 700, color: "#8A5A00" });
export const captionOk = style({ color: C.green });

export const name = style({
  margin: 0,
  fontFamily: `${F.display} !important`,
  fontWeight: 700,
  fontSize: 28,
  lineHeight: 1.15,
});

export const batch = style({ fontSize: 14, color: C.muted });

export const ref = style({
  fontFamily: `${F.display} !important`,
  fontWeight: 800,
  fontSize: 15,
  letterSpacing: "0.08em",
  color: C.maroon,
});

export const pills = style({ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 6 });

const pillBase = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  height: 28,
  padding: "0 12px",
  borderRadius: 999,
  fontSize: 13,
  fontWeight: 800,
});

export const pill = styleVariants({
  pending: [pillBase, { background: "#FBF1DC", color: "#8A5A00" }],
  verified: [pillBase, { background: "#E6F0E7", color: "#2F6B3A" }],
  rejected: [pillBase, { background: "#FBEDEC", color: "#A3261F" }],
  unpaid: [pillBase, { background: "#EFEAE2", color: "#3A3633" }],
});

export const foot = style({
  padding: 12,
  background: "#FBF3E4",
  textAlign: "center",
  fontFamily: `${F.display} !important`,
  fontWeight: 700,
  fontSize: 12,
  letterSpacing: "0.06em",
  color: C.maroon,
});

// ─── Action tiles ────────────────────────────────────────────────────────────

export const tiles = style({
  display: "grid",
  gridTemplateColumns: "repeat(var(--cols, 2), minmax(0, 1fr))",
  gap: 10,
});

export const tile = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 8,
  padding: "14px 6px",
  border: 0,
  borderRadius: 16,
  background: "#FBF3E4",
  boxShadow: "inset 0 0 0 1.5px #EBD9BC",
  fontSize: 15,
  fontWeight: 800,
  color: `${C.ink} !important`,
  textAlign: "center",
  textDecoration: "none",
  cursor: "pointer",
  transition: "transform 120ms cubic-bezier(.2,.7,.2,1)",
  selectors: {
    "&:active": { transform: "scale(0.97)" },
    "&:disabled": { opacity: 0.5, cursor: "not-allowed" },
  },
});

export const tileIcon = style({
  width: 40,
  height: 40,
  borderRadius: 999,
  background: C.maroon,
  color: "#FFFFFF",
  display: "grid",
  placeItems: "center",
});

// ─── Status notes ────────────────────────────────────────────────────────────

const noteBase = style({
  display: "flex",
  gap: 12,
  alignItems: "flex-start",
  padding: 16,
  borderRadius: 16,
  fontSize: 14,
  lineHeight: 1.45,
});

export const note = styleVariants({
  info: [noteBase, { background: C.mist, boxShadow: `inset 0 0 0 1.5px ${C.line}`, color: "#3A2E25" }],
  error: [noteBase, { background: "#FBEDEC", boxShadow: "inset 0 0 0 1.5px #E9B4AE", color: "#7A1F18" }],
  success: [noteBase, { background: "#E6F0E7", boxShadow: "inset 0 0 0 1.5px #BFD8C3", color: "#24502C" }],
});

export const noteTitle = style({ display: "block", fontSize: 15, fontWeight: 800 });

// ─── Script greeting in heroes ───────────────────────────────────────────────

const write = keyframes({
  from: { clipPath: "inset(-30% 100% -30% -2%)" },
  to: { clipPath: "inset(-30% -2% -30% -2%)" },
});

export const greeting = style({
  margin: 0,
  fontFamily: '"Dancing Script", cursive !important',
  fontWeight: 700,
  fontSize: 72,
  lineHeight: 1.1,
  color: "#FFF6E4",
  textShadow: "0 3px 0 rgba(0, 0, 0, 0.18)",
  animation: `${write} 2.2s 300ms cubic-bezier(.45,.05,.35,1) both`,
  "@media": {
    [PHONE]: { fontSize: 40 },
    "(prefers-reduced-motion: reduce)": { animation: "none" },
  },
});

// ─── Two-column page under a hero ────────────────────────────────────────────

export const columns = style({
  display: "grid",
  gridTemplateColumns: "440px minmax(0, 1fr)",
  gap: 44,
  alignItems: "start",
  marginTop: 48,
  "@media": { [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 16, marginTop: 24 } },
});

export const stack = style({ display: "flex", flexDirection: "column", gap: 16 });
