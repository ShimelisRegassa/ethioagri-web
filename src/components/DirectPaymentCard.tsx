'use client';

import { useState } from 'react';
import { Banknote, CheckCircle2, Copy, Eye, EyeOff, Loader2, Paperclip } from 'lucide-react';
import { ApiClientError, apiUpload } from '@/lib/api';
import { useI18n } from '@/i18n';
import { AuthorizedAsset } from './AuthorizedAsset';
import { InlineFeedback, type InlineFeedbackState } from './InlineFeedback';

export interface DirectPaymentAccount {
  bankName?: string | null;
  accountHolder?: string | null;
  accountNumber?: string | null;
}

export interface DirectPaymentCardProps {
  title: string;
  amountEtb: number | string;
  recipientName: string;
  account?: DirectPaymentAccount | null;
  status: string;
  receiptUrl?: string | null;
  paymentRef?: string | null;
  submittedAt?: string | null;
  rejectionNote?: string | null;
  canPay: boolean;
  canVerify?: boolean;
  busy?: boolean;
  onSubmitReceipt: (payload: { receiptUrl: string; reference?: string }) => Promise<void>;
  onVerify?: (decision: 'VERIFIED' | 'REJECTED', note?: string) => Promise<void>;
  awaitingAccountText?: string;
}

function maskNumber(num?: string | null): string {
  if (!num) return '••••••••';
  const c = num.trim();
  if (c.length <= 6) return c;
  return `${c.slice(0, 4)}•••••${c.slice(-4)}`;
}

function mapSimpleStatus(raw: string): { label: string; cls: string } {
  const s = (raw || 'UNPAID').toUpperCase();
  if (['PAID', 'VERIFIED', 'CONFIRMED'].includes(s)) {
    return { label: 'Confirmed', cls: 'border-emerald-200 bg-emerald-50 text-emerald-800' };
  }
  if (['SUBMITTED', 'PENDING'].includes(s)) {
    return { label: 'Receipt Submitted', cls: 'border-sky-200 bg-sky-50 text-sky-800' };
  }
  if (['REJECTED', 'FAILED'].includes(s)) {
    return { label: 'Rejected', cls: 'border-rose-200 bg-rose-50 text-rose-800' };
  }
  return { label: 'Awaiting Payment', cls: 'border-amber-200 bg-amber-50 text-amber-900' };
}

