import { globalStyle, style } from "@vanilla-extract/css";
import {
  colorBgContainerAlt,
  colorBorderSecondary,
  colorPrimaryBg,
  colorPrimaryText,
  colorText,
  colorTextSecondary,
} from "../common/vars.css";

/**
 * The System Settings screens. Cards, tables and toolbars reuse the CMS
 * classes (cms.css.ts); these are the parts only settings has.
 */

/** A card's fields two to a row, as the design lays them out; one on narrow screens. */
export const fieldGrid = style({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "14px 16px",
  alignItems: "start",
  padding: 20,
  "@media": { "screen and (max-width: 720px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});

// The grid's gap spaces the fields; Ant Design's own margin would double it.
globalStyle(`${fieldGrid} .ant-form-item`, { marginBottom: 0 });

export const span2 = style({ gridColumn: "1 / -1" });

export const logoRow = style({ display: "flex", alignItems: "center", gap: 12 });

/** The seal, or "Seal" until one is uploaded. */
export const logo = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 56,
  height: 56,
  flex: "none",
  borderRadius: 12,
  border: `1px solid ${colorBorderSecondary}`,
  background: colorBgContainerAlt,
  overflow: "hidden",
  fontSize: 12,
  fontWeight: 700,
  color: colorTextSecondary,
});

globalStyle(`${logo} img`, { width: "100%", height: "100%", objectFit: "contain" });

/** A team member's initials beside their name. */
export const avatar = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 32,
  height: 32,
  flex: "none",
  borderRadius: 999,
  background: colorPrimaryBg,
  color: colorPrimaryText,
  fontSize: 12,
  fontWeight: 700,
});

export const person = style({ display: "inline-flex", alignItems: "center", gap: 10, minWidth: 0 });

export const dash = style({ color: colorTextSecondary });

/** One module's row in the role form: its name, then None / View / Edit. */
export const matrixRow = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  padding: "8px 0",
  borderTop: `1px solid ${colorBorderSecondary}`,
  fontSize: 13.5,
  color: colorText,
});

/** "Showing 1–20 of 240" and the page buttons under the audit table. */
export const pager = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  padding: "12px 16px",
  borderTop: `1px solid ${colorBorderSecondary}`,
  fontSize: 13,
  color: colorTextSecondary,
});

export const pagerButtons = style({ display: "inline-flex", gap: 8 });
