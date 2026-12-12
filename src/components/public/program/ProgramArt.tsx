// The Program page's "Good to know" art: the dinner table, a medal, a gift.

export const DinnerArt = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 220 170" aria-hidden>
    <rect x="6" y="138" width="208" height="16" rx="4" fill="#B8541F" />
    <path d="M12 146l8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6" fill="none" stroke="#E5C27A" strokeWidth="2.5" />
    <ellipse cx="110" cy="96" rx="70" ry="40" fill="#FFF6E4" />
    <ellipse cx="110" cy="96" rx="70" ry="40" fill="none" stroke="#C9962B" strokeWidth="5" />
    <ellipse cx="110" cy="96" rx="52" ry="28" fill="none" stroke="#EBD9BC" strokeWidth="2" />
    <path d="M80 98C80 74 108 70 112 92Z" fill="#FFFFFF" stroke="#E3D7C8" strokeWidth="2" />
    <path d="M112 100C114 84 134 80 142 90C146 96 140 104 128 104Z" fill="#6B1E2A" />
    <circle cx="124" cy="88" r="3" fill="#B8541F" />
    <path d="M94 106C104 110 124 112 136 106" stroke="#2F5233" strokeWidth="6" strokeLinecap="round" fill="none" />
    <path d="M20 50V128M14 50V74M26 50V74M14 74Q20 82 26 74" stroke="#7A4A2A" strokeWidth="4" strokeLinecap="round" fill="none" />
    <ellipse cx="200" cy="64" rx="9" ry="14" fill="#7A4A2A" />
    <path d="M200 76V128" stroke="#7A4A2A" strokeWidth="5" strokeLinecap="round" />
    <path d="M108 40C102 30 112 26 106 16M122 42C116 30 128 26 120 14" stroke="#FFF3CC" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.8" />
  </svg>
);

export const MedalArt = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 140 170" aria-hidden>
    <path d="M34 6H62L84 70H56Z" fill="#1F6F78" />
    <path d="M106 6H78L56 70H84Z" fill="#B8541F" />
    <path d="M44 14l10 30M96 14l-10 30" stroke="#E5C27A" strokeWidth="3" strokeDasharray="5 4" />
    <circle cx="70" cy="110" r="48" fill="#C9962B" />
    <circle cx="70" cy="110" r="38" fill="#E8B931" />
    <path d="M70 86L77 102L94 103L81 114L85 131L70 122L55 131L59 114L46 103L63 102Z" fill="#6B1E2A" />
    <path d="M36 102a36 36 0 0 1 18 -26" stroke="#FFF3CC" strokeWidth="4" fill="none" strokeLinecap="round" />
  </svg>
);

export const GiftArt = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 170 170" aria-hidden>
    <rect x="22" y="70" width="126" height="88" rx="8" fill="#6B1E2A" />
    <rect x="14" y="52" width="142" height="28" rx="6" fill="#8C2A3C" />
    <rect x="76" y="52" width="18" height="106" fill="#C9962B" />
    <path d="M22 112H148" stroke="#C9962B" strokeWidth="10" />
    <path d="M85 52C60 20 34 30 46 46C54 56 74 54 85 52Z" fill="#E8B931" />
    <path d="M85 52C110 20 136 30 124 46C116 56 96 54 85 52Z" fill="#E8B931" />
    <path d="M30 130l10 -8 10 8 10 -8 10 8" stroke="#E5C27A" strokeWidth="3" fill="none" />
    <path d="M100 130l10 -8 10 8 10 -8 10 8" stroke="#E5C27A" strokeWidth="3" fill="none" />
  </svg>
);
