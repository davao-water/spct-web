import { style } from "@vanilla-extract/css";
import { PUBLIC_COLORS as C } from "../../store/common/theme.store";
import { CREAM_LINE } from "./info.css";
import { PHONE } from "./public.css";

// The Contact page: who to reach beside the committee. Sizes follow the other info pages.

export const layout = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
  alignItems: "start",
  gap: 30,
  marginTop: 50,
  "@media": { [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 20, marginTop: 28 } },
});

export const single = style({ gridTemplateColumns: "minmax(0, 1fr)", maxWidth: 760, marginInline: "auto" });

export const list = style({ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 14 });

export const card = style({
  display: "flex",
  flexDirection: "column",
  gap: 8,
  padding: "15px 18px",
  borderRadius: 15,
  background: "#FFFFFF",
  boxShadow: `inset 0 0 0 1.5px ${CREAM_LINE}`,
  "@media": { [PHONE]: { padding: 14 } },
});

export const name = style({ fontSize: 16, fontWeight: 800, color: C.ink });

export const detail = style({ margin: 0, fontSize: 14, lineHeight: "21px", color: C.muted });

export const links = style({ display: "flex", flexWrap: "wrap", gap: "6px 16px" });

export const link = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  fontSize: 14,
  fontWeight: 700,
  color: `${C.maroon} !important`,
  overflowWrap: "anywhere",
});

export const linkIcon = style({ width: 16, height: 16, flex: "none" });

export const group = style({ display: "flex", flexDirection: "column", gap: 6 });

export const groupName = style({
  margin: 0,
  fontSize: 12,
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: C.maroon,
});

export const member = style({ fontSize: 15, fontWeight: 700, color: C.ink });

export const memberNote = style({ fontSize: 13, color: C.muted });
