import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BadgeCheck, Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const APP_DOWNLOAD_URL =
  'https://drive.google.com/uc?export=download&id=1Lc4aLE56Jsj_S3BZQyHzH2frTG36DpTk';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  return (
    <a
      href={APP_DOWNLOAD_URL}
      target="_blank"
      rel="noopener noreferrer"
      download
      className={
        compact
          ? 'h-9 px-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold flex items-center gap-1 shadow-xs active:scale-95 shrink-0 transition-all'
          : 'w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all'
      }
    >
      {compact ? <Download className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
      <span>{compact ? 'Get App' : 'Install Mobile App'}</span>
    </a>
  );
};

export const BottomAppDownloadToast: React.FC<{ visible: boolean }> = ({ visible }) => {
  const [dismissed, setDismissed] = useState(false);
  const [delayedShow, setDelayedShow] = useState(false);

  useEffect(() => {
    if (!visible || dismissed) {
      setDelayedShow(false);
      return;
    }

    const showTimer = window.setTimeout(() => {
      setDelayedShow(true);
    }, 450);

    return () => window.clearTimeout(showTimer);
  }, [visible, dismissed]);

  // Auto-hide after 10 seconds once shown
  useEffect(() => {
    if (!delayedShow || dismissed) return;

    const autoHideTimer = window.setTimeout(() => {
      setDismissed(true);
    }, 10000);

    return () => window.clearTimeout(autoHideTimer);
  }, [delayedShow, dismissed]);

  const handleDismiss = () => {
    setDismissed(true);
  };

  return (
    <AnimatePresence>
      {delayedShow && !dismissed && (
        <motion.div
          initial={{ opacity: 0, y: -32, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -28, scale: 0.96 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          role="dialog"
          aria-label="Download FADI KING STORE App"
          className="fixed top-3 md:top-5 left-3 right-3 md:left-auto md:right-5 md:w-[395px] z-[70]"
        >
          <div className="relative overflow-hidden rounded-2xl bg-[#0B1324]/95 text-white border border-blue-500/40 shadow-2xl shadow-slate-950/70 backdrop-blur-xl p-3.5 flex items-center gap-3">
            <img
              src="/icon.svg"
              alt="FADI KING STORE App"
              className="w-11 h-11 rounded-2xl border border-blue-400/40 shadow-md shadow-blue-600/20 shrink-0 bg-[#060B16]"
            />

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h4 className="font-display font-extrabold text-xs sm:text-sm tracking-wide text-white truncate">
                  FADI KING STORE
                </h4>
                <BadgeCheck className="w-4 h-4 text-cyan-400 shrink-0" />
              </div>
              <p className="text-[11px] text-slate-300 leading-snug mt-0.5 line-clamp-2">
                Download our official Android app for faster access &amp; instant notifications.
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={APP_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                download
                onClick={handleDismiss}
                className="h-9 px-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>

              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Close app notification"
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Smooth 10-second auto-dismiss indicator line */}
            <motion.div
              aria-hidden="true"
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: 10, ease: 'linear' }}
              className="origin-left absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-blue-500 via-cyan-400 to-blue-500"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 animate-pulse" />
      <span>Offline Mode — Cached store data active</span>
    </div>
  );
};
