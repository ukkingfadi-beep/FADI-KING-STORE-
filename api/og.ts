import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

interface ResolvedOgMeta {
  siteName: string;
  title: string;
  description: string;
  imageUrl: string;
  logoUrl: string;
  updatedAt: string;
}

const DEFAULT_ORIGIN = 'https://fadi-king-store11.vercel.app';
const DEFAULT_OG_META: ResolvedOgMeta = {
  siteName: 'FADI KING STORE',
  title: 'Fadi King MD Digital Store — Official Fadi King Store & VIP Toolkit',
  description:
    'Fadi King MD Digital Store (Fadi King Store, Fahad King Store & Mr Fadi King Store) — Official FADI KING MD VIP digital toolkit, pro apps, security utilities, and instant wallet delivery.',
  imageUrl: '/brand-dp.jpg',
  logoUrl: '/brand-dp.jpg',
  updatedAt: '',
};

function readFirebaseClientConfig(): {
  projectId: string;
  firestoreDatabaseId: string;
  apiKey: string;
} {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
        apiKey?: string;
      };
      if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
        return {
          projectId: String(parsed.projectId).trim(),
          firestoreDatabaseId:
            String(parsed.firestoreDatabaseId || '(default)').trim() || '(default)',
          apiKey: String(parsed.apiKey || '').trim(),
        };
      }
    }
  } catch {
    // Fall back to environment variables
  }
  return {
    projectId: String(process.env.VITE_FIREBASE_PROJECT_ID || '').trim(),
    firestoreDatabaseId:
      String(process.env.VITE_FIREBASE_DATABASE_ID || '(default)').trim() || '(default)',
    apiKey: String(process.env.VITE_FIREBASE_API_KEY || '').trim(),
  };
}

function isSafeHttpUrl(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 2000) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeHttpOrRootPath(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 2000) return false;
  if (trimmed.startsWith('/')) {
    return (
      !trimmed.startsWith('//') &&
      !trimmed.includes('..') &&
      /^\/[a-zA-Z0-9_./?=&%-]+$/.test(trimmed)
    );
  }
  return isSafeHttpUrl(trimmed);
}

function resolveAbsoluteMediaUrl(val: string, canonicalBaseUrl?: string): string {
  const trimmed = val.trim();
  if (!trimmed) return `${DEFAULT_ORIGIN}/brand-dp.jpg`;
  if (isSafeHttpUrl(trimmed)) return trimmed;
  if (isSafeHttpOrRootPath(trimmed)) {
    const base =
      canonicalBaseUrl && isSafeHttpUrl(canonicalBaseUrl)
        ? canonicalBaseUrl.replace(/\/+$/, '')
        : DEFAULT_ORIGIN;
    return `${base}${trimmed}`;
  }
  return `${DEFAULT_ORIGIN}/brand-dp.jpg`;
}

function withVersionQuery(absUrl: string, updatedAt: string): string {
  if (!updatedAt) return absUrl;
  const ts = Date.parse(updatedAt);
  if (!Number.isFinite(ts) || ts <= 0) return absUrl;
  try {
    const u = new URL(absUrl);
    if (u.pathname === '/brand-dp.jpg' || u.pathname === '/api/brand-image') {
      u.searchParams.set('v', String(Math.floor(ts / 1000)));
      return u.toString();
    }
  } catch {
    // Keep original URL
  }
  return absUrl;
}

function guessImageMime(urlStr: string): string {
  const lower = urlStr.toLowerCase();
  if (lower.includes('.png')) return 'image/png';
  if (lower.includes('.webp')) return 'image/webp';
  if (lower.includes('.gif')) return 'image/gif';
  return 'image/jpeg';
}

function readFirestoreString(
  fields: Record<string, { stringValue?: unknown }> | undefined,
  key: string
): string {
  const raw = fields?.[key]?.stringValue;
  return typeof raw === 'string' ? raw.trim() : '';
}

