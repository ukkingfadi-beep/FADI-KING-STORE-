import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { getFirebaseQuotaConsoleUrl } from '../lib/firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', isQuotaError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'Unexpected application error.';
    const isQuotaError =
      raw.includes('Quota exceeded') ||
      raw.includes('Free daily') ||
      raw.includes('resource-exhausted');

    let friendly = raw;
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        friendly = `${parsed.error} (${parsed.operationType || 'op'} ${parsed.path || ''})`;
      }
    } catch {
      // plain error message
    }

    return { hasError: true, message: friendly, isQuotaError };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 dark:bg-[#060B16] text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-[#0D1424] rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display font-bold text-lg">
              {this.state.isQuotaError ? 'Firestore Daily Quota Reached' : 'Something went wrong'}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed break-words">
              {this.state.isQuotaError
                ? 'Your Firebase free-tier daily quota was exceeded. It resets at midnight Pacific time, or you can upgrade in the Firebase Console.'
                : this.state.message}
            </p>
            {this.state.isQuotaError && (
              <a
                href={getFirebaseQuotaConsoleUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-xs font-semibold text-blue-600 dark:text-blue-400 underline"
              >
                Open Firebase Usage & Upgrade Console
              </a>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
