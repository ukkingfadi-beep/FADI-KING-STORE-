import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Sparkles,
  RefreshCw,
  RotateCcw,
  PauseCircle,
  PlayCircle,
  History,
  AlertTriangle,
  CalendarClock,
  Lock,
  Timer,
} from 'lucide-react';
import type { DepositRequest, SiteSettings } from '../types';
import {
  formatMoney,
  formatPkr,
  formatPriceDisplay,
  formatTimeAgo,
  pkrToUsd,
  usdToPkrNumber,
} from '../lib/api';
import { auth } from '../lib/firebase';
import {
  approveDepositAtomic,
  refundDepositAtomic,
  rejectDepositRequest,
} from '../lib/firestoreStore';
import {
  formatCountdownMs,
  parseDepositMeta,
  type DepositAuditLogEntry,
} from '../lib/paymentRules';

interface EligibleQueueItem {
  deposit_id: string;
  tid: string;
  user_id: string;
  amount_usd: number;
  payment_method: string;
  expected_date_pkt: string;
  reason: string;
}

interface ActiveCooldownItem {
  userId: string;
  username: string;
  userEmail: string;
  failedAttempts: number;
  expiresAt: number;
  reason: string;
}

interface PipelineResponse {
  autoApproveEnabled: boolean;
  serverAutoCreditReady: boolean;
  todayPkt: string;
  eligibleDeposits: EligibleQueueItem[];
  auditLogs: DepositAuditLogEntry[];
  activeCooldowns?: ActiveCooldownItem[];
  usedTidsCount: number;
  serverNow?: number;
  stats: {
    autoApproved: number;
    flaggedManual: number;
    blockedDuplicates: number;
    blockedInvalid: number;
    adminOverrides: number;
  };
}

interface AdminDepositsPipelineProps {
  deposits: DepositRequest[];
  liveSettings: SiteSettings;
  adminInputCurrency: 'PKR' | 'USD';
  setAdminInputCurrency: (curr: 'PKR' | 'USD') => void;
  creditAmounts: Record<string, string>;
  setCreditAmounts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  depNotes: Record<string, string>;
  setDepNotes: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  inputCls: string;
  setFeedback: (msg: string) => void;
  loadAdminData: () => Promise<void>;
}

const DECISION_BADGE: Record<string, string> = {
  AUTO_APPROVED:
    'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.2)]',
  AUTO_ELIGIBLE_QUEUED:
    'bg-cyan-500/20 border-cyan-400/50 text-cyan-200',
  FLAGGED_MANUAL:
    'bg-amber-500/20 border-amber-400/50 text-amber-200',
  BLOCKED_DUPLICATE:
    'bg-rose-500/25 border-rose-400/55 text-rose-200',
  BLOCKED_INVALID:
    'bg-rose-500/15 border-rose-400/40 text-rose-300',
  ADMIN_APPROVED:
    'bg-emerald-500/15 border-emerald-400/40 text-emerald-300',
  ADMIN_REJECTED:
    'bg-rose-500/15 border-rose-400/40 text-rose-300',
  ADMIN_REFUNDED:
    'bg-purple-500/20 border-purple-400/50 text-purple-200',
};

