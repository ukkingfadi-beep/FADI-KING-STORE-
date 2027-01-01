import React, { useState } from 'react';
import { motion } from 'motion/react';
import { X, Zap, AlertCircle, ShieldCheck, ArrowRight } from 'lucide-react';
import { signInWithGooglePopup } from '../lib/firebase';
import { ensureUserProfile } from '../lib/firestoreStore';
import type { UserProfile } from '../types';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: UserProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const cred = await signInWithGooglePopup();
      const profile = await ensureUserProfile(cred.user);
      onSuccess(profile);
      onClose();
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Sign in failed.';
      if (raw.includes('popup-closed-by-user')) {
        setError('Sign-in popup was closed. Please try again.');
      } else {
        setError(raw);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22 }}
        className="relative z-10 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#14141f] border border-slate-200 dark:border-white/15 shadow-[0_24px_60px_-12px_rgba(15,23,42,0.3)] dark:shadow-[0_28px_70px_-12px_rgba(0,0,0,0.95)] p-6"
      >
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl fk-crimson-btn flex items-center justify-center shrink-0">
              <Zap className="w-4.5 h-4.5 text-white fill-white" />
            </div>
            <div>
              <h2 className="font-display font-black text-base sm:text-lg tracking-tight text-[#111115] dark:text-white leading-tight uppercase">
                VIP <span className="text-[#E11D2E] dark:text-[#EF4444]">EMAIL</span> SIGN IN
              </h2>
              <p className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                Fast &amp; Secure Google Verification
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl fk-neo-icon-btn hover:text-[#E11D2E] dark:hover:text-[#EF4444] active:scale-95 transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 mb-5 leading-relaxed">
          Sign in instantly using the Google email linked to your device. Your wallet balance, purchase vault, and real-time Open &amp; Private IB chat sync securely.
        </p>

        {error && (
          <div className="flex items-start gap-2 p-3 mb-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-300 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="break-words">{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogleSignIn}
          className="w-full min-h-[50px] rounded-full fk-crimson-btn disabled:opacity-60 font-black text-xs sm:text-sm uppercase tracking-wide flex items-center justify-center gap-2.5 cursor-pointer active:scale-[0.98] transition-transform"
        >
          <ShieldCheck className="w-4.5 h-4.5 text-white shrink-0" />
          <span>{loading ? 'Connecting Account...' : 'Continue with Google Email'}</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      </motion.div>
    </div>
  );
};
