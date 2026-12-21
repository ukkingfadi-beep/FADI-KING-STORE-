import React from 'react';

export const HeroSimChipArt: React.FC<{ className?: string }> = ({ className = 'w-32 h-32' }) => (
  <svg
    viewBox="0 0 220 220"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="simGlowCore" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#F8D878" stopOpacity="0.48" />
        <stop offset="48%" stopColor="#46D6E8" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#0D1220" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="goldChipPlate" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFF2BF" />
        <stop offset="35%" stopColor="#E9BA56" />
        <stop offset="72%" stopColor="#B87E1E" />
        <stop offset="100%" stopColor="#FCE094" />
      </linearGradient>
      <linearGradient id="goldChipBevel" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#8E5F13" />
        <stop offset="50%" stopColor="#F6D47A" />
        <stop offset="100%" stopColor="#6D4508" />
      </linearGradient>
      <linearGradient id="traceGold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFE9A3" />
        <stop offset="100%" stopColor="#D19833" />
      </linearGradient>
      <linearGradient id="traceCyan" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#67E8F9" />
        <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.35" />
      </linearGradient>
    </defs>

    {/* Ambient halo */}
    <circle cx="110" cy="110" r="102" fill="url(#simGlowCore)" />

    {/* Outer segmented orbital arcs */}
    <path
      d="M36 68 A84 84 0 0 1 88 29"
      stroke="url(#traceCyan)"
      strokeWidth="2"
      strokeLinecap="round"
      opacity="0.7"
    />
    <path
      d="M134 29 A84 84 0 0 1 187 72"
      stroke="url(#traceGold)"
      strokeWidth="2"
      strokeLinecap="round"
      opacity="0.78"
    />
    <path
      d="M188 148 A84 84 0 0 1 132 191"
      stroke="url(#traceCyan)"
      strokeWidth="2"
      strokeLinecap="round"
      opacity="0.65"
    />
    <path
      d="M86 191 A84 84 0 0 1 32 146"
      stroke="url(#traceGold)"
      strokeWidth="2"
      strokeLinecap="round"
      opacity="0.7"
    />
    <circle
      cx="110"
      cy="110"
      r="76"
      stroke="#5CE1F2"
      strokeOpacity="0.22"
      strokeWidth="1.2"
      strokeDasharray="6 8"
    />

    {/* Radiating PCB circuit traces — Top */}
    {[86, 98, 110, 122, 134].map((x, i) => {
      const len = i === 2 ? 44 : i === 1 || i === 3 ? 38 : 30;
      const spread = (i - 2) * 10;
      const isCyan = i % 2 === 1;
      return (
        <g key={`t-${x}`}>
          <path
            d={`M${x} 74 L${x} ${74 - len * 0.52} L${x + spread} ${74 - len}`}
            stroke={isCyan ? '#58E4F7' : '#F2CA69'}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.92"
          />
          <circle
            cx={x + spread}
            cy={74 - len}
            r="3"
            fill="#0D1220"
            stroke={isCyan ? '#7CF0FF' : '#FFE7A0'}
            strokeWidth="1.8"
          />
        </g>
      );
    })}

    {/* Radiating PCB circuit traces — Bottom */}
    {[86, 98, 110, 122, 134].map((x, i) => {
      const len = i === 2 ? 44 : i === 1 || i === 3 ? 38 : 30;
      const spread = (i - 2) * 10;
      const isCyan = i % 2 === 1;
      return (
        <g key={`b-${x}`}>
          <path
            d={`M${x} 146 L${x} ${146 + len * 0.52} L${x + spread} ${146 + len}`}
            stroke={isCyan ? '#58E4F7' : '#F2CA69'}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.92"
          />
          <circle
            cx={x + spread}
            cy={146 + len}
            r="3"
            fill="#0D1220"
            stroke={isCyan ? '#7CF0FF' : '#FFE7A0'}
            strokeWidth="1.8"
          />
        </g>
      );
    })}

    {/* Radiating PCB circuit traces — Left */}
    {[86, 98, 110, 122, 134].map((y, i) => {
      const len = i === 2 ? 44 : i === 1 || i === 3 ? 38 : 30;
      const spread = (i - 2) * 10;
      const isCyan = i % 2 === 1;
      return (
        <g key={`l-${y}`}>
          <path
            d={`M74 ${y} L${74 - len * 0.52} ${y} L${74 - len} ${y + spread}`}
            stroke={isCyan ? '#58E4F7' : '#F2CA69'}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.92"
          />
          <circle
            cx={74 - len}
            cy={y + spread}
            r="3"
            fill="#0D1220"
            stroke={isCyan ? '#7CF0FF' : '#FFE7A0'}
            strokeWidth="1.8"
          />
        </g>
      );
    })}

    {/* Radiating PCB circuit traces — Right */}
    {[86, 98, 110, 122, 134].map((y, i) => {
      const len = i === 2 ? 44 : i === 1 || i === 3 ? 38 : 30;
      const spread = (i - 2) * 10;
      const isCyan = i % 2 === 1;
      return (
        <g key={`r-${y}`}>
          <path
            d={`M146 ${y} L${146 + len * 0.52} ${y} L${146 + len} ${y + spread}`}
            stroke={isCyan ? '#58E4F7' : '#F2CA69'}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.92"
          />
          <circle
            cx={146 + len}
            cy={y + spread}
            r="3"
            fill="#0D1220"
            stroke={isCyan ? '#7CF0FF' : '#FFE7A0'}
            strokeWidth="1.8"
          />
        </g>
      );
    })}

    {/* Corner diagonal traces */}
    {[
      [78, 78, 48, 48],
      [142, 78, 172, 48],
      [78, 142, 48, 172],
      [142, 142, 172, 172],
    ].map(([x1, y1, x2, y2], idx) => (
      <g key={`d-${idx}`}>
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={idx % 2 === 0 ? '#F2CA69' : '#58E4F7'}
          strokeWidth="1.6"
          strokeOpacity="0.82"
        />
        <circle
          cx={x2}
          cy={y2}
          r="2.8"
          fill={idx % 2 === 0 ? '#FFE7A0' : '#7CF0FF'}
        />
      </g>
    ))}

    {/* Outer metallic chip frame */}
    <rect
      x="68"
      y="68"
      width="84"
      height="84"
      rx="16"
      fill="url(#goldChipBevel)"
      stroke="#FFE9A3"
      strokeOpacity="0.7"
      strokeWidth="1.4"
    />
    {/* Inner dark groove */}
    <rect x="74" y="74" width="72" height="72" rx="12" fill="#231807" />
    {/* Brushed golden SIM contact plate */}
    <rect
      x="78"
      y="78"
      width="64"
      height="64"
      rx="10"
      fill="url(#goldChipPlate)"
      stroke="#FFF3CA"
      strokeOpacity="0.65"
      strokeWidth="1"
    />
    {/* Engraved SIM contact geometry */}
    <rect
      x="96"
      y="94"
      width="28"
      height="32"
      rx="6"
      fill="none"
      stroke="#744C0C"
      strokeWidth="2.4"
    />
    <path
      d="M78 102 H96 M78 118 H96 M124 102 H142 M124 118 H142 M110 78 V94 M110 126 V142"
      stroke="#744C0C"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path
      d="M96 106 L108 118 M124 106 L112 118"
      stroke="#8F6114"
      strokeWidth="1.4"
      strokeOpacity="0.45"
    />
    {/* Specular gleam */}
    <path
      d="M84 84 L112 84 L84 112 Z"
      fill="#FFFFFF"
      opacity="0.22"
    />
  </svg>
);

