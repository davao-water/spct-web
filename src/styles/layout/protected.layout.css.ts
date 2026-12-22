import { globalStyle, style } from "@vanilla-extract/css";
import {
  colorBgContainer,
  colorBgContainerAlt,
  colorBgLayout,
  colorBorder,
  colorBorderSecondary,
  colorError,
  colorFillTertiary,
  colorPrimary,
  colorPrimaryText,
  colorSuccess,
  colorText,
  colorTextSecondary,
  colorTextTertiary,
  colorWarning,
} from "../common/vars.css";

// Every colour here is a theme var, assigned inline by the layout (and again by
// anything portalled out of it, such as the phone drawer), so the shell follows
// light and dark mode.

const phone = "screen and (max-width: 766px)";
const tablet = "screen and (max-width: 990px)";

export const protectedLayout = style({
  height: "100vh",
});

/** While the staff session is checked, or when the check couldn't reach the server. */
export const centered = style({
  minHeight: "100vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 24,
  background: colorBgLayout,
});

globalStyle(`.ant-layout`, {
  // colorBgLayout is assigned inline on the outer Layout in ProtectedLayout, so
  // it resolves here and on every nested .ant-layout by inheritance. The header
  // and rail paint over it with their own surface colour.
  backgroundColor: colorBgLayout,
});

// ─── Top bar ─────────────────────────────────────────────────────────────────

export const header = style({
  flex: "none",
  background: colorBgContainer,
  color: colorText,
});

export const headerBar = style({
  height: 56,
  display: "flex",
  alignItems: "center",
  gap: 16,
  padding: "0 24px 0 16px",
  "@media": { [phone]: { gap: 8, padding: "0 12px" } },
});

export const brand = style({
  width: 200,
  flex: "none",
  display: "flex",
  alignItems: "center",
  gap: 10,
  padding: 0,
  border: 0,
  background: "transparent",
  color: "inherit",
  textAlign: "left",
  cursor: "pointer",
  "@media": { [tablet]: { width: "auto" } },
});

export const brandSeal = style({
  width: 28,
  height: 28,
  flex: "none",
  objectFit: "contain",
});

export const brandText = style({
  display: "flex",
  flexDirection: "column",
  lineHeight: 1.15,
  whiteSpace: "nowrap",
});

export const brandName = style({ fontSize: 13.5, fontWeight: 700 });

export const brandSub = style({ fontSize: 12, color: colorTextSecondary });

export const eventButton = style({
  height: "36px !important",
  gap: "10px !important",
  maxWidth: 300,
});

globalStyle(`${eventButton} > span:not(.ant-btn-icon)`, {
  overflow: "hidden",
  textOverflow: "ellipsis",
});

/** Live green, upcoming amber, closed grey — always next to the event's name. */
export const eventDot = style({
  width: 8,
  height: 8,
  flex: "none",
  borderRadius: 999,
});

export const eventDotLive = style({ background: colorSuccess });
export const eventDotUpcoming = style({ background: colorWarning });
export const eventDotClosed = style({ background: colorTextTertiary });

export const search = style({
  flex: 1,
  maxWidth: 520,
  height: 36,
  background: `${colorBgContainerAlt} !important`,
  borderColor: `${colorBorderSecondary} !important`,
});

globalStyle(`${search}.ant-input-affix-wrapper-focused`, {
  background: `${colorBgContainer} !important`,
  borderColor: `${colorPrimary} !important`,
});

export const kbd = style({
  height: 22,
  padding: "0 6px",
  borderRadius: 6,
  border: `1px solid ${colorBorder}`,
  background: colorBgContainer,
  fontSize: 11,
  fontWeight: 600,
  fontFamily: "inherit",
  color: colorTextSecondary,
  display: "inline-flex",
  alignItems: "center",
});

export const spacer = style({ flex: 1 });

export const iconButton = style({
  position: "relative",
  width: "36px !important",
  height: "36px !important",
  color: `${colorText} !important`,
});

globalStyle(`${iconButton} svg`, { width: 18, height: 18 });

/** The unread mark on the bell. */
export const unreadDot = style({
  position: "absolute",
  top: 6,
  right: 7,
  width: 7,
  height: 7,
  borderRadius: 999,
  background: colorError,
  boxShadow: `0 0 0 2px ${colorBgContainer}`,
});

export const headerDivider = style({
  width: 1,
  height: 24,
  flex: "none",
  background: colorBorderSecondary,
  "@media": { [phone]: { display: "none" } },
});

export const user = style({
  display: "flex",
  alignItems: "center",
  gap: 10,
  padding: "4px 6px",
  border: 0,
  borderRadius: 8,
  background: "transparent",
  color: "inherit",
  textAlign: "left",
  cursor: "pointer",
  fontSize: 13,
  ":hover": { background: colorFillTertiary },
});

