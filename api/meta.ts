import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

const DEFAULT_META = {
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
    // ignore
  }
  return {
    projectId: String(process.env.VITE_FIREBASE_PROJECT_ID || '').trim(),
    firestoreDatabaseId:
      String(process.env.VITE_FIREBASE_DATABASE_ID || '(default)').trim() || '(default)',
    apiKey: String(process.env.VITE_FIREBASE_API_KEY || '').trim(),
  };
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed.' }));
    return;
  }

  let resolved = { ...DEFAULT_META };
  const cfg = readFirebaseClientConfig();
  if (cfg.projectId && cfg.apiKey) {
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
      if (response.ok) {
        const docJson = (await response.json()) as {
          fields?: Record<string, { stringValue?: string }>;
          updateTime?: string;
        };
        const fields = docJson.fields;
        if (fields) {
          resolved = {
            siteName: fields.siteName?.stringValue?.trim() || DEFAULT_META.siteName,
            title: fields.linkPreviewTitle?.stringValue?.trim() || DEFAULT_META.title,
            description: fields.linkPreviewDescription?.stringValue?.trim() || DEFAULT_META.description,
            imageUrl: fields.linkPreviewImageUrl?.stringValue?.trim() || DEFAULT_META.imageUrl,
            logoUrl: fields.storeLogoUrl?.stringValue?.trim() || DEFAULT_META.logoUrl,
            updatedAt: docJson.updateTime || '',
          };
        }
      }
    } catch {
      // Fall back to default
    }
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(resolved));
}
