import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BadgeCheck, Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const APP_DOWNLOAD_URL =
  'https://drive.google.com/uc?export=download&id=1Lc4aLE56Jsj_S3BZQyHzH2frTG36DpTk';

const TOP_BANNER_DISMISSED_KEY = 'fk_top_app_banner_closed';
const BOTTOM_TOAST_DISMISSED_KEY = 'fk_bottom_app_toast_closed';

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

export const TopSmartAppBanner: React.FC = () => {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.sessionStorage.getItem(TOP_BANNER_DISMISSED_KEY) === '1';
  });

  if (dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(TOP_BANNER_DISMISSED_KEY, '1');
    }
  };

  return (
    <div className="bg-gradient-to-r from-[#071126] via-[#0F1E42] to-[#071126] text-white border-b border-blue-500/30">
      <div className="max-w-6xl mx-auto px-2.5 sm:px-6 h-12 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss app bar"
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>

          <img
            src="/icon.svg"
            alt="FADI KING STORE"
            className="w-8 h-8 rounded-xl border border-blue-400/40 shadow-sm shrink-0 bg-[#0B1324]"
          />

          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1">
              <span className="font-display font-extrabold text-xs tracking-wide text-white truncate">
                FADI KING STORE
              </span>
              <BadgeCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            </div>
            <p className="text-[10px] sm:text-[11px] text-blue-200/90 truncate">
              Official Android App · One-Click Download
            </p>
          </div>
        </div>

        <a
          href={APP_DOWNLOAD_URL}
          target="_blank"
          rel="noopener noreferrer"
          download
          className="h-8 px-3.5 rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-md shadow-blue-900/40 active:scale-95 transition-all shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download</span>
        </a>
      </div>
    </div>
  );
};

export const BottomAppDownloadToast: React.FC<{ visible: boolean }> = ({ visible }) => {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.sessionStorage.getItem(BOTTOM_TOAST_DISMISSED_KEY) === '1';
  });
  const [delayedShow, setDelayedShow] = useState(false);

  useEffect(() => {
    if (!visible || dismissed) {
      setDelayedShow(false);
      return;
    }
    const timer = window.setTimeout(() => setDelayedShow(true), 450);
    return () => window.clearTimeout(timer);
  }, [visible, dismissed]);

  const handleDismiss = () => {
    setDismissed(true);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(BOTTOM_TOAST_DISMISSED_KEY, '1');
    }
  };

  return (
    <AnimatePresence>
      {delayedShow && !dismissed && (
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.96 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          role="dialog"
          aria-label="Download FADI KING STORE App"
          className="fixed bottom-[76px] md:bottom-5 left-3 right-3 md:left-auto md:right-5 md:w-[395px] z-50"
        >
          <div className="relative rounded-2xl bg-[#0B1324]/95 text-white border border-blue-500/40 shadow-2xl shadow-slate-950/70 backdrop-blur-xl p-3.5 flex items-center gap-3">
            <img
              src="/icon.svg"
              alt="FADI KING STORE App"
              className="w-12 h-12 rounded-2xl border border-blue-400/40 shadow-md shadow-blue-600/20 shrink-0 bg-[#060B16]"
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
