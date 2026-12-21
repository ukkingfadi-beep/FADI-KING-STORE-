import type { Banner, Product } from '../types';
import simDatabaseEmblem from '../assets/images/emblem_sim_database_1797719486954.jpg';
import mobileLockEmblem from '../assets/images/emblem_mobilelock_app_1797719488686.jpg';
import videoDownloadEmblem from '../assets/images/emblem_video_download_1797719487460.jpg';
import callRecorderEmblem from '../assets/images/emblem_call_recorder_1797719488429.jpg';

export interface PolishedProductView {
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  usesUnifiedEmblem: boolean;
  deliveryMeta: string;
  setupSteps: string[];
}

interface ProductPolishRule {
  match: (key: string) => boolean;
  title?: string;
  subtitle: string;
  description: string;
  emblem?: string;
  deliveryMeta: string;
  setupSteps: string[];
}

const POLISH_RULES: ProductPolishRule[] = [
  {
    match: (k) => k.includes('number ban') || k.includes('ban report'),
    title: 'Number Ban Report',
    subtitle: 'Report workflow pack · Step-by-step guide',
    description:
      'Organized reporting templates and quick-reference guide covering official abuse-submission workflows and status tracking.',
    deliveryMeta: 'Digital Guide · Instant Unlock',
    setupSteps: [
      'Unlock the vault to access the full template bundle.',
      'Choose the workflow template matching your case type.',
      'Follow the concise submission checklist step by step.',
    ],
  },
  {
    match: (k) => k.includes('free internet') || (k.includes('vpn') && k.includes('free')),
    title: 'Free Internet VPN',
    subtitle: 'Fast tunnel config · Verified VIP setup',
    description:
      'Ready-to-import VPN tunnel profiles and step-by-step configuration notes for smoother, private mobile browsing.',
    deliveryMeta: 'VPN Pack · Instant Unlock',
    setupSteps: [
      'Open the unlocked vault to grab the latest config pack.',
      'Import the profile into your preferred tunnel client.',
      'Select the recommended server region and tap Connect.',
    ],
  },
  {
    match: (k) => k.includes('permanent number unban') || k.includes('number unban') || k.includes('unban'),
    title: 'Permanent Number Unban',
    subtitle: 'Account recovery pack · Official appeal guide',
    description:
      'Step-by-step appeal letters, review checklist, and authorized account recovery workflow to request account reinstatement.',
    deliveryMeta: 'Recovery Guide · Instant Unlock',
    setupSteps: [
      'Unlock the vault to read the complete recovery checklist.',
      'Customize the appeal message template with your own details.',
      'Submit through the official platform support review channel.',
    ],
  },
  {
    match: (k) => k.includes('mobilelock') || k.includes('mobile lock'),
    title: 'MobileLock App',
    subtitle: 'Prank lock tool · Instant APK setup',
    description:
      'Lightweight prank screen-lock utility designed for harmless fun with quick install and a built-in unlock passcode guide.',
    emblem: mobileLockEmblem,
    deliveryMeta: 'Android APK · Instant Unlock',
    setupSteps: [
      'Unlock from your wallet and open the protected vault link.',
      'Download the APK and allow unknown app installation once.',
      'Review the included safe-unlock PIN guide before testing.',
    ],
  },
  {
    match: (k) => k.includes('sim database') || k.includes('sim data'),
    title: 'SIM Database',
    subtitle: 'Carrier & region lookup · Web utility',
    description:
      'Authorized web utility for checking public telecom carrier prefixes, country codes, and mobile format standards.',
    emblem: simDatabaseEmblem,
    deliveryMeta: 'Web Vault · Instant Access',
    setupSteps: [
      'Complete unlock to reveal your private web vault link.',
      'Bookmark the access page on mobile or desktop browser.',
      'Enter any valid carrier prefix to view public format details.',
    ],
  },
  {
    match: (k) => k.includes('data recover') || k.includes('recovery'),
    title: 'Data Recover',
    subtitle: 'Deep file recovery · Photos & media guide',
    description:
      'Practical mobile recovery toolkit and walkthrough for restoring accidentally deleted photos, videos, and contacts safely.',
    deliveryMeta: 'Recovery Kit · Instant Unlock',
    setupSteps: [
      'Open your purchased vault link to download the recovery kit.',
      'Install and grant temporary storage scan permissions.',
      'Preview recoverable media before saving to your device.',
    ],
  },
  {
    match: (k) => k.includes('video download'),
    title: 'Video Download',
    subtitle: 'HD media saver · Link & batch APK',
    description:
      'Clean Android media saver that lets you paste supported video links and save personal clips in HD without clutter.',
    emblem: videoDownloadEmblem,
    deliveryMeta: 'Android APK · Instant Unlock',
    setupSteps: [
      'Unlock the vault and download the latest APK package.',
      'Copy any supported video link and paste it into the app.',
      'Pick your preferred resolution and save straight to gallery.',
    ],
  },
  {
    match: (k) => k.includes('call recorder'),
    title: 'Call Recorder',
    subtitle: 'Clear audio capture · Easy APK setup',
    description:
      'Reliable Android audio recorder with organized date folders, clean playback controls, and fast one-tap backup.',
    emblem: callRecorderEmblem,
    deliveryMeta: 'Android APK · Instant Unlock',
    setupSteps: [
      'Unlock the vault to access the signed APK download link.',
      'Grant microphone & storage permissions during first launch.',
      'Find saved recordings sorted neatly inside the app library.',
    ],
  },
];

