import { PUBLIC_COLORS as C } from "../../../../store/common/theme.store";
import { useSvgId } from "../../../../hook/public/home.hook";

// The design's Mindanaoan flora: banig-woven corners, veined leaves, gold fern
// fronds and pennant bunting. All decorative.

const r = (n: number) => Math.round(n * 10) / 10;

/** The woven-textile fill (maroon with gold, orange, green and rose stripes). */
export const TextilePattern = ({ id, rotate = 45 }: { id: string; rotate?: number }) => (
  <pattern id={id} width={64} height={64} patternUnits="userSpaceOnUse" patternTransform={`rotate(${rotate})`}>
    <rect width={64} height={64} fill={C.maroon} />
    <rect y={6} width={64} height={4} fill={C.gold} />
    <rect y={14} width={64} height={14} fill={C.orange} />
    <path d="M0 21L8 15L16 21L24 15L32 21L40 15L48 21L56 15L64 21" fill="none" stroke="#E8B931" strokeWidth={2} />
    <rect y={32} width={64} height={4} fill={C.goldLight} />
    <rect y={40} width={64} height={12} fill={C.green} />
    <path d="M8 46L12 42L16 46L12 50ZM24 46L28 42L32 46L28 50ZM40 46L44 42L48 46L44 50ZM56 46L60 42L64 46L60 50Z" fill="#C23B4E" />
    <rect y={56} width={64} height={3} fill={C.gold} />
  </pattern>
);

const LEAVES = {
  teal: ["#1F6F78", "#4FA3AA"],
  green: ["#2F5233", "#5E8A60"],
  magenta: ["#B5307A", "#E06AA6"],
  gold: ["#E8B931", "#F5D77A"],
  orange: ["#B8541F", "#DE8A52"],
  violet: ["#3B1F5C", "#7B5BB0"],
} as const;

type ILeafColor = keyof typeof LEAVES;

interface IPlaced {
  x: number;
  y: number;
  rotate: number;
  length: number;
}

/** A pointed leaf with a midrib and four pairs of veins, stem at the origin. */
export const Leaf = ({ x, y, rotate, length: L, color }: IPlaced & { color: ILeafColor }) => {
  const [fill, vein] = LEAVES[color];
  const w = r(0.22 * L);
  const veins = [0.253, 0.42, 0.587, 0.76]
    .map((f) => {
      const vx = r(f * L);
      const dx = r(0.08 * L);
      const dy = r(0.153 * L);
      return `M${vx} 0l${dx} ${-dy}M${vx} 0l${dx} ${dy}`;
    })
    .join("");
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <path d={`M0 0C${r(0.253 * L)} ${-w} ${r(0.7 * L)} ${-w} ${L} 0C${r(0.7 * L)} ${w} ${r(0.253 * L)} ${w} 0 0Z`} fill={fill} />
      <path d={`M${r(0.04 * L)} 0H${r(0.94 * L)}`} stroke={vein} strokeWidth={r(L / 75)} />
      <path d={veins} stroke={vein} strokeWidth={r(L / 125)} />
    </g>
  );
};

/** A gold fern frond: a curved spine with paired leaflets shortening to the tip. */
export const Frond = ({ x, y, rotate, length: L }: IPlaced) => {
  const sag = L / 12;
  const leaflets = Array.from({ length: 11 }, (_, i) => {
    const t = (i + 1) / 12;
    const bx = r(t * L);
    const by = r(-sag * 4 * t * (1 - t));
    const h = r(L * (0.2 - 0.1 * t));
    const a = r(L * (0.07 - 0.035 * t));
    const b = r(L * (0.13 - 0.07 * t));
    const tip = r(h + L * 0.015);
    return `M${bx} ${by}q${a} ${-h} ${b} ${-tip}M${bx} ${by}q${a} ${h} ${b} ${tip}`;
  }).join("");
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <path d={`M0 0Q${L / 2} ${-sag} ${L} 0`} fill="none" stroke="#E8B931" strokeWidth={r(L / 30)} />
      <path d={leaflets} fill="none" stroke="#E8B931" strokeWidth={r(L / 24)} strokeLinecap="round" />
    </g>
  );
};

/**
 * The hero's corner cluster: a woven triangle under leaves and a fern. Drawn
 * for the top-left / bottom-left corner; the right side mirrors it in CSS.
 */
