// ============================================================================
// VIP Welcome Voice Configuration (ElevenLabs - Bella)
// Add your real key to the ELEVENLABS_API_KEY environment variable (server-side).
// Never hardcode or expose your API key in client-side code.
// ============================================================================
export const WELCOME_VOICE_CONFIG = {
  apiKeyPlaceholder: 'ELEVENLABS_API_KEY',
  voiceName: 'Bella',
  voiceId: 'EXAVITQu4vr4xnSDxMaL',
  modelId: 'eleven_multilingual_v2',
  stability: 0.45,
  similarityBoost: 0.80,
  outputFormat: 'mp3_44100_128',
  script:
    'Assalam-o-Alaikum! Fadi King Digital Store mein aap ko khush amdeed. Yahan aap ko milenge sirf top class, premium aur VIP tools — jo aap ka kaam bana denge aasaan.',
} as const;

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours in-memory audio cache
const ERROR_CACHE_TTL_MS = 60 * 1000; // 60s backoff for identical failing key
const FETCH_TIMEOUT_MS = 15000;

interface CachedAudioEntry {
  buffer: Buffer;
  contentType: string;
  createdAt: number;
  cacheKey: string;
}

interface CachedErrorEntry {
  status: number;
  errorCode: string;
  error: string;
  createdAt: number;
  cacheKey: string;
}

let cachedAudio: CachedAudioEntry | null = null;
let cachedError: CachedErrorEntry | null = null;
let inFlightSynthesis: Promise<WelcomeVoiceSynthesisResult> | null = null;

export type WelcomeVoiceSynthesisResult =
  | {
      ok: true;
      buffer: Buffer;
      contentType: string;
      fromCache: boolean;
    }
  | {
      ok: false;
      status: number;
      configured: boolean;
      errorCode: string;
      error: string;
    };

function getCacheKey(apiKeyFingerprint: string): string {
  return `${apiKeyFingerprint}:${WELCOME_VOICE_CONFIG.voiceId}:${WELCOME_VOICE_CONFIG.modelId}:${WELCOME_VOICE_CONFIG.stability}:${WELCOME_VOICE_CONFIG.similarityBoost}:${WELCOME_VOICE_CONFIG.script}`;
}

