'use client';

import { AlertCircle, CheckCircle2 } from 'lucide-react';

export interface InlineFeedbackState {
  type: 'ok' | 'err';
  text: string;
}

/**
 * Displays action-specific success or error feedback directly next to the
 * control that triggered the mutation.
 */
export function InlineFeedback({
  feedback,
  className = '',
}: {
  feedback: InlineFeedbackState | null | undefined;
  className?: string;
}) {
  if (!feedback) return null;
  const isOk = feedback.type === 'ok';
  return (
    <div
      role={isOk ? 'status' : 'alert'}
      className={`mt-2 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
        isOk
          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
          : 'border-rose-200 bg-rose-50 text-rose-800'
      } ${className}`}
    >
      {isOk ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" /> : <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-700" />}
      <span>{feedback.text}</span>
    </div>
  );
}
