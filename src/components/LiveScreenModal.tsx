import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ExternalLink,
  Loader2,
  Lock,
  MonitorPlay,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ResolvedVideo } from './ResolvedMedia';

export const DEFAULT_LIVE_SCREEN_URL =
  'https://drive.google.com/file/d/1DJ0buO4g3sQI_8J7tXgjyaZDcQ2f2CZ8/view?usp=drivesdk';

export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{18,80}$/.test(trimmed)) return trimmed;

  const fileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,80})/i);
  if (fileMatch?.[1]) return fileMatch[1];

  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,80})/i);
  if (idMatch?.[1] && trimmed.includes('google.com')) return idMatch[1];

  return null;
}

interface LiveScreenModalProps {
  open: boolean;
  onClose: () => void;
  videoUrl?: string;
  brandName?: string;
}

export const LiveScreenModal: React.FC<LiveScreenModalProps> = ({
  open,
  onClose,
  videoUrl,
  brandName = 'FADI KING STORE',
}) => {
  const effectiveUrl = (videoUrl || '').trim() || DEFAULT_LIVE_SCREEN_URL;
  const driveFileId = extractGoogleDriveFileId(effectiveUrl);
  const proxyStreamUrl = driveFileId
    ? `/api/drive-video?id=${encodeURIComponent(driveFileId)}`
    : effectiveUrl;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [driveBlocked, setDriveBlocked] = useState(false);
  const [playbackError, setPlaybackError] = useState('');

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    let cancelled = false;
    setLoading(true);
    setDriveBlocked(false);
    setPlaybackError('');

    if (driveFileId) {
      // Probe proxy range first to verify if the Drive file is public ("Anyone with the link")
      fetch(proxyStreamUrl, {
        method: 'GET',
        headers: { Range: 'bytes=0-1' },
      })
        .then(async (res) => {
          if (cancelled) return;
          if (res.status === 403) {
            setDriveBlocked(true);
            setLoading(false);
            return;
          }
          if (!res.ok) {
            const payload = await res.json().catch(() => ({}));
            if (payload?.code === 'DRIVE_PRIVATE') {
              setDriveBlocked(true);
            } else {
              setPlaybackError(payload?.error || 'Unable to load Drive video stream.');
            }
            setLoading(false);
            return;
          }
          setLoading(false);
        })
        .catch(() => {
          if (!cancelled) {
            setLoading(false);
          }
        });
    } else {
      setLoading(false);
    }

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
      if (videoRef.current) {
        videoRef.current.pause();
      }
    };
  }, [open, driveFileId, proxyStreamUrl, onClose]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = muted;
    }
  }, [muted]);

  const handleVideoLoaded = () => {
    setLoading(false);
    const el = videoRef.current;
    if (!el) return;
    el.muted = muted;
    el.play().catch(() => {
      if (el) {
        el.muted = true;
        setMuted(true);
        el.play().catch(() => {});
      }
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Live Screen — Deposit aur App Buy Karne Ka Tarika"
          className="fixed inset-0 z-[110] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
        >
          {/* Compact Small Centered Live Screen Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[350px] sm:max-w-[375px] rounded-3xl bg-[#0A0F20] border border-indigo-500/45 shadow-2xl shadow-slate-950/90 overflow-hidden text-white"
          >
            {/* Header Bar with Label & Controls */}
            <div className="px-3.5 py-3 border-b border-indigo-500/25 bg-[#0F172F]/95 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-indigo-500/20 border border-indigo-400/45 text-indigo-300 flex items-center justify-center shrink-0 relative">
                  <MonitorPlay className="w-4 h-4" />
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#0F172F]" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-xs text-white truncate">
                    {brandName} Live Screen
                  </div>
                  <div className="text-[11px] font-semibold text-cyan-300 truncate">
                    Deposit aur App Buy Karne Ka Tarika
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {!driveBlocked && !playbackError && (
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    aria-label={muted ? 'Unmute video' : 'Mute video'}
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center transition-colors active:scale-95"
                  >
                    {muted ? (
                      <VolumeX className="w-4 h-4 text-rose-400" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-cyan-300" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Live Screen"
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-rose-600 text-white flex items-center justify-center transition-colors shrink-0 active:scale-95"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Portrait Full-View Video Stage */}
            <div className="bg-black p-2 flex items-center justify-center">
              <div className="relative h-[62dvh] max-h-[520px] aspect-[9/16] max-w-full rounded-2xl overflow-hidden bg-slate-950 border border-slate-800/80 shadow-inner flex items-center justify-center">
                {loading && !driveBlocked && !playbackError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/90 z-10 pointer-events-none">
                    <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
                    <span className="text-[11px] text-slate-300 font-medium">
                      Loading Live Video...
                    </span>
                  </div>
                )}

                {driveBlocked ? (
                  <div className="p-4 text-center space-y-3 flex flex-col items-center justify-center">
                    <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-300 flex items-center justify-center">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-display font-bold text-xs text-white">
                        Google Drive Video Restricted Hai
                      </h4>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        Is Google Drive link ki sharing abhi <strong>Private / Restricted</strong> par hai.
                        Drive mein <strong>&ldquo;Anyone with the link&rdquo;</strong> karein, ya Admin Panel se gallery se direct MP4 video upload karein.
                      </p>
                    </div>
                    <a
                      href={effectiveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md active:scale-95 transition-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open in Google Drive</span>
                    </a>
                  </div>
                ) : playbackError ? (
                  <div className="p-4 text-center space-y-2.5">
                    <p className="text-xs text-rose-300 font-medium">{playbackError}</p>
                    <a
                      href={effectiveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Video Link</span>
                    </a>
                  </div>
                ) : effectiveUrl.startsWith('fkmd-media://') ? (
                  <ResolvedVideo
                    src={effectiveUrl}
                    autoPlay
                    playsInline
                    loop
                    controls
                    muted={muted}
                    onLoadedData={() => setLoading(false)}
                    className="w-full h-full object-contain bg-black"
                  />
                ) : (
                  <video
                    ref={videoRef}
                    src={proxyStreamUrl}
                    autoPlay
                    playsInline
                    loop
                    controls
                    preload="auto"
                    onLoadedData={handleVideoLoaded}
                    onError={() => {
                      setLoading(false);
                      if (driveFileId) {
                        setDriveBlocked(true);
                      } else {
                        setPlaybackError('Video could not be played.');
                      }
                    }}
                    className="w-full h-full object-contain bg-black"
                  />
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
