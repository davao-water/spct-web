import { style } from "@vanilla-extract/css";
import {
  colorBgContainerAlt,
  colorBorder,
  colorBorderSecondary,
  colorPrimaryBg,
  colorPrimaryBorder,
  colorPrimaryText,
  colorText,
  colorTextSecondary,
} from "../common/vars.css";

/** The Raffle Control screens: the draw stage, the prize list and the rules. */

/** A prize in draw order; the one being drawn is highlighted. */
export const prizeItem = style({
  display: "flex",
  alignItems: "center",
  gap: 10,
  width: "100%",
  padding: "10px 20px",
  border: 0,
  borderTop: `1px solid ${colorBorderSecondary}`,
  background: "transparent",
  font: "inherit",
  fontSize: 13.5,
  textAlign: "left",
  color: colorText,
  cursor: "pointer",
  ":hover": { background: colorBgContainerAlt },
  ":disabled": { cursor: "default" },
});

export const prizeItemActive = style({
  background: colorPrimaryBg,
  boxShadow: `inset 3px 0 0 ${colorPrimaryText}`,
  fontWeight: 700,
  ":hover": { background: colorPrimaryBg },
});

export const prizeName = style({ flex: 1, minWidth: 0 });

export const prizeCount = style({ fontSize: 12.5, color: colorTextSecondary, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" });

/** The draw itself: the prize, the pool, then the winner on display. */
export const stage = style({ padding: 20, display: "flex", flexDirection: "column", gap: 16 });

export const stageHead = style({ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, flexWrap: "wrap" });

export const stagePrize = style({ margin: 0, fontSize: 22, fontWeight: 700, color: colorText, letterSpacing: "-0.01em" });

export const stageMeta = style({ margin: "4px 0 0", fontSize: 13, color: colorTextSecondary });

export const pool = style({ textAlign: "right" });

export const poolValue = style({
  display: "block",
  fontSize: 32,
  lineHeight: "36px",
  fontWeight: 700,
  fontVariantNumeric: "tabular-nums",
  color: colorText,
});

export const winner = style({
  padding: 16,
  borderRadius: 12,
  border: `1px solid ${colorPrimaryBorder}`,
  background: colorPrimaryBg,
  display: "flex",
  flexDirection: "column",
  gap: 12,
});

export const winnerLabel = style({ fontSize: 11.5, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: colorPrimaryText });

export const winnerName = style({ margin: 0, fontSize: 24, fontWeight: 700, color: colorText });

export const winnerFacts = style({
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: 12,
  margin: 0,
  fontSize: 13,
  "@media": { "screen and (max-width: 766px)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" } },
});

export const factLabel = style({ display: "block", fontSize: 12, color: colorTextSecondary });

export const factValue = style({ margin: 0, fontWeight: 600, color: colorText, fontVariantNumeric: "tabular-nums" });

export const actions = style({ display: "flex", flexWrap: "wrap", gap: 8 });

export const emptyStage = style({
  padding: 24,
  borderRadius: 12,
  border: `1.5px dashed ${colorBorder}`,
  textAlign: "center",
  fontSize: 13.5,
  color: colorTextSecondary,
});

export const sessionRow = style({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
  padding: "12px 20px",
  borderTop: `1px solid ${colorBorderSecondary}`,
  fontSize: 13,
  selectors: { "&:first-child": { borderTop: 0 } },
});
