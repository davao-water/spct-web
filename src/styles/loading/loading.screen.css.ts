import { keyframes, style } from "@vanilla-extract/css";
import { PUBLIC_COLORS as C, PUBLIC_FONTS as F } from "../../store/common/theme.store";
import { PHONE } from "../public/public.css";

// The loading screen wears the public home page's hero — maroon, woven
// corners, bunting, a gold ring drawn round the seal — so its colours are the
// fixed public palette rather than the admin theme's tokens. The corners,
// bunting and zigzag reuse the hero's own classes from home.css.ts.

const REDUCE = "(prefers-reduced-motion: reduce)";
const EASE = "cubic-bezier(.2,.7,.2,1)";

const riseIn = keyframes({
  from: { opacity: 0, transform: "translateY(16px)" },
  to: { opacity: 1, transform: "none" },
});

/** The gold ring drawing itself round the seal. */
const draw = keyframes({ to: { strokeDashoffset: "0" } });

const glow = keyframes({
  "0%, 100%": { boxShadow: "0 0 0 0 rgba(232, 185, 49, .0), 0 18px 50px rgba(0, 0, 0, .35)" },
  "50%": { boxShadow: "0 0 0 14px rgba(232, 185, 49, .12), 0 18px 50px rgba(0, 0, 0, .35)" },
});

export const screen = style({
  position: "fixed",
  inset: 0,
  zIndex: 1000,
  overflow: "hidden",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0 24px",
  color: "#FFFFFF",
  fontFamily: F.body,
  background: `radial-gradient(ellipse at 50% 46%, #7A2433 0%, ${C.maroon} 38%, #4A1420 78%)`,
  transition: "opacity .35s ease",
  "@media": {
    [PHONE]: {
      background: `radial-gradient(ellipse at 50% 46%, #7A2433 0%, ${C.maroon} 42%, #4A1420 85%)`,
    },
  },
});

export const screenHidden = style({ opacity: 0, pointerEvents: "none" });

export const center = style({
  position: "relative",
  zIndex: 3,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 14,
  textAlign: "center",
  animation: `${riseIn} 320ms ${EASE} 60ms both`,
  "@media": { [REDUCE]: { animation: "none" } },
});

// ─── The seal ────────────────────────────────────────────────────────────────

export const emblem = style({
  position: "relative",
  width: "min(30vmin, 220px)",
  height: "min(30vmin, 220px)",
  minWidth: 150,
  minHeight: 150,
  marginBottom: 14,
});

export const ring = style({
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  transform: "rotate(-90deg)",
  overflow: "visible",
});

export const ringTrack = style({ stroke: "rgba(229, 194, 122, .25)" });

export const ringProgress = style({
  stroke: "#E8B931",
  strokeDasharray: "1",
  strokeDashoffset: "1",
  // Duration is set inline from the loading hook, which waits for the ring
  // to close before letting the page show.
  animation: `${draw} 1.8s cubic-bezier(.45,.05,.35,1) forwards`,
  "@media": { [REDUCE]: { animation: "none", strokeDashoffset: "0" } },
});

export const disc = style({
  boxSizing: "border-box",
  position: "absolute",
  inset: "11%",
  display: "grid",
  placeItems: "center",
  borderRadius: "50%",
  background: "#FFFFFF",
  border: `4px solid ${C.goldLight}`,
  animation: `${glow} 2.6s ease-in-out infinite`,
  "@media": { [REDUCE]: { animation: "none" } },
});

export const seal = style({ width: "84%", height: "84%", objectFit: "contain" });

// ─── Words ───────────────────────────────────────────────────────────────────

export const overline = style({
  fontFamily: F.display,
  fontSize: 14,
  fontWeight: 800,
  letterSpacing: "0.26em",
  color: C.goldLight,
  "@media": { [PHONE]: { fontSize: 11, letterSpacing: "0.2em" } },
});

export const script = style({
  margin: "-4px 0 0",
  fontFamily: '"Dancing Script", cursive',
  fontWeight: 700,
  fontSize: "clamp(44px, 7vw, 84px)",
  lineHeight: 1.05,
  color: "#FFF6E4",
  textShadow: "0 4px 0 rgba(0,0,0,.18)",
});

export const swash = style({ display: "block", width: 300, maxWidth: "70vw", height: 18, marginTop: -8 });

export const subtitle = style({
  margin: "6px 0 0",
  fontSize: 15,
  color: "rgba(255,255,255,.85)",
});
