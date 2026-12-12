import { style, styleVariants } from "@vanilla-extract/css";
import { PUBLIC_COLORS as C, PUBLIC_FONTS as F } from "../../store/common/theme.store";
import { PHONE } from "./public.css";

// The Batches page. Desktop sizes are the web design's 2560px canvas divided
// by 1.6; phone sizes are the 390px design's own.

const NARROW_WIDE = "screen and (min-width: 900px) and (max-width: 1199px)";
const DISPLAY = `${F.display} !important`;
const MEDAL = { gold: C.gold, silver: "#9AA0AE", bronze: C.orange };

// ─── Layout ──────────────────────────────────────────────────────────────────

/** Podium beside search and invite; on phones search and invite come first. */
export const top = style({
  marginTop: 75,
  display: "grid",
  gridTemplateColumns: "minmax(0, 1.3fr) minmax(0, 1fr)",
  gridTemplateAreas: '"podium side"',
  gap: 30,
  alignItems: "stretch",
  "@media": {
    [NARROW_WIDE]: { gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 24 },
    [PHONE]: { marginTop: 24, gridTemplateColumns: "minmax(0, 1fr)", gridTemplateAreas: '"side" "podium"', gap: 20 },
  },
});

export const podiumArea = style({ gridArea: "podium", display: "flex", flexDirection: "column" });

/** Lets the invite card grow to the podium's height. */
export const fill = style({ flex: 1, display: "flex", flexDirection: "column" });

export const side = style({
  gridArea: "side",
  display: "flex",
  flexDirection: "column",
  gap: 20,
  "@media": { [PHONE]: { gap: 16 } },
});

export const leaderboard = style({ marginTop: 38, "@media": { [PHONE]: { marginTop: 20 } } });

// ─── Podium ──────────────────────────────────────────────────────────────────

/** The cream card; the podium stands on its bottom edge. */
export const podiumCard = style({
  flex: 1,
  paddingBottom: "0 !important",
  "@media": { [PHONE]: { paddingInline: "16px !important" } },
});

export const podium = style({
  flex: 1,
  width: "min(625px, 100%)",
  margin: "6px auto 0",
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: 15,
  alignItems: "end",
  "@media": { [PHONE]: { gap: 8, margin: "4px 0 0", width: "100%" } },
});

export const step = style({ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, "@media": { [PHONE]: { gap: 3 } } });

export const crown = style({ width: 25, height: 18, "@media": { [PHONE]: { width: 20, height: 14 } } });

export const stepLabel = style({
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: "0.16em",
  color: C.muted,
  "@media": { [PHONE]: { letterSpacing: "0.14em" } },
});

export const stepYear = style({
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 28,
  lineHeight: 1,
  color: C.ink,
  "@media": { [PHONE]: { fontSize: 22 } },
});

export const stepYearFirst = style({ fontSize: 35, color: C.maroon, "@media": { [PHONE]: { fontSize: 28 } } });

export const stepCount = style({ marginBottom: 9, fontSize: 12, color: C.muted, "@media": { [PHONE]: { marginBottom: 8 } } });

export const stepCountValue = style({ color: C.ink, fontWeight: 700 });

export const block = style({
  alignSelf: "stretch",
  display: "flex",
  justifyContent: "center",
  paddingTop: 14,
  boxSizing: "border-box",
  borderRadius: "12px 12px 4px 4px",
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 32,
  color: C.maroon,
  "@media": { [PHONE]: { paddingTop: 10, fontSize: 24, borderRadius: "12px 12px 4px 4px" } },
});

export const blockRank = styleVariants({
  1: { height: 162, background: C.maroon, color: C.goldLight, fontSize: 40, "@media": { [PHONE]: { height: 124, fontSize: 30 } } },
  2: { height: 119, background: C.tint, "@media": { [PHONE]: { height: 90 } } },
  3: { height: 87, background: "#FFFFFF", "@media": { [PHONE]: { height: 70 } } },
});

// ─── Search and invite ───────────────────────────────────────────────────────

/** A white card on the web; on phones the search sits on the page itself. */
export const searchCard = style({
  "@media": { [PHONE]: { padding: "0 !important", background: "transparent !important", boxShadow: "none !important" } },
});

export const searchLabel = style({
  fontSize: 11,
  fontWeight: 800,
  letterSpacing: "0.16em",
  color: C.maroon,
  textTransform: "uppercase",
});

export const search = style({ position: "relative", display: "block" });

export const searchIcon = style({
  position: "absolute",
  left: 19,
  top: "50%",
  transform: "translateY(-50%)",
  width: 18,
  height: 18,
  color: C.muted,
  pointerEvents: "none",
  "@media": { [PHONE]: { left: 16 } },
});

export const searchInput = style({
  width: "100%",
  height: 52,
  boxSizing: "border-box",
  border: 0,
  borderRadius: 999,
  padding: "0 19px 0 50px",
  background: "#FFFFFF",
  boxShadow: `inset 0 0 0 1.5px ${C.line}`,
  fontSize: 15,
  fontWeight: 600,
  color: C.ink,
  selectors: {
    "&:focus": { outline: "none", boxShadow: `0 0 0 4px rgba(107,30,42,.14), inset 0 0 0 2px ${C.maroon}` },
    "&::placeholder": { color: C.muted, fontWeight: 500 },
  },
  "@media": { [PHONE]: { padding: "0 16px 0 46px", fontSize: 16 } },
});

