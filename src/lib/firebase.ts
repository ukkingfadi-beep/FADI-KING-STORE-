import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import {
  getDownloadURL,
  getStorage,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import bundledFirebaseConfig from '../../firebase-applet-config.json';

function readEnv(key: string): string {
  const val = (import.meta.env as Record<string, string | undefined>)[key];
  return typeof val === 'string' ? val.trim() : '';
}

const envProjectId = readEnv('VITE_FIREBASE_PROJECT_ID');
const envApiKey = readEnv('VITE_FIREBASE_API_KEY');
const hasBundledFirebaseConfig = Boolean(
  bundledFirebaseConfig?.projectId &&
    bundledFirebaseConfig?.apiKey &&
    bundledFirebaseConfig.projectId !== 'remixed-project-id'
);
const hasValidEnvFirebaseConfig = Boolean(
  envProjectId &&
    envApiKey &&
    envProjectId !== 'remixed-project-id' &&
    !hasBundledFirebaseConfig
);

export const activeFirebaseConfig = hasValidEnvFirebaseConfig
  ? {
      apiKey: envApiKey,
      authDomain: readEnv('VITE_FIREBASE_AUTH_DOMAIN') || `${envProjectId}.firebaseapp.com`,
      projectId: envProjectId,
      storageBucket:
        readEnv('VITE_FIREBASE_STORAGE_BUCKET') || `${envProjectId}.firebasestorage.app`,
      messagingSenderId: readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID'),
      appId: readEnv('VITE_FIREBASE_APP_ID'),
      measurementId: readEnv('VITE_FIREBASE_MEASUREMENT_ID'),
      firestoreDatabaseId: readEnv('VITE_FIREBASE_DATABASE_ID') || '(default)',
    }
  : {
      apiKey: bundledFirebaseConfig.apiKey,
      authDomain: bundledFirebaseConfig.authDomain,
      projectId: bundledFirebaseConfig.projectId,
      storageBucket: bundledFirebaseConfig.storageBucket,
      messagingSenderId: bundledFirebaseConfig.messagingSenderId,
      appId: bundledFirebaseConfig.appId,
      measurementId: bundledFirebaseConfig.measurementId || '',
      firestoreDatabaseId: bundledFirebaseConfig.firestoreDatabaseId || '(default)',
    };

export const app = initializeApp({
  apiKey: activeFirebaseConfig.apiKey,
  authDomain: activeFirebaseConfig.authDomain,
  projectId: activeFirebaseConfig.projectId,
  storageBucket: activeFirebaseConfig.storageBucket,
  messagingSenderId: activeFirebaseConfig.messagingSenderId,
  appId: activeFirebaseConfig.appId,
  ...(activeFirebaseConfig.measurementId
    ? { measurementId: activeFirebaseConfig.measurementId }
    : {}),
});
function initFirestoreDb() {
  try {
    return initializeFirestore(
      app,
      { experimentalAutoDetectLongPolling: true },
      activeFirebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, activeFirebaseConfig.firestoreDatabaseId);
  }
}

export const db = initFirestoreDb();
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  if (isFirestoreQuotaError(error)) {
    throw new Error(getQuotaExceededMessage());
  }
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      // Allow Firestore experimentalAutoDetectLongPolling to switch transport and retry once
      await new Promise((resolve) => setTimeout(resolve, 1500));
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
        return;
      } catch (retryError) {
        if (
          retryError instanceof Error &&
          retryError.message.includes('the client is offline')
        ) {
          console.error('Please check your Firebase configuration.');
        }
      }
    }
  }
}

void testConnection();

export async function signInWithGooglePopup() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutFirebase() {
  return signOut(auth);
}

