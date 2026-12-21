import { style } from "@vanilla-extract/css";
import { colorPrimary, colorTextSecondary } from "../common/vars.css";

/** Staff corrections in the registration drawer: correct name, cancel, restore. */

/** 44 px touch targets for the drawer's actions. */
export const action = style({ minHeight: 44 });

/** The outcome of the last correction; focus lands here after a successful save. */
export const notice = style({
  marginBottom: 16,
  borderRadius: 8,
  selectors: {
    "&:focus": { outline: "none" },
    "&:focus-visible": { outline: `2px solid ${colorPrimary}`, outlineOffset: 2 },
  },
});

export const consequences = style({ marginTop: 0 });

export const hint = style({ margin: "0 0 12px", color: colorTextSecondary });

export const alert = style({ marginBottom: 16 });
