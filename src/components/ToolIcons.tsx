import React, { useId } from 'react';
import type { Product } from '../types';

export type ToolIconKind =
  | 'sim_lookup'
  | 'ban_report'
  | 'vpn_shield'
  | 'unban_lock'
  | 'mobile_lock'
  | 'data_recovery'
  | 'video_download'
  | 'call_recorder'
  | 'security_scanner'
  | 'terminal_script'
  | 'osint_radar'
  | 'vip_key'
  | 'network_proxy'
  | 'android_apk'
  | 'default_vip';

/**
 * Classifies any product into a distinct matching 4K SVG icon based on its
 * title, tags, category slug, and description so no tool ever gets a generic
 * or mismatched placeholder.
 */
export function getToolIconKind(product: Partial<Product>): ToolIconKind {
  const hay = `${product.title || ''} ${product.tags || ''} ${product.category_slug || ''} ${product.description || ''}`.toLowerCase();
  const titleTags = `${product.title || ''} ${product.tags || ''}`.toLowerCase();

  if (
    titleTags.includes('permanent number unban') ||
    titleTags.includes('number unban') ||
    titleTags.includes('unban') ||
    titleTags.includes('unburn') ||
    titleTags.includes('appeal')
  ) {
    return 'unban_lock';
  }
  if (titleTags.includes('number ban') || titleTags.includes('ban report') || titleTags.includes('report workflow')) {
    return 'ban_report';
  }
  if (titleTags.includes('sim database') || titleTags.includes('sim data') || titleTags.includes('prefix lookup') || titleTags.includes('carrier')) {
    return 'sim_lookup';
  }
  if (titleTags.includes('free internet') || titleTags.includes('vpn') || titleTags.includes('tunnel')) {
    return 'vpn_shield';
  }
  if (titleTags.includes('mobilelock') || titleTags.includes('mobile lock') || titleTags.includes('screen lock') || titleTags.includes('prank lock')) {
    return 'mobile_lock';
  }
  if (titleTags.includes('data recover') || titleTags.includes('file recovery') || titleTags.includes('restore') || titleTags.includes('backup')) {
    return 'data_recovery';
  }
  if (titleTags.includes('video download') || titleTags.includes('media saver') || titleTags.includes('downloader') || titleTags.includes('reels') || titleTags.includes('tiktok')) {
    return 'video_download';
  }
  if (titleTags.includes('call recorder') || titleTags.includes('audio recorder') || titleTags.includes('voice recorder') || titleTags.includes('audio capture')) {
    return 'call_recorder';
  }
  if (hay.includes('osint') || hay.includes('radar') || hay.includes('recon') || hay.includes('tracker') || hay.includes('lookup') || hay.includes('finder')) {
    return 'osint_radar';
  }
  if (hay.includes('script') || hay.includes('python') || hay.includes('pyrecon') || hay.includes('bash') || hay.includes('cli') || hay.includes('automation') || hay.includes('bot')) {
    return 'terminal_script';
  }
  if (hay.includes('proxy') || hay.includes('dns') || hay.includes('firewall') || hay.includes('wifi') || hay.includes('network')) {
    return 'network_proxy';
  }
  if (hay.includes('key') || hay.includes('license') || hay.includes('token') || hay.includes('pass') || product.purchase_mode === 'password') {
    return 'vip_key';
  }
  if (hay.includes('hack') || hay.includes('pentest') || hay.includes('security') || hay.includes('audit') || hay.includes('scan') || hay.includes('netprobe') || hay.includes('cyber')) {
    return 'security_scanner';
  }
  if (hay.includes('apk') || hay.includes('android') || hay.includes('app') || hay.includes('mod') || hay.includes('mobile') || hay.includes('suite')) {
    return 'android_apk';
  }
  return 'default_vip';
}

export function isKnownSvgToolKind(kind: ToolIconKind): boolean {
  return (
    kind === 'ban_report' ||
    kind === 'vpn_shield' ||
    kind === 'unban_lock' ||
    kind === 'mobile_lock' ||
    kind === 'sim_lookup' ||
    kind === 'data_recovery' ||
    kind === 'video_download' ||
    kind === 'call_recorder' ||
    kind === 'security_scanner' ||
    kind === 'terminal_script' ||
    kind === 'osint_radar' ||
    kind === 'vip_key' ||
    kind === 'network_proxy' ||
    kind === 'android_apk'
  );
}