export function DirectPaymentCard({
  title,
  amountEtb,
  recipientName,
  account,
  status,
  receiptUrl,
  paymentRef,
  submittedAt,
  rejectionNote,
  canPay,
  canVerify,
  busy,
  onSubmitReceipt,
  onVerify,
  awaitingAccountText,
}: DirectPaymentCardProps) {
  const { t, trError } = useI18n();
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [refDraft, setRefDraft] = useState('');
  const [pendingReceiptUrl, setPendingReceiptUrl] = useState('');
  const [rejectNote, setRejectNote] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<InlineFeedbackState | null>(null);

  const badge = mapSimpleStatus(status);
  const isPaid = ['PAID', 'VERIFIED', 'CONFIRMED'].includes((status || '').toUpperCase());
  const isSubmitted = ['SUBMITTED', 'PENDING'].includes((status || '').toUpperCase());

  const handleCopy = async () => {
    if (!account?.accountNumber) return;
    try {
      await navigator.clipboard.writeText(account.accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    setFeedback(null);
    try {
      const up = await apiUpload(file, 'PAYMENT_RECEIPT');
      setPendingReceiptUrl(up.url);
      setFeedback({ type: 'ok', text: 'Receipt ready. Review and click Submit Payment.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError,
      });
    } finally {
      setUploading(false);
    }
  };

  const handleExplicitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingReceiptUrl && !refDraft.trim()) {
      setFeedback({ type: 'err', text: 'Please upload a receipt or enter a transaction reference.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await onSubmitReceipt({ receiptUrl: pendingReceiptUrl, reference: refDraft.trim() || undefined });
      setRefDraft('');
      setPendingReceiptUrl('');
      setFeedback({ type: 'ok', text: 'Payment submitted for verification.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-xl border border-emerald-200 bg-white p-3.5 space-y-2.5 text-xs shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
          <Banknote className="h-4 w-4 text-brand-700" />
          <span>{title}</span>
        </h3>
        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.cls}`}>
          {badge.label}
        </span>
      </div>

      {/* Amount & Recipient */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg border border-emerald-100 bg-emerald-50/50 p-3">
        <div className="min-w-0">
          <p className="text-[11px] text-slate-500">{t.portals.totalAgreedAmount}</p>
          <p className="text-base font-extrabold text-brand-900">
            {Number(amountEtb || 0).toLocaleString()} {t.common.etb}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-[11px] text-slate-500">{t.portals.paymentRecipient}</p>
          <p className="font-bold text-slate-900 break-words">{recipientName}</p>
        </div>
      </div>

      {/* Recipient Bank / Telebirr Account */}
      {account?.bankName ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1.5">
          <p className="font-bold text-slate-900">
            {account.bankName} {account.accountHolder ? `· ${account.accountHolder}` : ''}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-sm font-extrabold text-brand-900 break-all">
              {revealed ? account.accountNumber : maskNumber(account.accountNumber)}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRevealed((r) => !r)}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
              >
                {revealed ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                <span>{revealed ? t.portals.hideAccountBtn : t.portals.revealAccountBtn}</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-brand-800"
              >
                <Copy className="h-3 w-3" />
                <span>{copied ? t.portals.copiedLabel : t.portals.copyAccountBtn}</span>
              </button>
            </div>
          </div>
          {canPay && !isPaid && !isSubmitted && (
            <p className="text-[11px] text-slate-600 pt-0.5">
              Transfer the exact amount via your Ethiopian bank or Telebirr, then upload your payment receipt below.
            </p>
          )}
        </div>
      ) : (
        awaitingAccountText && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900">
            {awaitingAccountText}
          </p>
        )
      )}

      {/* Submission Details (Receipt Preview, Date, Rejection Reason) */}
      {(receiptUrl || paymentRef) && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
          {paymentRef && (
            <p className="text-slate-700">
              Ref: <span className="font-mono font-bold">{paymentRef}</span>
              {submittedAt ? ` · ${submittedAt.slice(0, 16).replace('T', ' ')}` : ''}
            </p>
          )}
          {receiptUrl && <AuthorizedAsset url={receiptUrl} label={t.portals.uploadReceiptBtn} compact />}
          {rejectionNote && badge.label === 'Rejected' && (
            <p className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-800">
              {rejectionNote}
            </p>
          )}
        </div>
      )}

      {/* Payer: Upload Receipt + TX Reference + Explicit Submit Button */}
      {canPay && !isPaid && !isSubmitted && (
        <form onSubmit={handleExplicitSubmit} className="space-y-2.5 border-t border-slate-100 pt-2.5">
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={refDraft}
              onChange={(e) => setRefDraft(e.target.value)}
              placeholder="TX Reference ID (e.g. FT2612...)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <label
              title={t.portals.uploadReceiptBtn}
              aria-label={t.portals.uploadReceiptBtn}
              className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-brand-800 hover:bg-emerald-100"
            >
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Paperclip className="h-3.5 w-3.5" />}
              <span>{uploading ? t.common.uploading : pendingReceiptUrl ? t.common.fileUploaded : t.portals.uploadReceiptBtn}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="sr-only"
                disabled={uploading || submitting || busy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) handleFileUpload(f);
                }}
              />
            </label>
          </div>
          {pendingReceiptUrl && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/50 p-2">
              <AuthorizedAsset url={pendingReceiptUrl} label="Preview Receipt" compact />
              <button
                type="button"
                onClick={() => setPendingReceiptUrl('')}
                className="text-[11px] font-semibold text-rose-700 hover:underline"
              >
                Remove
              </button>
            </div>
          )}
          <button
            type="submit"
            disabled={uploading || submitting || busy || (!pendingReceiptUrl && !refDraft.trim())}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-800 disabled:opacity-50"
          >
            {(submitting || busy) && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Submit Payment</span>
          </button>
        </form>
      )}

      {/* Recipient / Finance: Confirm or Reject with Reason */}
      {canVerify && isSubmitted && onVerify && (
        <div className="space-y-2 border-t border-slate-100 pt-2">
          <input
            type="text"
            value={rejectNote}
            onChange={(e) => setRejectNote(e.target.value)}
            placeholder="Verification or rejection note (optional)"
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => onVerify('VERIFIED', rejectNote.trim() || 'Confirmed')}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{t.portals.confirmPaymentReceivedBtn}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onVerify('REJECTED', rejectNote.trim() || 'Receipt rejected')}
              className="rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white disabled:opacity-50"
            >
              {t.portals.rejectPaymentBtn}
            </button>
          </div>
        </div>
      )}

      <InlineFeedback feedback={feedback} />
    </div>
  );
}
