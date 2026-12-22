import { style } from "@vanilla-extract/css";
import {
  colorBorderSecondary,
  colorPrimaryText,
  colorText,
  colorTextSecondary,
} from "./vars.css";

export const head = style({
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: 16,
});

export const title = style({
  margin: 0,
  fontSize: 24,
  lineHeight: "30px",
  fontWeight: 700,
  letterSpacing: "-0.01em",
  color: colorText,
});

export const subtitle = style({
  margin: "4px 0 0",
  fontSize: 13.5,
  color: colorTextSecondary,
});

export const actions = style({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 8,
});

/** The section's pages. Drawn even when empty: the rule closes the header. */
export const tabs = style({
  display: "flex",
  gap: 26,
  margin: "14px 0 22px",
  borderBottom: `1px solid ${colorBorderSecondary}`,
  overflowX: "auto",
  scrollbarWidth: "none",
});

export const tab = style({
  display: "inline-flex",
  alignItems: "center",
  flex: "none",
  height: 42,
  fontSize: 14,
  fontWeight: 500,
  color: `${colorTextSecondary} !important`,
  textDecoration: "none",
  ":hover": { color: `${colorText} !important` },
  // Inside the tab: the strip scrolls sideways, which would clip a ring drawn outside.
  ":focus-visible": { outline: `2px solid ${colorPrimaryText}`, outlineOffset: -2, borderRadius: 4 },
});

export const tabActive = style({
  fontWeight: 700,
  color: `${colorPrimaryText} !important`,
  boxShadow: `inset 0 -2px 0 ${colorPrimaryText}`,
  ":hover": { color: `${colorPrimaryText} !important` },
});