export const VipHexBadge: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="vipHexBorder" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#6EE7B7" />
        <stop offset="50%" stopColor="#C084FC" />
        <stop offset="100%" stopColor="#38BDF8" />
      </linearGradient>
      <linearGradient id="vipHexBg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#311C59" />
        <stop offset="100%" stopColor="#141827" />
      </linearGradient>
    </defs>
    <polygon
      points="18,2 32,10 32,26 18,34 4,26 4,10"
      fill="url(#vipHexBg)"
      stroke="url(#vipHexBorder)"
      strokeWidth="2.2"
    />
    <text
      x="18"
      y="21.5"
      textAnchor="middle"
      fontSize="9.5"
      fontWeight="800"
      fill="#FFFFFF"
      fontFamily="Plus Jakarta Sans, sans-serif"
      letterSpacing="0.4"
    >
      VIP
    </text>
  </svg>
);

export const TileKeyIcon: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="keyGoldGrad" x1="6" y1="8" x2="40" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFF0B8" />
        <stop offset="48%" stopColor="#E9B954" />
        <stop offset="100%" stopColor="#A6701A" />
      </linearGradient>
    </defs>
    <g filter="drop-shadow(0 4px 10px rgba(233,185,84,0.45))">
      <circle cx="30" cy="17" r="9.5" fill="url(#keyGoldGrad)" />
      <circle cx="32.5" cy="14.5" r="3" fill="#2A1D08" />
      <path
        d="M23.5 23.5 L11.5 35.5 L15 39 L19 35 L21.5 37.5 L25 34 L22.5 31.5 L27 27 Z"
        fill="url(#keyGoldGrad)"
      />
      <path
        d="M12.5 34.5 L24.5 22.5"
        stroke="#FFF8DC"
        strokeOpacity="0.65"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </g>
  </svg>
);

