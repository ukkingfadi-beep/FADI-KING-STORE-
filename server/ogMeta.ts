import fs from 'node:fs';
import path from 'node:path';

export interface ResolvedOgMeta {
  siteName: string;
  title: string;
  description: string;
  imageUrl: string;
  logoUrl: string;
  updatedAt: string;
}

const DEFAULT_OG_META: ResolvedOgMeta = {
  siteName: 'FADI KING STORE',
  title: 'Fadi King MD Digital Store — Official Fadi King Store & VIP Toolkit',
  description:
    'Fadi King MD Digital Store (Fadi King Store, Fahad King Store & Mr Fadi King Store) — Official FADI KING MD VIP digital toolkit, pro apps, security utilities, and instant wallet delivery.',
  imageUrl: 'https://fadi-king-store11.vercel.app/pwa-512x512.png',
  logoUrl: '',
  updatedAt: '',
};

let cachedMeta: { value: ResolvedOgMeta; fetchedAt: number } | null = null;
let lastManualRefreshAt = 0;

export function invalidateOgMetaCache(): void {
  cachedMeta = null;
}

export function canManualRefreshNow(): boolean {
  const now = Date.now();
  if (now - lastManualRefreshAt < 1000) return false;
  lastManualRefreshAt = now;
  return true;
}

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

function readFirestoreString(
  fields: Record<string, { stringValue?: unknown }> | undefined,
  key: string
): string {
  const raw = fields?.[key]?.stringValue;
  return typeof raw === 'string' ? raw.trim() : '';
}

export async function fetchLiveOgMeta(forceRefresh = false): Promise<ResolvedOgMeta> {
  const now = Date.now();
  if (!forceRefresh && cachedMeta && now - cachedMeta.fetchedAt < 10_000) {
    return cachedMeta.value;
  }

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
    if (!response.ok) {
      return cachedMeta?.value || DEFAULT_OG_META;
    }

    const docJson = (await response.json()) as {
      fields?: Record<string, { stringValue?: unknown }>;
      updateTime?: string;
    };
    const fields = docJson.fields;
    if (!fields) {
      return DEFAULT_OG_META;
    }

    const siteName = readFirestoreString(fields, 'siteName') || DEFAULT_OG_META.siteName;
    const rawPreviewUrl = readFirestoreString(fields, 'linkPreviewImageUrl');
    const rawLogoUrl = readFirestoreString(fields, 'storeLogoUrl');
    const rawTitle = readFirestoreString(fields, 'linkPreviewTitle');
    const rawDesc = readFirestoreString(fields, 'linkPreviewDescription');

    const safePreviewUrl = isSafeHttpUrl(rawPreviewUrl)
      ? rawPreviewUrl
      : isSafeHttpUrl(rawLogoUrl)
      ? rawLogoUrl
      : DEFAULT_OG_META.imageUrl;

    const safeLogoUrl = isSafeHttpUrl(rawLogoUrl)
      ? rawLogoUrl
      : isSafeHttpUrl(rawPreviewUrl)
      ? rawPreviewUrl
      : '';

    const resolved: ResolvedOgMeta = {
      siteName: siteName.slice(0, 60),
      title: (rawTitle || DEFAULT_OG_META.title).slice(0, 120),
      description: (rawDesc || DEFAULT_OG_META.description).slice(0, 300),
      imageUrl: safePreviewUrl,
      logoUrl: safeLogoUrl,
      updatedAt: docJson.updateTime || new Date().toISOString(),
    };

    cachedMeta = { value: resolved, fetchedAt: now };
    return resolved;
  } catch {
    return cachedMeta?.value || DEFAULT_OG_META;
  }
}

function escapeHtmlAttr(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(input: string): string {
  return input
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

export function injectDynamicOgIntoHtml(
  rawHtml: string,
  meta: ResolvedOgMeta,
  canonicalBaseUrl?: string
): string {
  let html = rawHtml;
  const safeTitleText = escapeHtmlText(meta.title);

  if (/<title>[\s\S]*?<\/title>/i.test(html)) {
    html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitleText}</title>`);
  }

  html = replaceMetaContent(html, 'name', 'description', meta.description);
  html = replaceMetaContent(html, 'property', 'og:title', meta.title);
  html = replaceMetaContent(html, 'property', 'og:description', meta.description);
  html = replaceMetaContent(html, 'property', 'og:image', meta.imageUrl);
  html = replaceMetaContent(html, 'property', 'og:image:secure_url', meta.imageUrl);
  html = replaceMetaContent(html, 'name', 'twitter:title', meta.title);
  html = replaceMetaContent(html, 'name', 'twitter:description', meta.description);
  html = replaceMetaContent(html, 'name', 'twitter:image', meta.imageUrl);

  if (canonicalBaseUrl && isSafeHttpUrl(canonicalBaseUrl)) {
    html = replaceMetaContent(html, 'property', 'og:url', canonicalBaseUrl);
  }

  if (meta.logoUrl && isSafeHttpUrl(meta.logoUrl)) {
    const safeLogoAttr = escapeHtmlAttr(meta.logoUrl);
    html = html.replace(
      /<link\b[^>]*\brel=["']icon["'][^>]*>/i,
      `<link rel="icon" href="${safeLogoAttr}" />`
    );
    html = html.replace(
      /(<link\b[^>]*\brel=["']apple-touch-icon["'][^>]*\bhref=)(["'])[^"']*\2/i,
      `$1"${safeLogoAttr}"`
    );
  }

  html = html.replace(
    /(<script\s+type=["']application\/ld\+json["'][^>]*>)([\s\S]*?)(<\/script>)/i,
    (_full, openTag: string, jsonBody: string, closeTag: string) => {
      try {
        const parsed = JSON.parse(jsonBody) as { '@graph'?: Record<string, unknown>[] };
        if (Array.isArray(parsed['@graph'])) {
          for (const node of parsed['@graph']) {
            if (node && typeof node === 'object') {
              if ('logo' in node) node.logo = meta.imageUrl;
              if ('image' in node) node.image = meta.imageUrl;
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