export function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function getFirebaseQuotaConsoleUrl(): string {
  return `https://console.firebase.google.com/project/${activeFirebaseConfig.projectId}/firestore/databases/${activeFirebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;
}

export function isFirestoreQuotaError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '').toLowerCase()
      : '';
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    code.includes('resource-exhausted') ||
    msg.includes('resource-exhausted') ||
    msg.includes('quota limit exceeded') ||
    msg.includes('quota exceeded')
  );
}

export function getQuotaExceededMessage(): string {
  return 'Firestore daily free-tier write quota has been reached. Quota resets daily at midnight Pacific time — use a Google Drive/HTTPS link for large videos, or upgrade your Firebase plan.';
}

export function compressImageToDataUrl(
  file: File | Blob,
  maxDim = 720,
  quality = 0.78,
  preserveAlpha = false
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image.'));
          return;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const isPng =
          preserveAlpha ||
          (file.type || '').toLowerCase() === 'image/png' ||
          ('name' in file && String(file.name || '').toLowerCase().endsWith('.png'));
        resolve(isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read media file.'));
    reader.readAsDataURL(blob);
  });
}

const MEDIA_CHUNK_BYTES = 600 * 1024; // 600 KiB binary (~800 KiB base64, safely < 1 MiB Firestore doc limit)
const MAX_CHUNKS = 185;
const MAX_CHUNKED_BYTES = 105 * 1024 * 1024; // Covers up to 100 MiB / 110 MB decimal files cleanly

const resolvedMediaCache = new Map<string, string>();
const inFlightMediaResolves = new Map<string, Promise<string>>();

function inferMimeAndKind(
  fileOrBlob: File | Blob,
  preferredKind?: 'image' | 'video' | 'audio'
): { mime: string; kind: 'image' | 'video' | 'audio'; ext: string } {
  let mime = (fileOrBlob.type || '').toLowerCase();
  const fileName = 'name' in fileOrBlob ? String(fileOrBlob.name || '').toLowerCase() : '';
  const nameExt = fileName.includes('.') ? fileName.split('.').pop() || '' : '';

  if (!mime || mime === 'application/octet-stream') {
    if (['mp4', 'm4v', 'mov', 'webm', 'mkv', '3gp', 'avi'].includes(nameExt)) {
      mime = nameExt === 'webm' ? 'video/webm' : 'video/mp4';
    } else if (['mp3', 'wav', 'm4a', 'ogg', 'aac', 'flac'].includes(nameExt)) {
      mime = nameExt === 'ogg' ? 'audio/ogg' : 'audio/mpeg';
    } else if (['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(nameExt)) {
      mime = nameExt === 'png' ? 'image/png' : 'image/jpeg';
    } else if (preferredKind === 'video') {
      mime = 'video/mp4';
    } else if (preferredKind === 'audio') {
      mime = 'audio/mpeg';
    } else {
      mime = 'image/jpeg';
    }
  }

  const kind: 'image' | 'video' | 'audio' = mime.startsWith('video/')
    ? 'video'
    : mime.startsWith('audio/')
    ? 'audio'
    : preferredKind || 'image';

  const ext =
    mime.split('/')[1]?.split(';')[0]?.replace(/[^a-z0-9]/gi, '') ||
    nameExt.replace(/[^a-z0-9]/gi, '') ||
    (kind === 'video' ? 'mp4' : kind === 'audio' ? 'mp3' : 'jpg');

  return { mime, kind, ext };
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, i + step);
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  return btoa(binary);
}

function base64ToUint8(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function resolveMediaUrl(url: string): Promise<string> {
  if (!url || !url.startsWith('fkmd-media://')) return url;

  const cached = resolvedMediaCache.get(url);
  if (cached) return cached;

  const existingPromise = inFlightMediaResolves.get(url);
  if (existingPromise) return existingPromise;

  const assetId = url.slice('fkmd-media://'.length).trim();
  if (!assetId) return '';

  const loader = (async () => {
    try {
      const metaSnap = await getDoc(doc(db, 'media_assets', assetId));
      if (!metaSnap.exists()) return '';
      const meta = metaSnap.data();
      const mimeType = String(meta.mimeType || 'video/mp4');

      const chunksSnap = await getDocs(
        query(
          collection(db, 'media_assets', assetId, 'chunks'),
          orderBy('index', 'asc'),
          limit(MAX_CHUNKS)
        )
      );
      if (chunksSnap.empty) return '';

      const parts = chunksSnap.docs.map((d) =>
        base64ToUint8(String(d.data().data || ''))
      );
      const blob = new Blob(parts, { type: mimeType });
      const objUrl = URL.createObjectURL(blob);
      resolvedMediaCache.set(url, objUrl);
      return objUrl;
    } catch {
      return '';
    } finally {
      inFlightMediaResolves.delete(url);
    }
  })();

  inFlightMediaResolves.set(url, loader);
  return loader;
}

function tryUploadToStorageWithStallGuard(
  fileOrBlob: File | Blob,
  filePath: string,
  mime: string,
  kind: 'image' | 'video' | 'audio',
  onProgress?: (status: string) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const storageRef = ref(storage, filePath);
    const task = uploadBytesResumable(storageRef, fileOrBlob, {
      contentType: mime || 'application/octet-stream',
    });

    let settled = false;
    let lastBytes = -1;
    let stallTimer: ReturnType<typeof setTimeout> | null = null;

    const resetStallTimer = () => {
      if (stallTimer) clearTimeout(stallTimer);
      stallTimer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            task.cancel();
          } catch {
            // ignore
          }
          reject(new Error('Storage upload stalled'));
        }
      }, 30000);
    };

    resetStallTimer();

    task.on(
      'state_changed',
      (snap) => {
        if (snap.bytesTransferred > lastBytes) {
          lastBytes = snap.bytesTransferred;
          resetStallTimer();
        }
        if (snap.totalBytes > 0) {
          const pct = Math.min(99, Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
          onProgress?.(`Uploading ${kind} (${pct}%)...`);
        }
      },
      (err) => {
        if (stallTimer) clearTimeout(stallTimer);
        if (!settled) {
          settled = true;
          reject(err);
        }
      },
      async () => {
        if (stallTimer) clearTimeout(stallTimer);
        if (settled) return;
        settled = true;
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

async function tryUploadToServerStream(
  fileOrBlob: File | Blob,
  mime: string,
  kind: 'image' | 'video' | 'audio',
  idToken: string,
  onProgress?: (status: string) => void
): Promise<{ url: string; kind: 'image' | 'video' | 'audio' }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/media/upload', true);
    xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
    xhr.setRequestHeader('X-File-Mime', mime || 'application/octet-stream');
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
        onProgress?.(`Uploading ${kind} (${pct}%)...`);
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}') as {
          url?: string;
          kind?: 'image' | 'video' | 'audio';
          error?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && parsed.url) {
          resolve({ url: parsed.url, kind: parsed.kind || kind });
          return;
        }
        reject(new Error(parsed.error || `Server upload failed (${xhr.status})`));
      } catch {
        reject(new Error(`Server upload failed (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading media.'));
    xhr.ontimeout = () => reject(new Error('Media upload timed out.'));
    xhr.send(fileOrBlob);
  });
}

