import { globalStyle, style } from "@vanilla-extract/css";
import {
  colorBgContainerAlt,
  colorBorderSecondary,
  colorPrimary,
  colorText,
  colorTextSecondary,
} from "../common/vars.css";

/** Version 2 event day: banner, station list, event desk, checklist, incidents and handover. */

const phone = "screen and (max-width: 766px)";

/** The operations banner: a fixed dark band (it reads the same in light and dark mode). */
export const banner = style({
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 16,
  padding: "18px 20px",
  marginBottom: 16,
  borderRadius: 12,
  borderLeft: `5px solid ${colorPrimary}`,
  background: "linear-gradient(115deg, #14243E, #2C405E)",
  color: "#F1F4FA",
  overflowWrap: "anywhere",
});

export const bannerKicker = style({ fontSize: 12, letterSpacing: "0.06em", color: "#D9E2F1", textTransform: "uppercase" });

export const bannerTitle = style({ margin: "4px 0", fontSize: "clamp(20px, 2vw, 26px)", fontWeight: 700, color: "#FFFFFF" });

export const bannerText = style({ display: "block", maxWidth: 660, fontSize: 13.5, color: "#E3E9F3" });

export const split = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)",
  gap: 16,
  alignItems: "start",
  "@media": { "screen and (max-width: 1100px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const stack = style({ display: "grid", gap: 16, alignContent: "start", minWidth: 0 });

export const lines = style({ listStyle: "none", margin: 0, padding: "0 20px" });

/** One row of a card list: text, then a pill and an action that wrap below on a phone. */
export const line = style({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: "6px 12px",
  padding: "12px 0",
  borderTop: `1px solid ${colorBorderSecondary}`,
  fontSize: 13.5,
  color: colorText,
  overflowWrap: "anywhere",
  selectors: { "&:first-child": { borderTop: 0 } },
});

export const lineMain = style({
  flex: "1 1 160px",
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  gap: 2,
  "@media": { [phone]: { flexBasis: "100%" } },
});

export const lineTitle = style({ fontWeight: 600, color: colorText });

export const lineText = style({ color: colorText });

export const lineSub = style({ fontSize: 12.5, color: colorTextSecondary });

export const lineEnd = style({ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 8 });

export const cardFoot = style({ padding: "4px 20px 16px" });

export const empty = style({ margin: 0, padding: "16px 20px", fontSize: 13.5, color: colorTextSecondary });

export const intro = style({ margin: 0, padding: "12px 20px 0", fontSize: 13, color: colorTextSecondary });

// ─── Incident dialog ─────────────────────────────────────────────────────────

export const hints = style({ margin: "0 0 12px", paddingLeft: 18, fontSize: 12.5, color: colorTextSecondary });

export const history = style({ listStyle: "none", margin: 0, padding: 0, maxHeight: 280, overflowY: "auto" });

export const historyRow = style({
  display: "flex",
  flexDirection: "column",
  gap: 2,
  padding: "10px 0",
  borderTop: `1px solid ${colorBorderSecondary}`,
  fontSize: 13,
  color: colorText,
  selectors: { "&:first-child": { borderTop: 0 } },
});

export const historyHead = style({ display: "flex", flexWrap: "wrap", gap: "2px 8px", fontWeight: 600 });

export const historyNote = style({ whiteSpace: "pre-wrap", overflowWrap: "anywhere" });

export const historyTitle = style({ margin: "16px 0 4px", fontSize: 13, fontWeight: 700, color: colorText });

// ─── Handover ────────────────────────────────────────────────────────────────

export const summary = style({
  margin: "0 20px 20px",
  padding: 16,
  borderRadius: 8,
  background: colorBgContainerAlt,
  fontFamily: "inherit",
  fontSize: 13,
  lineHeight: 1.8,
  whiteSpace: "pre-wrap",
  overflowWrap: "anywhere",
  color: colorText,
});

export const guide = style({ padding: "12px 0", borderTop: `1px solid ${colorBorderSecondary}`, selectors: { "&:first-child": { borderTop: 0 } } });

globalStyle(`${guide} summary`, { fontWeight: 700, cursor: "pointer", color: colorText });
globalStyle(`${guide} p`, { margin: "8px 0 0", fontSize: 13.5, color: colorTextSecondary });

export const headActions = style({ display: "flex", flexWrap: "wrap", gap: 8 });
