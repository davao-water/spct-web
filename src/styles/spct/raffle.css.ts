import { globalStyle, keyframes, style } from "@vanilla-extract/css";
import {
  colorBgContainerAlt,
  colorBorderSecondary,
  colorPrimaryText,
  colorText,
  colorTextSecondary,
} from "../common/vars.css";

/**
 * Version 2 raffle desk. The poster and the presentation are the one place the raffle dresses up:
 * a fixed dark "stage" palette (the same in light and dark mode, since it is shown on a projector),
 * maroon and teal glows on navy, with a woven band top and bottom as in the reference.
 */

const phone = "screen and (max-width: 766px)";
const reduced = "(prefers-reduced-motion: reduce)";

const STAGE_TEXT = "#FFF6DF";
const STAGE_SOFT = "#F2EEE9";
const STAGE_GOLD = "#FFDA8B";

const bandSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="14"><rect width="24" height="14" fill="#14233F"/>' +
  '<path d="M0 7L6 1L12 7L6 13ZM12 7L18 1L24 7L18 13Z" fill="#6B2236" stroke="#C9962B" stroke-width="1"/>' +
  '<path d="M6 4.5L8.5 7L6 9.5L3.5 7ZM18 4.5L20.5 7L18 9.5L15.5 7Z" fill="#F2D28A"/></svg>';
const band = `url("data:image/svg+xml,${encodeURIComponent(bandSvg)}") repeat-x center / auto 14px`;

const stageBase = {
  position: "relative",
  overflow: "hidden",
  textAlign: "center",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 12,
  color: STAGE_SOFT,
  background:
    "radial-gradient(ellipse at 0 100%, #7A2840, transparent 51%), radial-gradient(ellipse at 100% 0, #175D5C, transparent 51%), linear-gradient(140deg, #112643, #181D39)",
} as const;

// ─── Draw tab ────────────────────────────────────────────────────────────────

export const layout = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1.35fr) minmax(0, 1fr)",
  gap: 16,
  marginBottom: 16,
  "@media": { "screen and (max-width: 900px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const poster = style([
  stageBase,
  {
    justifyContent: "center",
    borderRadius: 12,
    padding: "40px 24px",
    minHeight: 300,
    "@media": { [phone]: { padding: "32px 16px", minHeight: 0 } },
  },
]);

const edge = { content: "", position: "absolute", left: 0, right: 0, height: 14, background: band } as const;
globalStyle(`${poster}::before`, { ...edge, top: 0 });
globalStyle(`${poster}::after`, { ...edge, bottom: 0 });

export const overline = style({
  color: STAGE_GOLD,
  fontWeight: 700,
  letterSpacing: "0.14em",
  fontSize: 12,
  textTransform: "uppercase",
});

export const star = style({ color: STAGE_GOLD, fontSize: 42, lineHeight: 1 });

export const posterCategory = style({ fontSize: 13, color: STAGE_SOFT, letterSpacing: "0.04em" });

export const posterTitle = style({
  margin: 0,
  color: STAGE_TEXT,
  font: "700 clamp(28px, 3vw, 48px)/1.08 Georgia, 'Times New Roman', serif",
  letterSpacing: "-0.02em",
  overflowWrap: "anywhere",
});

export const posterSponsor = style({ margin: 0, color: STAGE_SOFT, fontSize: 14 });

/** Buttons on the dark poster and stage: outlined cream, gold when primary or hovered. */
export const stageButton = style({
  color: `${STAGE_TEXT} !important`,
  background: "rgba(255, 255, 255, 0.07) !important",
  borderColor: "rgba(255, 246, 219, 0.47) !important",
  selectors: {
    "&:hover:not(:disabled), &:focus-visible": { color: "#182945 !important", background: `${STAGE_GOLD} !important` },
    "&:focus-visible": { outline: `2px solid ${STAGE_GOLD}`, outlineOffset: 2 },
  },
});

export const stageButtonPrimary = style({
  color: "#182945 !important",
  background: `${STAGE_GOLD} !important`,
  borderColor: `${STAGE_GOLD} !important`,
  fontWeight: 600,
  selectors: { "&:focus-visible": { outline: `2px solid ${STAGE_TEXT}`, outlineOffset: 2 } },
});

export const setup = style({ padding: 20, display: "flex", flexDirection: "column", gap: 14 });

export const setupTitle = style({ margin: 0, fontSize: 15, fontWeight: 700, color: colorText });

export const field = style({ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, fontWeight: 600, color: colorText });

export const leftRow = style({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, fontSize: 14 });

export const setupNote = style({ margin: 0, fontSize: 13, color: colorTextSecondary });

export const setupProblem = style({ margin: 0, fontSize: 13, color: colorText, fontWeight: 600 });

/** Rows of a small list in a card: winners, a round's winners, links. */
export const rows = style({ listStyle: "none", margin: 0, padding: 0 });

export const row = style({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: "4px 12px",
  padding: "10px 0",
  borderTop: `1px solid ${colorBorderSecondary}`,
  fontSize: 13.5,
  color: colorText,
  selectors: { "&:first-child": { borderTop: 0 } },
});

export const rowMain = style({ flex: "1 1 200px", minWidth: 0, display: "flex", flexDirection: "column", gap: 2 });

export const rowName = style({ fontWeight: 600, color: colorText, overflowWrap: "anywhere" });

export const rowSub = style({ fontSize: 12.5, color: colorTextSecondary });

export const cardActions = style({ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 });

