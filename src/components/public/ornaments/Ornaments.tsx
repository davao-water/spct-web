import { useId, type CSSProperties } from "react";
import { PUBLIC_COLORS as C } from "../../../store/common/theme.store";
import { band } from "../../../styles/public/public.css";

// The design's Mindanaoan accents, drawn as SVG patterns. All decorative
// (aria-hidden) — they edge sections and never sit behind text. Pattern ids
// come from useId so several copies on one page don't collide.

const usePatternId = (name: string) => `${name}-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

/** Maroon band of gold and burnt-orange diamonds: under the header, atop the footer. */
export const WovenBand = ({ height = 8 }: { height?: number }) => {
  const id = usePatternId("woven");
  const w = height * 3;
  const half = w / 2;
  const mid = height / 2;
  const diamond = (cx: number, r: number) =>
    `M${cx} ${mid - r}L${cx + r} ${mid}L${cx} ${mid + r}L${cx - r} ${mid}Z`;
  return (
    <svg className={band} height={height} aria-hidden>
      <defs>
        <pattern id={id} width={w} height={height} patternUnits="userSpaceOnUse">
          <rect width={w} height={height} fill={C.maroon} />
          <path d={diamond(half / 2, mid)} fill={C.gold} />
          <path d={diamond(half + half / 2, mid)} fill={C.orange} />
          <path d={diamond(half / 2, mid / 3)} fill={C.violet} />
          <path d={diamond(half + half / 2, mid / 3)} fill={C.goldLight} />
        </pattern>
      </defs>
      <rect width="100%" height={height} fill={`url(#${id})`} />
    </svg>
  );
};

/** Gold and orange pennant triangles with dots: the hero's bottom edge. */
export const ZigzagEdge = ({
  height = 16,
  pointing = "up",
  className,
  background,
}: {
  height?: number;
  pointing?: "up" | "down";
  className?: string;
  /** Fills behind the triangles (the colour of the section they lead into). */
  background?: string;
}) => {
  const id = usePatternId("zigzag");
  const w = height * 3.25;
  const tri = (x: number) =>
    pointing === "up"
      ? `M${x} ${height}L${x + w / 4} 0L${x + w / 2} ${height}Z`
      : `M${x} 0L${x + w / 4} ${height}L${x + w / 2} 0Z`;
  const dotY = pointing === "up" ? height * 0.62 : height * 0.38;
  return (
    <svg className={className ?? band} height={height} width="100%" aria-hidden preserveAspectRatio="none">
      <defs>
        <pattern id={id} width={w} height={height} patternUnits="userSpaceOnUse">
          {background && <rect width={w} height={height} fill={background} />}
          <path d={tri(0)} fill={C.gold} />
          <path d={tri(w / 2)} fill={C.orange} />
          <circle cx={w / 4} cy={dotY} r={height * 0.16} fill={C.maroon} />
          <circle cx={w * 0.75} cy={dotY} r={height * 0.16} fill="#FFFFFF" />
        </pattern>
      </defs>
      <rect width="100%" height={height} fill={`url(#${id})`} />
    </svg>
  );
};

/**
 * A right-angle triangle of woven textile — stripes of gold, orange, green and
 * violet on maroon — tucked into a corner.
 */
export const WovenCorner = ({
  size,
  corner,
  style,
}: {
  size: number;
  corner: "top-left" | "top-right" | "bottom-left" | "bottom-right";
  style?: CSSProperties;
}) => {
  const id = usePatternId("textile");
  const points = {
    "top-left": `0,0 ${size},0 0,${size}`,
    "top-right": `0,0 ${size},0 ${size},${size}`,
    "bottom-left": `0,0 0,${size} ${size},${size}`,
    "bottom-right": `${size},0 ${size},${size} 0,${size}`,
  }[corner];
  const position: CSSProperties = {
    position: "absolute",
    [corner.includes("top") ? "top" : "bottom"]: 0,
    [corner.includes("left") ? "left" : "right"]: 0,
    pointerEvents: "none",
  };
  const rotate = corner === "top-left" || corner === "bottom-right" ? 45 : -45;
  return (
    <svg width={size} height={size} aria-hidden style={{ ...position, ...style }}>
      <defs>
        <pattern id={id} width={64} height={64} patternUnits="userSpaceOnUse" patternTransform={`rotate(${rotate})`}>
          <rect width={64} height={64} fill={C.maroon} />
          <rect y={6} width={64} height={4} fill={C.gold} />
          <rect y={14} width={64} height={14} fill={C.orange} />
          <path d="M0 21L4 15L8 21L12 15L16 21L20 15L24 21L28 15L32 21L36 15L40 21L44 15L48 21L52 15L56 21L60 15L64 21" fill="none" stroke="#E8B931" strokeWidth={2} />
          <rect y={32} width={64} height={4} fill={C.goldLight} />
          <rect y={40} width={64} height={12} fill={C.green} />
          <path d="M16 42L20 46L16 50L12 46Z M48 42L52 46L48 50L44 46Z" fill="#C23B4E" />
          <rect y={56} width={64} height={3} fill={C.gold} />
        </pattern>
      </defs>
      <polygon points={points} fill={`url(#${id})`} />
    </svg>
  );
};

/** Cream lattice: diamond outlines with a small filled diamond in each. */
export const LatticeBackground = () => {
  const id = usePatternId("lattice");
  return (
    <svg aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
      <defs>
        <pattern id={id} width={56} height={56} patternUnits="userSpaceOnUse">
          <rect width={56} height={56} fill="#FBF3E4" />
          <path d="M28 4L52 28L28 52L4 28Z" fill="none" stroke="#EBD9BC" strokeWidth={2} />
          <path d="M28 22L34 28L28 34L22 28Z" fill="#F0E0C4" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
};

const PENNANTS = [C.gold, C.orange, "#FFFFFF", C.green, C.violet, C.goldLight, "#C23B4E"];

/** A string of pennants swagged across the top of a hero. */
export const Bunting = ({ className, flags = 14 }: { className?: string; flags?: number }) => (
  <svg className={className} viewBox="0 0 1000 90" preserveAspectRatio="none" aria-hidden>
    <path d="M0 4 Q500 70 1000 4" fill="none" stroke="rgba(255,255,255,.85)" strokeWidth={2} />
    {Array.from({ length: flags }, (_, i) => {
      const t = (i + 0.5) / flags;
      const x = t * 1000;
      // Points on the quadratic curve above.
      const y = (1 - t) * (1 - t) * 4 + 2 * (1 - t) * t * 70 + t * t * 4;
      return (
        <path
          key={i}
          d={`M${x - 16} ${y} L${x + 16} ${y} L${x} ${y + 34} Z`}
          fill={PENNANTS[i % PENNANTS.length]}
          style={{ filter: "drop-shadow(0 2px 2px rgba(0,0,0,.25))" }}
        />
      );
    })}
  </svg>
);
