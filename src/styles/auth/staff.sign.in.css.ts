import { style } from "@vanilla-extract/css";
import {
  colorBgContainer,
  colorBgLayout,
  colorBorderSecondary,
  colorTextHeading,
  colorTextSecondary,
} from "../common/vars.css";

export const page = style({
  minHeight: "100vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 24,
  background: colorBgLayout,
});

export const card = style({
  width: "100%",
  maxWidth: 400,
  background: colorBgContainer,
  border: `1px solid ${colorBorderSecondary}`,
  borderRadius: 12,
  overflow: "hidden",
});

export const body = style({ padding: "28px 28px 24px" });

export const brand = style({ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 });

export const seal = style({ width: 40, height: 40 });

export const title = style({ margin: 0, fontSize: 18, fontWeight: 600, color: colorTextHeading });

export const sub = style({ margin: 0, fontSize: 13, color: colorTextSecondary });

export const note = style({ margin: "0 0 16px", fontSize: 14, color: colorTextSecondary, lineHeight: 1.5 });

export const center = style({ display: "flex", justifyContent: "center", padding: "24px 0" });

export const qr = style({
  display: "flex",
  justifyContent: "center",
  padding: 12,
  marginBottom: 12,
  borderRadius: 8,
  // The QR needs a light quiet zone in dark mode too.
  background: "#FFFFFF",
  border: `1px solid ${colorBorderSecondary}`,
});

export const secret = style({ margin: "0 0 16px", fontSize: 12.5, color: colorTextSecondary, wordBreak: "break-all" });

export const code = style({ fontSize: 20, letterSpacing: "0.3em", fontVariantNumeric: "tabular-nums" });
