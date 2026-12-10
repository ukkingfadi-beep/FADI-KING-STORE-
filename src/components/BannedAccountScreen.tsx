import React, { useEffect, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  LogOut,
  Send,
  ShieldAlert,
} from 'lucide-react';
import type { BanAppeal, UserProfile } from '../types';
import { db, isFirestoreQuotaError } from '../lib/firebase';
import {
  mapBanAppeal,
  sortByCreatedDesc,
  submitBanAppeal,
} from '../lib/firestoreStore';
import { formatTimeAgo } from '../lib/api';

interface BannedAccountScreenProps {
  user: UserProfile;
  brandName: string;
  logoUrl?: string;
  onLogout: () => void;
}

export const BannedAccountScreen: React.FC<BannedAccountScreenProps> = ({
  user,
  brandName,
  logoUrl,
  onLogout,
}) => {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [appeals, setAppeals] = useState<BanAppeal[]>([]);
  const [loadingAppeals, setLoadingAppeals] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, 'ban_appeals'),
      where('userId', '==', user.id),
      limit(20)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const mapped = sortByCreatedDesc(
          snap.docs.map((d) => mapBanAppeal(d.id, d.data()))
        );
        setAppeals(mapped);
        setLoadingAppeals(false);
      },
      (err) => {
        setLoadingAppeals(false);
        if (!isFirestoreQuotaError(err)) {
          setErrorMsg('Could not load existing appeal status right now.');
        }
      }
    );
    return unsub;
  }, [user.id]);

  const hasPendingAppeal = appeals.some((a) => a.status === 'pending');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    const trimmed = reason.trim();
    if (trimmed.length < 5) {
      setErrorMsg('Please enter at least 5 characters explaining why your ban should be reviewed.');
      return;
    }
    setSubmitting(true);
    try {
      await submitBanAppeal({ user, reason: trimmed });
      setReason('');
      setSuccessMsg('Your appeal has been sent to the Admin Panel for review.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to submit your appeal. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#080713] bg-[radial-gradient(ellipse_at_top,_rgba(244,63,94,0.16),_transparent_58%)] text-slate-100 flex items-center justify-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28 }}
        className="w-full max-w-xl bg-[#111022]/95 border border-rose-500/35 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={brandName}
                className="w-12 h-12 rounded-2xl object-cover border border-rose-500/45 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-400 flex items-center justify-center shrink-0">
                <Ban className="w-6 h-6" />
              </div>
            )}
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-rose-400">
                {brandName} · Access Restricted
              </span>
              <h1 className="font-display font-extrabold text-2xl text-white leading-tight">
                Account Banned
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 shrink-0 active:scale-95 transition-all"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>

        {/* Account Banner */}
        <div className="rounded-2xl bg-rose-950/35 border border-rose-500/30 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-200">
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
            <span>Global website access for this account has been suspended by an administrator.</span>
          </div>
          <p className="text-xs text-slate-300/85 pl-6">
            Account: <span className="font-mono font-bold text-white">{user.email}</span>{' '}
            <span className="text-slate-400">(@{user.username})</span>
          </p>
        </div>

        {/* Appeal Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="ban-appeal-reason"
              className="text-sm font-display font-bold text-white"
            >
              Submit an Appeal for Review
            </label>
            <span className="text-[11px] text-slate-400">
              {reason.length}/1000
            </span>
          </div>

          {hasPendingAppeal && (
            <div className="rounded-xl bg-amber-500/12 border border-amber-400/35 p-3 text-xs text-amber-200 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                You already have a pending appeal under administrator review. Access will restore automatically if unbanned.
              </span>
            </div>
          )}

          <textarea
            id="ban-appeal-reason"
            rows={4}
            maxLength={1000}
            disabled={submitting || hasPendingAppeal}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={
              hasPendingAppeal
                ? 'Your previous appeal is currently awaiting admin review...'
                : 'Explain clearly why your account should be unbanned and restored...'
            }
            className="w-full p-3.5 rounded-2xl border border-white/15 bg-[#0A0917] text-sm text-white placeholder:text-slate-500 outline-none focus:border-amber-400/70 disabled:opacity-60 resize-none"
          />

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3.5 py-2.5 text-xs font-medium text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3.5 py-2.5 text-xs font-medium text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || hasPendingAppeal}
            className="w-full h-11 rounded-xl bg-gradient-to-r from-[#FFE08A] via-[#E5B84B] to-[#C28E2B] hover:brightness-105 disabled:opacity-50 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {submitting
              ? 'Sending Appeal...'
              : hasPendingAppeal
              ? 'Appeal Pending Review'
              : 'Submit Appeal Request'}
          </button>
        </form>

        {/* Appeal History / Status */}
        <div className="border-t border-white/10 pt-4 space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Your Appeal Status
          </div>
          {loadingAppeals ? (
            <div className="text-xs text-slate-500 py-2">Checking appeal records...</div>
          ) : appeals.length === 0 ? (
            <div className="text-xs text-slate-500 py-2">
              No appeal submitted yet. Use the form above to contact an administrator.
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {appeals.map((a) => (
                <div
                  key={a.id}
                  className="rounded-2xl bg-[#0A0917] border border-white/10 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                        a.status === 'pending'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                          : a.status === 'unbanned'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                          : 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                      }`}
                    >
                      {a.status === 'pending'
                        ? 'Pending Review'
                        : a.status === 'unbanned'
                        ? 'Unbanned'
                        : 'Ban Maintained'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {formatTimeAgo(a.created_at)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
                    {a.reason}
                  </p>
                  {a.admin_note && (
                    <div className="text-[11px] text-amber-200/90 bg-white/5 rounded-lg px-2.5 py-1.5 border border-white/10">
                      <span className="font-bold">Admin Response:</span> {a.admin_note}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