export const TileStreamIcon: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="streamVioletGrad" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E9D5FF" />
        <stop offset="48%" stopColor="#A855F7" />
        <stop offset="100%" stopColor="#6D28D9" />
      </linearGradient>
    </defs>
    <g filter="drop-shadow(0 4px 12px rgba(168,85,247,0.55))">
      <path
        d="M14.5 14.5 A14 14 0 0 0 14.5 33.5"
        stroke="url(#streamVioletGrad)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M9.5 9.5 A21 21 0 0 0 9.5 38.5"
        stroke="url(#streamVioletGrad)"
        strokeWidth="2.8"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d="M33.5 14.5 A14 14 0 0 1 33.5 33.5"
        stroke="url(#streamVioletGrad)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M38.5 9.5 A21 21 0 0 1 38.5 38.5"
        stroke="url(#streamVioletGrad)"
        strokeWidth="2.8"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d="M21 17.5 L30.5 24 L21 30.5 Z"
        fill="url(#streamVioletGrad)"
        stroke="#F5E8FF"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </g>
  </svg>
);

export const TileWalletIcon: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="walletCyanTop" x1="8" y1="10" x2="36" y2="20" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#A5F3FC" />
        <stop offset="100%" stopColor="#22D3EE" />
      </linearGradient>
      <linearGradient id="walletCyanBody" x1="8" y1="15" x2="40" y2="39" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#67E8F9" />
        <stop offset="55%" stopColor="#06B6D4" />
        <stop offset="100%" stopColor="#0E7490" />
      </linearGradient>
    </defs>
    <g filter="drop-shadow(0 4px 12px rgba(34,211,238,0.45))">
      <rect x="9" y="12" width="27" height="10" rx="4" fill="url(#walletCyanTop)" opacity="0.88" />
      <rect x="7" y="15" width="33" height="23" rx="6" fill="url(#walletCyanBody)" />
      <rect
        x="29"
        y="22.5"
        width="13"
        height="8"
        rx="4"
        fill="#A5F3FC"
        stroke="#0E7490"
        strokeWidth="1.2"
      />
      <circle cx="33.5" cy="26.5" r="1.9" fill="#083344" />
      <path d="M12 18.5 H31" stroke="#E0FCFF" strokeOpacity="0.45" strokeWidth="1.4" strokeLinecap="round" />
    </g>
  </svg>
);

export const TileSupportIcon: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="supportCoralGrad" x1="10" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FED7AA" />
        <stop offset="48%" stopColor="#FB7185" />
        <stop offset="100%" stopColor="#E11D48" />
      </linearGradient>
    </defs>
    <g filter="drop-shadow(0 4px 12px rgba(251,113,133,0.42))">
      <path
        d="M12 25 C12 16 17.4 10 24 10 C30.6 10 36 16 36 25"
        stroke="url(#supportCoralGrad)"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <rect x="9" y="22" width="7.5" height="12" rx="3.75" fill="url(#supportCoralGrad)" />
      <rect x="31.5" y="22" width="7.5" height="12" rx="3.75" fill="url(#supportCoralGrad)" />
      <path
        d="M35 32 C35 36.5 31 38.5 26 38.5"
        stroke="url(#supportCoralGrad)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="24.5" cy="38.5" r="2.6" fill="#FECDD3" />
    </g>
  </svg>
);