function fingerprintKey(apiKey: string): string {
  // Short non-reversible length/hash tag for cache invalidation only (never logs or exposes key)
  let hash = 2166136261;
  for (let i = 0; i < apiKey.length; i++) {
    hash ^= apiKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${apiKey.length}_${(hash >>> 0).toString(36)}`;
}

export function getElevenLabsApiKey(): string {
  let raw = String(process.env.ELEVENLABS_API_KEY || '').trim();
  if (!raw) return '';

  // Strip accidental surrounding quotes pasted into env/secrets UI
  if (
    (raw.startsWith('"') && raw.endsWith('"')) ||
    (raw.startsWith("'") && raw.endsWith("'"))
  ) {
    raw = raw.slice(1, -1).trim();
  }

  // Strip accidental header prefixes pasted along with the key
  raw = raw
    .replace(/^bearer\s+/i, '')
    .replace(/^xi-api-key\s*:\s*/i, '')
    .trim();

  // Remove accidental line breaks inside the pasted key
  raw = raw.replace(/[\r\n\t]+/g, '');

  if (!raw) return '';
  if (
    raw === 'MY_ELEVENLABS_API_KEY' ||
    raw === 'YOUR_ELEVENLABS_API_KEY' ||
    raw === 'YOUR_API_KEY' ||
    raw === 'ELEVENLABS_API_KEY'
  ) {
    return '';
  }
  return raw;
}

export function isWelcomeVoiceConfigured(): boolean {
  return getElevenLabsApiKey().length > 0;
}

export function getWelcomeVoicePublicStatus() {
  const apiKey = getElevenLabsApiKey();
  const fp = apiKey ? fingerprintKey(apiKey) : '';
  const activeError =
    cachedError &&
    cachedError.cacheKey === getCacheKey(fp) &&
    Date.now() - cachedError.createdAt < ERROR_CACHE_TTL_MS
      ? {
          code: cachedError.errorCode,
          message: cachedError.error,
        }
      : null;

  return {
    configured: apiKey.length > 0,
    keyFormatValid: apiKey.length >= 20 && /^[\x21-\x7E]+$/.test(apiKey),
    startsWithSk: apiKey.startsWith('sk_'),
    voiceName: WELCOME_VOICE_CONFIG.voiceName,
    voiceId: WELCOME_VOICE_CONFIG.voiceId,
    modelId: WELCOME_VOICE_CONFIG.modelId,
    stability: WELCOME_VOICE_CONFIG.stability,
    similarityBoost: WELCOME_VOICE_CONFIG.similarityBoost,
    envVar: WELCOME_VOICE_CONFIG.apiKeyPlaceholder,
    lastError: activeError,
  };
}

function parseElevenLabsErrorBody(
  httpStatus: number,
  rawBody: string
): { errorCode: string; message: string } {
  let upstreamStatus = '';
  let upstreamMessage = '';

  try {
    const parsed = JSON.parse(rawBody) as {
      detail?: { status?: string; message?: string } | string;
      message?: string;
    };
    if (typeof parsed.detail === 'string') {
      upstreamMessage = parsed.detail.trim();
    } else if (parsed.detail && typeof parsed.detail === 'object') {
      upstreamStatus = String(parsed.detail.status || '').trim().toLowerCase();
      upstreamMessage = String(parsed.detail.message || '').trim();
    } else if (typeof parsed.message === 'string') {
      upstreamMessage = parsed.message.trim();
    }
  } catch {
    upstreamMessage = rawBody.slice(0, 180).trim();
  }

  // Never echo back anything that looks like an API key
  const safeMsg = upstreamMessage.replace(/sk_[A-Za-z0-9_-]{8,}/g, '[redacted]');

  if (httpStatus === 401 || httpStatus === 403) {
    if (upstreamStatus === 'missing_permissions' || /missing_permissions|permission/i.test(safeMsg)) {
      return {
        errorCode: 'missing_permissions',
        message:
          'Your ELEVENLABS_API_KEY is missing the Text to Speech permission. Enable "text_to_speech" on the key in ElevenLabs.',
      };
    }
    if (upstreamStatus === 'detected_unusual_activity' || /unusual activity|free tier/i.test(safeMsg)) {
      return {
        errorCode: 'unusual_activity',
        message:
          'ElevenLabs blocked this request due to free-tier restrictions on shared cloud servers. Upgrade your ElevenLabs plan or use an unrestricted key.',
      };
    }
    if (upstreamStatus === 'quota_exceeded' || /quota|credit/i.test(safeMsg)) {
      return {
        errorCode: 'quota_exceeded',
        message: 'ElevenLabs account quota/credits are exhausted. Top up credits to play the welcome voice.',
      };
    }
    return {
      errorCode: upstreamStatus || 'invalid_api_key',
      message:
        'ELEVENLABS_API_KEY was rejected by ElevenLabs (401). Please verify or regenerate your API key in ElevenLabs → Developers → API Keys and update the secret.',
    };
  }

  if (httpStatus === 429) {
    return {
      errorCode: 'rate_limited',
      message: 'ElevenLabs rate limit or quota reached. Please try again shortly.',
    };
  }

  if (httpStatus === 404) {
    return {
      errorCode: 'voice_not_found',
      message: `ElevenLabs voice "${WELCOME_VOICE_CONFIG.voiceName}" (${WELCOME_VOICE_CONFIG.voiceId}) was not found or unavailable for this account.`,
    };
  }

  return {
    errorCode: upstreamStatus || `http_${httpStatus}`,
    message: safeMsg || 'ElevenLabs voice generation failed.',
  };
}

async function synthesizeWelcomeVoiceFresh(
  apiKey: string,
  cacheKey: string
): Promise<WelcomeVoiceSynthesisResult> {
  const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
    WELCOME_VOICE_CONFIG.voiceId
  )}?output_format=${encodeURIComponent(WELCOME_VOICE_CONFIG.outputFormat)}`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: WELCOME_VOICE_CONFIG.script,
        model_id: WELCOME_VOICE_CONFIG.modelId,
        voice_settings: {
          stability: WELCOME_VOICE_CONFIG.stability,
          similarity_boost: WELCOME_VOICE_CONFIG.similarityBoost,
        },
      }),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      const rawBody = await response.text().catch(() => '');
      const parsed = parseElevenLabsErrorBody(response.status, rawBody);
      console.warn(
        `[welcome-voice] ElevenLabs returned HTTP ${response.status} (${parsed.errorCode}).`
      );
      const clientStatus =
        response.status === 401 || response.status === 403 ? 401 : response.status === 429 ? 429 : 502;
      cachedError = {
        status: clientStatus,
        errorCode: parsed.errorCode,
        error: parsed.message,
        createdAt: Date.now(),
        cacheKey,
      };
      return {
        ok: false,
        status: clientStatus,
        configured: true,
        errorCode: parsed.errorCode,
        error: parsed.message,
      };
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (buffer.length === 0) {
      return {
        ok: false,
        status: 502,
        configured: true,
        errorCode: 'empty_audio',
        error: 'ElevenLabs returned empty audio.',
      };
    }

    const contentType = response.headers.get('content-type')?.split(';')[0]?.trim() || 'audio/mpeg';
    cachedError = null;
    cachedAudio = {
      buffer,
      contentType: contentType.startsWith('audio/') ? contentType : 'audio/mpeg',
      createdAt: Date.now(),
      cacheKey,
    };

    return {
      ok: true,
      buffer: cachedAudio.buffer,
      contentType: cachedAudio.contentType,
      fromCache: false,
    };
  } catch (err) {
    const isTimeout =
      err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    console.warn('[welcome-voice] synthesis error:', err instanceof Error ? err.message : err);
    return {
      ok: false,
      status: isTimeout ? 504 : 502,
      configured: true,
      errorCode: isTimeout ? 'timeout' : 'network_error',
      error: isTimeout
        ? 'Welcome voice request timed out.'
        : 'Could not reach ElevenLabs voice service.',
    };
  }
}

export async function getOrSynthesizeWelcomeVoice(): Promise<WelcomeVoiceSynthesisResult> {
  const apiKey = getElevenLabsApiKey();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      configured: false,
      errorCode: 'not_configured',
      error:
        'ElevenLabs API key is not configured yet. Add ELEVENLABS_API_KEY in your server environment secrets.',
    };
  }

  const key = getCacheKey(fingerprintKey(apiKey));
  if (cachedAudio && cachedAudio.cacheKey === key && Date.now() - cachedAudio.createdAt < CACHE_TTL_MS) {
    return {
      ok: true,
      buffer: cachedAudio.buffer,
      contentType: cachedAudio.contentType,
      fromCache: true,
    };
  }

  if (cachedError && cachedError.cacheKey === key && Date.now() - cachedError.createdAt < ERROR_CACHE_TTL_MS) {
    return {
      ok: false,
      status: cachedError.status,
      configured: true,
      errorCode: cachedError.errorCode,
      error: cachedError.error,
    };
  }

  if (!inFlightSynthesis) {
    inFlightSynthesis = synthesizeWelcomeVoiceFresh(apiKey, key).finally(() => {
      inFlightSynthesis = null;
    });
  }
  return inFlightSynthesis;
}
