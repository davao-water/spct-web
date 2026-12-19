import { style } from "@vanilla-extract/css";
import { PUBLIC_FONTS } from "../../store/common/theme.store";
import { WALL } from "../spct/display.css";

/**
 * The venue screen page around the slides: the pairing form, the connecting and offline
 * states and the screen's own tools (the stale warning is drawn inside the slides). Read from across a hall, so
 * sizes follow the viewport.
 */

export const page = style({
  position: "fixed",
  inset: 0,
  overflow: "hidden",
  background: WALL.night,
  color: "#fff",
  fontFamily: PUBLIC_FONTS.body,
});

/** Paired and untouched for a few seconds: no pointer over the slides. */
export const idle = style({ cursor: "none" });

export const center = style({
  position: "absolute",
  inset: 0,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "clamp(12px, 2vh, 24px)",
  padding: 24,
  textAlign: "center",
  background:
    "radial-gradient(ellipse at 100% 0, #17615e, transparent 52%), radial-gradient(ellipse at 0% 100%, #932c42, transparent 50%), linear-gradient(130deg, #102745, #131d35)",
});

export const seal = style({ width: "clamp(64px, 9vh, 110px)", height: "auto" });

export const kicker = style({
  margin: 0,
  color: WALL.gold,
  fontWeight: 700,
  fontSize: "clamp(14px, 1.6vw, 22px)",
  letterSpacing: ".15em",
  textTransform: "uppercase",
});

export const heading = style({
  margin: 0,
  font: `800 clamp(30px, 4.4vw, 68px)/1.08 ${PUBLIC_FONTS.display}`,
  color: WALL.cream,
});

export const lead = style({ margin: 0, maxWidth: 820, fontSize: "clamp(17px, 2vw, 30px)", lineHeight: 1.35, color: WALL.mist });

export const form = style({ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, width: "min(720px, 100%)" });

export const codeInput = style({
  width: "100%",
  padding: "0.25em 0.4em",
  border: "3px solid #ffffff55",
  borderRadius: 16,
  background: "#ffffff12",
  color: "#fff",
  font: `700 clamp(40px, 7vw, 104px)/1.1 ui-monospace, "Cascadia Mono", Consolas, monospace`,
  letterSpacing: ".12em",
  textAlign: "center",
  textTransform: "uppercase",
  outline: "none",
  selectors: {
    "&::placeholder": { color: "#ffffff40" },
    "&:focus-visible": { borderColor: WALL.gold, boxShadow: `0 0 0 4px ${WALL.gold}55` },
    '&[aria-invalid="true"]': { borderColor: WALL.warn },
  },
});

export const primary = style({
  minHeight: 56,
  minWidth: 260,
  padding: "12px 32px",
  border: 0,
  borderRadius: 999,
  background: WALL.gold,
  color: "#1b1406",
  font: `800 clamp(18px, 1.8vw, 26px)/1 ${PUBLIC_FONTS.display}`,
  cursor: "pointer",
  selectors: {
    "&:disabled": { opacity: 0.6, cursor: "progress" },
    "&:focus-visible": { outline: `3px solid #fff`, outlineOffset: 3 },
  },
});

/** An error or a notice on the dark wall: diamond + words, not colour alone. */
export const message = style({
  display: "flex",
  alignItems: "center",
  gap: 12,
  maxWidth: 820,
  margin: 0,
  padding: "12px 18px",
  borderRadius: 12,
  border: `2px solid ${WALL.warn}`,
  background: "#00000040",
  fontSize: "clamp(16px, 1.8vw, 26px)",
  lineHeight: 1.3,
  textAlign: "left",
});

export const diamond = style({
  flex: "none",
  width: "0.55em",
  height: "0.55em",
  background: WALL.warn,
  transform: "rotate(45deg)",
});

export const tools = style({
  position: "absolute",
  right: 12,
  bottom: 12,
  zIndex: 3,
  display: "flex",
  alignItems: "center",
  gap: 8,
  padding: 6,
  borderRadius: 12,
  background: "#11213a",
  transition: "opacity .2s",
  selectors: { "&:focus-within, &:hover": { opacity: 1 } },
  "@media": { "(prefers-reduced-motion: reduce)": { transition: "none" } },
});

export const toolsHidden = style({ opacity: 0 });

export const toolButton = style({
  minHeight: 44,
  padding: "10px 16px",
  border: 0,
  borderRadius: 8,
  background: "#fff",
  color: "#142843",
  font: `600 15px/1 ${PUBLIC_FONTS.body}`,
  cursor: "pointer",
  selectors: { "&:focus-visible": { outline: `3px solid ${WALL.gold}`, outlineOffset: 2 } },
});

export const toolNote = style({ padding: "0 8px", fontSize: 14, color: WALL.mist });
