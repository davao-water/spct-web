import { globalStyle, style } from "@vanilla-extract/css";

/**
 * The app's font stack (the admin design's Inter). Inter must actually be
 * loaded (index.html) for this to apply — declaring it alone only works on
 * machines that happen to have it installed. The fallbacks keep the UI on a
 * system sans-serif instead of dropping to the browser default, a serif.
 */
export const fontStack =
  'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

/**
 * Figures people read back — amounts, account and reference numbers — are set
 * in a monospace face so columns of digits line up and a 1 can't pass for a 7.
 * Applied through a class, which outranks the `*` rule below.
 */
export const monoFontStack =
  'ui-monospace, "Cascadia Mono", "SF Mono", Consolas, "Roboto Mono", Menlo, monospace';

/**
 * Counts, amounts and times in tables and stat cards: equal-width digits keep
 * columns aligned without switching to a monospace face.
 */
export const tabularNums = style({ fontVariantNumeric: "tabular-nums" });

globalStyle("body", {
  margin: 0,
  padding: 0,
  height: "100vh",
  boxSizing: "border-box",
  fontFamily: fontStack,
  overflow: "hidden",
});

globalStyle(":root", {
  fontSynthesis: "none",
  textRendering: "optimizeLegibility",
  WebkitFontSmoothing: "antialiased",
  MozOsxFontSmoothing: "grayscale",
});

globalStyle("*, *::before, *::after", {
  fontFamily: fontStack,
});

const antComponents = [
  ".ant-typography",
  ".ant-btn",
  ".ant-menu",
  ".ant-layout",
  ".ant-layout-header",
  ".ant-layout-content",
  ".ant-layout-sider",
  ".ant-input",
  ".ant-select",
  ".ant-table",
];

antComponents.forEach((selector) => {
  globalStyle(selector, {
    fontFamily: `${fontStack} !important`,
  });
});

globalStyle(".circle-image", {
  borderRadius: "100px !important",
});

globalStyle("#root", {
  height: "100%",
});

globalStyle("*", {
  scrollbarWidth: "thin",
  scrollbarColor: "unset",
});
