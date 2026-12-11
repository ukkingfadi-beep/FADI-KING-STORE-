import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ExternalLink,
  Loader2,
  Lock,
  MonitorPlay,
  RefreshCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ResolvedVideo } from './ResolvedMedia';
import {
  extractGoogleDriveFileId,
  toGoogleDriveEmbedUrl,
  toGoogleDriveProxyUrl,
  toGoogleDriveViewUrl,
} from '../lib/driveVideo';

export { extractGoogleDriveFileId };

export const DEFAULT_LIVE_SCREEN_URL =
  'https://drive.google.com/file/d/1DJ0buO4g3sQI_8J7tXgjyaZDcQ2f2CZ8/view?usp=drivesdk';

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
    ? toGoogleDriveProxyUrl(driveFileId)
    : effectiveUrl;
  const driveEmbedUrl = driveFileId ? toGoogleDriveEmbedUrl(driveFileId) : '';
  const externalVideoUrl =
    driveFileId && !effectiveUrl.startsWith('http')
      ? toGoogleDriveViewUrl(driveFileId)
      : effectiveUrl;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const autoRetriedRef = useRef(false);

  const [muted, setMuted] = useState(false);
  const [playerMode, setPlayerMode] = useState<'stream' | 'embed'>('stream');
  const [initialLoading, setInitialLoading] = useState(true);
  const [buffering, setBuffering] = useState(false);
  const [driveBlocked, setDriveBlocked] = useState(false);
  const [playbackError, setPlaybackError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);

    autoRetriedRef.current = false;
    setPlayerMode('stream');
    setInitialLoading(true);
    setBuffering(false);
    setDriveBlocked(false);
    setPlaybackError('');

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (videoRef.current) {
        videoRef.current.pause();
      }
    };
  }, [open, proxyStreamUrl]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = muted;
    }
  }, [muted]);

  // If Google Drive direct stream stalls during initial load, fall back automatically to Drive embed
  useEffect(() => {
    if (
      !open ||
      playerMode !== 'stream' ||
      !initialLoading ||
      !driveEmbedUrl ||
      driveBlocked ||
      playbackError ||
      effectiveUrl.startsWith('fkmd-media://')
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      setPlayerMode('embed');
      setBuffering(false);
      setInitialLoading(true);
      setReloadKey((k) => k + 1);
    }, 8500);

    return () => window.clearTimeout(timer);
  }, [
    open,
    playerMode,
    initialLoading,
    driveEmbedUrl,
    driveBlocked,
    playbackError,
    effectiveUrl,
    reloadKey,
  ]);

  // Clear loading overlay promptly in embed mode even if iframe onLoad fires late on mobile browsers
  useEffect(() => {
    if (!open || playerMode !== 'embed' || !initialLoading) return;
    const timer = window.setTimeout(() => {
      setInitialLoading(false);
      setBuffering(false);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [open, playerMode, initialLoading, reloadKey]);

  const handleFirstFrameReady = () => {
    setInitialLoading(false);
    setBuffering(false);
    const el = videoRef.current;
    if (!el) return;
    el.muted = muted;
    if (el.paused) {
      el.play().catch(() => {
        if (el) {
          el.muted = true;
          setMuted(true);
          el.play().catch(() => {});
        }
      });
    }
  };

  const handleManualRetry = () => {
    autoRetriedRef.current = true;
    setPlayerMode('stream');
    setInitialLoading(true);
    setBuffering(false);
    setDriveBlocked(false);
    setPlaybackError('');
    setReloadKey((k) => k + 1);
  };

  const handleSwitchToEmbed = () => {
    if (!driveEmbedUrl) return;
    setPlayerMode('embed');
    setDriveBlocked(false);
    setPlaybackError('');
    setBuffering(false);
    setInitialLoading(true);
    setReloadKey((k) => k + 1);
  };

  const handleVideoError = async () => {
    if (!driveFileId) {
      setInitialLoading(false);
      setBuffering(false);
      setPlaybackError('Video could not be played.');
      return;
    }

    try {
      const checkRes = await fetch(proxyStreamUrl, {
        method: 'GET',
        headers: { Range: 'bytes=0-1' },
      });
      if (checkRes.status === 403) {
        setInitialLoading(false);
        setBuffering(false);
        setDriveBlocked(true);
        return;
      }
      if (checkRes.ok && !autoRetriedRef.current) {
        // Stream endpoint is healthy — silently retry video element once
        autoRetriedRef.current = true;
        setReloadKey((k) => k + 1);
        return;
      }
      const payload = await checkRes.json().catch(() => ({}));
      if (payload?.code === 'DRIVE_PRIVATE') {
        setInitialLoading(false);
        setBuffering(false);
        setDriveBlocked(true);
        return;
      }
    } catch {
      // Fall through to embed player fallback below
    }

    if (driveEmbedUrl) {
      setPlayerMode('embed');
      setBuffering(false);
      setInitialLoading(true);
      setReloadKey((k) => k + 1);
      return;
    }

    setInitialLoading(false);
    setBuffering(false);
    setPlaybackError('Unable to load video stream right now.');
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => onCloseRef.current()}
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
                {buffering &&
                  !initialLoading &&
                  !driveBlocked &&
                  !playbackError &&
                  playerMode === 'stream' && (
                    <span
                      aria-label="Buffering"
                      className="w-7 h-7 rounded-full bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center"
                    >
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-300" />
                    </span>
                  )}

                {!driveBlocked && !playbackError && playerMode === 'stream' && (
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

                {!driveBlocked && !playbackError && playerMode === 'embed' && (
                  <>
                    <button
                      type="button"
                      onClick={handleManualRetry}
                      aria-label="Retry video stream"
                      title="Retry direct stream"
                      className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-cyan-300 flex items-center justify-center transition-colors active:scale-95"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    <a
                      href={externalVideoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Open video link externally"
                      title="Open video link"
                      className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-indigo-300 flex items-center justify-center transition-colors active:scale-95"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => onCloseRef.current()}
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
                {initialLoading && !driveBlocked && !playbackError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/85 z-10 pointer-events-none">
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
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {driveEmbedUrl && (
                        <button
                          type="button"
                          onClick={handleSwitchToEmbed}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold active:scale-95 transition-all"
                        >
                          <MonitorPlay className="w-3.5 h-3.5" />
                          <span>Try Embed</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleManualRetry}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold active:scale-95 transition-all"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Retry</span>
                      </button>
                      <a
                        href={externalVideoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md active:scale-95 transition-all"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open in Google Drive</span>
                      </a>
                    </div>
                  </div>
                ) : playbackError ? (
                  <div className="p-4 text-center space-y-3 flex flex-col items-center justify-center">
                    <p className="text-xs text-rose-300 font-medium">{playbackError}</p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={handleManualRetry}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold active:scale-95 transition-all"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Retry</span>
                      </button>
                      {driveEmbedUrl && (
                        <button
                          type="button"
                          onClick={handleSwitchToEmbed}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold active:scale-95 transition-all"
                        >
                          <MonitorPlay className="w-3.5 h-3.5" />
                          <span>Try Embed</span>
                        </button>
                      )}
                      <a
                        href={externalVideoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold active:scale-95 transition-all"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Video Link</span>
                      </a>
                    </div>
                  </div>
                ) : effectiveUrl.startsWith('fkmd-media://') ? (
                  <ResolvedVideo
                    key={reloadKey}
                    src={effectiveUrl}
                    autoPlay
                    playsInline
                    loop
                    controls
                    muted={muted}
                    onLoadedData={() => {
                      setInitialLoading(false);
                      setBuffering(false);
                    }}
                    onCanPlay={() => {
                      setInitialLoading(false);
                      setBuffering(false);
                    }}
                    onPlaying={() => {
                      setInitialLoading(false);
                      setBuffering(false);
                    }}
                    onWaiting={() => setBuffering(true)}
                    className="w-full h-full object-contain bg-black"
                  />
                ) : playerMode === 'embed' && driveEmbedUrl ? (
                  <iframe
                    key={`embed-${reloadKey}`}
                    src={driveEmbedUrl}
                    title={`${brandName} Live Screen`}
                    allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                    allowFullScreen
                    referrerPolicy="no-referrer-when-downgrade"
                    onLoad={() => {
                      setInitialLoading(false);
                      setBuffering(false);
                    }}
                    className="w-full h-full border-0 bg-black"
                  />
                ) : (
                  <video
                    key={`stream-${reloadKey}`}
                    ref={videoRef}
                    src={proxyStreamUrl}
                    autoPlay
                    playsInline
                    loop
                    controls
                    preload="auto"
                    onLoadedData={handleFirstFrameReady}
                    onCanPlay={handleFirstFrameReady}
                    onPlaying={() => {
                      setInitialLoading(false);
                      setBuffering(false);
                    }}
                    onWaiting={() => setBuffering(true)}
                    onSeeked={() => setBuffering(false)}
                    onError={() => {
                      void handleVideoError();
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
