import { globalStyle, keyframes, style } from "@vanilla-extract/css";
import { PUBLIC_COLORS as C } from "../../store/common/theme.store";
import { PHONE } from "./public.css";

// Pieces the info pages share (Homecoming, Program, Batches, Sponsors, FAQs).
// Desktop sizes are the web design's 2560px canvas divided by 1.6; phone
// sizes are the 390px design's own.

export const CREAM = "#FBF3E4";
export const CREAM_LINE = "#EBD9BC";
export const SHADOW = "0 12px 30px rgba(58,30,36,.08)";

/** A titled card: white or cream, with an overline-and-ribbon heading. */
export const panel = style({
  position: "relative",
  overflow: "hidden",
  display: "flex",
  flexDirection: "column",
  gap: 15,
  padding: "30px 35px 30px",
  borderRadius: 20,
  background: "#FFFFFF",
  boxShadow: `${SHADOW}, inset 0 0 0 1px ${C.lineSoft}`,
  "@media": { [PHONE]: { gap: 14, padding: "20px 18px", borderRadius: 22 } },
});

export const panelCream = style({
  background: CREAM,
  boxShadow: `${SHADOW}, inset 0 0 0 1px ${CREAM_LINE}`,
});

/** On phones the design centres each card's heading. */
export const panelHead = style({});
globalStyle(`${panelHead} > div`, { "@media": { [PHONE]: { alignItems: "center !important", textAlign: "center" } } });

/** Desktop only: the card stays in view while its neighbour scrolls. */
export const sticky = style({
  "@media": { "screen and (min-width: 900px)": { position: "sticky", top: 88 } },
});

const REDUCE = "(prefers-reduced-motion: reduce)";

const pulseOrange = keyframes({
  "0%, 100%": { boxShadow: "0 0 0 0 rgba(184,84,31,.45)" },
  "50%": { boxShadow: "0 0 0 9px rgba(184,84,31,0)" },
});

/** The live dot: an orange ring that keeps breathing out. */
export const pulsing = style({
  animation: `${pulseOrange} 1.6s ease-in-out infinite`,
  "@media": { [REDUCE]: { animation: "none" } },
});

const openIn = keyframes({
  from: { opacity: 0, transform: "translateY(-4px)" },
  to: { opacity: 1, transform: "none" },
});

/** An answer or detail as it opens. */
export const opening = style({
  animation: `${openIn} 220ms cubic-bezier(.2,.7,.2,1) both`,
  "@media": { [REDUCE]: { animation: "none" } },
});

/** The round + that turns into × when its row is open. */
export const plus = style({
  flex: "none",
  width: 30,
  height: 30,
  borderRadius: 999,
  background: C.mist,
  color: C.maroon,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  transition: "transform 200ms ease, background 200ms ease",
  "@media": { [PHONE]: { width: 28, height: 28 }, [REDUCE]: { transition: "none" } },
});

export const plusOpen = style({ transform: "rotate(45deg)" });

/** The + itself. */
export const plusIcon = style({ width: 11, height: 11, display: "block" });

/** A diamond bullet before a line of text. */
export const diamond = style({
  flex: "none",
  width: 9,
  height: 9,
  transform: "rotate(45deg)",
  "@media": { [PHONE]: { width: 9, height: 9 } },
});

export const buttonStack = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "stretch",
  gap: 12,
  marginTop: 6,
});

/** A full-width pill in a card: REGISTER NOW and its outline partner. */
export const stackButton = style({
  height: 45,
  padding: "0 22px",
  fontSize: 14,
  fontWeight: 900,
  letterSpacing: "0.04em",
  "@media": { [PHONE]: { height: 52, fontSize: 15 } },
});

/** A card's "nothing here yet" or "couldn't load" line. */
export const emptyText = style({ margin: 0, padding: "12px 0", fontSize: 15, color: C.muted, textAlign: "center" });
