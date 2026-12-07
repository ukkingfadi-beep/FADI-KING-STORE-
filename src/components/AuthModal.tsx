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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22 }}
        className="relative z-10 w-full sm:max-w-md bg-white dark:bg-[#0D1424] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-blue-600 dark:text-blue-400 fill-blue-600 dark:fill-blue-400" />
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              One-Tap Device Email Sign In
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 mb-5 leading-relaxed">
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
          className="w-full min-h-[50px] rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2.5 shadow-md shadow-blue-600/25 active:scale-[0.98] transition-all"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>{loading ? 'Connecting Account...' : 'Continue with Google Email'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </motion.div>
    </div>
  );
};
