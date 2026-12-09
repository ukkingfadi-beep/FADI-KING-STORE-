import type { IncomingMessage, ServerResponse } from 'node:http';
import { streamGoogleDriveVideo } from '../server/driveVideo';

export default async function handler(
  req: IncomingMessage & { query?: Record<string, string | string[] | undefined> },
  res: ServerResponse
): Promise<void> {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed.' }));
    return;
  }

  let fileId = '';
  if (typeof req.query?.id === 'string') {
    fileId = req.query.id.trim();
  } else if (req.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      fileId = (parsed.searchParams.get('id') || '').trim();
    } catch {
      fileId = '';
    }
  }

  await streamGoogleDriveVideo(fileId, req, res);
}
