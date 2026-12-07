import { globalStyle, style, styleVariants } from "@vanilla-extract/css";
import {
  colorError,
  colorErrorBg,
  colorFillTertiary,
  colorPrimaryText,
  colorSuccess,
  colorSuccessBg,
  colorTextSecondary,
  colorWarning,
  colorWarningBg,
} from "./vars.css";

const pillBase = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  height: 22,
  padding: "0 10px",
  borderRadius: 999,
  fontSize: 12,
  fontWeight: 600,
  whiteSpace: "nowrap",
  lineHeight: 1,
});

/** A tinted pill with a faint ring in its own colour. */
const tinted = (color: string, background: string) =>
  style([
    pillBase,
    {
      color,
      background,
      boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 14%, transparent)`,
    },
  ]);

/**
 * Status is always shape + word + colour, never colour alone: the diamond and
 * the label carry it for anyone who can't tell the tints apart.
 */
export const pill = styleVariants({
  warning: [tinted(colorWarning, colorWarningBg)],
  success: [tinted(colorSuccess, colorSuccessBg)],
  error: [tinted(colorError, colorErrorBg)],
  neutral: [tinted(colorTextSecondary, colorFillTertiary)],
  brand: [tinted(colorPrimaryText, colorFillTertiary)],
  /** The finished state — checked in — is the one solid pill. */
  solidSuccess: [pillBase, { color: "#FFFFFF", background: colorSuccess }],
});

export const diamond = style({
  width: 6,
  height: 6,
  flex: "none",
  transform: "rotate(45deg)",
  background: "currentColor",
  opacity: 0.85,
});

globalStyle(`${pill.solidSuccess} ${diamond}`, { opacity: 1 });
