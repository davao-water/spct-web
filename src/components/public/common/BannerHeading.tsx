import type { CSSProperties } from "react";
import { PUBLIC_COLORS as C, PUBLIC_FONTS as F } from "../../../store/common/theme.store";
import { ribbon } from "../../../styles/public/public.css";

type IProps = {
  overline?: string;
  title: string;
  align?: "center" | "start";
  style?: CSSProperties;
};

/** A section heading: caps overline above a notched maroon ribbon. */
const BannerHeading = ({ overline, title, align = "center", style }: IProps) => (
  <div
    style={{
      display: "flex",
      flexDirection: "column",
      alignItems: align === "center" ? "center" : "flex-start",
      gap: 8,
      ...style,
    }}
  >
    {overline && (
      <div
        style={{
          fontFamily: F.display,
          fontWeight: 800,
          fontSize: 14,
          letterSpacing: "0.22em",
          color: C.maroon,
          textTransform: "uppercase",
        }}
      >
        {overline}
      </div>
    )}
    <h2 className={ribbon.section}>{title}</h2>
  </div>
);

export default BannerHeading;
