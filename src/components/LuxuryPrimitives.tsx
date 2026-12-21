import React from 'react';

export const GoldOrnamentDivider: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <div
    aria-hidden="true"
    className={`flex items-center gap-1.5 min-w-[32px] flex-1 ${className}`}
  >
    <span className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-400/60 to-amber-300/90" />
    <span className="w-1.5 h-1.5 rotate-45 border border-amber-300/85 bg-amber-300/20 shrink-0" />
    <span className="w-2.5 h-2.5 rotate-45 border border-amber-200 bg-gradient-to-br from-amber-200/80 to-amber-500/40 shadow-[0_0_8px_rgba(245,204,110,0.65)] shrink-0" />
    <span className="w-1.5 h-1.5 rotate-45 border border-amber-300/85 bg-amber-300/20 shrink-0" />
    <span className="h-px flex-1 bg-gradient-to-l from-transparent via-amber-400/60 to-amber-300/90" />
  </div>
);

/**
 * Custom Royal 3D-Styled Winged FK Crown Logo Crest (Inline Vector)
 * Lightweight, infinitely sharp on 4K / Retina mobile screens.
 */
export const RoyalCrownCrest: React.FC<{ className?: string }> = ({
  className = 'w-9 h-9',
}) => (
  <svg
    viewBox="0 0 64 56"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 drop-shadow-[0_0_12px_rgba(244,206,116,0.55)] ${className}`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="fkGoldMain" x1="0" y1="0" x2="64" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFF7D6" />
        <stop offset="40%" stopColor="#F2C864" />
        <stop offset="78%" stopColor="#C18824" />
        <stop offset="100%" stopColor="#7C510F" />
      </linearGradient>
      <linearGradient id="fkGoldWing" x1="0" y1="18" x2="28" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFE9A3" />
        <stop offset="100%" stopColor="#A66E17" />
      </linearGradient>
    </defs>
    {/* Left & Right subtle royal wings */}
    <path
      d="M5 24C10 25 14 27 18 31C13 30 9 30 6 31C10 34 15 36 19 38C14 39 11 40 9 41C14 44 19 45 24 44"
      stroke="url(#fkGoldWing)"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.92"
    />
    <path
      d="M59 24C54 25 50 27 46 31C51 30 55 30 58 31C54 34 49 36 45 38C50 39 53 40 55 41C50 44 45 45 40 44"
      stroke="url(#fkGoldWing)"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.92"
    />
    {/* Crown */}
    <path
      d="M19 22L23 11L32 18L41 11L45 22H19Z"
      fill="url(#fkGoldMain)"
      stroke="#FFF3C8"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <circle cx="32" cy="7.5" r="2.2" fill="#FFF2C2" />
    <circle cx="22.5" cy="9.5" r="1.5" fill="#F6D57E" />
    <circle cx="41.5" cy="9.5" r="1.5" fill="#F6D57E" />
    {/* Crest Shield Base */}
    <rect
      x="18"
      y="24"
      width="28"
      height="22"
      rx="6"
      fill="#100B1C"
      stroke="url(#fkGoldMain)"
      strokeWidth="2"
    />
    {/* Monogram FK */}
    <text
      x="32"
      y="40.5"
      textAnchor="middle"
      fontFamily="Cinzel, Georgia, serif"
      fontWeight="800"
      fontSize="15.5"
      fill="url(#fkGoldMain)"
      letterSpacing="0.5"
    >
      FK
    </text>
  </svg>
);

const PARTICLES = [
  { left: '8%', top: '14%', size: 2.5, delay: '0s', dur: '7s' },
  { left: '22%', top: '38%', size: 2, delay: '1.4s', dur: '8s' },
  { left: '36%', top: '20%', size: 3, delay: '0.7s', dur: '6.5s' },
  { left: '54%', top: '62%', size: 2, delay: '2.1s', dur: '7.5s' },
  { left: '68%', top: '18%', size: 2.5, delay: '0.3s', dur: '6.8s' },
  { left: '84%', top: '42%', size: 3, delay: '1.8s', dur: '7.2s' },
  { left: '92%', top: '76%', size: 2, delay: '0.9s', dur: '8.4s' },
  { left: '14%', top: '72%', size: 2, delay: '2.6s', dur: '7.8s' },
];

export const GoldenParticlesField: React.FC = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none fixed inset-0 z-0 overflow-hidden hidden dark:block"
  >
    {PARTICLES.map((p, idx) => (
      <span
        key={idx}
        className="absolute rounded-full bg-gradient-to-br from-[#FFF4C8] to-[#D9A23C] shadow-[0_0_8px_rgba(244,206,116,0.9)] animate-gold-particle"
        style={{
          left: p.left,
          top: p.top,
          width: `${p.size}px`,
          height: `${p.size}px`,
          animationDelay: p.delay,
          animationDuration: p.dur,
        }}
      />
    ))}
  </div>
);

interface HexMedallionProps {
  variant: 'gold' | 'violet' | 'dual';
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
  className?: string;
}

export const HexMedallion: React.FC<HexMedallionProps> = ({
  variant,
  size = 'md',
  children,
  className = '',
}) => {
  const outerSize =
    size === 'sm'
      ? 'w-11 h-11 sm:w-12 sm:h-12'
      : size === 'lg'
      ? 'w-16 h-16 sm:w-18 sm:h-18'
      : 'w-14 h-14 sm:w-16 sm:h-16';

  const outerCls =
    variant === 'violet'
      ? 'fk-hex-outer-violet'
      : variant === 'dual'
      ? 'fk-hex-outer-dual'
      : 'fk-hex-outer-gold';

  const innerCls =
    variant === 'violet' ? 'fk-hex-inner-violet' : 'fk-hex-inner-gold';

  return (
    <div
      className={`relative ${outerSize} shrink-0 flex items-center justify-center transition-transform duration-200 ${className}`}
    >
      <div className={`w-full h-full p-[3px] fk-hex-wrap ${outerCls}`}>
        <div className="w-full h-full p-[2px] fk-hex-wrap bg-[#0d0818]">
          <div
            className={`w-full h-full p-[1.5px] fk-hex-wrap ${
              variant === 'violet'
                ? 'bg-gradient-to-b from-purple-200/80 via-purple-500/60 to-purple-900/90'
                : 'bg-gradient-to-b from-amber-100/85 via-amber-400/65 to-amber-900/90'
            }`}
          >
            <div
              className={`w-full h-full fk-hex-wrap ${innerCls} flex items-center justify-center relative`}
            >
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
