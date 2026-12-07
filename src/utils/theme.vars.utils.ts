import type { GlobalToken } from "antd";
import { assignInlineVars } from "@vanilla-extract/dynamic";
import {
  colorBgContainer,
  colorBgContainerAlt,
  colorBorder,
  colorBorderSecondary,
  colorError,
  colorErrorBg,
  colorErrorBorder,
  colorFillTertiary,
  colorPrimary,
  colorPrimaryBg,
  colorPrimaryBorder,
  colorPrimaryText,
  colorSuccess,
  colorSuccessBg,
  colorSuccessBorder,
  colorText,
  colorTextSecondary,
  colorTextTertiary,
  colorWarning,
  colorWarningBg,
  colorWarningBorder,
} from "../styles/common/vars.css";

/**
 * The brand colour for text and icons. In dark mode Ant Design keeps it as dark
 * as the fill colour, which disappears on a near-black surface, so it is
 * lifted toward white there.
 */
export const primaryTextColor = (token: GlobalToken) =>
  token.colorBgBase === "#fff"
    ? token.colorPrimary
    : `color-mix(in srgb, ${token.colorPrimary} 45%, #fff)`;

/**
 * Bridges the Ant Design theme tokens a screen's stylesheet uses into its CSS
 * vars, so the screen tracks light/dark mode and the user's primary colour.
 * Spread onto the page's root element — and again onto any modal content, since
 * modals render in a portal outside the page.
 */
export const themeTokenVars = (token: GlobalToken) =>
  assignInlineVars({
    [colorPrimary]: token.colorPrimary,
    [colorPrimaryBg]: token.colorPrimaryBg,
    [colorPrimaryBorder]: token.colorPrimaryBorder,
    [colorPrimaryText]: primaryTextColor(token),
    [colorBgContainer]: token.colorBgContainer,
    [colorBgContainerAlt]: token.colorFillQuaternary,
    [colorFillTertiary]: token.colorFillTertiary,
    [colorBorder]: token.colorBorder,
    [colorBorderSecondary]: token.colorBorderSecondary,
    [colorText]: token.colorText,
    [colorTextSecondary]: token.colorTextSecondary,
    [colorTextTertiary]: token.colorTextTertiary,
    [colorSuccess]: token.colorSuccess,
    [colorSuccessBg]: token.colorSuccessBg,
    [colorSuccessBorder]: token.colorSuccessBorder,
    [colorWarning]: token.colorWarning,
    [colorWarningBg]: token.colorWarningBg,
    [colorWarningBorder]: token.colorWarningBorder,
    [colorError]: token.colorError,
    [colorErrorBg]: token.colorErrorBg,
    [colorErrorBorder]: token.colorErrorBorder,
  });