export async function uploadMediaAsset(
  fileOrBlob: File | Blob,
  folder = 'general',
  options?: {
    preferredKind?: 'image' | 'video' | 'audio';
    onProgress?: (status: string) => void;
  }
): Promise<{ url: string; kind: 'image' | 'video' | 'audio' }> {
  const { mime, kind, ext } = inferMimeAndKind(fileOrBlob, options?.preferredKind);
  const filePath = `uploads/${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

  if (fileOrBlob.size > MAX_CHUNKED_BYTES) {
    const mb = (fileOrBlob.size / (1024 * 1024)).toFixed(1);
    throw new Error(
      `File is ${mb} MB (max 100 MB for gallery upload). Choose a file up to 100 MB or paste an HTTPS URL.`
    );
  }

  options?.onProgress?.(`Uploading ${kind}...`);

  try {
    const url = await tryUploadToStorageWithStallGuard(
      fileOrBlob,
      filePath,
      mime,
      kind,
      options?.onProgress
    );
    return { url, kind };
  } catch (storageErr) {
    if (fileOrBlob.size <= 105000) {
      const rawUrl = await blobToDataUrl(fileOrBlob);
      if (rawUrl.length <= 145000) {
        return { url: rawUrl, kind };
      }
    }

    if (kind === 'image') {
      const isPng = mime === 'image/png';
      let dataUrl = await compressImageToDataUrl(fileOrBlob, isPng ? 640 : 720, 0.78, isPng);
      if (dataUrl.length > 140000) {
        dataUrl = await compressImageToDataUrl(fileOrBlob, isPng ? 440 : 480, 0.65, isPng);
      }
      if (isPng && dataUrl.length > 145000) {
        dataUrl = await compressImageToDataUrl(fileOrBlob, 320, 0.65, true);
      }
      if (isPng && dataUrl.length > 145000) {
        dataUrl = await compressImageToDataUrl(fileOrBlob, 240, 0.65, true);
      }
      if (dataUrl.length <= 145000) {
        return { url: dataUrl, kind };
      }
    }

    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('Please sign in first to upload videos or audio.');
    }

    // Zero-Firestore-write streaming upload via Express backend before touching Firestore chunks
    try {
      const idToken = await currentUser.getIdToken();
      if (idToken) {
        return await tryUploadToServerStream(
          fileOrBlob,
          mime,
          kind,
          idToken,
          options?.onProgress
        );
      }
    } catch {
      // Fall through only for small files below
    }

    const totalBytes = fileOrBlob.size;
    // Hard cap Firestore fallback at 2.5 MB to protect daily 40k write-unit quota
    const MAX_FIRESTORE_FALLBACK_BYTES = 2.5 * 1024 * 1024;
    if (totalBytes > MAX_FIRESTORE_FALLBACK_BYTES) {
      const mb = (totalBytes / (1024 * 1024)).toFixed(1);
      throw new Error(
        `Could not upload ${kind} (${mb} MB) via storage/server. Paste a Google Drive or HTTPS video URL to avoid Firestore daily write quota limits.`
      );
    }

    const chunkCount = Math.max(1, Math.ceil(totalBytes / MEDIA_CHUNK_BYTES));
    const assetId = `ma_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      const mbStr = (totalBytes / (1024 * 1024)).toFixed(1);
      options?.onProgress?.(`Preparing ${kind} (${mbStr} MB · ${chunkCount} parts)...`);
      await setDoc(doc(db, 'media_assets', assetId), {
        ownerId: currentUser.uid,
        kind,
        mimeType: mime,
        chunkCount,
        totalBytes,
        createdAt: serverTimestamp(),
      });

      const BATCH_SIZE = 4;
      let completed = 0;

      for (let startIdx = 0; startIdx < chunkCount; startIdx += BATCH_SIZE) {
        const indices: number[] = [];
        for (let j = startIdx; j < Math.min(chunkCount, startIdx + BATCH_SIZE); j++) {
          indices.push(j);
        }

        await Promise.all(
          indices.map(async (idx) => {
            const start = idx * MEDIA_CHUNK_BYTES;
            const end = Math.min(totalBytes, start + MEDIA_CHUNK_BYTES);
            const sliceBuffer = await fileOrBlob.slice(start, end).arrayBuffer();
            const b64 = uint8ToBase64(new Uint8Array(sliceBuffer));
            await setDoc(doc(db, 'media_assets', assetId, 'chunks', `c_${idx}`), {
              index: idx,
              data: b64,
            });
            completed += 1;
            const pct = Math.min(99, Math.round((completed / chunkCount) * 100));
            options?.onProgress?.(`Uploading ${kind} ${pct}% (${completed}/${chunkCount} parts)...`);
          })
        );
      }

      const syntheticUrl = `fkmd-media://${assetId}`;
      const localObjUrl = URL.createObjectURL(fileOrBlob);
      resolvedMediaCache.set(syntheticUrl, localObjUrl);
      return { url: syntheticUrl, kind };
    } catch (chunkErr) {
      if (isFirestoreQuotaError(chunkErr)) {
        throw new Error(getQuotaExceededMessage());
      }
      const reason =
        chunkErr instanceof Error
          ? chunkErr.message
          : storageErr instanceof Error
          ? storageErr.message
          : 'Upload failed';
      throw new Error(`Could not upload ${kind}: ${reason}`);
    }
  }
}

