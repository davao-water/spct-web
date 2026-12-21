import { style } from "@vanilla-extract/css";
import {
  colorBgContainer,
  colorBgContainerAlt,
  colorBorderSecondary,
  colorPrimary,
  colorPrimaryText,
  colorText,
  colorTextSecondary,
} from "../common/vars.css";

/** Version 2 communications: compose, review, messages, delivery log and templates. */

const phone = "screen and (max-width: 766px)";

// ─── Compose ─────────────────────────────────────────────────────────────────

export const compose = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1.3fr) minmax(0, 1fr)",
  gap: 16,
  alignItems: "start",
  "@media": { "screen and (max-width: 1100px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const pair = style({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "0 16px",
  "@media": { [phone]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const tokens = style({ display: "flex", flexWrap: "wrap", gap: 6, margin: "-8px 0 16px" });

export const token = style({
  padding: "2px 10px",
  font: "inherit",
  fontSize: 12.5,
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  color: colorPrimaryText,
  background: colorBgContainer,
  border: `1px solid ${colorBorderSecondary}`,
  borderRadius: 999,
  cursor: "pointer",
  selectors: {
    "&:hover": { borderColor: colorPrimary },
    "&:focus-visible": { outline: `2px solid ${colorPrimary}`, outlineOffset: 2 },
  },
});

export const tokenStatic = style([token, { cursor: "default", selectors: { "&:hover": { borderColor: colorBorderSecondary } } }]);

export const kindNote = style({ margin: "-12px 0 16px", fontSize: 12.5, color: colorTextSecondary });

export const actions = style({ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "flex-end" });

export const steps = style({ margin: 0, padding: "0 20px 20px 38px", fontSize: 13.5, color: colorText, lineHeight: 1.7 });

// ─── The personalized copy ───────────────────────────────────────────────────

export const mail = style({
  border: `1px solid ${colorBorderSecondary}`,
  borderRadius: 8,
  overflow: "hidden",
  background: colorBgContainer,
});

export const mailHead = style({
  display: "flex",
  flexDirection: "column",
  gap: 2,
  padding: "10px 14px",
  background: colorBgContainerAlt,
  borderBottom: `1px solid ${colorBorderSecondary}`,
  fontSize: 12.5,
  color: colorTextSecondary,
  overflowWrap: "anywhere",
});

export const mailSubject = style({ margin: "0 0 8px", fontSize: 15, fontWeight: 700, color: colorText, overflowWrap: "anywhere" });

export const mailBody = style({ padding: 14, fontSize: 13.5, color: colorText, whiteSpace: "pre-wrap", overflowWrap: "anywhere", lineHeight: 1.6 });

export const mailPass = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  marginTop: 12,
  padding: "6px 10px",
  borderRadius: 8,
  border: `1px dashed ${colorBorderSecondary}`,
  fontSize: 12.5,
  color: colorTextSecondary,
});

// ─── Review ──────────────────────────────────────────────────────────────────

export const figures = style({
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: 12,
  marginBottom: 16,
  "@media": { [phone]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const figure = style({
  display: "flex",
  flexDirection: "column",
  gap: 2,
  padding: "10px 14px",
  border: `1px solid ${colorBorderSecondary}`,
  borderRadius: 8,
  fontSize: 12.5,
  color: colorTextSecondary,
});

export const figureValue = style({ fontSize: 22, fontWeight: 700, color: colorText, fontVariantNumeric: "tabular-nums" });

export const sectionTitle = style({ margin: "16px 0 8px", fontSize: 13, fontWeight: 700, color: colorText });

export const reasons = style({ listStyle: "none", margin: 0, padding: 0 });

export const reasonRow = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "baseline",
  gap: "2px 8px",
  padding: "6px 0",
  borderTop: `1px solid ${colorBorderSecondary}`,
  fontSize: 13,
  color: colorText,
  selectors: { "&:first-child": { borderTop: 0 } },
});

export const reasonCount = style({ marginLeft: "auto", fontWeight: 700, fontVariantNumeric: "tabular-nums" });

export const reasonHint = style({ flexBasis: "100%", fontSize: 12, color: colorTextSecondary });

export const people = style({
  listStyle: "none",
  margin: "8px 0 0",
  padding: 0,
  maxHeight: 260,
  overflowY: "auto",
  border: `1px solid ${colorBorderSecondary}`,
  borderRadius: 8,
});

export const person = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "4px 12px",
  padding: "8px 12px",
  borderTop: `1px solid ${colorBorderSecondary}`,
  fontSize: 13,
  color: colorText,
  overflowWrap: "anywhere",
  selectors: { "&:first-child": { borderTop: 0 } },
});

export const personMain = style({ flex: "1 1 200px", minWidth: 0, display: "flex", flexDirection: "column", gap: 2 });

export const personSub = style({ fontSize: 12, color: colorTextSecondary });

export const listNote = style({ margin: "6px 0 0", fontSize: 12.5, color: colorTextSecondary });

// ─── Message detail ──────────────────────────────────────────────────────────

export const facts = style({
  display: "grid",
  gridTemplateColumns: "max-content minmax(0, 1fr)",
  gap: "6px 16px",
  margin: "0 0 16px",
  fontSize: 13,
  color: colorText,
});

export const factLabel = style({ color: colorTextSecondary });

export const factValue = style({ margin: 0, overflowWrap: "anywhere" });

// ─── Templates ───────────────────────────────────────────────────────────────

export const tiles = style({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
  gap: 16,
});

export const tile = style({ display: "flex", flexDirection: "column", gap: 8, padding: 20, minWidth: 0 });

export const tileKicker = style({ fontSize: 12, letterSpacing: "0.04em", textTransform: "uppercase", color: colorTextSecondary });

export const tileTitle = style({ margin: 0, fontSize: 15, fontWeight: 700, color: colorText });

export const tileSubject = style({ margin: 0, fontSize: 13.5, fontWeight: 600, color: colorText, overflowWrap: "anywhere" });

export const tileBody = style({
  margin: 0,
  flex: 1,
  fontSize: 13,
  color: colorTextSecondary,
  whiteSpace: "pre-line",
  overflowWrap: "anywhere",
  display: "-webkit-box",
  WebkitLineClamp: 4,
  WebkitBoxOrient: "vertical",
  overflow: "hidden",
});

export const tileActions = style({ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 4 });
