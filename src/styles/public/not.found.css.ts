import { style } from "@vanilla-extract/css";
import { PUBLIC_COLORS as C, PUBLIC_FONTS as F } from "../../store/common/theme.store";
import { PHONE } from "./public.css";

/** The big handwritten 404 above the ribbon. */
export const code = style({
  margin: 0,
  fontFamily: '"Dancing Script", cursive !important',
  fontWeight: 700,
  fontSize: "clamp(96px, 16vw, 168px)",
  lineHeight: 0.9,
  color: "#FFF6E4",
  textShadow: "0 5px 0 rgba(0,0,0,.18)",
});

/** The address that wasn't found, shown so a mistyped link is easy to spot. */
export const path = style({
  display: "inline-block",
  maxWidth: "100%",
  padding: "2px 10px",
  borderRadius: 6,
  background: "rgba(255,255,255,.12)",
  color: C.goldLight,
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  fontSize: "0.9em",
  wordBreak: "break-all",
});

export const body = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 28,
  margin: "48px auto 72px",
  textAlign: "center",
  "@media": { [PHONE]: { margin: "32px auto 48px", gap: 22 } },
});

export const actions = style({
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "center",
  gap: 12,
});

export const homeLink = style({ height: 48, padding: "0 26px", fontSize: 15, fontWeight: 900 });

export const suggestTitle = style({
  margin: 0,
  fontFamily: `${F.display} !important`,
  fontSize: 13,
  fontWeight: 800,
  letterSpacing: "0.2em",
  color: C.muted,
});

export const suggestions = style({
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "center",
  gap: 10,
  margin: "-14px 0 0",
  padding: 0,
  listStyle: "none",
});

export const suggestion = style({
  display: "inline-block",
  padding: "8px 16px",
  borderRadius: 999,
  background: C.cream,
  border: `1px solid ${C.line}`,
  color: `${C.maroon} !important`,
  fontWeight: 700,
  fontSize: 14,
  textDecoration: "none !important",
  transition: "background 120ms ease, border-color 120ms ease",
  selectors: { "&:hover": { background: C.tint, borderColor: "#E4C3C9" } },
});
