import type { ReactNode } from "react";

// "The night": three spot illustrations and the six chip icons. Decorative.

type ISvgProps = { className?: string };

/** A festive plate of lechon and rice between a fork and a spoon. */
export const DinnerArt = ({ className }: ISvgProps) => (
  <svg className={className} viewBox="0 0 220 170" aria-hidden>
    <rect x={6} y={138} width={208} height={16} rx={4} fill="#B8541F" />
    <path
      d="M12 146l8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6"
      fill="none"
      stroke="#E5C27A"
      strokeWidth={2.5}
    />
    <ellipse cx={110} cy={96} rx={70} ry={40} fill="#FFF6E4" />
    <ellipse cx={110} cy={96} rx={70} ry={40} fill="none" stroke="#C9962B" strokeWidth={5} />
    <ellipse cx={110} cy={96} rx={52} ry={28} fill="none" stroke="#EBD9BC" strokeWidth={2} />
    <path d="M80 98C80 74 108 70 112 92Z" fill="#FFFFFF" stroke="#E3D7C8" strokeWidth={2} />
    <path d="M112 100C114 84 134 80 142 90C146 96 140 104 128 104Z" fill="#6B1E2A" />
    <circle cx={124} cy={88} r={3} fill="#B8541F" />
    <path d="M94 106C104 110 124 112 136 106" stroke="#2F5233" strokeWidth={6} strokeLinecap="round" fill="none" />
    <path d="M20 50V128M14 50V74M26 50V74M14 74Q20 82 26 74" stroke="#7A4A2A" strokeWidth={4} strokeLinecap="round" fill="none" />
    <ellipse cx={200} cy={64} rx={9} ry={14} fill="#7A4A2A" />
    <path d="M200 76V128" stroke="#7A4A2A" strokeWidth={5} strokeLinecap="round" />
    <path
      d="M108 40C102 30 112 26 106 16M122 42C116 30 128 26 120 14"
      stroke="#FFF3CC"
      strokeWidth={4}
      strokeLinecap="round"
      fill="none"
      opacity={0.8}
    />
  </svg>
);

/** A gold medal on a two-tone ribbon. */
export const MedalArt = ({ className }: ISvgProps) => (
  <svg className={className} viewBox="0 0 140 170" aria-hidden>
    <path d="M34 6H62L84 70H56Z" fill="#1F6F78" />
    <path d="M106 6H78L56 70H84Z" fill="#B8541F" />
    <path d="M44 14l10 30M96 14l-10 30" stroke="#E5C27A" strokeWidth={3} strokeDasharray="5 4" />
    <circle cx={70} cy={110} r={48} fill="#C9962B" />
    <circle cx={70} cy={110} r={38} fill="#E8B931" />
    <path d="M70 86L77 102L94 103L81 114L85 131L70 122L55 131L59 114L46 103L63 102Z" fill="#6B1E2A" />
    <path d="M36 102a36 36 0 0 1 18 -26" stroke="#FFF3CC" strokeWidth={4} fill="none" strokeLinecap="round" />
  </svg>
);

/** A wrapped door prize with a gold bow. */
export const GiftArt = ({ className }: ISvgProps) => (
  <svg className={className} viewBox="0 0 170 170" aria-hidden>
    <rect x={22} y={70} width={126} height={88} rx={8} fill="#6B1E2A" />
    <rect x={14} y={52} width={142} height={28} rx={6} fill="#8C2A3C" />
    <rect x={76} y={52} width={18} height={106} fill="#C9962B" />
    <path d="M22 112H148" stroke="#C9962B" strokeWidth={10} />
    <path d="M85 52C60 20 34 30 46 46C54 56 74 54 85 52Z" fill="#E8B931" />
    <path d="M85 52C110 20 136 30 124 46C116 56 96 54 85 52Z" fill="#E8B931" />
    <path d="M30 130l10 -8 10 8 10 -8 10 8" stroke="#E5C27A" strokeWidth={3} fill="none" />
    <path d="M100 130l10 -8 10 8 10 -8 10 8" stroke="#E5C27A" strokeWidth={3} fill="none" />
  </svg>
);

const Icon = ({ className, children }: ISvgProps & { children: ReactNode }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden>
    {children}
  </svg>
);

/** The six things to look forward to, each with its small icon. */
export const NIGHT_CHIPS: { label: string; icon: (props: ISvgProps) => ReactNode }[] = [
  {
    label: "Alumni fellowship",
    icon: ({ className }) => (
      <Icon className={className}>
        <circle cx={8} cy={8} r={3.6} fill="#6B1E2A" />
        <circle cx={16} cy={8} r={3.6} fill="#6B1E2A" opacity={0.6} />
        <path d="M1.5 20c0-5 3-7.5 6.5-7.5s6.5 2.5 6.5 7.5Z" fill="#6B1E2A" />
        <path d="M10 20c.3-4.5 2.8-7.5 6-7.5 3.5 0 6.5 2.5 6.5 7.5Z" fill="#6B1E2A" opacity={0.6} />
      </Icon>
    ),
  },
  {
    label: "Grand dinner",
    icon: ({ className }) => (
      <Icon className={className}>
        <circle cx={13} cy={13} r={7} fill="none" stroke="#B8541F" strokeWidth={2.2} />
        <circle cx={13} cy={13} r={3.2} fill="#B8541F" />
        <path d="M2.5 3v8M1 3v4M4 3v4M2.5 11v10" stroke="#B8541F" strokeWidth={1.6} strokeLinecap="round" />
        <path d="M23.5 3c-1.6 0-2.4 2-2.4 4s.8 3 2.4 3v11" stroke="#B8541F" strokeWidth={1.6} strokeLinecap="round" fill="none" />
      </Icon>
    ),
  },
  {
    label: "Entertainment",
    icon: ({ className }) => (
      <Icon className={className}>
        <rect x={8} y={2} width={8} height={12} rx={4} fill="#1F6F78" />
        <path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" stroke="#1F6F78" strokeWidth={2} fill="none" strokeLinecap="round" />
      </Icon>
    ),
  },
  {
    label: "Recognition",
    icon: ({ className }) => (
      <Icon className={className}>
        <path d="M7 2h4l3 7h-4ZM17 2h-4l-3 7h4Z" fill="#2F5233" opacity={0.6} />
        <circle cx={12} cy={15.5} r={6.5} fill="#2F5233" />
        <path d="M12 12l1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.2-2.3 1.2.5-2.5-1.8-1.7 2.5-.3Z" fill="#FFFFFF" />
      </Icon>
    ),
  },
  {
    label: "Door prizes",
    icon: ({ className }) => (
      <Icon className={className}>
        <rect x={3} y={10} width={18} height={11} rx={1.5} fill="#B5307A" />
        <rect x={2} y={7} width={20} height={4} rx={1} fill="#B5307A" opacity={0.7} />
        <path d="M12 7v14" stroke="#FFFFFF" strokeWidth={2} />
        <path d="M12 7C9 2 5 4 7 6c1 1 3 1 5 1ZM12 7c3-5 7-3 5-1-1 1-3 1-5 1Z" fill="#B5307A" />
      </Icon>
    ),
  },
  {
    label: "Batch activities",
    icon: ({ className }) => (
      <Icon className={className}>
        <path d="M5 2v20" stroke="#3B1F5C" strokeWidth={2.2} strokeLinecap="round" />
        <path d="M6 3l15 5-15 5Z" fill="#3B1F5C" />
        <path d="M8.5 6.3v3.4" stroke="#FFFFFF" strokeWidth={1.4} />
      </Icon>
    ),
  },
];
