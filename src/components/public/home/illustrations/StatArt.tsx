// Flat illustrations for the three stat cards. Decorative (aria-hidden).

type ISvgProps = { className?: string };

const GROUND = <path d="M20 160H210" stroke="#C9962B" strokeWidth={4} strokeLinecap="round" />;

interface IPerson {
  x: number;
  y: number;
  scale: number;
  body: string;
  skin: string;
  hair: string;
  /** A graduate: sash in this colour, plus a mortarboard. */
  sash?: string;
}

const Person = ({ x, y, scale, body, skin, hair, sash }: IPerson) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M-30 70C-30 34 -16 22 0 22C16 22 30 34 30 70Z" fill={body} />
    {sash && (
      <>
        <path d="M-18 28L22 66L14 70L-24 34Z" fill={sash} />
        <path d="M-15 34L-9 40M-5 43L1 49M5 52L11 58" stroke="#FFF3CC" strokeWidth={2} />
      </>
    )}
    <circle cx={0} cy={2} r={17} fill={skin} />
    <path d="M-17 0C-17 -14 -8 -20 0 -20C10 -20 17 -12 17 0C12 -8 4 -10 -6 -8C-10 -6 -14 -3 -17 0Z" fill={hair} />
    {sash && (
      <>
        <path d="M-26 -16L0 -28L26 -16L0 -4Z" fill="#2A1A12" />
        <rect x={-12} y={-14} width={24} height={9} fill="#2A1A12" />
        <path d="M22 -15V0" stroke="#E8B931" strokeWidth={2.5} />
        <circle cx={22} cy={2} r={3} fill="#E8B931" />
      </>
    )}
  </g>
);

/** Three graduates in mortarboards: registered alumni. */
export const GraduatesArt = ({ className }: ISvgProps) => (
  <svg className={className} viewBox="0 0 230 170" aria-hidden>
    <Person x={52} y={74} scale={1.15} body="#1F6F78" sash="#B8541F" skin="#C68B5E" hair="#2A1A12" />
    <Person x={178} y={74} scale={1.15} body="#2F5233" sash="#C9962B" skin="#E0A878" hair="#3A2418" />
    <Person x={115} y={64} scale={1.35} body="#6B1E2A" sash="#E8B931" skin="#B97A50" hair="#1F140E" />
    {GROUND}
  </svg>
);

const Flag = ({ x, rotate, pole, colour, label }: { x: number; rotate: number; pole: number; colour: string; label: string }) => (
  <g transform={`translate(${x} 160) rotate(${rotate})`}>
    <rect x={-3} y={-pole} width={6} height={pole} rx={3} fill="#7A4A2A" />
    <path d={`M3 ${4 - pole}L84 ${26 - pole}L3 ${48 - pole}Z`} fill={colour} />
    <path d={`M3 ${10 - pole}L68 ${26 - pole}L3 ${42 - pole}`} fill="none" stroke="#FFF3CC" strokeWidth={2} strokeDasharray="4 4" />
    <text x={30} y={32 - pole} fill="#FFFFFF" style={{ fontFamily: "Archivo, sans-serif", fontWeight: 900, fontSize: 16 }}>
      {label}
    </text>
  </g>
);

/** Batch pennants on poles, the top batch tallest: batches represented. */
export const BatchFlagsArt = ({ className, labels }: ISvgProps & { labels: [string, string, string] }) => (
  <svg className={className} viewBox="0 0 260 170" aria-hidden>
    <Flag x={30} rotate={-6} pole={132} colour="#B8541F" label={labels[0]} />
    <Flag x={162} rotate={4} pole={132} colour="#2F5233" label={labels[2]} />
    <Flag x={96} rotate={0} pole={156} colour="#6B1E2A" label={labels[1]} />
    <path d="M14 160H246" stroke="#C9962B" strokeWidth={4} strokeLinecap="round" />
  </svg>
);

/** Two adults and a child under a heart: registered guests. */
export const FamilyArt = ({ className }: ISvgProps) => (
  <svg className={className} viewBox="0 0 230 170" aria-hidden>
    <Person x={62} y={70} scale={1.2} body="#3B1F5C" skin="#C68B5E" hair="#2A1A12" />
    <Person x={168} y={70} scale={1.2} body="#B8541F" skin="#E0A878" hair="#3A2418" />
    <Person x={115} y={104} scale={0.82} body="#1F6F78" skin="#D69A6C" hair="#2A1A12" />
    <path d="M86 132Q98 124 104 134M144 132Q132 124 126 134" stroke="#C68B5E" strokeWidth={6} fill="none" strokeLinecap="round" />
    <path d="M115 30C108 20 94 24 96 36C98 46 115 54 115 54C115 54 132 46 134 36C136 24 122 20 115 30Z" fill="#B5307A" />
    {GROUND}
  </svg>
);
