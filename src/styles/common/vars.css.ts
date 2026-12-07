import { createVars } from "../../utils/create.vars.utils";
import { createVar } from "@vanilla-extract/css";

export const colorPrimary = createVar();
export const colorSecondary = createVar();
export const colorBgContainer = createVar();
export const colorBgContainerAlt = createVar();
export const colorBgLayout = createVar();
export const fontFamilyBase = createVar();
export const fontFamilyLato = createVar();
export const fontFamilyNunito = createVar();

export const colorBorder = createVar();
export const colorBorderSecondary = createVar();
export const colorTextHeading = createVar();
export const colorTextSecondary = createVar();
export const colorText = createVar();
export const colorTextTertiary = createVar();
/** Hover fills, segmented tracks, progress-bar rails. */
export const colorFillTertiary = createVar();

// Tinted surfaces and status colours, for screens that colour-code state
// (the collection screen's change / short / partial figures).
export const colorPrimaryBg = createVar();
/** The brand colour for text and icons — lifted in dark mode to stay legible. */
export const colorPrimaryText = createVar();
export const colorPrimaryBorder = createVar();
export const colorSuccess = createVar();
export const colorSuccessBg = createVar();
export const colorSuccessBorder = createVar();
export const colorWarning = createVar();
export const colorWarningBg = createVar();
export const colorWarningBorder = createVar();
export const colorError = createVar();
export const colorErrorBg = createVar();
export const colorErrorBorder = createVar();

export const colors = createVars([
  "primary",
  "secondary",
  "bgContainer",
  "bgContainerAlt",
  "border",
  "borderSecondary",
  "textHeading",
  "textSecondary",
] as const);
export const fonts = createVars(["familyBase", "familyLato"] as const);

export const space = createVars([
  "padding",
  "margin",
  "width",
  "height",
] as const);

export const text = createVars([
  "align",
  "size",
  "weight",
  "lineHeight",
  "letterSpacing",
  "transform",
  "decoration",
] as const);