async function prepareBrandImageForStorage(
  file: File,
  maxBytes = 420 * 1024
): Promise<{ blob: Blob; mime: string; ext: string }> {
  const rawMime = (file.type || '').toLowerCase();
  const rawName = (file.name || '').toLowerCase();
  const isSvg = rawMime === 'image/svg+xml' || rawName.endsWith('.svg');
  const isPng = rawMime === 'image/png' || rawName.endsWith('.png');
  const isWebp = rawMime === 'image/webp' || rawName.endsWith('.webp');

  // Social crawlers (WhatsApp/Facebook/Telegram) require raster PNG/JPEG/WebP under 500 KB for instant preview cards
  if (
    !isSvg &&
    file.size <= maxBytes &&
    (isPng || isWebp || rawMime === 'image/jpeg' || rawMime === 'image/jpg')
  ) {
    const ext = isPng ? 'png' : isWebp ? 'webp' : 'jpg';
    const mime = isPng ? 'image/png' : isWebp ? 'image/webp' : 'image/jpeg';
    return { blob: file, mime, ext };
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const encodeAttempt = (dim: number, targetMime: string, quality: number): Promise<Blob | null> =>
          new Promise((res) => {
            const scale = Math.min(1, dim / Math.max(img.width || 1, img.height || 1));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round((img.width || 512) * scale));
            canvas.height = Math.max(1, Math.round((img.height || 512) * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              res(null);
              return;
            }
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            canvas.toBlob((outBlob) => res(outBlob), targetMime, quality);
          });

        (async () => {
          const preferPng = isPng || isSvg;
          let targetMime = preferPng ? 'image/png' : 'image/jpeg';
          let targetExt = preferPng ? 'png' : 'jpg';
          let outBlob = await encodeAttempt(1080, targetMime, 0.9);

          if (!outBlob) {
            throw new Error('Failed to encode preview image.');
          }
          if (outBlob.size > maxBytes) {
            outBlob = (await encodeAttempt(900, 'image/jpeg', 0.86)) || outBlob;
            targetMime = 'image/jpeg';
            targetExt = 'jpg';
          }
          if (outBlob.size > maxBytes) {
            outBlob = (await encodeAttempt(720, 'image/jpeg', 0.78)) || outBlob;
          }
          if (outBlob.size > maxBytes) {
            outBlob = (await encodeAttempt(560, 'image/jpeg', 0.7)) || outBlob;
          }

          URL.revokeObjectURL(objectUrl);
          resolve({ blob: outBlob, mime: targetMime, ext: targetExt });
        })().catch((err) => {
          URL.revokeObjectURL(objectUrl);
          reject(err instanceof Error ? err : new Error('Failed to prepare preview image.'));
        });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err instanceof Error ? err : new Error('Failed to prepare preview image.'));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Selected file could not be decoded as an image.'));
    };
    img.src = objectUrl;
  });
}

