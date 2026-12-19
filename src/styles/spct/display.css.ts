import { globalStyle, keyframes, style } from "@vanilla-extract/css";
import { PUBLIC_FONTS } from "../../store/common/theme.store";

/**
 * The audience slides (v29's wall): a fixed 1280×720 canvas scaled to fit its box, on
 * the wall's own navy, teal and wine palette with the woven band top and bottom. The
 * same slides fill the venue screen and the operator's preview, so they use fixed
 * colours rather than the staff theme.
 */

export const WALL = {
  night: "#07111f",
  navy: "#101e34",
  gold: "#ffdb95",
  goldSoft: "#ffdda1",
  cream: "#fff5da",
  mist: "#e4eaf4",
  warn: "#ffcf5c",
} as const;

const LOOM =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="52" height="12"><defs><pattern id="loom" width="52" height="52" patternUnits="userSpaceOnUse" patternTransform="scale(.45)">' +
      '<rect width="52" height="52" fill="#0f203a"/><path d="M0 26L26 0 52 26 26 52Z" fill="#832717" stroke="#cb8835" stroke-width="2"/>' +
      '<path d="M5 26L26 5 47 26 26 47Z" fill="#123c30" stroke="#151e29" stroke-width="3"/><path d="M11 26L26 11 41 26 26 41Z" fill="#b47620" stroke="#f2d28a" stroke-width="2"/>' +
      '<path d="M17 26L26 17 35 26 26 35Z" fill="#63191b" stroke="#fff2d5" stroke-width="3"/><path d="M23 26L26 23 29 26 26 29Z" fill="#ffe6a5"/>' +
      '<path d="M0 0L52 52M52 0L0 52" stroke="#edaf3b" stroke-dasharray="2 2" stroke-width="2"/></pattern></defs><rect width="52" height="12" fill="url(#loom)"/></svg>',
  );

const MOTION = "(prefers-reduced-motion: no-preference)";
const enter = keyframes({ from: { opacity: 0, transform: "translateY(16px)" } });
const grow = keyframes({ from: { transform: "scaleX(.1)" } });

/** The box the canvas fits into: 16:9 in a page, or the whole viewport on the venue screen. */
export const box = style({
  position: "relative",
  overflow: "hidden",
  width: "100%",
  aspectRatio: "16 / 9",
  background: WALL.navy,
  borderRadius: 12,
  isolation: "isolate",
});

export const boxFill = style({
  position: "absolute",
  inset: 0,
  aspectRatio: "auto",
  width: "100%",
  height: "100%",
  borderRadius: 0,
  background: WALL.night,
});

export const canvas = style({
  position: "absolute",
  left: "50%",
  top: "50%",
  width: 1280,
  height: 720,
  transformOrigin: "0 0",
  boxSizing: "border-box",
  padding: "40px 62px",
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
  overflow: "hidden",
  font: `22px/1.18 ${PUBLIC_FONTS.body}`,
  color: "#fff",
  background:
    "radial-gradient(ellipse at 100% 0, #17615e, transparent 52%), radial-gradient(ellipse at 0% 100%, #932c42, transparent 50%), linear-gradient(130deg, #102745, #131d35)",
  selectors: {
    "&::before, &::after": {
      content: '""',
      position: "absolute",
      left: 0,
      right: 0,
      height: 18,
      background: `url("${LOOM}") center / auto 18px`,
    },
    "&::before": { top: 0 },
    "&::after": { bottom: 0 },
  },
});

globalStyle(`${canvas} *`, { boxSizing: "border-box" });

export const top = style({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 18 });

export const brand = style({
  display: "flex",
  alignItems: "center",
  gap: 18,
  font: `800 28px/1.15 ${PUBLIC_FONTS.display}`,
});

export const seal = style({ width: 70, height: 70, objectFit: "contain", flex: "none" });

export const tag = style({
  display: "block",
  marginBottom: 6,
  color: WALL.gold,
  font: `700 17px/1.2 ${PUBLIC_FONTS.body}`,
  letterSpacing: ".15em",
  textTransform: "uppercase",
});

/** Diamond + words on a dark plate, so it reads without relying on colour. */
export const warning = style({
  display: "flex",
  alignItems: "center",
  gap: 12,
  maxWidth: 440,
  margin: 0,
  padding: "8px 16px",
  borderRadius: 12,
  border: `2px solid ${WALL.warn}`,
  background: "#07111fe6",
  fontSize: 17,
  lineHeight: 1.25,
  color: WALL.mist,
});

export const warningDiamond = style({ flex: "none", width: 12, height: 12, background: WALL.warn, transform: "rotate(45deg)" });

export const warningTitle = style({ display: "block", fontSize: 21, color: "#fff" });

export const clock = style({ textAlign: "right", fontSize: 25, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" });

/** The slide's own content; scaled down by the component when a long text would overflow. */
export const body = style({
  textAlign: "center",
  overflowWrap: "anywhere",
  transformOrigin: "50% 50%",
  "@media": { [MOTION]: { animation: `${enter} .55s ease-out both` } },
});

export const title = style({
  margin: "10px 0 22px",
  font: `800 70px/1.05 ${PUBLIC_FONTS.display}`,
  letterSpacing: "-.02em",
  color: WALL.cream,
});

export const titleLong = style({ fontSize: 46 });

export const big = style({ font: `800 156px/.95 ${PUBLIC_FONTS.display}`, letterSpacing: "-.04em", fontVariantNumeric: "tabular-nums" });

export const stats = style({ display: "flex", gap: 18, marginTop: 32 });

export const statBox = style({
  flex: 1,
  padding: "16px 10px",
  borderRadius: 18,
  border: "1px solid #ffffff25",
  background: "#ffffff10",
  fontSize: 24,
  color: WALL.goldSoft,
});

export const statValue = style({ display: "block", fontSize: 46, fontWeight: 800, color: "#fff", fontVariantNumeric: "tabular-nums" });

export const muted = style({ fontSize: 21, color: WALL.mist });

export const row = style({
  display: "flex",
  alignItems: "center",
  gap: 18,
  width: "91%",
  margin: "15px auto",
  fontSize: 30,
  fontWeight: 700,
  textAlign: "left",
});

export const rowLabel = style({ minWidth: 190 });

export const track = style({ flex: 1, height: 19, borderRadius: 10, overflow: "hidden", background: "#ffffff20" });

export const fill = style({
  display: "block",
  height: "100%",
  borderRadius: 10,
  background: "linear-gradient(90deg, #e4954b, #ffe19c)",
  transformOrigin: "left",
  "@media": { [MOTION]: { animation: `${grow} .7s ease-out both` } },
});

export const rowCount = style({ minWidth: 68, textAlign: "right", fontVariantNumeric: "tabular-nums" });

export const next = style({ maxWidth: 1040, margin: "18px auto 0", fontSize: 34, lineHeight: 1.3 });

export const nextLabel = style({ color: WALL.gold, fontWeight: 700, marginRight: 16 });

export const awards = style({ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 14 });

export const award = style({
  maxWidth: "47%",
  padding: "12px 24px",
  borderRadius: 14,
  background: "#ffffff14",
  fontSize: 32,
  fontWeight: 700,
  selectors: { "&:only-child": { maxWidth: "92%", fontSize: 62 } },
});

export const awardSub = style({ display: "block", fontSize: 22, color: WALL.gold });

export const bottom = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 18,
  paddingTop: 19,
  borderTop: "1px solid #ffffff40",
  fontSize: 21,
});

export const host = style({ flex: "none", color: WALL.gold, fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase" });

export const notice = style({ overflowWrap: "anywhere", textAlign: "right" });
