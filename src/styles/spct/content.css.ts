import { globalStyle, style } from "@vanilla-extract/css";
import { PUBLIC_COLORS as P, PUBLIC_FONTS as PF } from "../../store/common/theme.store";
import {
  colorBgContainer,
  colorBgContainerAlt,
  colorBorder,
  colorBorderSecondary,
  colorPrimaryBg,
  colorPrimaryBorder,
  colorPrimaryText,
  colorText,
  colorTextSecondary,
} from "../common/vars.css";

/**
 * Website content. The admin parts use the theme's variables; the previews use the public site's
 * fixed "Maroon Fiesta" palette, since they show exactly what visitors will see.
 */

const phone = "screen and (max-width: 766px)";

// ─── List ────────────────────────────────────────────────────────────────────

export const metrics = style({
  display: "grid",
  gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
  gap: 16,
  marginBottom: 16,
  "@media": {
    "screen and (max-width: 1280px)": { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" },
    [phone]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
  },
});

export const metricActive = style({ borderColor: `${colorPrimaryText} !important`, background: `${colorPrimaryBg} !important` });

export const sections = style({ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 });

export const filterNote = style({
  display: "flex",
  alignItems: "center",
  gap: 8,
  padding: "10px 16px",
  borderBottom: `1px solid ${colorBorderSecondary}`,
  background: colorPrimaryBg,
  fontSize: 13,
  color: colorText,
});

export const stateCell = style({ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4 });

export const stateLine = style({ fontSize: 12, color: colorTextSecondary, lineHeight: 1.35 });

export const footNote = style({ margin: "12px 2px 0", fontSize: 12.5, color: colorTextSecondary });

// ─── Editor ──────────────────────────────────────────────────────────────────

export const editorGrid = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
  gap: 16,
  alignItems: "start",
  "@media": { "screen and (max-width: 900px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const bodyFoot = style({ display: "flex", justifyContent: "space-between", gap: 12, marginTop: 6, fontSize: 12, color: colorTextSecondary });

export const counterOver = style({ color: colorText, fontWeight: 700 });

export const livePreview = style({
  border: `1px solid ${colorBorderSecondary}`,
  borderRadius: 8,
  background: P.cream,
  color: P.ink,
  fontFamily: PF.body,
  padding: 16,
  minHeight: 180,
  maxHeight: 440,
  overflow: "auto",
});

export const livePreviewLabel = style({ display: "block", marginBottom: 6, fontSize: 13, fontWeight: 600, color: colorText });

export const emptyPreview = style({ margin: 0, color: P.muted, fontSize: 13 });

export const parts = style({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
  gap: "6px 12px",
});

export const restoreBanner = style({
  padding: "10px 14px",
  marginBottom: 16,
  borderRadius: 8,
  border: `1px solid ${colorPrimaryBorder}`,
  background: colorPrimaryBg,
  fontSize: 13,
  color: colorText,
});

export const choice = style({ display: "flex", flexDirection: "column", gap: 12 });

export const fieldHint = style({ display: "block", marginTop: 4, fontSize: 12, color: colorTextSecondary });

// ─── History ─────────────────────────────────────────────────────────────────

export const revisions = style({ listStyle: "none", margin: 0, padding: 0 });

export const revision = style({
  display: "flex",
  flexDirection: "column",
  gap: 6,
  padding: "14px 0",
  borderTop: `1px solid ${colorBorderSecondary}`,
  selectors: { "&:first-child": { borderTop: 0, paddingTop: 0 } },
});

export const revisionHead = style({ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" });

export const revisionTitle = style({ fontWeight: 600, color: colorText, overflowWrap: "anywhere" });

export const revisionMeta = style({ fontSize: 12.5, color: colorTextSecondary });

export const revisionActions = style({ display: "flex", gap: 8, flexWrap: "wrap" });

// ─── Preview ─────────────────────────────────────────────────────────────────

export const previewBar = style({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 12, flexWrap: "wrap" });

export const stage = style({
  display: "flex",
  justifyContent: "center",
  padding: 16,
  borderRadius: 12,
  background: colorBgContainerAlt,
  border: `1px solid ${colorBorderSecondary}`,
  maxHeight: "65vh",
  overflow: "auto",
});

export const site = style({
  width: "100%",
  boxSizing: "border-box",
  background: P.cream,
  color: P.ink,
  fontFamily: PF.body,
  borderRadius: 8,
  boxShadow: "0 1px 3px rgba(31, 28, 26, 0.12)",
  padding: "28px 32px",
  transition: "width 160ms ease",
});

/** A phone's width, so wrapping and stacking show as visitors on phones will see them. */
export const siteMobile = style({ width: 390, maxWidth: "100%", padding: "20px 16px" });

export const siteOverline = style({ margin: 0, color: P.gold, fontSize: 12, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" });

export const siteHeading = style({ margin: "4px 0 16px", fontFamily: PF.display, fontSize: 26, fontWeight: 800, color: P.maroon });

export const siteEntries = style({ display: "flex", flexDirection: "column", gap: 12 });

export const siteEntry = style({
  position: "relative",
  padding: "14px 16px",
  borderRadius: 10,
  border: `1px solid ${P.line}`,
  background: P.mist,
});

/** The entry being previewed: ringed in gold, with a tag, so it stands out among the published ones. */
export const siteEntryFocus = style({ borderColor: P.gold, boxShadow: `0 0 0 2px ${P.goldLight}` });

export const focusTag = style({
  display: "inline-block",
  marginBottom: 6,
  padding: "2px 8px",
  borderRadius: 999,
  background: P.tint,
  color: P.maroon,
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.04em",
  textTransform: "uppercase",
});

export const siteMeta = style({ margin: "0 0 4px", fontSize: 12.5, color: P.muted, fontWeight: 600 });

export const siteTitle = style({ margin: "0 0 6px", fontFamily: PF.display, fontSize: 18, fontWeight: 800, color: P.ink, overflowWrap: "anywhere" });

export const siteLink = style({ color: P.maroon, fontWeight: 600, overflowWrap: "anywhere" });

export const siteEmpty = style({ margin: 0, color: P.muted });

globalStyle(`${siteEntry} p:last-child`, { marginBottom: 0 });

export const hero = style({
  padding: "32px 24px",
  borderRadius: 12,
  background: P.maroon,
  color: P.cream,
  textAlign: "center",
  "@media": { [phone]: { padding: "24px 16px" } },
});

export const heroTag = style({ margin: 0, color: P.goldLight, fontSize: 13, fontWeight: 700, letterSpacing: "0.08em" });

export const heroLine = style({ margin: "8px 0 0", fontFamily: PF.display, fontSize: "clamp(22px, 3vw, 34px)", fontWeight: 800, lineHeight: 1.1 });

export const heroTitle = style({ margin: "12px 0 0", fontSize: 15, opacity: 0.9 });

export const heroCta = style({
  display: "inline-block",
  marginTop: 16,
  padding: "10px 22px",
  borderRadius: 999,
  background: P.goldLight,
  color: P.ink,
  fontWeight: 800,
});

export const heroParts = style({ margin: "16px 0 0", fontSize: 13, color: P.muted });

/** Link-preview card, as chat apps and social sites draw one. */
export const social = style({
  width: 500,
  maxWidth: "100%",
  overflow: "hidden",
  borderRadius: 12,
  border: `1px solid ${colorBorder}`,
  background: colorBgContainer,
});

export const socialImage = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  aspectRatio: "1.91 / 1",
  background: P.maroon,
  color: P.goldLight,
  fontFamily: PF.display,
  fontSize: 22,
  fontWeight: 800,
  padding: 24,
  textAlign: "center",
});

export const socialText = style({ display: "flex", flexDirection: "column", gap: 4, padding: "12px 14px" });

export const socialHost = style({ fontSize: 12, color: colorTextSecondary, textTransform: "uppercase", letterSpacing: "0.04em" });

export const socialTitle = style({ fontSize: 15, fontWeight: 700, color: colorText, overflowWrap: "anywhere" });

export const socialBody = style({ fontSize: 13, color: colorTextSecondary, overflowWrap: "anywhere" });

/** A search engine's result for the site, in the admin theme rather than any one engine's colours. */
export const search = style({ width: 600, maxWidth: "100%", padding: 16, background: colorBgContainer, borderRadius: 12 });

export const searchHost = style({ fontSize: 12.5, color: colorTextSecondary });

export const searchTitle = style({ margin: "2px 0 4px", fontSize: 18, color: colorPrimaryText, overflowWrap: "anywhere" });

export const searchBody = style({ fontSize: 13.5, color: colorText, overflowWrap: "anywhere" });
