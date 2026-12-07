import { useSvgId } from "../../../../hook/public/home.hook";

// The register block's art, the podium crown and the small UI glyphs. Decorative.

type ISvgProps = { className?: string };

const ARCH_PENNANTS: [number, number, string][] = [
  [52, 74, "#E8B931"],
  [74, 64, "#FFFFFF"],
  [96, 58, "#B8541F"],
  [118, 56, "#1F6F78"],
  [140, 56, "#E8B931"],
  [162, 58, "#B5307A"],
  [184, 64, "#FFFFFF"],
  [206, 74, "#B8541F"],
];

/** A "WELCOME HOME" arch on two posts, strung with pennants. */
export const WelcomeArchArt = ({ className }: ISvgProps) => {
  const arcId = useSvgId("arch-text");
  return (
    <svg className={className} viewBox="0 0 270 220" aria-hidden>
      <path d="M100 214L122 150H148L170 214Z" fill="#FFF3CC" opacity={0.35} />
      <rect x={28} y={40} width={22} height={174} rx={4} fill="#7A4A2A" />
      <rect x={220} y={40} width={22} height={174} rx={4} fill="#7A4A2A" />
      <path d="M20 52Q135 -10 250 52L250 74Q135 14 20 74Z" fill="#E8B931" />
      <path d="M20 52Q135 -10 250 52" fill="none" stroke="#B8541F" strokeWidth={4} />
      <path id={arcId} d="M40 62Q135 14 230 62" fill="none" />
      <text fill="#6B1E2A" style={{ fontFamily: "Archivo, sans-serif", fontWeight: 900, fontSize: 15, letterSpacing: 2 }}>
        <textPath href={`#${arcId}`} startOffset="50%" textAnchor="middle">
          WELCOME HOME
        </textPath>
      </text>
      <path d="M50 76Q135 40 220 76" fill="none" stroke="#FFF3CC" strokeWidth={1.5} />
      {ARCH_PENNANTS.map(([x, y, fill]) => (
        <path key={x} d={`M${x} ${y}l9 0 -4.5 13Z`} fill={fill} />
      ))}
      <path d="M28 100h22M28 140h22M28 180h22M220 100h22M220 140h22M220 180h22" stroke="#C9962B" strokeWidth={4} />
      <path d="M12 214H258" stroke="#C9962B" strokeWidth={4} strokeLinecap="round" />
    </svg>
  );
};

const Cap = ({ x, y, rotate, tassel }: { x: number; y: number; rotate: number; tassel: string }) => (
  <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
    <path d="M-34 0L0 -16L34 0L0 16Z" fill="#2A1A12" stroke="#E5C27A" strokeWidth={2} strokeLinejoin="round" />
    <path d="M-18 6V20Q0 30 18 20V6L0 15Z" fill="#3A2418" />
    <path d="M0 0L26 8V30" stroke={tassel} strokeWidth={3} fill="none" />
    <circle cx={26} cy={32} r={4} fill={tassel} />
  </g>
);

const sparkle = (cx: number, cy: number, s: number) =>
  `M${cx} ${cy - s}L${cx + 0.3 * s} ${cy - 0.3 * s}L${cx + s} ${cy}L${cx + 0.3 * s} ${cy + 0.3 * s}L${cx} ${cy + s}L${cx - 0.3 * s} ${cy + 0.3 * s}L${cx - s} ${cy}L${cx - 0.3 * s} ${cy - 0.3 * s}Z`;

/** Two mortarboards tossed in the air, with sparkles. */
export const CapsArt = ({ className }: ISvgProps) => (
  <svg className={className} viewBox="0 0 170 170" aria-hidden>
    <Cap x={56} y={60} rotate={-18} tassel="#E8B931" />
    <Cap x={118} y={108} rotate={14} tassel="#B8541F" />
    <path d={`${sparkle(130, 34, 10)}${sparkle(30, 128, 8)}${sparkle(152, 70, 6)}`} fill="#E8B931" />
  </svg>
);

/** The gold crown over the top batch. */
export const CrownIcon = ({ className }: ISvgProps) => (
  <svg className={className} viewBox="0 0 22 16" aria-hidden>
    <path d="M2 14L4 4l5 5 2-7 2 7 5-5 2 10z" fill="#C9962B" />
  </svg>
);

export const ArrowIcon = ({ className }: ISvgProps) => (
  <svg className={className} viewBox="0 0 20 20" aria-hidden>
    <path d="M4 10h12M11 5l5 5-5 5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** A framed-picture glyph for a cover with no image yet. */
export const ImageIcon = ({ className }: ISvgProps) => (
  <svg className={className} viewBox="0 0 64 52" aria-hidden>
    <rect x={2} y={2} width={60} height={48} rx={7} fill="#FFFFFF" fillOpacity={0.7} stroke="#B9A88F" strokeWidth={3} />
    <circle cx={20} cy={17} r={6} fill="#C9B79C" />
    <path d="M6 46L24 28L35 38L44 30L58 44V46Z" fill="#C9B79C" />
  </svg>
);
