import { style, styleVariants } from "@vanilla-extract/css";
import {
  colorBgContainerAlt,
  colorBorderSecondary,
  colorError,
  colorErrorBg,
  colorErrorBorder,
  colorFillTertiary,
  colorPrimary,
  colorSuccess,
  colorSuccessBg,
  colorSuccessBorder,
  colorText,
  colorTextSecondary,
  colorWarning,
  colorWarningBg,
  colorWarningBorder,
} from "../common/vars.css";

/** Version 2 staff screens: dashboard, registrations, batches and the check-in station. */

const narrow = "screen and (max-width: 1100px)";

// ─── Dashboard ───────────────────────────────────────────────────────────────

export const tiles = style({
  display: "grid",
  gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
  gap: 16,
  marginBottom: 16,
  "@media": {
    "screen and (max-width: 1280px)": { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" },
    "screen and (max-width: 766px)": { gridTemplateColumns: "minmax(0, 1fr)" },
  },
});

/** One bar per source: label, a thin single-hue bar, the count beside it. */
export const sourceList = style({ listStyle: "none", margin: 0, padding: "8px 20px 16px" });

export const sourceRow = style({
  display: "grid",
  gridTemplateColumns: "120px minmax(0, 1fr) 64px",
  alignItems: "center",
  gap: 12,
  padding: "10px 0",
  fontSize: 13.5,
  color: colorText,
});

export const sourceTrack = style({ display: "block", height: 8, borderRadius: 4, background: colorFillTertiary, overflow: "hidden" });

export const sourceFill = style({ display: "block", height: "100%", borderRadius: 4, background: colorPrimary });

export const sourceCount = style({ textAlign: "right", fontWeight: 600, fontVariantNumeric: "tabular-nums" });

// ─── Registrations ───────────────────────────────────────────────────────────

export const drawerWho = style({ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 });

export const drawerName = style({ margin: 0, fontSize: 18, fontWeight: 700, color: colorText });

export const drawerSection = style({ margin: "20px 0 8px", fontSize: 13, fontWeight: 700, color: colorText });

export const drawerActions = style({ display: "flex", flexWrap: "wrap", gap: 8 });

export const history = style({ listStyle: "none", margin: 0, padding: 0 });

export const historyRow = style({
  display: "flex",
  flexDirection: "column",
  gap: 2,
  padding: "10px 0",
  borderTop: `1px solid ${colorBorderSecondary}`,
  fontSize: 13.5,
  color: colorText,
  selectors: { "&:first-child": { borderTop: 0 } },
});

export const voided = style({ color: colorTextSecondary, textDecoration: "line-through" });

export const meta = style({ fontSize: 12.5, color: colorTextSecondary });

export const classmateRow = style({ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 32px", gap: 8, alignItems: "start" });

export const formRow = style({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "0 12px",
  "@media": { "screen and (max-width: 640px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});

// ─── Duplicates ──────────────────────────────────────────────────────────────

export const pair = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr) auto",
  gap: 16,
  alignItems: "stretch",
  padding: 16,
  borderTop: `1px solid ${colorBorderSecondary}`,
  selectors: { "&:first-of-type": { borderTop: 0 } },
  "@media": { [narrow]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const side = style({
  display: "flex",
  flexDirection: "column",
  gap: 4,
  padding: 14,
  borderRadius: 8,
  background: colorBgContainerAlt,
  fontSize: 13,
  color: colorTextSecondary,
});

export const sideName = style({ fontSize: 15, fontWeight: 700, color: colorText });

export const pairActions = style({ display: "flex", flexDirection: "column", justifyContent: "center", gap: 8, minWidth: 160 });

// ─── Check-in station ────────────────────────────────────────────────────────

export const station = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
  gap: 16,
  alignItems: "start",
  "@media": { [narrow]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});

export const scanBody = style({ padding: 20, display: "flex", flexDirection: "column", gap: 12 });

export const scanInput = style({ fontSize: 20, height: 56 });

const resultBase = style({
  display: "flex",
  flexDirection: "column",
  gap: 6,
  padding: "18px 20px",
  borderRadius: 12,
  borderWidth: 1,
  borderStyle: "solid",
});

/** The last scan's outcome, big enough to read from arm's length. */
export const result = styleVariants({
  admitted: [resultBase, { background: colorSuccessBg, borderColor: colorSuccessBorder }],
  already: [resultBase, { background: colorWarningBg, borderColor: colorWarningBorder }],
  refused: [resultBase, { background: colorErrorBg, borderColor: colorErrorBorder }],
});

export const resultHead = styleVariants({
  admitted: { display: "flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 700, color: colorSuccess },
  already: { display: "flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 700, color: colorWarning },
  refused: { display: "flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 700, color: colorError },
});

export const resultName = style({ margin: 0, fontSize: 26, lineHeight: "32px", fontWeight: 700, color: colorText });

export const resultMeta = style({ fontSize: 14, color: colorText });

export const matchRow = style({
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "10px 14px",
  borderTop: `1px solid ${colorBorderSecondary}`,
  selectors: { "&:first-child": { borderTop: 0 } },
});

export const matchList = style({
  listStyle: "none",
  margin: 0,
  padding: 0,
  border: `1px solid ${colorBorderSecondary}`,
  borderRadius: 8,
  overflow: "hidden",
});

// ─── Batches ─────────────────────────────────────────────────────────────────

export const totalsRow = style({ fontWeight: 700 });
