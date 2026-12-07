import { style } from "@vanilla-extract/css";
import { colorBgContainer, colorBorderSecondary } from "./vars.css";

/** The admin design's white card: hairline border, 12px corners, faint lift. */
export const card = style({
  boxSizing: "border-box",
  background: colorBgContainer,
  border: `1px solid ${colorBorderSecondary}`,
  borderRadius: 12,
  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
});
