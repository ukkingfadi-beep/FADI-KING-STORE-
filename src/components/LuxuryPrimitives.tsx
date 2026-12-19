import React from 'react';

export const GoldOrnamentDivider: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <div
    aria-hidden="true"
    className={`flex items-center gap-1.5 min-w-[40px] flex-1 ${className}`}
  >
    <span className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-400/55 to-amber-300/80" />
    <span className="w-1.5 h-1.5 rotate-45 border border-amber-300/85 bg-amber-300/20 shrink-0" />
    <span className="w-2.5 h-2.5 rotate-45 border border-amber-200 bg-gradient-to-br from-amber-200/80 to-amber-500/40 shadow-[0_0_8px_rgba(245,204,110,0.65)] shrink-0" />
    <span className="w-1.5 h-1.5 rotate-45 border border-amber-300/85 bg-amber-300/20 shrink-0" />
    <span className="h-px flex-1 bg-gradient-to-l from-transparent via-amber-400/55 to-amber-300/80" />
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
      {/* Outer beveled metallic polygon */}
      <div className={`w-full h-full p-[3px] fk-hex-wrap ${outerCls}`}>
        {/* Recessed dark metallic rim gap */}
        <div className="w-full h-full p-[2px] fk-hex-wrap bg-[#0d0818]">
          {/* Thin inner specular ring */}
          <div
            className={`w-full h-full p-[1.5px] fk-hex-wrap ${
              variant === 'violet'
                ? 'bg-gradient-to-b from-purple-200/80 via-purple-500/60 to-purple-900/90'
                : 'bg-gradient-to-b from-amber-100/85 via-amber-400/65 to-amber-900/90'
            }`}
          >
            {/* Deep recessed jewel core */}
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