export const BanReportShieldIcon: React.FC<{ className?: string }> = ({
  className = 'w-14 h-14',
}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="banShieldOuter" x1="12" y1="6" x2="52" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FCA5A5" />
        <stop offset="48%" stopColor="#E11D48" />
        <stop offset="100%" stopColor="#7F1D1D" />
      </linearGradient>
      <linearGradient id="banShieldInner" x1="16" y1="12" x2="48" y2="50" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#F87171" />
        <stop offset="100%" stopColor="#991B1B" />
      </linearGradient>
      <linearGradient id="warnGoldTri" x1="40" y1="32" x2="58" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>
    </defs>
    <g filter="drop-shadow(0 6px 14px rgba(225,29,72,0.45))">
      <path
        d="M32 6 L52 14 V30 C52 43.5 43.5 52.8 32 58 C20.5 52.8 12 43.5 12 30 V14 L32 6 Z"
        fill="url(#banShieldOuter)"
        stroke="#FECACA"
        strokeWidth="1.5"
      />
      <path
        d="M32 10.5 L47.5 17 V29.5 C47.5 40.5 40.5 48.2 32 52.8 C23.5 48.2 16.5 40.5 16.5 29.5 V17 L32 10.5 Z"
        fill="url(#banShieldInner)"
      />
      <circle cx="32" cy="30" r="10.5" stroke="#FFFFFF" strokeWidth="3.5" fill="none" />
      <line x1="24.8" y1="22.8" x2="39.2" y2="37.2" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
    </g>
    {/* Warning triangle badge */}
    <g filter="drop-shadow(0 3px 6px rgba(0,0,0,0.65))">
      <path
        d="M47 33 L58 52 H36 L47 33 Z"
        fill="url(#warnGoldTri)"
        stroke="#451A03"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <line x1="47" y1="40" x2="47" y2="46" stroke="#1C1917" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="47" cy="49.2" r="1.4" fill="#1C1917" />
    </g>
  </svg>
);

export const VpnWingShieldIcon: React.FC<{ className?: string }> = ({
  className = 'w-14 h-14',
}) => (
  <svg viewBox="0 0 72 64" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="vpnGoldGrad" x1="6" y1="10" x2="66" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFF2BF" />
        <stop offset="50%" stopColor="#E6B650" />
        <stop offset="100%" stopColor="#9A6B19" />
      </linearGradient>
      <linearGradient id="vpnTealShield" x1="22" y1="12" x2="50" y2="52" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#67E8F9" />
        <stop offset="52%" stopColor="#0891B2" />
        <stop offset="100%" stopColor="#0F4C5C" />
      </linearGradient>
    </defs>
    <g filter="drop-shadow(0 6px 14px rgba(34,211,238,0.4))">
      {/* Left metallic gold wing */}
      <path
        d="M21 20 L4 14 C7 20 11 23 18 24 L6 23 C9 28 14 30 20 30 L10 31 C13 35 17 37 22 36 Z"
        fill="url(#vpnGoldGrad)"
      />
      {/* Right metallic gold wing */}
      <path
        d="M51 20 L68 14 C65 20 61 23 54 24 L66 23 C63 28 58 30 52 30 L62 31 C59 35 55 37 50 36 Z"
        fill="url(#vpnGoldGrad)"
      />
      {/* Shield */}
      <path
        d="M36 8 L53 15 V30 C53 42.5 45.8 51.4 36 56 C26.2 51.4 19 42.5 19 30 V15 L36 8 Z"
        fill="url(#vpnTealShield)"
        stroke="url(#vpnGoldGrad)"
        strokeWidth="2.8"
      />
      <path
        d="M36 13 L48 18 V29.5 C48 39 42.8 46.2 36 50 C29.2 46.2 24 39 24 29.5 V18 L36 13 Z"
        fill="none"
        stroke="#CFFAFE"
        strokeOpacity="0.4"
        strokeWidth="1.2"
      />
      <text
        x="36"
        y="36"
        textAnchor="middle"
        fontSize="12.5"
        fontWeight="900"
        fill="#FFFFFF"
        fontFamily="Plus Jakarta Sans, sans-serif"
        letterSpacing="0.8"
      >
        VPN
      </text>
      <circle cx="36" cy="21" r="2.2" fill="#FFE8A3" />
    </g>
  </svg>
);

