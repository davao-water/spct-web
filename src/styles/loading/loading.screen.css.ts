import { globalStyle, keyframes, style } from "@vanilla-extract/css";
import { monoFontStack } from "../common/global.css";

// The loading screen is a fixed brand moment — the SPCT seal filling with
// maroon on a pale canvas — so its colours are its own rather than theme tokens.
const maroon = {
  900: "#3D1421",
  700: "#4A1828",
  600: "#5B1E31",
  300: "#C9A0AD",
  200: "#E4C9D1",
  100: "#F3E4E9",
  50: "#F7EEF1",
};

const ripple = keyframes({
  "0%": { transform: "translate(-50%, -50%) scale(0.92)", opacity: 0 },
  "30%": { opacity: 1 },
  "100%": { transform: "translate(-50%, -50%) scale(1.06)", opacity: 0 },
});

const sway = keyframes({
  "0%, 100%": { transform: "translateX(0)" },
  "50%": { transform: "translateX(-25%)" },
});

/**
 * The water rising from the bottom of the emblem until it is full. It ends
 * resting on the bottom edge — taller than the emblem, so its wave is above
 * the top and no gap opens underneath.
 */
const fill = keyframes({
  from: { transform: "translateY(80%)" },
  to: { transform: "translateY(0)" },
});

const fadeUp = keyframes({
  from: { opacity: 0, transform: "translateY(8px)" },
  to: { opacity: 1, transform: "none" },
});

export const screen = style({
  position: "fixed",
  inset: 0,
  zIndex: 1000,
  overflow: "hidden",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  background: `radial-gradient(circle at 50% 45%, #FFFFFF 0%, ${maroon[50]} 55%, #F1E4E9 100%)`,
  color: "#1B2228",
  transition: "opacity .35s ease",
});

export const screenHidden = style({ opacity: 0, pointerEvents: "none" });

export const brand = style({
  position: "absolute",
  top: 36,
  left: 44,
  display: "flex",
  alignItems: "center",
  gap: 12,
  "@media": { "screen and (max-width: 600px)": { top: 18, left: 18 } },
});

export const brandLogo = style({ width: 42, height: 42, objectFit: "contain" });

export const brandName = style({ fontSize: 17, fontWeight: 700, lineHeight: 1.1 });

export const brandSub = style({ fontSize: 13, color: "#4A5560" });

// ─── Rings ───────────────────────────────────────────────────────────────────

export const rings = style({
  position: "absolute",
  top: "45%",
  left: "50%",
  width: 0,
  height: 0,
  pointerEvents: "none",
});

const ring = style({
  position: "absolute",
  top: 0,
  left: 0,
  borderRadius: "50%",
  border: `1px solid ${maroon[200]}`,
  transform: "translate(-50%, -50%)",
});

export const ringStatic = style([ring]);

export const ringOuter = style([ring, { borderWidth: 3, borderColor: maroon[100] }]);

/** A ring that spreads outward and fades, like a drop landing in water. */
export const ringRipple = style([
  ring,
  {
    borderColor: maroon[300],
    animation: `${ripple} 3.2s ease-out infinite`,
    "@media": { "(prefers-reduced-motion: reduce)": { animation: "none", opacity: 0 } },
  },
]);

// ─── The emblem ──────────────────────────────────────────────────────────────

export const center = style({
  position: "relative",
  zIndex: 1,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  marginTop: "-2vh",
});

export const emblem = style({
  position: "relative",
  boxSizing: "border-box",
  width: "min(28vmin, 260px)",
  height: "min(28vmin, 260px)",
  minWidth: 170,
  minHeight: 170,
  borderRadius: "50%",
  overflow: "hidden",
  background: "#FFFFFF",
  boxShadow: `0 0 0 10px rgba(255,255,255,.7), 0 18px 50px rgba(91, 30, 49, .18)`,
});

/** The water filling the emblem: a wide wave strip that sways and bobs. */
export const water = style({
  position: "absolute",
  left: 0,
  right: 0,
  bottom: 0,
  height: "115%",
  // Duration is set inline from the loading hook, which waits for the fill
  // before letting the page show.
  animation: `${fill} 1.8s cubic-bezier(.45,.05,.35,1) forwards`,
  "@media": {
    "(prefers-reduced-motion: reduce)": {
      animation: "none",
      transform: "none",
    },
  },
});

export const waterWave = style({
  position: "absolute",
  top: -14,
  left: 0,
  width: "200%",
  height: 30,
  color: maroon[300],
  animation: `${sway} 5s ease-in-out infinite`,
  "@media": { "(prefers-reduced-motion: reduce)": { animation: "none" } },
});

export const waterBody = style({
  position: "absolute",
  inset: "14px 0 0 0",
  background: `linear-gradient(180deg, ${maroon[300]} 0%, #B9899A 100%)`,
});

// The circles are nested with padding and borders, so each counts them in its
// size — otherwise every level spills right and down and the disc sits off
// centre.
export const disc = style({
  boxSizing: "border-box",
  position: "absolute",
  top: "50%",
  left: "50%",
  width: "72%",
  height: "72%",
  transform: "translate(-50%, -50%)",
  borderRadius: "50%",
  padding: 6,
  background: "#FFFFFF",
  boxShadow: `0 6px 18px rgba(61, 20, 33, .22)`,
});

export const discInner = style({
  boxSizing: "border-box",
  width: "100%",
  height: "100%",
  borderRadius: "50%",
  border: `5px solid ${maroon[600]}`,
  padding: 6,
  background: "#FFFFFF",
});

export const discCore = style({
  boxSizing: "border-box",
  width: "100%",
  height: "100%",
  display: "grid",
  placeItems: "center",
  borderRadius: "50%",
  background: "#FFFFFF",
});

export const discSeal = style({ width: "92%", height: "92%", objectFit: "contain" });

// ─── Words ───────────────────────────────────────────────────────────────────

export const tag = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  marginTop: 40,
  padding: "5px 14px",
  borderRadius: 999,
  background: maroon[100],
  color: maroon[700],
  fontFamily: monoFontStack,
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: "0.08em",
  animation: `${fadeUp} .6s ease both`,
});

globalStyle(`${tag} svg`, { width: 14, height: 14 });

export const title = style({
  margin: "16px 0 0",
  fontSize: "clamp(28px, 3.4vw, 46px)",
  fontWeight: 700,
  letterSpacing: "-0.01em",
  textAlign: "center",
  animation: `${fadeUp} .6s .08s ease both`,
});

export const subtitle = style({
  margin: "12px 0 0",
  fontSize: 16,
  color: "#4A5560",
  textAlign: "center",
  animation: `${fadeUp} .6s .16s ease both`,
});

// ─── Footer waves ────────────────────────────────────────────────────────────

export const waves = style({
  position: "absolute",
  left: 0,
  bottom: 0,
  width: "100%",
  height: 130,
  pointerEvents: "none",
});

export const footer = style({
  position: "absolute",
  bottom: 12,
  left: 0,
  right: 0,
  textAlign: "center",
  fontSize: 13,
  color: "#3E4A52",
});