export const invite = style({
  position: "relative",
  overflow: "hidden",
  flex: 1,
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  gap: 14,
  padding: "31px 35px",
  borderRadius: 20,
  background: C.maroon,
  color: "#FFFFFF",
  boxShadow: "0 16px 40px rgba(58,30,36,.16)",
  "@media": { [PHONE]: { gap: 12, padding: "22px 20px", borderRadius: 22 } },
});

export const cornerLayer = style({ position: "absolute", inset: 0, pointerEvents: "none" });

export const inviteTitle = style({
  position: "relative",
  margin: 0,
  fontFamily: DISPLAY,
  fontWeight: 900,
  fontSize: 29,
  lineHeight: "32px",
  "@media": { [PHONE]: { fontSize: 22, lineHeight: "27px" } },
});

export const inviteText = style({ margin: "-6px 0 0", fontSize: 15, color: "rgba(255,255,255,.8)", "@media": { [PHONE]: { margin: "-8px 0 0", fontSize: 14 } } });

export const inviteButton = style({
  alignSelf: "flex-start",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  height: 45,
  padding: "0 22px",
  borderRadius: 999,
  fontSize: 13,
  fontWeight: 900,
  letterSpacing: "0.04em",
  cursor: "pointer",
  "@media": { [PHONE]: { alignSelf: "stretch", height: 50, fontSize: 14 } },
});

export const inviteIcon = style({ width: 16, height: 16, flex: "none" });

// ─── Leaderboard ─────────────────────────────────────────────────────────────

const ROW_COLUMNS = "56px 160px minmax(0, 1fr) 110px 130px";

export const tableHead = style({
  display: "grid",
  gridTemplateColumns: ROW_COLUMNS,
  columnGap: 19,
  paddingBottom: 10,
  borderBottom: `2px solid ${C.lineSoft}`,
  fontSize: 10,
  fontWeight: 800,
  letterSpacing: "0.14em",
  color: C.muted,
  "@media": { [PHONE]: { display: "none" } },
});

export const right = style({ textAlign: "right" });

export const rows = style({ margin: 0, padding: 0, listStyle: "none" });

/** One batch: rank, year, bar and counts; on phones the bar sits under the year. */
export const row = style({
  display: "grid",
  gridTemplateColumns: ROW_COLUMNS,
  gridTemplateAreas: '"rank batch bar registered confirmed"',
  columnGap: 19,
  alignItems: "center",
  padding: "14px 0",
  borderBottom: `1px solid ${C.lineSoft}`,
  "@media": {
    [PHONE]: {
      gridTemplateColumns: "40px minmax(0, 1fr) auto",
      gridTemplateAreas: '"rank batch registered" "rank bar confirmed"',
      columnGap: 12,
      rowGap: 4,
    },
  },
});

export const rank = style({
  gridArea: "rank",
  width: 38,
  height: 38,
  borderRadius: 999,
  background: C.mist,
  color: C.maroon,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontFamily: DISPLAY,
  fontWeight: 900,
  fontSize: 15,
  "@media": { [PHONE]: { width: 40, height: 40 } },
});

export const rankMedal = styleVariants({
  gold: { background: MEDAL.gold, color: "#FFFFFF" },
  silver: { background: MEDAL.silver, color: "#FFFFFF" },
  bronze: { background: MEDAL.bronze, color: "#FFFFFF" },
});

export const batch = style({
  gridArea: "batch",
  fontFamily: DISPLAY,
  fontWeight: 800,
  fontSize: 20,
  "@media": { [PHONE]: { fontSize: 17 } },
});

export const bar = style({
  gridArea: "bar",
  height: 9,
  borderRadius: 5,
  background: "#F1E9DE",
  overflow: "hidden",
  "@media": { [PHONE]: { height: 6 } },
});

export const barFill = style({ display: "block", height: "100%", borderRadius: 5, background: C.maroon });

export const barMedal = styleVariants({
  gold: { background: MEDAL.gold },
  silver: { background: MEDAL.silver },
  bronze: { background: MEDAL.bronze },
});

export const registered = style({
  gridArea: "registered",
  textAlign: "right",
  fontFamily: DISPLAY,
  fontWeight: 900,
  fontSize: 22,
  color: C.maroon,
  fontVariantNumeric: "tabular-nums",
  "@media": { [PHONE]: { fontSize: 20 } },
});

export const confirmed = style({
  gridArea: "confirmed",
  textAlign: "right",
  fontSize: 14,
  color: C.muted,
  "@media": { [PHONE]: { fontSize: 11 } },
});

export const more = style({
  alignSelf: "center",
  height: 45,
  borderRadius: "999px !important",
  padding: "0 28px",
  marginTop: 4,
  background: "transparent",
  cursor: "pointer",
  font: "inherit",
  fontSize: 14,
  fontWeight: 900,
  "@media": { [PHONE]: { alignSelf: "stretch", height: 52, fontSize: 15 } },
});

export const empty = style({
  padding: "24px 0 8px",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 10,
  textAlign: "center",
});

export const emptyIcon = style({
  width: 60,
  height: 60,
  borderRadius: 999,
  background: C.tint,
  color: C.maroon,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 26,
  "@media": { [PHONE]: { width: 56, height: 56 } },
});

export const emptyTitle = style({ fontFamily: DISPLAY, fontWeight: 800, fontSize: 20, "@media": { [PHONE]: { fontSize: 17 } } });

export const emptyText = style({ fontSize: 14, color: C.muted });

export const podiumEmpty = style({ margin: 0, padding: "12px 0 30px", fontSize: 14, color: C.muted, textAlign: "center" });

export const note = style({ margin: 0, fontSize: 12, lineHeight: "18px", color: C.muted });