function tryUploadToStorageFast(
  fileOrBlob: File | Blob,
  filePath: string,
  mime: string,
  onProgress?: (status: string) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const storageRef = ref(storage, filePath);
    const task = uploadBytesResumable(storageRef, fileOrBlob, {
      contentType: mime || 'image/jpeg',
    });

    let settled = false;
    const guardTimer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          task.cancel();
        } catch {
          // ignore
        }
        reject(new Error('Firebase Storage timed out'));
      }
    }, 6500);

    task.on(
      'state_changed',
      (snap) => {
        if (snap.totalBytes > 0) {
          const pct = Math.min(99, Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
          onProgress?.(`Uploading (${pct}%)...`);
        }
      },
      (err) => {
        clearTimeout(guardTimer);
        if (!settled) {
          settled = true;
          reject(err);
        }
      },
      async () => {
        clearTimeout(guardTimer);
        if (settled) return;
        settled = true;
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

/**
 * Uploads a selected brand logo / link preview image to Firebase Storage when active,
 * and falls back reliably to Firestore media_assets + /api/brand-image?id=... so
 * gallery uploads always succeed and serve crisp HTTPS raster images to WhatsApp/social crawlers.
 */
export async function uploadBrandPreviewToFirebaseStorage(
  file: File,
  onProgress?: (status: string) => void
): Promise<{ url: string; contentType: string; bytes: number }> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in with your Admin account first.');
  }
  const rawType = (file.type || '').toLowerCase();
  const rawName = (file.name || '').toLowerCase();
  if (
    !rawType.startsWith('image/') &&
    !/\.(png|jpe?g|webp|gif|svg|bmp|avif)$/i.test(rawName)
  ) {
    throw new Error('Please select a valid image file (PNG, JPG, WebP, or GIF).');
  }

  onProgress?.('Optimizing image for store logo & link preview...');
  const prepared = await prepareBrandImageForStorage(file, 450 * 1024);
  const storagePath = `branding/link_preview_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 7)}.${prepared.ext}`;

  onProgress?.('Uploading image...');
  try {
    const publicUrl = await tryUploadToStorageFast(
      prepared.blob,
      storagePath,
      prepared.mime,
      onProgress
    );
    if (/^https?:\/\//i.test(publicUrl)) {
      return {
        url: publicUrl,
        contentType: prepared.mime,
        bytes: prepared.blob.size,
      };
    }
  } catch {
    // Fall back to Firestore cloud media asset served at /api/brand-image?id=...
  }

  try {
    onProgress?.('Saving image to cloud store...');
    const assetId = `brand_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const sliceBuffer = await prepared.blob.arrayBuffer();
    const b64 = uint8ToBase64(new Uint8Array(sliceBuffer));
    if (b64.length > 880000) {
      throw new Error('Optimized image exceeds 880 KB chunk limit. Try a smaller image.');
    }

    await setDoc(doc(db, 'media_assets', assetId), {
      ownerId: currentUser.uid,
      kind: 'image',
      mimeType: prepared.mime,
      chunkCount: 1,
      totalBytes: prepared.blob.size,
      createdAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'media_assets', assetId, 'chunks', 'c_0'), {
      index: 0,
      data: b64,
    });

    const routeUrl = `/api/brand-image?id=${encodeURIComponent(assetId)}`;
    return {
      url: routeUrl,
      contentType: prepared.mime,
      bytes: prepared.blob.size,
    };
  } catch (fallbackErr) {
    if (isFirestoreQuotaError(fallbackErr)) {
      throw new Error(getQuotaExceededMessage());
    }
    const detail =
      fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr || 'Upload failed');
    throw new Error(`Could not upload image (${detail}). Please try another image or paste an HTTPS URL.`);
  }
}