export const HeroCluster = ({ position, className }: { position: "top" | "bottom"; className?: string }) => {
  const id = useSvgId("hero-weave");
  if (position === "top")
    return (
      <svg className={className} viewBox="0 0 600 760" aria-hidden>
        <defs>
          <TextilePattern id={id} rotate={45} />
        </defs>
        <polygon points="0,0 420,0 0,420" fill={`url(#${id})`} />
        <Leaf x={-40} y={300} rotate={-18} length={520} color="teal" />
        <Leaf x={-20} y={420} rotate={8} length={460} color="green" />
        <Leaf x={60} y={170} rotate={-42} length={380} color="magenta" />
        <Frond x={0} y={640} rotate={-24} length={520} />
        <Leaf x={140} y={40} rotate={28} length={300} color="gold" />
        <Leaf x={260} y={-20} rotate={50} length={260} color="orange" />
      </svg>
    );
  return (
    <svg className={className} viewBox="0 0 520 560" aria-hidden>
      <defs>
        <TextilePattern id={id} rotate={-45} />
      </defs>
      <polygon points="0,560 0,220 340,560" fill={`url(#${id})`} />
      <Leaf x={-20} y={380} rotate={-28} length={480} color="violet" />
      <Leaf x={80} y={560} rotate={-62} length={420} color="teal" />
      <Frond x={200} y={560} rotate={-80} length={380} />
    </svg>
  );
};

/** The sponsors band's woven corners with leaves fanning out of them. */
export const SponsorCorner = ({ corner, className }: { corner: "start" | "end"; className?: string }) => {
  const id = useSvgId("sponsor-weave");
  return (
    <svg className={className} viewBox="0 0 420 420" aria-hidden>
      <defs>
        <TextilePattern id={id} rotate={45} />
      </defs>
      {corner === "start" ? (
        <>
          <polygon points="0,0 240,0 0,240" fill={`url(#${id})`} />
          <Leaf x={-130} y={250} rotate={-18} length={270} color="teal" />
          <Leaf x={170} y={-120} rotate={72} length={250} color="magenta" />
          <Leaf x={-100} y={340} rotate={8} length={190} color="gold" />
        </>
      ) : (
        <>
          <polygon points="420,420 420,180 180,420" fill={`url(#${id})`} />
          <Leaf x={550} y={170} rotate={162} length={270} color="green" />
          <Leaf x={250} y={540} rotate={252} length={250} color="orange" />
          <Leaf x={520} y={80} rotate={172} length={190} color="violet" />
        </>
      )}
    </svg>
  );
};

type IPoint = [number, number];

export interface ISwag {
  from: IPoint;
  control: IPoint;
  to: IPoint;
  count: number;
  /** Where in the colour cycle the first pennant starts. */
  offset?: number;
  /** Count colours from the far end, so a second swag mirrors the first. */
  mirror?: boolean;
}

const PENNANTS = [C.gold, C.orange, "#FFFFFF", C.green, C.violet, C.goldLight, "#C23B4E"];

/** Pennants hung along quadratic swags of string. */
export const SwagBunting = ({
  width,
  height,
  swags,
  half,
  drop,
  className,
}: {
  width: number;
  height: number;
  swags: ISwag[];
  /** Half the pennant's top edge, along the string. */
  half: number;
  /** How far the point hangs below the string. */
  drop: number;
  className?: string;
}) => (
  <svg className={className} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMin slice" aria-hidden>
    {swags.map((swag, s) => {
      const { from: [x0, y0], control: [x1, y1], to: [x2, y2], count, offset = 0, mirror } = swag;
      return (
        <g key={s}>
          <path d={`M${x0} ${y0}Q${x1} ${y1} ${x2} ${y2}`} fill="none" stroke="rgba(255,255,255,.85)" strokeWidth={2} />
          {Array.from({ length: count }, (_, i) => {
            const t = (i + 0.5) / count;
            const u = 1 - t;
            const x = u * u * x0 + 2 * u * t * x1 + t * t * x2;
            const y = u * u * y0 + 2 * u * t * y1 + t * t * y2;
            const dx = 2 * u * (x1 - x0) + 2 * t * (x2 - x1);
            const dy = 2 * u * (y1 - y0) + 2 * t * (y2 - y1);
            const len = Math.hypot(dx, dy) || 1;
            const ux = (dx / len) * half;
            const uy = (dy / len) * half;
            const colour = PENNANTS[((mirror ? count - 1 - i : i) + offset) % PENNANTS.length];
            return (
              <path
                key={i}
                d={`M${r(x - ux)} ${r(y - uy)}L${r(x + ux)} ${r(y + uy)}L${r(x)} ${r(y + drop)}Z`}
                fill={colour}
              />
            );
          })}
        </g>
      );
    })}
  </svg>
);
