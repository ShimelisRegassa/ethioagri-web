'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  MessageSquareHeart,
  ShieldAlert,
  Star,
  Upload,
} from 'lucide-react';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest, apiUpload, notifyNotificationsChanged } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { AuthorizedAsset } from '@/components/AuthorizedAsset';
import { InlineFeedback, type InlineFeedbackState } from '@/components/InlineFeedback';
import { StatusBadge } from '@/components/StatusBadge';

interface ComplaintRow {
  id: string;
  reference_code?: string | null;
  target_type: string;
  target_id: string;
  reason: string;
  details: string;
  evidence_url?: string | null;
  status: string;
  resolution_note?: string | null;
  appeal_status: string;
  appeal_note?: string | null;
  appeal_resolution_note?: string | null;
  created_at: string;
}

interface FeedbackRow {
  id: string;
  category: string;
  rating: number;
  subject: string;
  message: string;
  status: string;
  staff_response?: string | null;
  created_at: string;
}

interface MyOrderSummary {
  id: string;
  product_name: string;
  buyer_name: string;
  farmer_name: string;
  created_at: string;
}

export default function ComplaintsAndFeedbackPage() {
  const { t, tr, trError } = useI18n();
  const { user } = useAuth();

  const [section, setSection] = useState<'complaints' | 'feedback'>('complaints');
  const [complaints, setComplaints] = useState<ComplaintRow[]>([]);
  const [myOrders, setMyOrders] = useState<MyOrderSummary[]>([]);
  const [compForm, setCompForm] = useState({
    targetType: 'ORDER',
    targetId: '',
    reason: '',
    details: '',
    evidenceUrl: '',
  });
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [appealDraft, setAppealDraft] = useState<Record<string, string>>({});
  const [compMsg, setCompMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [feedbackRows, setFeedbackRows] = useState<FeedbackRow[]>([]);
  const [fbForm, setFbForm] = useState({ category: 'PLATFORM', rating: '5', subject: '', message: '' });
  const [fbMsg, setFbMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    const [compRes, fbRes, ordRes] = await Promise.all([
      apiRequest<ComplaintRow[]>('/complaints/me').catch(() => []),
      apiRequest<FeedbackRow[]>('/feedback/me').catch(() => []),
      apiRequest<MyOrderSummary[]>('/orders').catch(() => []),
    ]);
    setComplaints(compRes);
    setFeedbackRows(fbRes);
    setMyOrders(ordRes);
  }, [user]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const tabParam = sp.get('tab');
      const orderIdParam = sp.get('orderId');
      if (tabParam === 'feedback') setSection('feedback');
      else if (tabParam === 'complaints') setSection('complaints');
      if (orderIdParam) {
        setCompForm((prev) => ({ ...prev, targetType: 'ORDER', targetId: orderIdParam }));
      }
    }
    load();
  }, [load]);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-medium text-slate-700">{t.errors.UNAUTHORIZED}</p>
        <Link href="/login" className="mt-4 inline-block rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white">
          {t.nav.login}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Spacious Segmented Switcher */}
      <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{t.nav.complaints}</h1>
            <p className="mt-1 text-sm text-slate-600">{t.portals.complaintsHubSubtitle}</p>
          </div>
          <Link
            href="/notifications"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-emerald-50"
          >
            {t.portals.backToAlerts}
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => setSection('complaints')}
            data-testid="tab-formal-complaints"
            className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${
              section === 'complaints'
                ? 'border-amber-500 bg-amber-50/70 shadow-sm'
                : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
            }`}
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <p className="font-bold text-slate-900">{t.portals.complaintsTabTitle}</p>
              <p className="text-xs text-slate-600">{complaints.length} {t.notifications.myComplaintsTitle}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSection('feedback')}
            data-testid="tab-platform-feedback"
            className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${
              section === 'feedback'
                ? 'border-brand-600 bg-emerald-50/70 shadow-sm'
                : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
            }`}
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-brand-800">
              <MessageSquareHeart className="h-5 w-5" />
            </div>
            <div>
              <p className="font-bold text-slate-900">{t.portals.feedbackTabTitle}</p>
              <p className="text-xs text-slate-600">
                {feedbackRows.length}{' '}
                {feedbackRows.length === 1 ? t.portals.feedbackSubmissionSingular : t.portals.feedbackSubmissionPlural}
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* SECTION 1: FORMAL COMPLAINTS & EVIDENCE UPLOAD */}
      {section === 'complaints' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-2xl border border-amber-100 bg-white p-6 shadow-sm space-y-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <ShieldAlert className="h-5 w-5 text-amber-600" />
              <h2 className="text-lg font-bold text-slate-900">{t.notifications.complaintsTitle}</h2>
            </div>

            {compMsg && (
              <div className={`rounded-xl border p-3.5 text-xs font-semibold ${compMsg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
                {compMsg.text}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setCompMsg(null);
                try {
                  const created = await apiRequest<{ reference_code?: string }>('/complaints', {
                    method: 'POST',
                    body: JSON.stringify({
                      targetType: compForm.targetType,
                      targetId: compForm.targetId,
                      reason: compForm.reason,
                      details: compForm.details,
                      evidenceUrl: compForm.evidenceUrl || undefined,
                    }),
                  });
                  setCompForm({ targetType: 'ORDER', targetId: '', reason: '', details: '', evidenceUrl: '' });
                  setCompMsg({ type: 'ok', text: `${t.notifications.complaintSubmitted} ${created.reference_code || ''}` });
                  await load();
                } catch (err) {
                  setCompMsg({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                }
              }}
              className="space-y-4"
            >
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600">What is your complaint about?</label>
                  <select
                    value={compForm.targetType}
                    onChange={(e) => setCompForm({ ...compForm, targetType: e.target.value, targetId: '' })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="ORDER">Order / Delivery</option>
                    <option value="LISTING">Marketplace Listing</option>
                    <option value="TRANSPORT">Transport Service</option>
                    <option value="PRICE">Pricing / Payment</option>
                    <option value="USER">User / Account</option>
                    <option value="SUPPORT">Platform Service</option>
                    <option value="TECHNICAL">General / Website Issue</option>
                  </select>
                </div>
                {compForm.targetType === 'ORDER' && (
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">Select Order (optional)</label>
                    <select
                      value={compForm.targetId}
                      onChange={(e) => setCompForm({ ...compForm, targetId: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                    >
                      <option value="">General order issue (no specific order)</option>
                      {compForm.targetId && !myOrders.some((o) => o.id === compForm.targetId) && (
                        <option value={compForm.targetId}>Order #{compForm.targetId.slice(0, 8)}</option>
                      )}
                      {myOrders.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.product_name} · {o.buyer_name} / {o.farmer_name} ({o.created_at.slice(0, 10)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">{t.notifications.complaintReasonLabel}</label>
                <input
                  type="text"
                  required
                  placeholder={t.notifications.complaintReasonLabel}
                  value={compForm.reason}
                  onChange={(e) => setCompForm({ ...compForm, reason: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">{t.notifications.complaintDetailsLabel}</label>
                <textarea
                  rows={4}
                  placeholder={t.notifications.complaintDetailsLabel}
                  value={compForm.details}
                  onChange={(e) => setCompForm({ ...compForm, details: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>

              {/* Document or Image Evidence Upload */}
              <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/40 p-4 space-y-2">
                <p className="text-xs font-bold text-slate-800">{t.portals.complaintEvidenceLabel}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-50">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingEvidence ? t.common.uploading : t.common.uploadFileBtn}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploadingEvidence(true);
                        setCompMsg(null);
                        try {
                          const up = await apiUpload(file, 'COMPLAINT_EVIDENCE');
                          setCompForm((p) => ({ ...p, evidenceUrl: up.url }));
                          setCompMsg({ type: 'ok', text: `${t.common.fileUploaded}: ${up.stored_name}` });
                        } catch (err) {
                          setCompMsg({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                        } finally {
                          setUploadingEvidence(false);
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                  {compForm.evidenceUrl && (
                    <AuthorizedAsset url={compForm.evidenceUrl} compact />
                  )}
                </div>
              </div>

              <div>
                <button
                  type="submit"
                  disabled={uploadingEvidence || !compForm.reason.trim()}
                  className="w-full rounded-xl bg-amber-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {t.notifications.submitComplaintBtn}
                </button>
                <InlineFeedback feedback={compMsg} />
              </div>
            </form>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-slate-900">{t.notifications.myComplaintsTitle}</h2>
            {complaints.length === 0 ? (
              <p className="rounded-xl border border-slate-100 bg-slate-50 p-6 text-sm text-slate-500">{t.common.noData}</p>
            ) : (
              <div className="space-y-4">
                {complaints.map((c) => (
                  <div key={c.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1 flex flex-wrap items-center gap-2">
                        {c.reference_code && <span className="shrink-0 rounded bg-white px-2 py-0.5 font-mono text-xs font-bold text-brand-900 border border-emerald-200">{c.reference_code}</span>}
                        <strong className="min-w-0 break-words text-sm text-slate-900">{c.reason}</strong>
                        <span className="shrink-0"><StatusBadge status={c.status} /></span>
                        {c.appeal_status !== 'NONE' && <span className="shrink-0"><StatusBadge status={c.appeal_status} /></span>}
                      </div>
                      <span className="shrink-0 text-xs text-slate-500">{c.target_type} · {c.target_id.slice(0, 12)}</span>
                    </div>
                    {c.details && <p className="break-words text-sm text-slate-700 leading-relaxed">{c.details}</p>}
                    {c.evidence_url && (
                      <div className="pt-1">
                        <AuthorizedAsset url={c.evidence_url} compact />
                      </div>
                    )}
                    {c.resolution_note && (
                      <div className="rounded-xl border border-emerald-100 bg-white p-3 text-xs text-slate-700">
                        {c.resolution_note}
                      </div>
                    )}
                    {c.appeal_resolution_note && (
                      <p className="text-xs font-semibold text-emerald-800">{c.appeal_resolution_note}</p>
                    )}
                    {['RESOLVED', 'DISMISSED'].includes(c.status) && c.appeal_status === 'NONE' && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <input
                          type="text"
                          placeholder={t.notifications.appealPlaceholder}
                          value={appealDraft[c.id] || ''}
                          onChange={(e) => setAppealDraft({ ...appealDraft, [c.id]: e.target.value })}
                          className="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                        <button
                          type="button"
                          disabled={!(appealDraft[c.id] || '').trim()}
                          onClick={async () => {
                            const note = (appealDraft[c.id] || '').trim();
                            if (!note) return;
                            setCompMsg(null);
                            try {
                              await apiRequest(`/complaints/${c.id}/appeal`, {
                                method: 'POST',
                                body: JSON.stringify({ appealNote: note }),
                              });
                              setCompMsg({ type: 'ok', text: t.notifications.appealSubmitted });
                              await load();
                            } catch (err) {
                              setCompMsg({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                            }
                          }}
                          className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {t.notifications.submitAppealBtn}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: SPACIOUS PLATFORM & SERVICE FEEDBACK */}
      {section === 'feedback' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm space-y-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <MessageSquareHeart className="h-5 w-5 text-brand-700" />
              <h2 className="text-lg font-bold text-slate-900">{t.portals.submitFeedbackTitle}</h2>
            </div>

            {fbMsg && (
              <div className={`rounded-xl border p-3.5 text-xs font-medium ${fbMsg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
                {fbMsg.text}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setFbMsg(null);
                if (fbForm.message.trim().length < 10) {
                  setFbMsg({ type: 'err', text: t.portals.feedbackMinLengthError });
                  return;
                }
                try {
                  await apiRequest('/feedback', {
                    method: 'POST',
                    body: JSON.stringify({
                      category: fbForm.category,
                      rating: Number(fbForm.rating),
                      subject: fbForm.subject,
                      message: fbForm.message,
                    }),
                  });
                  setFbForm({ category: 'PLATFORM', rating: '5', subject: '', message: '' });
                  setFbMsg({ type: 'ok', text: t.common.submit });
                  await load();
                } catch (err) {
                  setFbMsg({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                }
              }}
              className="space-y-4"
            >
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">{t.marketplace.category}</label>
                <select
                  value={fbForm.category}
                  onChange={(e) => setFbForm((p) => ({ ...p, category: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                >
                  {[
                    { value: 'PLATFORM', label: t.portals.fbCategoryPlatform },
                    { value: 'SERVICE', label: t.portals.fbCategoryService },
                    { value: 'UX', label: t.portals.fbCategoryUx },
                    { value: 'MARKETPLACE', label: t.portals.fbCategoryMarketplace },
                    { value: 'LOGISTICS', label: t.portals.fbCategoryLogistics },
                    { value: 'OTHER', label: t.portals.fbCategoryOther },
                  ].map((cat) => (
                    <option key={cat.value} value={cat.value}>{cat.label}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">{t.portals.feedbackRatingLabel}</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((r) => {
                    const active = Number(fbForm.rating) >= r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setFbForm((p) => ({ ...p, rating: String(r) }))}
                        className={`flex-1 flex items-center justify-center gap-1 rounded-xl border py-2.5 text-sm font-bold transition ${
                          active ? 'border-amber-400 bg-amber-50 text-amber-700' : 'border-slate-200 bg-white text-slate-400'
                        }`}
                      >
                        <Star className={`h-4 w-4 ${active ? 'fill-amber-400 text-amber-500' : ''}`} />
                        <span>{r}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">{t.portals.feedbackSubjectLabel}</label>
                <input
                  type="text"
                  required
                  placeholder={t.portals.feedbackSubjectPlaceholder}
                  value={fbForm.subject}
                  onChange={(e) => setFbForm((p) => ({ ...p, subject: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">{t.portals.feedbackTabTitle}</label>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  placeholder={t.portals.feedbackMessagePlaceholder}
                  value={fbForm.message}
                  onChange={(e) => setFbForm((p) => ({ ...p, message: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                />
                <p className="text-[11px] text-slate-400">{fbForm.message.trim().length}/10 min</p>
              </div>

              <button
                type="submit"
                disabled={!fbForm.subject.trim() || !fbForm.message.trim()}
                className="w-full rounded-xl bg-brand-700 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {t.portals.submitFeedbackBtn}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-slate-900">{t.portals.yourSubmittedFeedbackTitle}</h2>
            {feedbackRows.length === 0 ? (
              <p className="rounded-xl border border-slate-100 bg-slate-50 p-6 text-sm text-slate-500">{t.common.noData}</p>
            ) : (
              <div className="space-y-3">
                {feedbackRows.map((fb) => (
                  <div key={fb.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 overflow-hidden">
                    <div className="flex items-start justify-between gap-3">
                      <span className="min-w-0 flex-1 inline-flex items-start gap-1.5 font-bold text-sm text-slate-900 break-words">
                        <Star className="h-4 w-4 shrink-0 mt-0.5 fill-amber-400 text-amber-500" />
                        <span className="min-w-0 break-words">{fb.rating}/5 · {fb.subject}</span>
                      </span>
                      <span className="shrink-0">
                        <StatusBadge status={fb.status} />
                      </span>
                    </div>
                    <p className="break-words text-sm text-slate-700 leading-relaxed">{fb.message}</p>
                    {fb.staff_response && (
                      <div className="rounded-xl border border-emerald-100 bg-white p-3 text-xs text-emerald-900">
                        {fb.staff_response}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
