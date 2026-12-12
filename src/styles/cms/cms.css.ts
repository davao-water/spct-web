import { globalStyle, style } from "@vanilla-extract/css";
import {
  colorBgContainerAlt,
  colorBorder,
  colorBorderSecondary,
  colorFillTertiary,
  colorPrimaryBg,
  colorPrimaryBorder,
  colorPrimaryText,
  colorText,
  colorTextSecondary,
} from "../common/vars.css";

/** The CMS screens: cards of tables and forms on the admin canvas. */

export const stack = style({ display: "flex", flexDirection: "column", gap: 16 });

/** Main column and a narrower side column; one column on smaller screens. */
export const split = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 360px",
  gap: 16,
  alignItems: "start",
  "@media": { "screen and (max-width: 1100px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const cardBody = style({ padding: 20 });

export const cardHead = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  padding: "14px 20px",
  borderBottom: `1px solid ${colorBorderSecondary}`,
});

export const cardTitle = style({ margin: 0, fontSize: 15, fontWeight: 700, color: colorText });

export const cardNote = style({ fontSize: 12.5, color: colorTextSecondary });

export const tableCard = style({ overflow: "hidden" });

export const toolbar = style({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 8,
  padding: "12px 16px",
  borderBottom: `1px solid ${colorBorderSecondary}`,
});

export const spacer = style({ flex: 1 });

export const muted = style({ color: colorTextSecondary });

export const strong = style({ fontWeight: 600, color: colorText });

export const sub = style({ display: "block", fontSize: 12.5, color: colorTextSecondary, marginTop: 2 });

export const clamp = style({
  display: "-webkit-box",
  WebkitLineClamp: 2,
  WebkitBoxOrient: "vertical",
  overflow: "hidden",
});

export const rowActions = style({ display: "inline-flex", gap: 4, justifyContent: "flex-end", width: "100%" });

/** The tinted band above a table that explains a setting. */
export const banner = style({
  display: "flex",
  alignItems: "center",
  gap: 16,
  padding: "14px 18px",
  borderRadius: 12,
  background: colorPrimaryBg,
  border: `1px solid ${colorPrimaryBorder}`,
});

export const bannerText = style({ flex: 1, fontSize: 13, color: colorTextSecondary });

export const bannerTitle = style({ display: "block", fontSize: 14, fontWeight: 700, color: colorText });

/** Topic and album chips, with counts. */
export const chips = style({ display: "flex", flexWrap: "wrap", gap: 8, padding: 16 });

export const chip = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  height: 32,
  padding: "0 12px",
  borderRadius: 999,
  border: `1px solid ${colorBorder}`,
  background: "transparent",
  color: colorText,
  font: "inherit",
  fontSize: 13,
  fontWeight: 500,
  cursor: "pointer",
  ":hover": { borderColor: colorPrimaryText },
});

export const chipActive = style({
  borderColor: colorPrimaryText,
  background: colorPrimaryBg,
  color: colorPrimaryText,
  fontWeight: 700,
});

export const chipCount = style({
  minWidth: 20,
  padding: "1px 6px",
  borderRadius: 999,
  background: colorFillTertiary,
  fontSize: 11.5,
  fontWeight: 700,
  textAlign: "center",
});

export const chipDashed = style({ borderStyle: "dashed", color: colorTextSecondary });

/** A logo or cover thumbnail, or its initials until one is uploaded. */
export const thumb = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 56,
  height: 40,
  flex: "none",
  borderRadius: 8,
  border: `1px solid ${colorBorderSecondary}`,
  background: colorBgContainerAlt,
  overflow: "hidden",
  fontSize: 12,
  fontWeight: 700,
  color: colorTextSecondary,
});

globalStyle(`${thumb} img`, { width: "100%", height: "100%", objectFit: "contain" });

export const links = style({ display: "inline-flex", gap: 10, fontSize: 13 });

/** One FAQ in the selected topic. */
export const faq = style({
  display: "flex",
  gap: 16,
  padding: "16px 20px",
  borderTop: `1px solid ${colorBorderSecondary}`,
});

export const faqText = style({ flex: 1, minWidth: 0 });

export const faqQuestion = style({ margin: 0, fontSize: 14, fontWeight: 700, color: colorText });

export const faqAnswer = style({ margin: "4px 0 0", fontSize: 13.5, color: colorTextSecondary, whiteSpace: "pre-line" });

/** Form rows the design lays out label-above-input. */
export const field = style({ display: "flex", flexDirection: "column", gap: 6, marginBottom: 16 });

export const label = style({ fontSize: 13, fontWeight: 600, color: colorText });

export const hint = style({ fontSize: 12, color: colorTextSecondary });

export const highlightRow = style({ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 });

export const toggleRow = style({
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "12px 20px",
  borderTop: `1px solid ${colorBorderSecondary}`,
  selectors: { "&:first-child": { borderTop: 0 } },
});

export const toggleText = style({ flex: 1, minWidth: 0 });

/** The image drop zone: a dashed box, or the picture with its actions. */
export const drop = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  minHeight: 140,
  padding: 16,
  borderRadius: 12,
  border: `1.5px dashed ${colorBorder}`,
  background: colorBgContainerAlt,
  color: colorTextSecondary,
  fontSize: 13,
  textAlign: "center",
});

export const preview = style({
  position: "relative",
  borderRadius: 12,
  overflow: "hidden",
  border: `1px solid ${colorBorderSecondary}`,
  background: colorBgContainerAlt,
});

globalStyle(`${preview} img`, { display: "block", width: "100%", maxHeight: 220, objectFit: "cover" });

export const previewActions = style({ display: "flex", gap: 8, padding: 8, justifyContent: "flex-end" });

export const photoGrid = style({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
  gap: 12,
  padding: 16,
});

export const photo = style({
  margin: 0,
  borderRadius: 10,
  overflow: "hidden",
  border: `1px solid ${colorBorderSecondary}`,
  background: colorBgContainerAlt,
});

globalStyle(`${photo} img`, { display: "block", width: "100%", aspectRatio: "4 / 3", objectFit: "cover" });

export const photoCaption = style({
  display: "flex",
  alignItems: "center",
  gap: 4,
  padding: "6px 6px 6px 10px",
  fontSize: 12.5,
  color: colorText,
});

export const empty = style({ padding: "32px 20px", textAlign: "center", color: colorTextSecondary, fontSize: 13.5 });

/** The editor's back link above the title. */
export const back = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  marginBottom: 6,
  fontSize: 13,
  color: `${colorTextSecondary} !important`,
  ":hover": { color: `${colorPrimaryText} !important` },
});

/** The Markdown toolbar over the body. */
export const mdToolbar = style({
  display: "flex",
  gap: 2,
  padding: 4,
  border: `1px solid ${colorBorder}`,
  borderBottom: 0,
  borderRadius: "8px 8px 0 0",
  background: colorBgContainerAlt,
});

export const mdBody = style({ borderTopLeftRadius: "0 !important", borderTopRightRadius: "0 !important" });

export const stateOption = style({
  display: "flex",
  // The radio group zeroes its font size to close gaps between buttons.
  fontSize: 14,
  alignItems: "center",
  gap: 12,
  padding: "12px 20px",
  borderTop: `1px solid ${colorBorderSecondary}`,
  cursor: "pointer",
});

/** "browse" inside a drop zone: a link in the brand colour. */
export const browse = style({
  padding: 0,
  border: 0,
  background: "none",
  color: colorPrimaryText,
  font: "inherit",
  fontWeight: 600,
  cursor: "pointer",
  textDecoration: "underline",
  textUnderlineOffset: 2,
});