export const UnbanPhoneLockIcon: React.FC<{ className?: string }> = ({
  className = 'w-14 h-14',
}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="unbanGoldFrame" x1="22" y1="6" x2="54" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFF2C2" />
        <stop offset="50%" stopColor="#E4B44F" />
        <stop offset="100%" stopColor="#9A6816" />
      </linearGradient>
      <linearGradient id="unbanLockBody" x1="12" y1="26" x2="36" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FDE68A" />
        <stop offset="55%" stopColor="#D99B2B" />
        <stop offset="100%" stopColor="#854D0E" />
      </linearGradient>
    </defs>
    <g filter="drop-shadow(0 6px 14px rgba(233,185,84,0.38))">
      {/* Smartphone */}
      <rect
        x="26"
        y="8"
        width="26"
        height="46"
        rx="5.5"
        fill="#1E2433"
        stroke="url(#unbanGoldFrame)"
        strokeWidth="2.8"
      />
      <rect x="30" y="13" width="18" height="33" rx="2.5" fill="#0F1420" />
      <circle cx="39" cy="50" r="1.8" fill="#F6D884" />
      {/* Unlocked gold padlock */}
      <path
        d="M15 28 V21 C15 16.6 18.6 13 23 13 C26.6 13 29.6 15.4 30.6 18.8"
        stroke="url(#unbanGoldFrame)"
        strokeWidth="3.8"
        strokeLinecap="round"
        fill="none"
      />
      <rect
        x="11"
        y="27"
        width="24"
        height="20"
        rx="4.5"
        fill="url(#unbanLockBody)"
        stroke="#FFF4CC"
        strokeOpacity="0.55"
        strokeWidth="1.2"
      />
      <circle cx="23" cy="35.5" r="2.8" fill="#2A1A06" />
      <path d="M23 37 V42" stroke="#2A1A06" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  </svg>
);

export const MobileLockShieldIcon: React.FC<{ className?: string }> = ({
  className = 'w-14 h-14',
}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="mlShieldGold" x1="12" y1="6" x2="52" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFF2C2" />
        <stop offset="50%" stopColor="#E4B44F" />
        <stop offset="100%" stopColor="#9A6816" />
      </linearGradient>
      <linearGradient id="mlShieldCyan" x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#67E8F9" />
        <stop offset="52%" stopColor="#0E7490" />
        <stop offset="100%" stopColor="#164E63" />
      </linearGradient>
    </defs>
    <g filter="drop-shadow(0 6px 14px rgba(56,189,248,0.4))">
      <path
        d="M32 6 L52 14 V30 C52 43.5 43.5 52.8 32 58 C20.5 52.8 12 43.5 12 30 V14 L32 6 Z"
        fill="url(#mlShieldCyan)"
        stroke="url(#mlShieldGold)"
        strokeWidth="3"
      />
      <path
        d="M32 11.5 L47 17.5 V29.5 C47 40 40.5 47.4 32 51.8 C23.5 47.4 17 40 17 29.5 V17.5 L32 11.5 Z"
        fill="none"
        stroke="#CFFAFE"
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />
      {/* Padlock inside */}
      <path
        d="M26 28 V23 C26 19.7 28.7 17 32 17 C35.3 17 38 19.7 38 23 V28"
        stroke="#FFF0BE"
        strokeWidth="3.2"
        strokeLinecap="round"
        fill="none"
      />
      <rect
        x="22.5"
        y="27"
        width="19"
        height="16"
        rx="3.8"
        fill="url(#mlShieldGold)"
        stroke="#FFF6D6"
        strokeOpacity="0.65"
        strokeWidth="1"
      />
      <circle cx="32" cy="34" r="2.2" fill="#0F2A33" />
      <path d="M32 35.5 V39" stroke="#0F2A33" strokeWidth="2.1" strokeLinecap="round" />
    </g>
  </svg>
);
