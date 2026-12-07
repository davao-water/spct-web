import { style } from "@vanilla-extract/css";
import { colorBgContainer } from "../common/vars.css";

export const errorWrapper = style({
  paddingInline: "5em",
  height: "100%",
  position: "relative",
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  alignItems: "center",
  backgroundColor: colorBgContainer,
});

export const errorLottie = style({
  width: "100%",
  height: "55%",
});

export const errorTitle = style({
  margin: "0 !important",
});