export const userAvatar = style({
  background: `${colorPrimary} !important`,
  color: "#FFFFFF !important",
  fontSize: "12px !important",
  fontWeight: 700,
  flex: "none",
});

export const userText = style({
  display: "flex",
  flexDirection: "column",
  lineHeight: 1.2,
  whiteSpace: "nowrap",
  "@media": { [tablet]: { display: "none" } },
});

export const userRole = style({ fontSize: 12, color: colorTextSecondary });

// ─── Notifications ───────────────────────────────────────────────────────────

export const notifications = style({
  width: 340,
  maxWidth: "calc(100vw - 32px)",
  display: "flex",
  flexDirection: "column",
});

export const notificationItem = style({
  display: "flex",
  gap: 10,
  padding: "10px 4px",
  borderBottom: `1px solid ${colorBorderSecondary}`,
  selectors: { "&:last-child": { borderBottom: 0 } },
});

export const notificationMark = style({
  width: 7,
  height: 7,
  marginTop: 6,
  flex: "none",
  borderRadius: 999,
  background: colorPrimaryText,
});

export const notificationMarkRead = style({ background: "transparent" });

export const notificationTitle = style({ fontSize: 13, fontWeight: 600, color: colorText });

export const notificationBody = style({ fontSize: 12.5, color: colorTextSecondary, marginTop: 2 });

export const notificationTime = style({ fontSize: 12, color: colorTextTertiary, marginTop: 4 });

// ─── Body ────────────────────────────────────────────────────────────────────

export const body = style({
  flex: 1,
  minHeight: 0,
});

export const content = style({
  minWidth: 0,
  padding: "24px 32px 32px",
  overflowY: "auto",
  color: colorText,
  "@media": {
    [tablet]: { padding: 24 },
    [phone]: { padding: 16 },
  },
});

/* Sortable column headers take focus (Enter sorts) but Ant draws nothing for it: ring the cell,
   inside it so the header's own edges don't clip it. */
globalStyle(".ant-table-thead > tr > th.ant-table-column-has-sorters:focus-visible", {
  outline: `2px solid ${colorPrimaryText}`,
  outlineOffset: -2,
});

// ─── Navigation rail ─────────────────────────────────────────────────────────

export const siderWrapper = style({
  backgroundColor: `${colorBgContainer} !important`,
  borderRight: `1px solid ${colorBorderSecondary}`,
});

export const siderContainer = style({
  display: "flex",
  flexDirection: "column",
  height: "100%",
  overflowY: "auto",
  padding: "16px 12px 20px",
  boxSizing: "border-box",
  backgroundColor: colorBgContainer,
  color: colorText,
});

export const siderContainerCollapsed = style({ padding: "16px 8px 20px" });

/** The phone drawer repeats what the top bar has no room for. */
export const drawerHead = style({
  display: "flex",
  flexDirection: "column",
  gap: 12,
  padding: "16px 16px 12px",
  background: colorBgContainer,
});

export const drawerEventButton = style({ width: "100%", justifyContent: "flex-start" });

// ─── Menu ────────────────────────────────────────────────────────────────────
// Sizes and resting colours come from the Menu component tokens set in
// ProtectedMenu; these rules add what tokens can't say.

export const menu = style({
  borderInlineEnd: "0 !important",
  backgroundColor: "transparent !important",
});

/* NavLink renders an anchor, which Ant colours itself. */
globalStyle(`${menu} .ant-menu-title-content a`, {
  color: "inherit !important",
  display: "flex",
  alignItems: "center",
  gap: 8,
});

/* Tab lands on the anchor, which Ant gives no focus style: ring the whole item, outside it so the
   ring also shows on the maroon selected item. */
globalStyle(`${menu} .ant-menu-title-content a:focus-visible`, { outline: "none" });
globalStyle(`${menu} .ant-menu-item:has(a:focus-visible)`, {
  outline: `2px solid ${colorPrimaryText}`,
  outlineOffset: 2,
});

globalStyle(`${menu} .ant-menu-item-selected`, {
  backgroundColor: `${colorPrimary} !important`,
  color: "#FFFFFF !important",
  fontWeight: 600,
});

globalStyle(`${menu}.ant-menu-inline-collapsed > .ant-menu-item`, {
  paddingInline: "calc(50% - 9px) !important",
});

export const menuLabel = style({
  flex: 1,
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
});

export const menuCount = style({
  minWidth: 22,
  height: 20,
  padding: "0 6px",
  boxSizing: "border-box",
  borderRadius: 999,
  background: colorPrimary,
  color: "#FFFFFF",
  fontSize: 12,
  fontWeight: 700,
  lineHeight: "20px",
  textAlign: "center",
  fontVariantNumeric: "tabular-nums",
});

/* On the selected (maroon) item the count turns white so it stays visible. */
globalStyle(`${menu} .ant-menu-item-selected ${menuCount}`, {
  background: "#FFFFFF",
  color: colorPrimary,
});
