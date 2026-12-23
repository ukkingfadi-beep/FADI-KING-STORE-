import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BadgeCheck, Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const APP_DOWNLOAD_URL =
  'https://drive.google.com/uc?export=download&id=1GBlbFFyf0FjVpmSM7OUdbzCDJ2H-BGb4';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  return (
    <a
      href={APP_DOWNLOAD_URL}
      target="_blank"
      rel="noopener noreferrer"
      download
      className={
        compact
          ? 'h-9 px-2.5 rounded-xl fk-btn-gold-3d text-[11px] font-extrabold flex items-center gap-1 shrink-0'
          : 'w-full py-2.5 px-4 rounded-xl fk-btn-gold-3d text-xs font-extrabold flex items-center justify-center gap-2'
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
          className="fixed top-3 md:top-5 left-3 right-3 md:left-auto md:right-5 md:w-[395px] z-[55]"
        >
          <div className="relative overflow-hidden rounded-2xl fk-modal-3d text-slate-900 dark:text-[#F5EFE0] p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
              <img
                src="/icon.svg"
                alt="FADI KING STORE App"
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl border border-amber-300/50 shadow-md shrink-0 bg-[#0B0618]"
              />

              <div className="min-w-0 flex-1 pr-6 sm:pr-0">
                <div className="flex items-center gap-1.5">
                  <h4 className="font-luxury font-bold text-xs sm:text-sm tracking-wide fk-gold-text">
                    FADI KING STORE App
                  </h4>
                  <BadgeCheck className="w-4 h-4 text-[#F4CE74] shrink-0" />
                </div>
                <p className="text-[11px] sm:text-xs text-slate-600 dark:text-[#DFD5F2]/85 leading-snug mt-0.5">
                  Official Android app for faster access &amp; instant notifications.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 sm:pr-7">
              <a
                href={APP_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                download
                onClick={handleDismiss}
                className="flex-1 sm:flex-none h-9 px-3.5 rounded-xl fk-btn-gold-3d text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Download App</span>
              </a>
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close app notification"
              className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg fk-pill-dark-3d text-slate-500 dark:text-slate-300 hover:text-amber-300 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>

            {/* Smooth 10-second golden auto-dismiss indicator line */}
            <motion.div
              aria-hidden="true"
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: 10, ease: 'linear' }}
              className="origin-left absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-[#FFF1C2] via-[#E2B552] to-[#A855F7]"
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
    <div className="fixed bottom-20 md:bottom-4 left-4 z-[52] flex items-center gap-2 rounded-xl bg-amber-600 px-3 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 animate-pulse" />
      <span>Offline Mode — Cached store data active</span>
    </div>
  );
};
