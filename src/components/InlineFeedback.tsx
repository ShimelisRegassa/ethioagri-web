'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export interface InlineFeedbackState {
  type: 'ok' | 'err';
  text: string;
}

/**
 * Displays action-specific success or error feedback directly next to the
 * control that triggered the mutation. Success messages auto-dismiss cleanly
 * after a few seconds; error messages remain visible until dismissed.
 */
export function InlineFeedback({
  feedback,
  className = '',
  autoHideMs = 5000,
}: {
  feedback: InlineFeedbackState | null | undefined;
  className?: string;
  autoHideMs?: number;
}) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setDismissed(false);
    if (!feedback || feedback.type !== 'ok' || autoHideMs <= 0) return;
    const timer = window.setTimeout(() => setDismissed(true), autoHideMs);
    return () => window.clearTimeout(timer);
  }, [feedback, autoHideMs]);

  if (!feedback || dismissed) return null;
  const isOk = feedback.type === 'ok';
  return (
    <div
      role={isOk ? 'status' : 'alert'}
      className={`mt-2 flex w-full items-start justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
        isOk
          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
          : 'border-rose-200 bg-rose-50 text-rose-800'
      } ${className}`}
    >
      <div className="flex min-w-0 items-start gap-1.5">
        {isOk ? (
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
        ) : (
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-700" />
        )}
        <span className="min-w-0 break-words">{feedback.text}</span>
      </div>
      <button
        type="button"
        aria-label="Dismiss message"
        onClick={() => setDismissed(true)}
        className={`min-h-0 shrink-0 rounded p-0.5 opacity-70 transition hover:opacity-100 ${
          isOk ? 'text-emerald-800 hover:bg-emerald-100' : 'text-rose-800 hover:bg-rose-100'
        }`}
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