function cleanRawCopy(text: string): string {
  const trimmed = (text || '').trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';

  if (/only\s+frank\s+ke\s+liye/i.test(trimmed)) {
    return 'Prank lock tool · Instant APK setup';
  }

  const letters = trimmed.replace(/[^a-zA-Z]/g, '');
  const upperCount = trimmed.replace(/[^A-Z]/g, '').length;
  if (letters.length >= 10 && upperCount / letters.length > 0.78) {
    const lower = trimmed.toLowerCase();
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }

  return trimmed;
}

function toDisplayTitle(rawTitle: string): string {
  const trimmed = (rawTitle || '').trim().replace(/\s+/g, ' ');
  if (!trimmed) return 'VIP Digital Tool';
  const letters = trimmed.replace(/[^a-zA-Z]/g, '');
  const upperCount = trimmed.replace(/[^A-Z]/g, '').length;
  if (letters.length >= 4 && upperCount / letters.length > 0.85) {
    return trimmed
      .toLowerCase()
      .split(' ')
      .map((word) => {
        if (['vpn', 'sim', 'vip', 'apk', 'hd', 'osint', 'pro', 'id'].includes(word)) {
          return word.toUpperCase();
        }
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(' ');
  }
  return trimmed;
}

export function getPolishedProductView(product: Product): PolishedProductView {
  const key = `${product.title || ''} ${product.tags || ''}`.toLowerCase();
  const rule = POLISH_RULES.find((r) => r.match(key));

  if (rule) {
    return {
      title: rule.title || toDisplayTitle(product.title),
      subtitle: rule.subtitle,
      description: rule.description,
      imageUrl: rule.emblem || product.image_url,
      usesUnifiedEmblem: Boolean(rule.emblem),
      deliveryMeta: rule.deliveryMeta,
      setupSteps: rule.setupSteps,
    };
  }

  const cleanDesc = cleanRawCopy(product.description);
  const cleanNotice = cleanRawCopy(product.notice_text);
  const fallbackSubtitle =
    cleanNotice || cleanDesc || 'Authorized digital tool · Instant vault access';

  return {
    title: toDisplayTitle(product.title),
    subtitle:
      fallbackSubtitle.length > 56
        ? `${fallbackSubtitle.slice(0, 53).trimEnd()}...`
        : fallbackSubtitle,
    description:
      cleanDesc ||
      'Authorized toolkit stored inside your private FADI KING STORE vault with instant delivery after checkout.',
    imageUrl: product.image_url,
    usesUnifiedEmblem: false,
    deliveryMeta:
      product.purchase_mode === 'password'
        ? 'Key Protected · Instant Vault'
        : 'Digital Tool · Instant Unlock',
    setupSteps: [
      'Unlock securely using your FADI KING STORE wallet balance.',
      'Open the protected resource link and copy your access key.',
      'Follow the included instructions for quick setup on your device.',
    ],
  };
}

export function getPolishedBannerCopy(
  banner: Banner,
  linkedProduct: Product | null
): {
  title: string;
  subtitle: string;
  imageUrl: string;
  usesUnifiedEmblem: boolean;
} {
  if (linkedProduct) {
    const prodKey = `${banner.title || ''} ${linkedProduct.title || ''}`.toLowerCase();
    const matched = POLISH_RULES.find((r) => r.match(prodKey));
    if (matched) {
      return {
        title: matched.title || toDisplayTitle(banner.title),
        subtitle: matched.subtitle,
        imageUrl: matched.emblem || banner.image_url,
        usesUnifiedEmblem: Boolean(matched.emblem),
      };
    }
  }

  const bannerKey = `${banner.title || ''} ${banner.subtitle || ''}`.toLowerCase();
  const directMatch = POLISH_RULES.find((r) => r.match(bannerKey));
  if (directMatch) {
    return {
      title: directMatch.title || toDisplayTitle(banner.title),
      subtitle: directMatch.subtitle,
      imageUrl: directMatch.emblem || banner.image_url,
      usesUnifiedEmblem: Boolean(directMatch.emblem),
    };
  }

  return {
    title: toDisplayTitle(banner.title),
    subtitle: cleanRawCopy(banner.subtitle),
    imageUrl: banner.image_url,
    usesUnifiedEmblem: false,
  };
}
