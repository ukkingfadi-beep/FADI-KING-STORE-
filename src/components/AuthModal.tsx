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
      <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22 }}
        className="relative z-10 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl fk-modal-3d p-6"
      >
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl fk-pill-gold-badge flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4 fill-[#1C1204]" />
            </div>
            <h2 className="font-luxury font-bold text-base sm:text-lg fk-gold-text">
              VIP Email Sign In
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl fk-pill-dark-3d text-slate-500 dark:text-slate-200 hover:text-amber-300 active:scale-95 transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-600 dark:text-[#DFD5F2]/80 mb-5 leading-relaxed">
          Sign in instantly using the Google email linked to your device. Your wallet balance, purchase vault, and real-time chat profile sync securely in Firebase.
        </p>

        {error && (
          <div className="flex items-start gap-2 p-3 mb-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="break-words">{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogleSignIn}
          className="w-full min-h-[50px] rounded-xl fk-btn-gold-3d disabled:opacity-60 font-extrabold text-sm uppercase tracking-wide flex items-center justify-center gap-2.5 cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>{loading ? 'Connecting Account...' : 'Continue with Google Email'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </motion.div>
    </div>
  );
};
