import { style } from "@vanilla-extract/css";
import {
  colorBgContainer,
  colorBorder,
  colorBorderSecondary,
  colorError,
  colorFillTertiary,
  colorSuccess,
  colorText,
  colorTextSecondary,
} from "../common/vars.css";

const narrow = "screen and (max-width: 700px)";

export const titleSub = style({
  margin: "2px 0 0",
  fontSize: 12.5,
  fontWeight: 400,
  color: colorTextSecondary,
});

export const headActions = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
});

export const position = style({
  marginRight: 4,
  fontSize: 12.5,
  color: colorTextSecondary,
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
});

export const body = style({
  display: "flex",
  flexDirection: "column",
  gap: 16,
  padding: "16px 24px",
  color: colorText,
});

export const who = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: 12,
});

export const compare = style({
  display: "grid",
  gridTemplateColumns: "264px minmax(0, 1fr)",
  gap: 20,
  alignItems: "start",
  "@media": { [narrow]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const figure = style({
  margin: 0,
  display: "flex",
  flexDirection: "column",
  gap: 8,
});

export const proofFrame = style({
  position: "relative",
  height: 360,
  borderRadius: 10,
  border: `1px solid ${colorBorderSecondary}`,
  background: colorFillTertiary,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  overflow: "hidden",
});

export const proofTools = style({
  position: "absolute",
  top: 8,
  right: 8,
  zIndex: 1,
  display: "inline-flex",
  gap: 4,
});

export const proofImage = style({
  maxWidth: "100%",
  maxHeight: "100%",
  transition: "transform 180ms cubic-bezier(.2,.7,.2,1)",
  "@media": { "(prefers-reduced-motion: reduce)": { transition: "none" } },
});

/** Stands in for the receipt image until uploads are wired up. */
export const receipt = style({
  width: 188,
  padding: 16,
  borderRadius: 12,
  background: colorBgContainer,
  boxShadow: "0 8px 24px rgba(15, 23, 42, 0.10)",
  display: "flex",
  flexDirection: "column",
  gap: 8,
  fontSize: 12,
  color: colorTextSecondary,
  transition: "transform 180ms cubic-bezier(.2,.7,.2,1)",
  "@media": { "(prefers-reduced-motion: reduce)": { transition: "none" } },
});

export const receiptBar = style({
  height: 6,
  borderRadius: 3,
  background: colorBorderSecondary,
});

export const receiptAmount = style({
  fontSize: 20,
  fontWeight: 700,
  color: colorText,
  fontVariantNumeric: "tabular-nums",
});

export const caption = style({
  fontSize: 12,
  color: colorTextSecondary,
});

export const checks = style({
  display: "flex",
  flexDirection: "column",
  gap: 12,
  minWidth: 0,
});

const checkGrid = {
  display: "grid",
  gridTemplateColumns: "96px minmax(0, 1fr) minmax(0, 1fr)",
  gap: 8,
} as const;

export const checkHead = style({
  ...checkGrid,
  paddingBottom: 4,
  borderBottom: `1px solid ${colorBorderSecondary}`,
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  color: colorTextSecondary,
});

export const checkRow = style({
  ...checkGrid,
  alignItems: "center",
  padding: "8px 0",
  borderBottom: `1px solid ${colorBorderSecondary}`,
  fontSize: 13,
  fontVariantNumeric: "tabular-nums",
});

export const checkField = style({ color: colorTextSecondary });

export const checkReceipt = style({ fontWeight: 600, overflowWrap: "anywhere" });

export const checkRecord = style({
  display: "flex",
  alignItems: "center",
  gap: 6,
  minWidth: 0,
});

export const checkOk = style({ color: colorSuccess, flex: "none" });
export const checkBad = style({ color: colorError, flex: "none" });

export const noteLabel = style({
  display: "flex",
  flexDirection: "column",
  gap: 6,
  fontSize: 13,
  fontWeight: 600,
});

export const footer = style({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 8,
});

export const shortcuts = style({
  flex: 1,
  fontSize: 12,
  color: colorTextSecondary,
  "@media": { [narrow]: { display: "none" } },
});

export const key = style({
  display: "inline-block",
  minWidth: 16,
  padding: "0 4px",
  borderRadius: 4,
  border: `1px solid ${colorBorder}`,
  fontSize: 11,
  fontWeight: 600,
  fontFamily: "inherit",
  textAlign: "center",
});

export const decisionButton = style({
  height: "40px !important",
  paddingInline: "20px !important",
});