export const AdminDepositsPipeline: React.FC<AdminDepositsPipelineProps> = ({
  deposits,
  liveSettings,
  adminInputCurrency,
  setAdminInputCurrency,
  creditAmounts,
  setCreditAmounts,
  depNotes,
  setDepNotes,
  inputCls,
  setFeedback,
  loadAdminData,
}) => {
  const [subTab, setSubTab] = useState<'queue' | 'logs'>('queue');
  const [logFilter, setLogFilter] = useState<string>('ALL');
  const [pipeline, setPipeline] = useState<PipelineResponse | null>(null);
  const [pipelineLoading, setPipelineLoading] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearingUserId, setClearingUserId] = useState<string | null>(null);
  const [refundConfirmId, setRefundConfirmId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const autoRunInFlightRef = useRef<Set<string>>(new Set());

  const getBearer = useCallback(async () => {
    return (await auth.currentUser?.getIdToken()) || '';
  }, []);

  const recordAdminAuditAction = useCallback(
    async (payload: {
      depositId: string;
      userId: string;
      username: string;
      userEmail: string;
      tid: string;
      amountUsd: number;
      amountPkr: number;
      paymentMethod: string;
      decision: 'AUTO_APPROVED' | 'ADMIN_APPROVED' | 'ADMIN_REJECTED' | 'ADMIN_REFUNDED';
      reason: string;
    }) => {
      try {
        const token = await getBearer();
        if (!token) return;
        await fetch('/api/deposits/admin/record-action', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
      } catch {
        // Non-blocking audit call
      }
    },
    [getBearer]
  );

  const fetchPipeline = useCallback(async () => {
    setPipelineLoading(true);
    try {
      const token = await getBearer();
      if (!token) return;
      const res = await fetch('/api/deposits/admin/pipeline', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as PipelineResponse;
      setPipeline(data);
    } catch {
      // ignore transient network errors
    } finally {
      setPipelineLoading(false);
    }
  }, [getBearer]);

  useEffect(() => {
    void fetchPipeline();
  }, [fetchPipeline, deposits.length]);

  // Live Zero-Trust Auto-Approval Pipeline:
  // Only credits deposits that the SERVER itself verified as AUTO_ELIGIBLE_QUEUED
  // in deposit_audit_logs while Admin Kill-Switch is ON.
  useEffect(() => {
    if (!pipeline || !pipeline.autoApproveEnabled) return;
    if (!pipeline.eligibleDeposits.length || !deposits.length) return;

    const eligibleMap = new Map(
      pipeline.eligibleDeposits.map((item) => [item.deposit_id, item])
    );

    const candidates = deposits.filter(
      (d) =>
        d.status === 'pending' &&
        eligibleMap.has(d.id) &&
        !autoRunInFlightRef.current.has(d.id)
    );
    if (candidates.length === 0) return;

    const runAutoApprovals = async () => {
      let approvedAny = false;
      for (const dep of candidates) {
        const verified = eligibleMap.get(dep.id);
        if (!verified) continue;
        // Double-check TID matches server-verified audit row
        if (verified.tid !== dep.transaction_ref.trim()) continue;
        autoRunInFlightRef.current.add(dep.id);
        try {
          const creditUsd = Number(dep.amount_submitted);
          const autoNote = `AUTO-APPROVED: Date (${verified.expected_date_pkt} PKT), TID, Sender & Amount matched.`;
          await approveDepositAtomic({
            deposit: dep,
            amountApproved: creditUsd,
            adminNote: autoNote,
            notificationTitle: 'Wallet Top-Up Auto-Approved',
          });
          await recordAdminAuditAction({
            depositId: dep.id,
            userId: dep.user_id,
            username: dep.username,
            userEmail: dep.user_email || '',
            tid: dep.transaction_ref,
            amountUsd: creditUsd,
            amountPkr: usdToPkrNumber(creditUsd, liveSettings.usd_to_pkr_rate),
            paymentMethod: dep.payment_method,
            decision: 'AUTO_APPROVED',
            reason: autoNote,
          });
          approvedAny = true;
          setFeedback(`Auto-Approved deposit for @${dep.username} (TID: ${dep.transaction_ref}).`);
        } catch (err) {
          console.error('[auto-approve pipeline] failed for', dep.id, err);
          autoRunInFlightRef.current.delete(dep.id);
        }
      }
      if (approvedAny) {
        await loadAdminData();
        await fetchPipeline();
      }
    };

    void runAutoApprovals();
  }, [
    pipeline,
    deposits,
    liveSettings.usd_to_pkr_rate,
    recordAdminAuditAction,
    loadAdminData,
    fetchPipeline,
    setFeedback,
  ]);

  const handleToggleAutoApprove = async () => {
    if (!pipeline) return;
    setToggling(true);
    try {
      const token = await getBearer();
      if (!token) return;
      const next = !pipeline.autoApproveEnabled;
      const res = await fetch('/api/deposits/admin/auto-approve-toggle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ enabled: next }),
      });
      if (res.ok) {
        setFeedback(
          next
            ? 'Auto-Approve Pipeline RESUMED. Only receipts passing ALL checks will auto-credit.'
            : 'Emergency Kill-Switch ENABLED. Auto-Approve is PAUSED — all deposits require manual review.'
        );
        await fetchPipeline();
      }
    } finally {
      setToggling(false);
    }
  };

  const handleClearUserCooldown = useCallback(
    async (targetUserId: string, label?: string) => {
      if (!targetUserId) return;
      setClearingUserId(targetUserId);
      try {
        const token = await getBearer();
        if (!token) return;
        const res = await fetch('/api/deposits/admin/clear-cooldown', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ userId: targetUserId }),
        });
        if (res.ok) {
          setFeedback(`Cleared Add Fund cooldown for ${label || targetUserId}.`);
          await fetchPipeline();
        }
      } finally {
        setClearingUserId(null);
      }
    },
    [getBearer, setFeedback, fetchPipeline]
  );

  const activeCooldowns = useMemo(
    () => (pipeline?.activeCooldowns || []).filter((c) => c.expiresAt > nowMs),
    [pipeline, nowMs]
  );

  const activeCooldownByUser = useMemo(() => {
    const map = new Map<string, ActiveCooldownItem>();
    for (const item of activeCooldowns) {
      map.set(item.userId, item);
    }
    return map;
  }, [activeCooldowns]);

  useEffect(() => {
    if (!pipeline?.activeCooldowns?.some((c) => c.expiresAt > Date.now())) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [pipeline?.activeCooldowns]);

  // Map latest audit log entry per deposit_id or tid so queue cards show exact mismatch reason
  const latestAuditByDeposit = useMemo(() => {
    const map = new Map<string, DepositAuditLogEntry>();
    for (const log of pipeline?.auditLogs || []) {
      if (log.deposit_id && !map.has(log.deposit_id)) {
        map.set(log.deposit_id, log);
      }
    }
    return map;
  }, [pipeline]);

  const filteredLogs = useMemo(() => {
    const rows = pipeline?.auditLogs || [];
    if (logFilter === 'ALL') return rows;
    if (logFilter === 'OVERRIDES') {
      return rows.filter((r) =>
        ['ADMIN_APPROVED', 'ADMIN_REJECTED', 'ADMIN_REFUNDED'].includes(r.decision)
      );
    }
    return rows.filter((r) => r.decision === logFilter);
  }, [pipeline, logFilter]);

  const autoEnabled = pipeline?.autoApproveEnabled ?? true;

  return (
    <div className="space-y-4">
      {/* Emergency Control & Pipeline Telemetry Header */}
      <div className="fk-card-gold-3d rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#F4CE74]">
              <ShieldCheck className="w-4 h-4" />
              Automated Receipt Pipeline &amp; Audit Console
            </div>
            <p className="text-xs text-[#CFC6E6]/80 mt-1 flex items-center gap-1.5 flex-wrap">
              <CalendarClock className="w-3.5 h-3.5 text-purple-300" />
              PKT Date Check: <strong className="font-mono text-[#F8E2A3]">{pipeline?.todayPkt || '...'}</strong>
              <span className="opacity-50">·</span>
              <Lock className="w-3 h-3 text-amber-300" />
              {pipeline?.usedTidsCount ?? 0} Unique TIDs Permanently Locked
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={toggling || !pipeline}
              onClick={handleToggleAutoApprove}
              className={`h-10 px-4 rounded-xl text-xs font-extrabold uppercase tracking-wide flex items-center gap-1.5 cursor-pointer border transition-all disabled:opacity-50 ${
                autoEnabled
                  ? 'bg-emerald-600/25 hover:bg-emerald-600/35 border-emerald-400/60 text-emerald-200 shadow-[0_0_18px_rgba(16,185,129,0.2)]'
                  : 'bg-rose-600/30 hover:bg-rose-600/45 border-rose-400/70 text-rose-100 shadow-[0_0_18px_rgba(244,63,94,0.28)]'
              }`}
            >
              {autoEnabled ? (
                <>
                  <PlayCircle className="w-4 h-4" />
                  Auto-Approve: ON
                </>
              ) : (
                <>
                  <PauseCircle className="w-4 h-4" />
                  Kill-Switch: PAUSED
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                void fetchPipeline();
                void loadAdminData();
              }}
              disabled={pipelineLoading}
              className="h-10 px-3.5 rounded-xl fk-pill-dark-3d text-xs font-bold text-[#F4CE74] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${pipelineLoading ? 'animate-spin' : ''}`} />
              Sync
            </button>
          </div>
        </div>

        {/* Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
          <div className="fk-well-3d rounded-xl p-2.5">
            <span className="text-[10px] uppercase text-slate-400 block">Auto-Approved</span>
            <span className="font-mono font-extrabold text-lg text-emerald-300 tabular-nums">
              {pipeline?.stats.autoApproved ?? 0}
            </span>
          </div>
          <div className="fk-well-3d rounded-xl p-2.5">
            <span className="text-[10px] uppercase text-slate-400 block">Flagged Manual</span>
            <span className="font-mono font-extrabold text-lg text-amber-300 tabular-nums">
              {pipeline?.stats.flaggedManual ?? 0}
            </span>
          </div>
          <div className="fk-well-3d rounded-xl p-2.5">
            <span className="text-[10px] uppercase text-slate-400 block">Dup. Blocked</span>
            <span className="font-mono font-extrabold text-lg text-rose-300 tabular-nums">
              {pipeline?.stats.blockedDuplicates ?? 0}
            </span>
          </div>
          <div className="fk-well-3d rounded-xl p-2.5">
            <span className="text-[10px] uppercase text-slate-400 block">Invalid Blocked</span>
            <span className="font-mono font-extrabold text-lg text-rose-200 tabular-nums">
              {pipeline?.stats.blockedInvalid ?? 0}
            </span>
          </div>
          <div className="fk-well-3d rounded-xl p-2.5 col-span-2 sm:col-span-1">
            <span className="text-[10px] uppercase text-slate-400 block">Admin Overrides</span>
            <span className="font-mono font-extrabold text-lg text-purple-300 tabular-nums">
              {pipeline?.stats.adminOverrides ?? 0}
            </span>
          </div>
        </div>

        {/* Queue vs Audit Logs Sub-Tabs */}
        <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-amber-300/20">
          <button
            type="button"
            onClick={() => setSubTab('queue')}
            className={`h-9 px-4 rounded-full text-xs font-extrabold uppercase tracking-wide cursor-pointer flex items-center gap-1.5 ${
              subTab === 'queue' ? 'fk-pill-violet-active' : 'fk-pill-dark-3d text-slate-300'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Review Queue ({deposits.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            className={`h-9 px-4 rounded-full text-xs font-extrabold uppercase tracking-wide cursor-pointer flex items-center gap-1.5 ${
              subTab === 'logs' ? 'fk-pill-violet-active' : 'fk-pill-dark-3d text-slate-300'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Full Audit Logs ({pipeline?.auditLogs.length ?? 0})
          </button>
        </div>

        {/* Active Per-User Cooldowns with 1-Click Admin Reset */}
        {activeCooldowns.length > 0 && (
          <div className="rounded-2xl bg-rose-950/35 border border-rose-400/35 p-3 sm:p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-rose-200">
                <Timer className="w-3.5 h-3.5 text-amber-300" />
                Active User Cooldowns ({activeCooldowns.length})
              </span>
              <span className="text-[10px] text-rose-200/75">
                Scoped strictly per account (never affects other users)
              </span>
            </div>
            <div className="space-y-1.5">
              {activeCooldowns.map((cd) => {
                const label = cd.userEmail || cd.username || cd.userId.slice(0, 10);
                return (
                  <div
                    key={cd.userId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl fk-well-3d px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-[#F5EFE0] truncate">
                          {label}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                          {formatCountdownMs(Math.max(0, cd.expiresAt - nowMs))}
                        </span>
                        <span className="text-[10px] text-rose-300">
                          {cd.failedAttempts} invalid attempt{cd.failedAttempts === 1 ? '' : 's'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">
                        {cd.reason}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={clearingUserId === cd.userId}
                      onClick={() => void handleClearUserCooldown(cd.userId, label)}
                      className="h-8 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-300/45 text-[#F8E2A3] text-[11px] font-bold flex items-center gap-1 shrink-0 disabled:opacity-50 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      {clearingUserId === cd.userId ? 'Clearing...' : 'Clear Cooldown'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* REVIEW QUEUE */}
      {subTab === 'queue' && (
        <div className="space-y-3">
          {deposits.length === 0 ? (
            <div className="fk-card-3d rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No deposit requests found.
            </div>
          ) : (
            deposits.map((dep) => {
              const subDisp = formatPriceDisplay(dep.amount_submitted, liveSettings);
              const meta = parseDepositMeta(dep.proof_note);
              const audit = latestAuditByDeposit.get(dep.id);
              const isAutoApproved =
                dep.status === 'approved' &&
                String(dep.admin_note || '').toUpperCase().startsWith('AUTO-APPROVED');
              const isRefunded =
                dep.status === 'rejected' &&
                String(dep.admin_note || '').toUpperCase().startsWith('REFUNDED:');
              const tidMatches = Boolean(
                meta.scannedTid &&
                  dep.transaction_ref &&
                  meta.scannedTid.trim() === dep.transaction_ref.trim()
              );

              return (
                <div
                  key={dep.id}
                  className="fk-card-3d rounded-2xl p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-slate-900 dark:text-[#F5EFE0]">
                        @{dep.username}
                      </span>
                      {dep.user_email && (
                        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          {dep.user_email}
                        </span>
                      )}
                      <span className="text-xs text-slate-400">
                        · {formatTimeAgo(dep.created_at)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {meta.aiStatus ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                            meta.aiStatus === 'VERIFIED'
                              ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-700 dark:text-emerald-300'
                              : meta.aiStatus === 'MISMATCH'
                              ? 'bg-rose-500/15 border-rose-400/50 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-500/15 border-amber-400/50 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          <ShieldCheck className="w-3 h-3" />
                          AI {meta.aiStatus}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider fk-pill-dark-3d text-slate-400">
                          Legacy Manual
                        </span>
                      )}
                      <span
                        className={`text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${
                          isAutoApproved
                            ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                            : isRefunded
                            ? 'bg-purple-500/20 border-purple-400/60 text-purple-200'
                            : dep.status === 'approved'
                            ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-400'
                            : dep.status === 'rejected'
                            ? 'bg-rose-500/15 border-rose-400/40 text-rose-400'
                            : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                        }`}
                      >
                        {isAutoApproved ? 'Auto-Approved' : isRefunded ? 'Refunded' : dep.status}
                      </span>
                      {activeCooldownByUser.has(dep.user_id) && (
                        <button
                          type="button"
                          disabled={clearingUserId === dep.user_id}
                          onClick={() =>
                            void handleClearUserCooldown(
                              dep.user_id,
                              dep.user_email || `@${dep.username}`
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-300/50 text-[#F8E2A3] text-[10px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-2.5 h-2.5" />
                          Reset Cooldown
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs fk-well-3d p-3 rounded-xl">
                    <div>
                      <span className="text-slate-400 block">Submitted Amount</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-[#F8E2A3] tabular-nums">
                        {subDisp.primary} {subDisp.secondary ? `(${subDisp.secondary})` : ''}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Payment Method</span>
                      <span className="font-semibold text-slate-800 dark:text-[#F5EFE0]">
                        {dep.payment_method}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Claimed Transaction ID</span>
                      <code className="font-mono font-semibold text-blue-700 dark:text-[#C084FC] break-all">
                        {dep.transaction_ref}
                      </code>
                    </div>
                  </div>

                  {/* AI 5-Check Telemetry Strip */}
                  {meta.aiStatus && (
                    <div className="rounded-xl p-3 bg-gradient-to-r from-[#1c1033]/90 via-[#150d26]/90 to-[#1f1629]/90 border border-amber-300/30 space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#F4CE74]">
                          <Sparkles className="w-3.5 h-3.5" />
                          AI Receipt Scan Summary
                        </span>
                        <div className="flex items-center gap-2 flex-wrap font-mono text-[10px]">
                          {meta.dateFlag && (
                            <span
                              className={`px-2 py-0.5 rounded-full border ${
                                meta.dateFlag === 'OK'
                                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                                  : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                              }`}
                            >
                              {meta.dateFlag === 'OK' ? '✓ Date PKT OK' : '✗ Date Mismatch'}
                            </span>
                          )}
                          {meta.senderFlag && (
                            <span
                              className={`px-2 py-0.5 rounded-full border ${
                                meta.senderFlag === 'OK'
                                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                                  : meta.senderFlag === 'BAD'
                                  ? 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                                  : 'bg-slate-500/20 border-slate-400/35 text-slate-300'
                              }`}
                            >
                              {meta.senderFlag === 'OK'
                                ? '✓ Sender Match'
                                : meta.senderFlag === 'BAD'
                                ? '✗ Sender Mismatch'
                                : '• Sender Hidden'}
                            </span>
                          )}
                          {meta.detectedProvider && (
                            <span className="text-purple-200">
                              Bank: <strong>{meta.detectedProvider}</strong>
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                        <div className="rounded-lg bg-black/30 border border-white/10 px-2.5 py-1.5">
                          <span className="text-[10px] text-slate-400 block">Receipt Date</span>
                          <span
                            className={`font-mono font-bold ${
                              meta.dateFlag === 'OK' ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {meta.scannedDateIso || audit?.scanned_date_iso || 'Missing'}
                          </span>
                        </div>
                        <div className="rounded-lg bg-black/30 border border-white/10 px-2.5 py-1.5">
                          <span className="text-[10px] text-slate-400 block">Scanned TID</span>
                          <code
                            className={`font-mono font-bold break-all ${
                              tidMatches ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {meta.scannedTid || 'Not found'}
                          </code>
                        </div>
                        <div className="rounded-lg bg-black/30 border border-white/10 px-2.5 py-1.5">
                          <span className="text-[10px] text-slate-400 block">Scanned Amount</span>
                          <span className="font-mono font-bold text-[#F8E2A3]">
                            {meta.scannedAmountPkr
                              ? `Rs ${Number(meta.scannedAmountPkr).toLocaleString()}`
                              : 'Not found'}
                          </span>
                        </div>
                        <div className="rounded-lg bg-black/30 border border-white/10 px-2.5 py-1.5">
                          <span className="text-[10px] text-slate-400 block">Sender Name</span>
                          <span className="font-semibold text-[#F5EFE0] truncate block">
                            {meta.senderName || '—'}
                          </span>
                        </div>
                        <div className="rounded-lg bg-black/30 border border-white/10 px-2.5 py-1.5">
                          <span className="text-[10px] text-slate-400 block">Sender Mobile</span>
                          <span className="font-mono text-[#E5DCF5]">
                            {meta.senderMobile || '—'}
                          </span>
                        </div>
                      </div>
                      {audit?.decision === 'FLAGGED_MANUAL' && audit.reason && (
                        <div className="flex items-start gap-2 rounded-lg bg-amber-950/55 border border-amber-400/40 p-2.5 text-[11px] text-amber-200 leading-relaxed">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                          <span>{audit.reason}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {!meta.aiStatus && dep.proof_note && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      User note: {dep.proof_note}
                    </p>
                  )}

                  {dep.admin_note && (
                    <p className="text-xs font-mono text-slate-400">
                      Admin Note: {dep.admin_note}
                    </p>
                  )}

                  {dep.proof_image && (
                    <img
                      src={dep.proof_image}
                      alt="Payment proof"
                      className="h-36 rounded-xl border border-amber-300/35 object-cover shadow-lg"
                    />
                  )}

                  {/* Pending Deposit Controls: Approve Override / Reject Override */}
                  {dep.status === 'pending' &&
                    (() => {
                      const defaultVal =
                        adminInputCurrency === 'PKR'
                          ? String(
                              usdToPkrNumber(dep.amount_submitted, liveSettings.usd_to_pkr_rate)
                            )
                          : String(dep.amount_submitted);
                      const rawInput = creditAmounts[dep.id] ?? defaultVal;
                      const parsedVal = Number(rawInput);
                      const equivHint =
                        Number.isFinite(parsedVal) && parsedVal >= 0
                          ? adminInputCurrency === 'PKR'
                            ? `≈ ${formatMoney(
                                pkrToUsd(parsedVal, liveSettings.usd_to_pkr_rate),
                                liveSettings.currency_symbol
                              )}`
                            : `≈ ${formatPkr(parsedVal, liveSettings.usd_to_pkr_rate)}`
                          : '';
                      return (
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2 pt-2 border-t border-slate-100 dark:border-amber-300/15">
                          <div className="w-full sm:w-48">
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Credit ({adminInputCurrency})
                              </label>
                              <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-[10px] font-bold">
                                {(['PKR', 'USD'] as const).map((curr) => (
                                  <button
                                    key={curr}
                                    type="button"
                                    onClick={() => setAdminInputCurrency(curr)}
                                    className={`px-1.5 py-0.5 rounded-md ${
                                      adminInputCurrency === curr
                                        ? 'fk-pill-violet-active'
                                        : 'text-slate-500 dark:text-slate-400'
                                    }`}
                                  >
                                    {curr}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <input
                              type="number"
                              step={adminInputCurrency === 'PKR' ? '1' : '0.01'}
                              value={rawInput}
                              onChange={(e) =>
                                setCreditAmounts((p) => ({ ...p, [dep.id]: e.target.value }))
                              }
                              className={inputCls}
                            />
                            {equivHint && (
                              <span className="text-[10px] font-mono text-purple-300 block mt-0.5">
                                {equivHint}
                              </span>
                            )}
                          </div>
                          <div className="flex-1">
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                              Admin Note / Override Reason
                            </label>
                            <input
                              type="text"
                              value={depNotes[dep.id] || ''}
                              onChange={(e) =>
                                setDepNotes((p) => ({ ...p, [dep.id]: e.target.value }))
                              }
                              placeholder="Verified manually / reason for rejection"
                              className={inputCls}
                            />
                          </div>
                          <button
                            type="button"
                            disabled={busyId === dep.id}
                            onClick={async () => {
                              setBusyId(dep.id);
                              try {
                                const amountNum = Number(rawInput);
                                const amountApprovedUsd =
                                  adminInputCurrency === 'PKR'
                                    ? pkrToUsd(amountNum, liveSettings.usd_to_pkr_rate)
                                    : amountNum;
                                const note = depNotes[dep.id] || 'Manual Admin approval override.';
                                await approveDepositAtomic({
                                  deposit: dep,
                                  amountApproved: amountApprovedUsd,
                                  adminNote: note,
                                });
                                await recordAdminAuditAction({
                                  depositId: dep.id,
                                  userId: dep.user_id,
                                  username: dep.username,
                                  userEmail: dep.user_email || '',
                                  tid: dep.transaction_ref,
                                  amountUsd: amountApprovedUsd,
                                  amountPkr: usdToPkrNumber(
                                    amountApprovedUsd,
                                    liveSettings.usd_to_pkr_rate
                                  ),
                                  paymentMethod: dep.payment_method,
                                  decision: 'ADMIN_APPROVED',
                                  reason: note,
                                });
                                setFeedback(`Credited wallet for @${dep.username}.`);
                                await loadAdminData();
                                await fetchPipeline();
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Approve &amp; Credit
                          </button>
                          <button
                            type="button"
                            disabled={busyId === dep.id}
                            onClick={async () => {
                              setBusyId(dep.id);
                              try {
                                const note = depNotes[dep.id] || 'Rejected by Admin manual review.';
                                await rejectDepositRequest(dep.id, note, dep.user_id);
                                await recordAdminAuditAction({
                                  depositId: dep.id,
                                  userId: dep.user_id,
                                  username: dep.username,
                                  userEmail: dep.user_email || '',
                                  tid: dep.transaction_ref,
                                  amountUsd: dep.amount_submitted,
                                  amountPkr: usdToPkrNumber(
                                    dep.amount_submitted,
                                    liveSettings.usd_to_pkr_rate
                                  ),
                                  paymentMethod: dep.payment_method,
                                  decision: 'ADMIN_REJECTED',
                                  reason: note,
                                });
                                setFeedback(`Rejected deposit for @${dep.username}. TID remains blocked.`);
                                await loadAdminData();
                                await fetchPipeline();
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" />
                            Reject
                          </button>
                        </div>
                      );
                    })()}

                  {/* Emergency Refund / Reversal Override for Approved / Auto-Approved Deposits */}
                  {dep.status === 'approved' && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-amber-300/15">
                      <input
                        type="text"
                        value={depNotes[dep.id] || ''}
                        onChange={(e) =>
                          setDepNotes((p) => ({ ...p, [dep.id]: e.target.value }))
                        }
                        placeholder="Refund / reversal reason (optional)"
                        className={`${inputCls} flex-1`}
                      />
                      {refundConfirmId === dep.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === dep.id}
                            onClick={async () => {
                              setBusyId(dep.id);
                              try {
                                const reason =
                                  depNotes[dep.id] || 'Emergency refund reversal by Admin.';
                                const deducted = await refundDepositAtomic({
                                  deposit: dep,
                                  adminNote: reason,
                                });
                                await recordAdminAuditAction({
                                  depositId: dep.id,
                                  userId: dep.user_id,
                                  username: dep.username,
                                  userEmail: dep.user_email || '',
                                  tid: dep.transaction_ref,
                                  amountUsd: deducted,
                                  amountPkr: usdToPkrNumber(deducted, liveSettings.usd_to_pkr_rate),
                                  paymentMethod: dep.payment_method,
                                  decision: 'ADMIN_REFUNDED',
                                  reason: `Refunded $${deducted.toFixed(2)}: ${reason}`,
                                });
                                setRefundConfirmId(null);
                                setFeedback(
                                  `Refunded $${deducted.toFixed(2)} from @${dep.username}. TID stays blocked.`
                                );
                                await loadAdminData();
                                await fetchPipeline();
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="h-10 px-4 rounded-xl bg-purple-700 hover:bg-purple-600 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Confirm Refund
                          </button>
                          <button
                            type="button"
                            onClick={() => setRefundConfirmId(null)}
                            className="h-10 px-3 rounded-xl fk-pill-dark-3d text-xs text-slate-300 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setRefundConfirmId(dep.id)}
                          className="h-10 px-4 rounded-xl bg-purple-900/60 hover:bg-purple-800/70 border border-purple-400/50 text-purple-200 text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Refund / Reverse Override
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* FULL AUDIT LOGS */}
      {subTab === 'logs' && (
        <div className="fk-card-3d rounded-3xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              ['ALL', 'All'],
              ['AUTO_APPROVED', 'Auto-Approved'],
              ['AUTO_ELIGIBLE_QUEUED', 'Queued Auto'],
              ['FLAGGED_MANUAL', 'Flagged'],
              ['BLOCKED_DUPLICATE', 'Duplicates'],
              ['BLOCKED_INVALID', 'Invalid'],
              ['OVERRIDES', 'Overrides'],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setLogFilter(val)}
                className={`h-8 px-3 rounded-full text-[11px] font-bold cursor-pointer ${
                  logFilter === val ? 'fk-pill-violet-active' : 'fk-pill-dark-3d text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filteredLogs.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No audit log entries match this filter yet.
            </div>
          ) : (
            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
              {filteredLogs.map((log) => (
                <div
                  key={log.id}
                  className="fk-well-3d rounded-2xl p-3 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                          DECISION_BADGE[log.decision] || 'border-slate-500 text-slate-300'
                        }`}
                      >
                        {log.decision.replace(/_/g, ' ')}
                      </span>
                      <span className="font-bold text-[#F5EFE0]">
                        {log.username || log.user_email}
                      </span>
                      {log.tid && (
                        <code className="font-mono text-[#C084FC]">TID: {log.tid}</code>
                      )}
                    </div>
                    <span className="font-mono text-[10px] text-slate-400">
                      {new Date(log.created_at).toLocaleString()} · by {log.actor_email}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                    <span className="px-2 py-0.5 rounded bg-black/30 text-[#F8E2A3]">
                      Rs {Math.round(log.amount_pkr || 0).toLocaleString()}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded ${
                        log.date_match ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      Date: {log.scanned_date_iso || 'N/A'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded ${
                        log.tid_match ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      TID {log.tid_match ? 'OK' : 'X'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded ${
                        log.tid_unique ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      Unique {log.tid_unique ? 'OK' : 'DUP'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded ${
                        log.sender_match_status === 'MATCHED'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : log.sender_match_status === 'MISMATCH'
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-slate-600/25 text-slate-300'
                      }`}
                    >
                      Snd: {log.sender_match_status}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded ${
                        log.amount_match ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      Amt {log.amount_match ? 'OK' : 'X'}
                    </span>
                  </div>

                  {log.reason && (
                    <p className="text-[11px] text-[#CFC6E6]/85 leading-relaxed flex items-start gap-1.5">
                      {log.decision === 'FLAGGED_MANUAL' || log.decision.startsWith('BLOCKED') ? (
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                      ) : null}
                      <span>{log.reason}</span>
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
