import { useId } from "react";
import { useToken } from "../../../App";
import { BRAND_COLOR_GOLD } from "../../../store/common/theme.store";
import { primaryTextColor } from "../../../utils/theme.vars.utils";

type IProps = {
  /** 8 under the top bar, 6 under a drawer's header. */
  height?: 6 | 8;
};

/**
 * The design's woven accent: a maroon zigzag with diamond beads and gold
 * stitches, repeated edge to edge. Decorative only — it marks the top of the
 * staff screens and their panels, never sits behind text.
 */
const WovenLine = ({ height = 8 }: IProps) => {
  const { token } = useToken();
  // useId can return characters that break a url(#…) reference.
  const patternId = `woven-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const ink = primaryTextColor(token);
  const mid = height / 2;
  const amp = mid - 1;

  return (
    <svg aria-hidden width="100%" height={height} style={{ display: "block", flex: "none" }}>
      <defs>
        <pattern id={patternId} width={32} height={height} patternUnits="userSpaceOnUse">
          <path
            d={`M0 ${mid}L4 ${mid - amp}L8 ${mid}L12 ${mid + amp}L16 ${mid}L20 ${mid - amp}L24 ${mid}L28 ${mid + amp}L32 ${mid}`}
            fill="none"
            stroke={ink}
            strokeWidth={1}
            strokeOpacity={0.45}
          />
          <path
            d={`M16 ${mid - 2.2}L18.2 ${mid}L16 ${mid + 2.2}L13.8 ${mid}Z`}
            fill={ink}
            fillOpacity={0.55}
          />
          <path
            d={`M0 ${mid - 1.4}L1.4 ${mid}L0 ${mid + 1.4}M32 ${mid - 1.4}L30.6 ${mid}L32 ${mid + 1.4}`}
            fill="none"
            stroke={BRAND_COLOR_GOLD}
            strokeWidth={1}
          />
        </pattern>
      </defs>
      <rect width="100%" height={height} fill={`url(#${patternId})`} />
    </svg>
  );
};

export default WovenLine;