async function fetchLiveOgMeta(): Promise<ResolvedOgMeta> {
  const cfg = readFirebaseClientConfig();
  if (!cfg.projectId || !cfg.apiKey) {
    return DEFAULT_OG_META;
  }

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(
    cfg.firestoreDatabaseId
  )}/documents/settings/store?key=${encodeURIComponent(cfg.apiKey)}`;

  try {
    const response = await fetch(endpoint, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return DEFAULT_OG_META;

    const docJson = (await response.json()) as {
      fields?: Record<string, { stringValue?: unknown }>;
      updateTime?: string;
    };
    const fields = docJson.fields;
    if (!fields) return DEFAULT_OG_META;

    const siteName = readFirestoreString(fields, 'siteName') || DEFAULT_OG_META.siteName;
    const rawPreviewUrl = readFirestoreString(fields, 'linkPreviewImageUrl');
    const rawLogoUrl = readFirestoreString(fields, 'storeLogoUrl');
    const rawTitle = readFirestoreString(fields, 'linkPreviewTitle');
    const rawDesc = readFirestoreString(fields, 'linkPreviewDescription');

    const safePreviewUrl = isSafeHttpOrRootPath(rawPreviewUrl)
      ? rawPreviewUrl
      : isSafeHttpOrRootPath(rawLogoUrl)
      ? rawLogoUrl
      : DEFAULT_OG_META.imageUrl;

    const safeLogoUrl = isSafeHttpOrRootPath(rawLogoUrl)
      ? rawLogoUrl
      : isSafeHttpOrRootPath(rawPreviewUrl)
      ? rawPreviewUrl
      : DEFAULT_OG_META.logoUrl;

    return {
      siteName: siteName.slice(0, 60),
      title: (rawTitle || DEFAULT_OG_META.title).slice(0, 120),
      description: (rawDesc || DEFAULT_OG_META.description).slice(0, 300),
      imageUrl: safePreviewUrl,
      logoUrl: safeLogoUrl,
      updatedAt: docJson.updateTime || '',
    };
  } catch {
    return DEFAULT_OG_META;
  }
}

function escapeHtmlAttr(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function replaceMetaContent(
  html: string,
  attrType: 'name' | 'property',
  attrValue: string,
  nextContent: string
): string {
  const escaped = escapeHtmlAttr(nextContent);
  const re = new RegExp(
    `(<meta\\b[^>]*\\b${attrType}=["']${attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*\\bcontent=)(["'])[^"']*\\2`,
    'i'
  );
  if (re.test(html)) {
    return html.replace(re, `$1"${escaped}"`);
  }
  const reAlt = new RegExp(
    `(<meta\\b[^>]*\\bcontent=)(["'])[^"']*\\2([^>]*\\b${attrType}=["']${attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'])`,
    'i'
  );
  if (reAlt.test(html)) {
    return html.replace(reAlt, `$1"${escaped}"$3`);
  }
  return html.replace(
    /<\/head>/i,
    `    <meta ${attrType}="${attrValue}" content="${escaped}" />\n  </head>`
  );
}

function injectDynamicOgIntoHtml(
  rawHtml: string,
  meta: ResolvedOgMeta,
  canonicalBaseUrl?: string
): string {
  let html = rawHtml;
  const safeTitleText = escapeHtmlText(meta.title);
  const rawAbsImageUrl = resolveAbsoluteMediaUrl(meta.imageUrl, canonicalBaseUrl);
  const absImageUrl = withVersionQuery(rawAbsImageUrl, meta.updatedAt);
  const activeLogoHref = isSafeHttpOrRootPath(meta.logoUrl) ? meta.logoUrl : '/brand-dp.jpg';

  if (/<title>[\s\S]*?<\/title>/i.test(html)) {
    html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitleText}</title>`);
  }

  html = replaceMetaContent(html, 'name', 'description', meta.description);
  html = replaceMetaContent(html, 'property', 'og:title', meta.title);
  html = replaceMetaContent(html, 'property', 'og:description', meta.description);
  html = replaceMetaContent(html, 'property', 'og:image', absImageUrl);
  html = replaceMetaContent(html, 'property', 'og:image:secure_url', absImageUrl);
  html = replaceMetaContent(html, 'property', 'og:image:type', guessImageMime(absImageUrl));
  html = replaceMetaContent(
    html,
    'property',
    'og:image:alt',
    `${meta.siteName || 'FADI KING STORE'} — Official VIP Emblem`
  );
  html = replaceMetaContent(html, 'name', 'twitter:title', meta.title);
  html = replaceMetaContent(html, 'name', 'twitter:description', meta.description);
  html = replaceMetaContent(html, 'name', 'twitter:image', absImageUrl);

  if (canonicalBaseUrl && isSafeHttpUrl(canonicalBaseUrl)) {
    html = replaceMetaContent(html, 'property', 'og:url', canonicalBaseUrl);
  }

  const safeLogoAttr = escapeHtmlAttr(activeLogoHref);
  html = html.replace(
    /<link\b[^>]*\brel=["']icon["'][^>]*>/i,
    `<link rel="icon" href="${safeLogoAttr}" />`
  );
  html = html.replace(
    /(<link\b[^>]*\brel=["']apple-touch-icon["'][^>]*\bhref=)(["'])[^"']*\2/i,
    `$1"${safeLogoAttr}"`
  );

  html = html.replace(
    /(<script\s+type=["']application\/ld\+json["'][^>]*>)([\s\S]*?)(<\/script>)/i,
    (_full, openTag: string, jsonBody: string, closeTag: string) => {
      try {
        const parsed = JSON.parse(jsonBody) as { '@graph'?: Record<string, unknown>[] };
        if (Array.isArray(parsed['@graph'])) {
          for (const node of parsed['@graph']) {
            if (node && typeof node === 'object') {
              if ('logo' in node) node.logo = absImageUrl;
              if ('image' in node) node.image = absImageUrl;
            }
          }
          const safeJson = JSON.stringify(parsed).replace(/</g, '\\u003c');
          return `${openTag}\n      ${safeJson}\n    ${closeTag}`;
        }
      } catch {
        // Leave existing JSON-LD intact if malformed
      }
      return `${openTag}${jsonBody}${closeTag}`;
    }
  );

  return html;
}

function readBuiltHtml(): string {
  const candidates = [
    path.resolve(process.cwd(), 'dist', '_app.html'),
    path.resolve(process.cwd(), 'dist', 'index.html'),
    path.resolve(process.cwd(), 'index.html'),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return fs.readFileSync(candidate, 'utf8');
      }
    } catch {
      // Try next candidate
    }
  }
  return '';
}

function resolveRequestOrigin(req: IncomingMessage): string | undefined {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').trim();
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  if (!host) return undefined;
  return `${proto === 'http' ? 'http' : 'https'}://${host}`;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed.' }));
    return;
  }

  const baseHtml = readBuiltHtml();
  if (!baseHtml) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Storefront HTML template unavailable.');
    return;
  }

  const meta = await fetchLiveOgMeta();
  const origin = resolveRequestOrigin(req);
  const html = injectDynamicOgIntoHtml(baseHtml, meta, origin);

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(html);
}