/**
 * Returns true when a product's image URL is empty, looks like a placeholder,
 * or belongs to the core tool set with crisp bespoke SVG artwork.
 */
export function hasValidCustomImageUrl(url?: string | null): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  if (trimmed === '#' || trimmed === '/placeholder.png') return false;
  return true;
}

export const SimLookupHeroSvg: React.FC<{ className?: string }> = ({ className = 'w-full h-full' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 180 170" fill="none" className={`${className} overflow-visible`} aria-hidden="true">
      <defs>
        <radialGradient id={`gAura_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.65" />
          <stop offset="48%" stopColor="#1D4ED8" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#05060A" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`gCore_${uid}`} cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.92" />
          <stop offset="32%" stopColor="#0EA5E9" stopOpacity="0.72" />
          <stop offset="72%" stopColor="#1E3A8A" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#091538" stopOpacity="0.95" />
        </radialGradient>
        <linearGradient id={`sBody_${uid}`} x1="56" y1="36" x2="128" y2="128" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF6C4" />
          <stop offset="28%" stopColor="#F5C954" />
          <stop offset="65%" stopColor="#C98D19" />
          <stop offset="100%" stopColor="#805208" />
        </linearGradient>
        <linearGradient id={`sChip_${uid}`} x1="72" y1="68" x2="112" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0AD" />
          <stop offset="55%" stopColor="#DFAD38" />
          <stop offset="100%" stopColor="#8B5A0A" />
        </linearGradient>
        <linearGradient id={`oGold_${uid}`} x1="16" y1="126" x2="162" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" stopOpacity="0.2" />
          <stop offset="28%" stopColor="#FFF4B8" stopOpacity="1" />
          <stop offset="65%" stopColor="#F59E0B" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#FDE68A" stopOpacity="0.15" />
        </linearGradient>
      </defs>
      <circle cx="88" cy="82" r="76" fill={`url(#gAura_${uid})`} />
      <circle cx="86" cy="78" r="56" fill={`url(#gCore_${uid})`} stroke="#38BDF8" strokeWidth="1.2" strokeOpacity="0.65" />
      <ellipse cx="86" cy="78" rx="56" ry="20" stroke="#BAE6FD" strokeWidth="0.9" strokeOpacity="0.45" />
      <ellipse cx="86" cy="78" rx="56" ry="38" stroke="#7DD3FC" strokeWidth="0.8" strokeOpacity="0.32" />
      <ellipse cx="86" cy="78" rx="22" ry="56" stroke="#BAE6FD" strokeWidth="0.9" strokeOpacity="0.45" />
      <ellipse cx="86" cy="78" rx="42" ry="56" stroke="#7DD3FC" strokeWidth="0.8" strokeOpacity="0.32" />
      <line x1="30" y1="78" x2="142" y2="78" stroke="#E0F2FE" strokeWidth="0.8" strokeOpacity="0.4" />
      <line x1="86" y1="22" x2="86" y2="134" stroke="#E0F2FE" strokeWidth="0.8" strokeOpacity="0.4" />
      <g fill="#E0F2FE">
        <circle cx="52" cy="52" r="1.8" />
        <circle cx="118" cy="48" r="1.6" />
        <circle cx="44" cy="96" r="1.5" />
        <circle cx="128" cy="92" r="1.8" />
        <circle cx="72" cy="36" r="1.4" />
        <circle cx="106" cy="118" r="1.6" />
      </g>
      <path d="M24 106C16 78 66 52 126 52C152 52 164 62 158 76" stroke={`url(#oGold_${uid})`} strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
      <g transform="rotate(14 96 86)">
        <path d="M66 42H106L122 58V122C122 127 118 131 113 131H66C61 131 57 127 57 122V51C57 46 61 42 66 42Z" fill="#593604" transform="translate(-4 3)" opacity="0.72" />
        <path d="M66 42H106L122 58V122C122 127 118 131 113 131H66C61 131 57 127 57 122V51C57 46 61 42 66 42Z" fill={`url(#sBody_${uid})`} stroke="#FFF6C4" strokeWidth="1.6" />
        <path d="M63 45L88 45L59 95L59 52Z" fill="#FFFFFF" opacity="0.22" />
        <rect x="68" y="66" width="44" height="44" rx="6" fill={`url(#sChip_${uid})`} stroke="#6B4307" strokeWidth="1.6" />
        <path d="M68 81H83V66M112 81H97V66M68 95H83V110M112 95H97V110M83 81V95M97 81V95M83 88H97" stroke="#4B2E04" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="85.5" y="75" width="9" height="26" rx="2.5" stroke="#4B2E04" strokeWidth="1.6" fill="none" />
      </g>
      <path d="M158 76C150 98 98 118 46 116C26 115 20 109 24 106" stroke="#FEF08A" strokeWidth="6.5" strokeLinecap="round" opacity="0.26" />
      <path d="M158 76C150 98 98 118 46 116C26 115 20 109 24 106" stroke={`url(#oGold_${uid})`} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M148 83C128 99 88 113 48 112" stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round" opacity="0.9" />
      <circle cx="145" cy="87" r="2.2" fill="#FFFDE7" />
      <circle cx="34" cy="112" r="1.8" fill="#FEF08A" />
    </svg>
  );
};

export const ToolEmblemSvg: React.FC<{ kind: ToolIconKind; className?: string }> = ({
  kind,
  className = 'w-full h-full',
}) => {
  const uid = useId().replace(/:/g, '');

  switch (kind) {
    case 'sim_lookup':
      return <SimLookupHeroSvg className={className} />;

    case 'ban_report':
      return (
        <svg viewBox="0 0 92 92" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`brG_${uid}`} cx="50%" cy="52%" r="50%">
              <stop offset="0%" stopColor="#EF4444" stopOpacity="0.45" />
              <stop offset="55%" stopColor="#3B82F6" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#05060A" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`brB_${uid}`} x1="16" y1="16" x2="66" y2="82" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#D6945C" />
              <stop offset="100%" stopColor="#7C4720" />
            </linearGradient>
          </defs>
          <circle cx="46" cy="48" r="42" fill={`url(#brG_${uid})`} />
          <rect x="17" y="17" width="48" height="63" rx="8" fill={`url(#brB_${uid})`} stroke="#F5C48F" strokeWidth="1.4" />
          <rect x="22.5" y="24" width="37" height="50" rx="3" fill="#F8FAFC" />
          <rect x="31" y="11" width="20" height="11" rx="4" fill="#CBD5E1" stroke="#475569" strokeWidth="1.4" />
          <circle cx="41" cy="15.5" r="2" fill="#475569" />
          <rect x="27" y="30" width="18" height="3" rx="1.5" fill="#64748B" />
          <rect x="27" y="36" width="28" height="2.4" rx="1.2" fill="#CBD5E1" />
          <rect x="27" y="41" width="22" height="2.4" rx="1.2" fill="#CBD5E1" />
          <rect x="27.5" y="57" width="6" height="11" rx="1.4" fill="#2563EB" />
          <rect x="35.5" y="51" width="6" height="17" rx="1.4" fill="#F97316" />
          <rect x="43.5" y="46" width="6" height="22" rx="1.4" fill="#FACC15" />
          <rect x="51.5" y="49" width="5.5" height="19" rx="1.4" fill="#EF4444" />
          <circle cx="62" cy="67" r="13" fill="#22C55E" stroke="#DCFCE7" strokeWidth="2.2" />
          <path d="M56 67L60.2 71.2L68.5 62.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'vpn_shield':
      return (
        <svg viewBox="0 0 92 92" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`vA_${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.68" />
              <stop offset="100%" stopColor="#05060A" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`vG_${uid}`} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="35%" stopColor="#0EA5E9" />
              <stop offset="78%" stopColor="#1E3A8A" />
              <stop offset="100%" stopColor="#0B1330" />
            </radialGradient>
            <linearGradient id={`vS_${uid}`} x1="34" y1="26" x2="78" y2="78" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="55%" stopColor="#1D4ED8" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
          </defs>
          <circle cx="44" cy="46" r="42" fill={`url(#vA_${uid})`} />
          <circle cx="40" cy="46" r="28" fill={`url(#vG_${uid})`} stroke="#7DD3FC" strokeWidth="1.2" />
          <ellipse cx="40" cy="46" rx="28" ry="11" stroke="#E0F2FE" strokeWidth="1" opacity="0.55" />
          <ellipse cx="40" cy="46" rx="13" ry="28" stroke="#E0F2FE" strokeWidth="1" opacity="0.55" />
          <line x1="12" y1="46" x2="68" y2="46" stroke="#E0F2FE" strokeWidth="0.9" opacity="0.4" />
          <path d="M58 27L77 34V52C77 65 67.5 73 58 77C48.5 73 39 65 39 52V34L58 27Z" fill={`url(#vS_${uid})`} stroke="#FDE68A" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M58 31L73 36.5V51.5C73 61.5 65.5 68.2 58 71.8C50.5 68.2 43 61.5 43 51.5V36.5L58 31Z" stroke="#7DD3FC" strokeWidth="1" opacity="0.65" />
          <text x="58" y="55" textAnchor="middle" fill="#FFFFFF" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="900" fontSize="12" letterSpacing="0.5">
            VPN
          </text>
        </svg>
      );

    case 'unban_lock':
      return (
        <svg viewBox="0 0 92 92" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`lkA_${uid}`} cx="50%" cy="55%" r="50%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#05060A" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`sh_${uid}`} x1="26" y1="10" x2="66" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="45%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
            <linearGradient id={`lb_${uid}`} x1="20" y1="40" x2="72" y2="82" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFF08A" />
              <stop offset="45%" stopColor="#F5B82E" />
              <stop offset="100%" stopColor="#B46E0A" />
            </linearGradient>
            <clipPath id={`lc_${uid}`}>
              <rect x="20" y="40" width="52" height="39" rx="8" />
            </clipPath>
          </defs>
          <circle cx="46" cy="52" r="40" fill={`url(#lkA_${uid})`} />
          <path d="M30 43V27C30 18.2 37.2 11 46 11C54.8 11 62 18.2 62 27V36" stroke={`url(#sh_${uid})`} strokeWidth="8.5" strokeLinecap="round" />
          <path d="M30 43V27C30 18.2 37.2 11 46 11C54.8 11 62 18.2 62 27V36" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
          <rect x="20" y="40" width="52" height="39" rx="8" fill={`url(#lb_${uid})`} stroke="#FFF2A8" strokeWidth="1.6" />
          <g clipPath={`url(#lc_${uid})`} opacity="0.88">
            <path d="M14 72L30 56H38L22 72H14ZM16 84L46 54H54L24 84H16ZM32 84L62 54H70L40 84H32ZM48 84L78 54H84L56 84H48Z" fill="#18120B" />
          </g>
          <rect x="20" y="40" width="52" height="39" rx="8" stroke="#FFF2A8" strokeWidth="1.2" opacity="0.75" />
          <circle cx="46" cy="55" r="7" fill="#0C0A09" stroke="#FDE68A" strokeWidth="1.5" />
          <path d="M42.5 58L40.8 69H51.2L49.5 58Z" fill="#0C0A09" />
        </svg>
      );

    case 'mobile_lock':
      return (
        <svg viewBox="0 0 92 92" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`mpA_${uid}`} cx="50%" cy="55%" r="50%">
              <stop offset="0%" stopColor="#6366F1" stopOpacity="0.68" />
              <stop offset="55%" stopColor="#2563EB" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#05060A" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`mpS_${uid}`} x1="22" y1="14" x2="68" y2="82" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1D4ED8" />
              <stop offset="48%" stopColor="#0B1B4B" />
              <stop offset="100%" stopColor="#030712" />
            </linearGradient>
            <linearGradient id={`mpG_${uid}`} x1="34" y1="36" x2="58" y2="62" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFF5B8" />
              <stop offset="55%" stopColor="#F5B82E" />
              <stop offset="100%" stopColor="#9A640A" />
            </linearGradient>
          </defs>
          <circle cx="46" cy="48" r="40" fill={`url(#mpA_${uid})`} />
          <g transform="rotate(-10 46 46)">
            <rect x="24" y="10" width="44" height="72" rx="9" fill="#050814" stroke="#60A5FA" strokeWidth="2.4" />
            <rect x="28" y="14" width="36" height="64" rx="6" fill={`url(#mpS_${uid})`} stroke="#38BDF8" strokeWidth="1" />
            <rect x="40" y="17.5" width="12" height="2.4" rx="1.2" fill="#93C5FD" opacity="0.8" />
            <path d="M39 42V34C39 30.1 42.1 27 46 27C49.9 27 53 30.1 53 34V42" stroke="#FFF4B8" strokeWidth="3.2" strokeLinecap="round" />
            <rect x="35" y="40" width="22" height="19" rx="4" fill={`url(#mpG_${uid})`} stroke="#FFF4B8" strokeWidth="1.2" />
            <circle cx="46" cy="48" r="2.6" fill="#3B2304" />
            <path d="M44.6 49.5L44 54.5H48L47.4 49.5Z" fill="#3B2304" />
            <path d="M29 16L45 16L29 48Z" fill="#93C5FD" opacity="0.16" />
          </g>
        </svg>
      );

    case 'data_recovery':
      return (
        <svg viewBox="0 0 92 92" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`drA_${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#05060A" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`drB_${uid}`} x1="22" y1="26" x2="70" y2="70" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34D399" />
              <stop offset="100%" stopColor="#065F46" />
            </linearGradient>
          </defs>
          <circle cx="46" cy="46" r="42" fill={`url(#drA_${uid})`} />
          <path d="M22 46A24 24 0 0 1 65 31" stroke="#F8D264" strokeWidth="4" strokeLinecap="round" />
          <path d="M62 22L68 32L57 34" stroke="#F8D264" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M70 46A24 24 0 0 1 27 61" stroke="#38BDF8" strokeWidth="4" strokeLinecap="round" />
          <path d="M30 70L24 60L35 58" stroke="#38BDF8" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx="46" cy="36" rx="18" ry="6.5" fill="#A7F3D0" stroke="#065F46" strokeWidth="1.2" />
          <path d="M28 36V56C28 59.6 36.1 62.5 46 62.5C55.9 62.5 64 59.6 64 56V36" fill={`url(#drB_${uid})`} stroke="#6EE7B7" strokeWidth="1.4" />
          <ellipse cx="46" cy="46" rx="18" ry="5.5" stroke="#A7F3D0" strokeWidth="1.1" opacity="0.65" />
          <circle cx="56" cy="52" r="2.2" fill="#FDE047" />
        </svg>
      );

    case 'video_download':
      return (
        <svg viewBox="0 0 92 92" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`vdA_${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#A855F7" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#05060A" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`vdB_${uid}`} x1="16" y1="20" x2="76" y2="68" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6D28D9" />
              <stop offset="100%" stopColor="#1E1B4B" />
            </linearGradient>
            <linearGradient id={`vdG_${uid}`} x1="46" y1="40" x2="46" y2="80" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFF5B8" />
              <stop offset="55%" stopColor="#F5C542" />
              <stop offset="100%" stopColor="#B46E0A" />
            </linearGradient>
          </defs>
          <circle cx="46" cy="46" r="42" fill={`url(#vdA_${uid})`} />
          <rect x="14" y="20" width="64" height="44" rx="10" fill={`url(#vdB_${uid})`} stroke="#C084FC" strokeWidth="2.2" />
          <path d="M39 31L57 42L39 53V31Z" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="1.2" strokeLinejoin="round" />
          <circle cx="46" cy="64" r="15" fill="#090814" stroke="#F8D264" strokeWidth="2.2" />
          <path d="M46 54V69M39.5 63.5L46 70.5L52.5 63.5" stroke={`url(#vdG_${uid})`} strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'call_recorder':
      return (
        <svg viewBox="0 0 92 92" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`crA_${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#05060A" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`crM_${uid}`} x1="34" y1="14" x2="58" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFF5B8" />
              <stop offset="50%" stopColor="#F5C542" />
              <stop offset="100%" stopColor="#9A640A" />
            </linearGradient>
          </defs>
          <circle cx="46" cy="46" r="42" fill={`url(#crA_${uid})`} />
          <path d="M22 36V44M15 39V41M70 36V44M77 39V41" stroke="#38BDF8" strokeWidth="3.2" strokeLinecap="round" />
          <rect x="34" y="15" width="24" height="38" rx="12" fill={`url(#crM_${uid})`} stroke="#FFF4C2" strokeWidth="1.6" />
          <path d="M39 27H53M39 34H53M39 41H53" stroke="#5B3805" strokeWidth="2.2" strokeLinecap="round" opacity="0.65" />
          <path d="M27 42C27 52.5 35.5 61 46 61C56.5 61 65 52.5 65 42" stroke="#F8FAFC" strokeWidth="4" strokeLinecap="round" />
          <path d="M46 61V75M34 75H58" stroke="#F8FAFC" strokeWidth="4" strokeLinecap="round" />
          <circle cx="67" cy="23" r="6.5" fill="#EF4444" stroke="#FEE2E2" strokeWidth="1.8" />
        </svg>
      );

    case 'security_scanner':
      return (
        <svg viewBox="0 0 92 92" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`scA_${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#EF4444" stopOpacity="0.55" />
              <stop offset="65%" stopColor="#9333EA" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#05060A" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`scS_${uid}`} x1="20" y1="14" x2="72" y2="78" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#090814" />
            </linearGradient>
          </defs>
          <circle cx="46" cy="46" r="42" fill={`url(#scA_${uid})`} />
          <path d="M46 11L76 23V48C76 66 63 77 46 83C29 77 16 66 16 48V23L46 11Z" fill={`url(#scS_${uid})`} stroke="#F5C542" strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="46" cy="46" r="17" stroke="#38BDF8" strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="46" cy="46" r="8" stroke="#FB7185" strokeWidth="2" fill="#EF4444" fillOpacity="0.25" />
          <path d="M46 24V34M46 58V68M24 46H34M58 46H68" stroke="#F8D264" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="46" cy="46" r="2.8" fill="#FFF4B8" />
        </svg>
      );

    case 'terminal_script':
      return (
        <svg viewBox="0 0 92 92" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`tsA_${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#22C55E" stopOpacity="0.48" />
              <stop offset="65%" stopColor="#F5C542" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#05060A" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="46" cy="46" r="42" fill={`url(#tsA_${uid})`} />
          <rect x="12" y="18" width="68" height="54" rx="10" fill="#0B0F1A" stroke="#F5C542" strokeWidth="2.2" />
          <rect x="12" y="18" width="68" height="14" rx="10" fill="#182235" />
          <circle cx="22" cy="25" r="2.5" fill="#EF4444" />
          <circle cx="30" cy="25" r="2.5" fill="#FACC15" />
          <circle cx="38" cy="25" r="2.5" fill="#22C55E" />
          <path d="M24 44L35 51L24 58" stroke="#4ADE80" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M41 58H56" stroke="#F8D264" strokeWidth="4" strokeLinecap="round" />
          <path d="M62 39L57 50H64L59 61" stroke="#38BDF8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'osint_radar':
      return (
        <svg viewBox="0 0 92 92" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`orA_${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#05060A" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="46" cy="46" r="42" fill={`url(#orA_${uid})`} />
          <circle cx="46" cy="46" r="32" fill="#081226" stroke="#38BDF8" strokeWidth="2.2" />
          <circle cx="46" cy="46" r="22" stroke="#38BDF8" strokeWidth="1.4" opacity="0.55" />
          <circle cx="46" cy="46" r="12" stroke="#7DD3FC" strokeWidth="1.4" opacity="0.65" />
          <path d="M46 46L69 24A32 32 0 0 1 78 46H46Z" fill="#38BDF8" fillOpacity="0.32" />
          <line x1="46" y1="14" x2="46" y2="78" stroke="#38BDF8" strokeWidth="1" opacity="0.4" />
          <line x1="14" y1="46" x2="78" y2="46" stroke="#38BDF8" strokeWidth="1" opacity="0.4" />
          <circle cx="46" cy="46" r="4" fill="#F8D264" />
          <circle cx="62" cy="34" r="3.5" fill="#FACC15" stroke="#FFFBEB" strokeWidth="1.2" />
          <circle cx="31" cy="59" r="2.8" fill="#EF4444" />
        </svg>
      );

    case 'vip_key':
      return (
        <svg viewBox="0 0 92 92" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`vkA_${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F5C542" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#05060A" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`vkG_${uid}`} x1="16" y1="26" x2="78" y2="74" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFF7CC" />
              <stop offset="45%" stopColor="#F5C542" />
              <stop offset="100%" stopColor="#9A640A" />
            </linearGradient>
          </defs>
          <circle cx="46" cy="46" r="42" fill={`url(#vkA_${uid})`} />
          <g transform="rotate(-38 46 46)">
            <circle cx="29" cy="46" r="15" fill={`url(#vkG_${uid})`} stroke="#FFF6C4" strokeWidth="2" />
            <circle cx="29" cy="46" r="6" fill="#090814" stroke="#38BDF8" strokeWidth="2" />
            <rect x="42" y="42" width="34" height="8" rx="4" fill={`url(#vkG_${uid})`} stroke="#FFF6C4" strokeWidth="1.4" />
            <rect x="57" y="48" width="6" height="12" rx="2" fill={`url(#vkG_${uid})`} stroke="#FFF6C4" strokeWidth="1.2" />
            <rect x="67" y="48" width="6" height="16" rx="2" fill={`url(#vkG_${uid})`} stroke="#FFF6C4" strokeWidth="1.2" />
          </g>
        </svg>
      );

    case 'network_proxy':
      return (
        <svg viewBox="0 0 92 92" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`npA_${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#05060A" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="46" cy="46" r="42" fill={`url(#npA_${uid})`} />
          <path d="M24 30L46 46L68 28M24 64L46 46L68 62M24 30V64M68 28V62" stroke="#38BDF8" strokeWidth="2.4" opacity="0.8" />
          <circle cx="24" cy="30" r="8" fill="#0B1B4B" stroke="#7DD3FC" strokeWidth="2" />
          <circle cx="68" cy="28" r="8" fill="#0B1B4B" stroke="#F8D264" strokeWidth="2" />
          <circle cx="24" cy="64" r="8" fill="#0B1B4B" stroke="#C084FC" strokeWidth="2" />
          <circle cx="68" cy="62" r="8" fill="#0B1B4B" stroke="#34D399" strokeWidth="2" />
          <circle cx="46" cy="46" r="12" fill="#F5C542" stroke="#FFF6C4" strokeWidth="2.2" />
          <circle cx="46" cy="46" r="4.5" fill="#140E02" />
        </svg>
      );

    case 'android_apk':
      return (
        <svg viewBox="0 0 92 92" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`apA_${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.55" />
              <stop offset="60%" stopColor="#A855F7" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#05060A" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`apC_${uid}`} x1="20" y1="18" x2="72" y2="74" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1D4ED8" />
              <stop offset="100%" stopColor="#0B122E" />
            </linearGradient>
          </defs>
          <circle cx="46" cy="46" r="42" fill={`url(#apA_${uid})`} />
          <rect x="20" y="20" width="52" height="52" rx="14" fill={`url(#apC_${uid})`} stroke="#F5C542" strokeWidth="2.4" />
          <path d="M32 38L46 28L60 38L55 58H37L32 38Z" fill="#38BDF8" fillOpacity="0.28" stroke="#7DD3FC" strokeWidth="1.6" />
          <text x="46" y="51" textAnchor="middle" fill="#FFF4B8" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="900" fontSize="14.5" letterSpacing="0.8">
            APK
          </text>
          <path d="M36 20L39 14L46 18L53 14L56 20" stroke="#F8D264" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'default_vip':
    default:
      return (
        <svg viewBox="0 0 92 92" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`dvA_${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F5C542" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#05060A" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`dvG_${uid}`} x1="18" y1="16" x2="74" y2="76" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFF7CC" />
              <stop offset="50%" stopColor="#F5C542" />
              <stop offset="100%" stopColor="#9A640A" />
            </linearGradient>
          </defs>
          <circle cx="46" cy="46" r="42" fill={`url(#dvA_${uid})`} />
          <path d="M46 14L74 30V62L46 78L18 62V30L46 14Z" fill="#0D0B14" stroke={`url(#dvG_${uid})`} strokeWidth="2.8" />
          <path d="M30 50L28 34L40 42L46 31L52 42L64 34L62 50H30Z" fill={`url(#dvG_${uid})`} stroke="#FFF7D6" strokeWidth="1.2" strokeLinejoin="round" />
          <rect x="30" y="52" width="32" height="5" rx="2.5" fill={`url(#dvG_${uid})`} />
        </svg>
      );
  }
};