// ─── Dialogs ─────────────────────────────────────────────────────────────────

export const dialogTitle = style({ margin: "0 0 4px", fontSize: 18, fontWeight: 700, color: colorText, overflowWrap: "anywhere" });

export const dialogSub = style({ margin: "0 0 12px", fontSize: 13.5, color: colorTextSecondary });

export const facts = style({
  display: "grid",
  gridTemplateColumns: "max-content minmax(0, 1fr)",
  gap: "8px 16px",
  margin: "12px 0",
  fontSize: 13.5,
  color: colorText,
});

globalStyle(`${facts} dt`, { color: colorTextSecondary, margin: 0 });
globalStyle(`${facts} dd`, { margin: 0, overflowWrap: "anywhere" });

export const note = style({
  padding: "8px 12px",
  borderRadius: 8,
  background: colorBgContainerAlt,
  fontSize: 13,
  color: colorTextSecondary,
  margin: "0 0 12px",
});

export const linkish = style({ padding: 0, height: "auto", color: colorPrimaryText });

// ─── Eligibility ─────────────────────────────────────────────────────────────

export const rules = style({ padding: 20, display: "flex", flexDirection: "column", gap: 16, maxWidth: 760 });

export const filters = style({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 260px))",
  gap: 16,
  "@media": { [phone]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const count = style({
  display: "flex",
  alignItems: "baseline",
  gap: 8,
  padding: "12px 16px",
  borderRadius: 8,
  background: colorBgContainerAlt,
  fontSize: 13.5,
  color: colorTextSecondary,
});

export const countValue = style({ fontSize: 24, fontWeight: 700, color: colorText, fontVariantNumeric: "tabular-nums" });

// ─── Presentation ────────────────────────────────────────────────────────────

export const stage = style([
  stageBase,
  {
    position: "fixed",
    inset: 0,
    zIndex: 2000,
    justifyContent: "space-between",
    overflow: "auto",
    padding: "36px 24px",
    boxSizing: "border-box",
  },
]);
globalStyle(`${stage}::before`, { ...edge, top: 0 });
globalStyle(`${stage}::after`, { ...edge, bottom: 0 });

export const stageOverline = style([overline, { fontSize: "clamp(12px, 1.25vw, 24px)" }]);

export const stageCore = style({ width: "100%", margin: "auto", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 });

export const stageTitle = style({
  margin: "2vh auto",
  color: STAGE_TEXT,
  font: "700 clamp(30px, 5vw, 84px)/1.05 Georgia, 'Times New Roman', serif",
  letterSpacing: "-0.03em",
  overflowWrap: "anywhere",
  maxWidth: "94vw",
});

export const stageText = style({ margin: 0, color: STAGE_SOFT, fontSize: "clamp(16px, 1.8vw, 34px)" });

const pop = keyframes({
  "0%": { transform: "scale(0.6)", opacity: 0 },
  "100%": { transform: "scale(1)", opacity: 1 },
});

export const countdown = style({
  color: STAGE_GOLD,
  font: "italic 700 19vh/1 Georgia, 'Times New Roman', serif",
  margin: "3vh auto",
  animation: `${pop} 0.75s ease both`,
  "@media": { [reduced]: { animation: "none" } },
});

export const winGrid = style({
  display: "flex",
  justifyContent: "center",
  flexWrap: "wrap",
  gap: 14,
  margin: "4vh auto",
  maxWidth: "94vw",
  "@media": { [phone]: { gap: 6 } },
});

export const winCard = style({
  padding: "2vh 2vw",
  border: "1px solid rgba(255, 212, 137, 0.44)",
  background: "rgba(255, 255, 255, 0.07)",
  borderRadius: 16,
  animation: `${pop} 0.55s ease-out both`,
  maxWidth: "95%",
  "@media": { [reduced]: { animation: "none" }, [phone]: { padding: "8px 12px" } },
});

export const winName = style({
  display: "block",
  color: STAGE_TEXT,
  fontWeight: 700,
  fontSize: "clamp(22px, 2.8vw, 58px)",
  lineHeight: 1.15,
  overflowWrap: "anywhere",
});

globalStyle(`${winCard}:only-child ${winName}`, { fontSize: "clamp(34px, 6vw, 105px)" });

export const winBatch = style({ display: "block", color: STAGE_GOLD, fontSize: "clamp(16px, 1.7vw, 36px)" });

export const stageTools = style({ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 12, position: "relative", zIndex: 1 });

export const stageHint = style({ fontSize: 12, letterSpacing: "0.08em", color: STAGE_SOFT, minHeight: 16 });

export const stageConfirm = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 12,
  padding: "16px 20px",
  borderRadius: 12,
  border: "1px solid rgba(255, 212, 137, 0.44)",
  background: "rgba(0, 0, 0, 0.25)",
  color: STAGE_SOFT,
  maxWidth: 560,
});

export const stageError = style({ color: "#FFC2B0", fontWeight: 600, margin: 0 });

const fall = keyframes({
  "0%": { transform: "translateY(-10vh) rotate(0deg)", opacity: 1 },
  "100%": { transform: "translateY(110vh) rotate(540deg)", opacity: 0.2 },
});

export const confetti = style({
  position: "absolute",
  top: 0,
  width: 8,
  height: 14,
  borderRadius: 2,
  pointerEvents: "none",
  animation: `${fall} 2.6s ease-in both`,
  "@media": { [reduced]: { display: "none" } },
});
