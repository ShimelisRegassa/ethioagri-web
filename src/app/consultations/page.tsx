'use client';

import { useCallback, useEffect, useState } from 'react';
import { Award, Calendar, CheckCircle2, Loader2, MessageSquareText, Send, Stethoscope, Upload } from 'lucide-react';
import { AuthorizedAsset } from '@/components/AuthorizedAsset';
import { InlineFeedback, type InlineFeedbackState } from '@/components/InlineFeedback';
import { StatusBadge } from '@/components/StatusBadge';
import { WorkspaceGuard } from '@/components/WorkspaceGuard';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest, apiUpload } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { getActiveRole } from '@/lib/workspaces';

interface ExpertRow {
  id: string;
  user_id?: string;
  full_name: string;
  specialization: string;
  qualifications: string;
  experience_years: number;
  is_verified: boolean;
}

interface ConsultationRow {
  id: string;
  subject: string;
  description: string;
  crop_or_livestock?: string;
  attachment_url?: string | null;
  expert_response: string | null;
  follow_up_date?: string | null;
  status: string;
  farmer_name?: string;
  farmer_region?: string;
  expert_name?: string;
  specialization?: string;
  fee_etb?: string;
  payment_status?: string;
  payment_ref?: string | null;
  receipt_url?: string | null;
  expert_bank_name?: string | null;
  expert_account_holder?: string | null;
  expert_account_number?: string | null;
  created_at: string;
  updated_at?: string;
}

interface ConsultationMessage {
  id: string;
  sender_name: string;
  sender_role: string;
  message_type: 'MESSAGE' | 'RECOMMENDATION' | 'FOLLOW_UP' | 'EVIDENCE';
  body: string;
  attachment_url: string | null;
  created_at: string;
}

interface PublicQuestionRow {
  id: string;
  author_user_id: string;
  author_name: string;
  category: string;
  title: string;
  body: string;
  region: string;
  attachment_url: string | null;
  status: string;
  accepted_answer_id: string | null;
  answers_count: number;
  created_at: string;
}

const QA_CATEGORY_OPTIONS: { value: string; label: string }[] = [
  { value: 'CROPS', label: 'Crops' },
  { value: 'LIVESTOCK', label: 'Livestock' },
  { value: 'PESTS_DISEASES', label: 'Pests & Diseases' },
  { value: 'SOIL', label: 'Soil' },
  { value: 'IRRIGATION', label: 'Irrigation' },
  { value: 'FERTILIZERS', label: 'Fertilizers' },
  { value: 'TECHNIQUES', label: 'Farming Techniques' },
];

function formatQaCategory(code: string): string {
  return QA_CATEGORY_OPTIONS.find((c) => c.value === code)?.label || code;
}

interface PublicAnswerRow {
  id: string;
  author_name: string;
  is_consultant: boolean;
  is_accepted: boolean;
  body: string;
  attachment_url: string | null;
  created_at: string;
}

export default function ConsultationsPage() {
  const { t, tr, trError } = useI18n();
  const { user } = useAuth();
  const activeRole = getActiveRole(user);
  const isConsultant = activeRole === 'CONSULTANT';

  const [tab, setTab] = useState<'private' | 'public'>('private');
  const [experts, setExperts] = useState<ExpertRow[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConsultationMessage[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [qaQuestions, setQaQuestions] = useState<PublicQuestionRow[]>([]);
  const [qaCategoryFilter, setQaCategoryFilter] = useState('');
  const [qaSearch, setQaSearch] = useState('');
  const [selectedQa, setSelectedQa] = useState<{ question: PublicQuestionRow; answers: PublicAnswerRow[] } | null>(null);
  const [qaForm, setQaForm] = useState({
    category: 'CROPS',
    title: '',
    body: '',
    region: '',
    attachmentUrl: '',
  });
  const [qaAnswerBody, setQaAnswerBody] = useState('');
  const [qaAnswerUrl, setQaAnswerUrl] = useState('');

  const [profileForm, setProfileForm] = useState({
    specialization: 'Crop Production & Agronomy',
    qualifications: 'BSc/MSc Agricultural Science',
    experienceYears: '5',
    isAvailable: true,
    availabilitySchedule: 'Mon-Sat 08:00-17:00',
    consultationFeeEtb: '0',
  });
  const [consultPayDraft, setConsultPayDraft] = useState<Record<string, { ref: string; receiptUrl: string }>>({});

  const [reqForm, setReqForm] = useState({
    expertId: '',
    cropOrLivestock: 'Teff',
    subject: '',
    description: '',
    attachmentUrl: '',
  });
  const [uploadingReq, setUploadingReq] = useState(false);

  const [replyForm, setReplyForm] = useState({
    messageType: 'MESSAGE' as 'MESSAGE' | 'RECOMMENDATION' | 'FOLLOW_UP' | 'EVIDENCE',
    body: '',
    attachmentUrl: '',
    followUpDate: '',
    nextStatus: '' as '' | 'IN_PROGRESS' | 'RESPONDED' | 'FOLLOW_UP' | 'CLOSED',
  });
  const [uploadingMsg, setUploadingMsg] = useState(false);

  const loadMessages = useCallback(async (consultationId: string) => {
    const msgs = await apiRequest<ConsultationMessage[]>(`/consultations/${consultationId}/messages`).catch(() => []);
    setMessages(msgs);
  }, []);

  const loadQaList = useCallback(async () => {
    const q = new URLSearchParams();
    if (qaCategoryFilter) q.set('category', qaCategoryFilter);
    if (qaSearch.trim()) q.set('q', qaSearch.trim());
    const qs = q.toString();
    const list = await apiRequest<PublicQuestionRow[]>(`/qa/questions${qs ? `?${qs}` : ''}`).catch(() => []);
    setQaQuestions(list);
  }, [qaCategoryFilter, qaSearch]);

  const loadQaDetail = useCallback(async (id: string) => {
    const detail = await apiRequest<{ question: PublicQuestionRow; answers: PublicAnswerRow[] }>(`/qa/questions/${id}`).catch(() => null);
    if (detail) setSelectedQa(detail);
  }, []);

  const loadAll = useCallback(async () => {
    if (!user) return;
    const [exps, cons] = await Promise.all([
      apiRequest<ExpertRow[]>('/experts').catch(() => []),
      apiRequest<ConsultationRow[]>('/consultations').catch(() => []),
    ]);
    setExperts(exps);
    setConsultations(cons);
    if (exps.length > 0) {
      setReqForm((p) => ({ ...p, expertId: p.expertId || exps[0].id }));
    }
    if (typeof window !== 'undefined') {
      const qs = new URLSearchParams(window.location.search);
      const qCrop = qs.get('crop');
      const qSubj = qs.get('subject');
      const qDesc = qs.get('description');
      if (qCrop || qSubj || qDesc) {
        setReqForm((p) => ({
          ...p,
          cropOrLivestock: qCrop || p.cropOrLivestock,
          subject: qSubj || p.subject,
          description: qDesc || p.description,
        }));
      }
    }
    if (isConsultant) {
      const myProf = await apiRequest<{
        specialization: string;
        qualifications: string;
        experience_years: number;
        is_available?: boolean;
        availability_schedule?: string;
        consultation_fee_etb?: string | number;
      } | null>(
        '/consultations/expert-profile',
      ).catch(() => null);
      if (myProf) {
        setProfileForm({
          specialization: myProf.specialization,
          qualifications: myProf.qualifications,
          experienceYears: String(myProf.experience_years ?? 0),
          isAvailable: myProf.is_available !== false,
          availabilitySchedule: myProf.availability_schedule || 'Mon-Sat 08:00-17:00',
          consultationFeeEtb: String(myProf.consultation_fee_etb ?? '0'),
        });
      }
    }
    if (cons.length > 0 && !selectedId) {
      setSelectedId(cons[0].id);
      await loadMessages(cons[0].id);
    }
  }, [user, isConsultant, selectedId, loadMessages]);

  useEffect(() => {
    loadAll();
    loadQaList();
  }, [loadAll, loadQaList]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest('/consultations/expert-profile', {
        method: 'PUT',
        body: JSON.stringify({
          specialization: profileForm.specialization,
          qualifications: profileForm.qualifications,
          experienceYears: Number(profileForm.experienceYears),
          isAvailable: profileForm.isAvailable,
          availabilitySchedule: profileForm.availabilitySchedule,
          consultationFeeEtb: Number(profileForm.consultationFeeEtb || 0),
        }),
      });
      setFeedback({ type: 'ok', text: t.common.save });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleCreateConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const created = await apiRequest<ConsultationRow>('/consultations', {
        method: 'POST',
        body: JSON.stringify({
          expertId: reqForm.expertId,
          cropOrLivestock: reqForm.cropOrLivestock,
          subject: reqForm.subject,
          description: reqForm.description,
          attachmentUrl: reqForm.attachmentUrl || undefined,
        }),
      });
      setReqForm((p) => ({ ...p, subject: '', description: '', attachmentUrl: '' }));
      setFeedback({ type: 'ok', text: t.common.submit });
      setSelectedId(created.id);
      await loadAll();
      await loadMessages(created.id);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !replyForm.body.trim()) return;
    setFeedback(null);
    try {
      await apiRequest(`/consultations/${selectedId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          messageType: replyForm.messageType,
          body: replyForm.body,
          attachmentUrl: replyForm.attachmentUrl || undefined,
          followUpDate: replyForm.followUpDate || undefined,
          nextStatus: replyForm.nextStatus || undefined,
        }),
      });
      setReplyForm({ messageType: 'MESSAGE', body: '', attachmentUrl: '', followUpDate: '', nextStatus: '' });
      setFeedback({ type: 'ok', text: t.portals.sendMessageBtn });
      await Promise.all([loadMessages(selectedId), loadAll()]);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const uploadEvidenceFile = async (file: File, target: 'req' | 'msg') => {
    setFeedback(null);
    if (target === 'req') setUploadingReq(true);
    else setUploadingMsg(true);
    try {
      const uploaded = await apiUpload(file, 'CONSULTATION_ATTACHMENT');
      if (target === 'req') setReqForm((p) => ({ ...p, attachmentUrl: uploaded.url }));
      else setReplyForm((p) => ({ ...p, attachmentUrl: uploaded.url }));
      setFeedback({ type: 'ok', text: t.common.fileUploaded });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    } finally {
      if (target === 'req') setUploadingReq(false);
      else setUploadingMsg(false);
    }
  };

  const visibleConsults = consultations.filter((c) => statusFilter === 'ALL' || c.status === statusFilter);
  const activeThread = consultations.find((c) => c.id === selectedId) || null;

  return (
    <WorkspaceGuard allowedRoles={['FARMER', 'CONSULTANT', 'CONSULTANT_ADMIN', 'SUPER_ADMIN']}>
      <div className="space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Stethoscope className="h-6 w-6 text-brand-700" />
            <span>{t.portals.consultTitle}</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isConsultant ? t.portals.consultSubtitleExpert : t.portals.consultSubtitleFarmer}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setTab('private')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${tab === 'private' ? 'bg-brand-700 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'}`}
          >
            {t.portals.qaTabPrivate}
          </button>
          <button
            type="button"
            onClick={() => setTab('public')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${tab === 'public' ? 'bg-brand-700 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'}`}
          >
            {t.portals.qaTabPublic}
          </button>
        </div>

        {tab === 'private' ? (
        <>

        {/* Farmer New Consultation Request Form */}
        {activeRole === 'FARMER' && (
          <form onSubmit={handleCreateConsultation} className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3">
            <h2 className="text-base font-bold text-slate-900">{t.services.requestConsultationTitle}</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={reqForm.expertId}
                onChange={(e) => setReqForm((p) => ({ ...p, expertId: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {experts.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.full_name} — {ex.specialization}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={reqForm.cropOrLivestock}
                onChange={(e) => setReqForm((p) => ({ ...p, cropOrLivestock: e.target.value }))}
                placeholder={t.farms.cropLabel}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={reqForm.subject}
                onChange={(e) => setReqForm((p) => ({ ...p, subject: e.target.value }))}
                placeholder={t.services.subject}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={2}
              required
              value={reqForm.description}
              onChange={(e) => setReqForm((p) => ({ ...p, description: e.target.value }))}
              placeholder={t.services.questionDetails}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingReq ? t.common.uploading : t.common.uploadFileBtn}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadEvidenceFile(f, 'req');
                  }}
                />
              </label>
              {reqForm.attachmentUrl && <span className="text-xs font-medium text-emerald-700">{t.common.fileUploaded}</span>}
              <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700">
                {t.services.sendConsultationBtn}
              </button>
            </div>
          </form>
        )}

        {/* Consultation List + Two-Way Conversation Panel */}
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">{t.services.myConsultations}</h2>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold"
              >
                <option value="ALL">{t.common.all}</option>
                <option value="PENDING">PENDING</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="RESPONDED">RESPONDED</option>
                <option value="FOLLOW_UP">FOLLOW_UP</option>
                <option value="CLOSED">CLOSED</option>
              </select>
            </div>

            {visibleConsults.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                {t.common.noData}
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleConsults.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(c.id);
                      loadMessages(c.id);
                    }}
                    className={`w-full rounded-xl border p-4 text-left transition ${
                      selectedId === c.id
                        ? 'border-brand-600 bg-emerald-50/70 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-emerald-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900">{c.subject}</p>
                        <p className="text-xs text-slate-600">
                          {isConsultant ? `${c.farmer_name || ''} · ${c.farmer_region || ''}` : `${c.expert_name || ''} · ${c.specialization || ''}`}
                        </p>
                      </div>
                      <StatusBadge status={c.status} />
                    </div>
                    {c.follow_up_date && (
                      <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                        <Calendar className="h-3 w-3" /> {c.follow_up_date.slice(0, 10)}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-7">
            {!activeThread ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                <MessageSquareText className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2">{t.common.viewDetails}</p>
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{activeThread.subject}</h3>
                    <p className="text-xs text-slate-600">
                      {activeThread.crop_or_livestock ? `${activeThread.crop_or_livestock} · ` : ''}
                      {activeThread.farmer_name} ↔ {activeThread.expert_name}
                    </p>
                  </div>
                  <StatusBadge status={activeThread.status} />
                </div>

                <div className="max-h-96 space-y-3 overflow-y-auto px-1">
                  {activeThread.attachment_url && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-2">
                      <p className="text-xs font-semibold text-slate-700">{t.portals.typeEvidence}</p>
                      <AuthorizedAsset url={activeThread.attachment_url} />
                    </div>
                  )}
                  {messages.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700">
                      <p className="mb-1 text-[11px] font-bold text-slate-500">
                        {activeThread.farmer_name} · Farmer
                      </p>
                      <p>{activeThread.description}</p>
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isConsultantMsg = m.sender_role === 'CONSULTANT';
                      const isRec = m.message_type === 'RECOMMENDATION';
                      const typeLabel =
                        m.message_type === 'RECOMMENDATION'
                          ? t.portals.typeRecommendation
                          : m.message_type === 'EVIDENCE'
                            ? t.portals.typeEvidence
                            : m.message_type === 'FOLLOW_UP'
                              ? t.portals.typeFollowUp
                              : null;
                      return (
                        <div
                          key={m.id}
                          className={`flex ${isConsultantMsg ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`w-full max-w-[88%] rounded-2xl border p-3.5 text-sm shadow-xs ${
                              isRec
                                ? 'border-amber-300 bg-amber-50/80'
                                : isConsultantMsg
                                  ? 'border-emerald-200 bg-emerald-50/80'
                                  : 'border-slate-200 bg-slate-50'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2">
                                <strong className="text-slate-900">{m.sender_name}</strong>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    isConsultantMsg
                                      ? 'bg-brand-700 text-white'
                                      : 'bg-slate-200 text-slate-700'
                                  }`}
                                >
                                  {isConsultantMsg ? 'Consultant' : 'Farmer'}
                                </span>
                              </div>
                              {typeLabel && (
                                <span className="rounded-md bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-slate-600 border border-slate-200/70">
                                  {typeLabel}
                                </span>
                              )}
                            </div>
                            <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere] leading-relaxed text-slate-800">{m.body}</p>
                            {m.attachment_url && (
                              <div className="mt-2">
                                <AuthorizedAsset url={m.attachment_url} />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Consultant Status & Follow-up Bar (separated from reply box) */}
                {isConsultant && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                      <label className="block space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-600">{t.common.status}</span>
                        <select
                          value={replyForm.nextStatus}
                          onChange={(e) =>
                            setReplyForm((p) => ({
                              ...p,
                              nextStatus: e.target.value as '' | 'IN_PROGRESS' | 'RESPONDED' | 'FOLLOW_UP' | 'CLOSED',
                            }))
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                        >
                          <option value="">{t.common.status}</option>
                          <option value="IN_PROGRESS">{tr(t.statuses, 'IN_PROGRESS')}</option>
                          <option value="RESPONDED">{tr(t.statuses, 'RESPONDED')}</option>
                          <option value="FOLLOW_UP">{tr(t.statuses, 'FOLLOW_UP')}</option>
                          <option value="CLOSED">{tr(t.statuses, 'CLOSED')}</option>
                        </select>
                      </label>
                      <label className="block space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-600">{t.portals.followUpDateLabel}</span>
                        <input
                          type="date"
                          value={replyForm.followUpDate}
                          onChange={(e) => setReplyForm((p) => ({ ...p, followUpDate: e.target.value }))}
                          aria-label={t.portals.followUpDateLabel}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!activeThread) return;
                          try {
                            await apiRequest(`/consultations/${activeThread.id}/status`, {
                              method: 'PATCH',
                              body: JSON.stringify({
                                status: replyForm.nextStatus || 'RESPONDED',
                                followUpDate: replyForm.followUpDate || null,
                              }),
                            });
                            setFeedback({ type: 'ok', text: t.common.save });
                            await loadAll();
                          } catch (err) {
                            setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                          }
                        }}
                        className="whitespace-nowrap rounded-lg border border-brand-200 bg-brand-50 px-4 py-2 text-xs font-bold text-brand-800 hover:bg-brand-100 transition"
                      >
                        {t.common.save} {t.common.status}
                      </button>
                    </div>
                  </div>
                )}

                {/* Simple Reply Box */}
                <form onSubmit={handleSendMessage} className="space-y-3 border-t border-slate-100 pt-3">
                  <textarea
                    rows={3}
                    required
                    value={replyForm.body}
                    onChange={(e) => setReplyForm((p) => ({ ...p, body: e.target.value }))}
                    placeholder={t.portals.messagePlaceholder}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={replyForm.messageType}
                        onChange={(e) =>
                          setReplyForm((p) => ({
                            ...p,
                            messageType: e.target.value as 'MESSAGE' | 'RECOMMENDATION' | 'FOLLOW_UP' | 'EVIDENCE',
                          }))
                        }
                        aria-label="Reply type"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                      >
                        <option value="MESSAGE">{t.portals.typeMessage}</option>
                        <option value="EVIDENCE">{t.portals.typeEvidence}</option>
                        {isConsultant && <option value="RECOMMENDATION">{t.portals.typeRecommendation}</option>}
                        <option value="FOLLOW_UP">{t.portals.typeFollowUp}</option>
                      </select>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{uploadingMsg ? t.common.uploading : t.common.uploadFileBtn}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) uploadEvidenceFile(f, 'msg');
                          }}
                        />
                      </label>
                      {replyForm.attachmentUrl && <AuthorizedAsset url={replyForm.attachmentUrl} compact />}
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-brand-700 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 transition"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{t.portals.sendMessageBtn}</span>
                    </button>
                  </div>
                  <InlineFeedback feedback={feedback} />
                </form>

                {/* Consultation Fee Payment Card (when fee_etb > 0) */}
                {Number(activeThread.fee_etb || 0) > 0 && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        Consultation Fee: {Number(activeThread.fee_etb).toLocaleString()} {t.common.etb}
                      </span>
                      <StatusBadge status={activeThread.payment_status || 'UNPAID'} />
                    </div>
                    {activeThread.expert_bank_name && (
                      <div className="flex flex-wrap items-center gap-2 text-slate-700">
                        <span>
                          <strong>{activeThread.expert_bank_name}</strong> · {activeThread.expert_account_holder} ·{' '}
                          <span className="font-mono font-bold text-brand-900">{activeThread.expert_account_number}</span>
                        </span>
                        {activeThread.expert_account_number && (
                          <button
                            type="button"
                            onClick={() => navigator.clipboard?.writeText(activeThread.expert_account_number || '').catch(() => {})}
                            className="rounded border border-emerald-300 bg-white px-2 py-0.5 text-[10px] font-bold text-brand-800"
                          >
                            {t.portals.copyAccountBtn}
                          </button>
                        )}
                      </div>
                    )}
                    {activeThread.receipt_url && (
                      <AuthorizedAsset url={activeThread.receipt_url} label={t.portals.uploadReceiptBtn} compact />
                    )}
                    {!isConsultant && activeThread.payment_status !== 'VERIFIED' && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="text"
                          placeholder={t.orders.paymentRefPlaceholder}
                          value={consultPayDraft[activeThread.id]?.ref || ''}
                          onChange={(e) =>
                            setConsultPayDraft((p) => ({
                              ...p,
                              [activeThread.id]: {
                                ref: e.target.value,
                                receiptUrl: p[activeThread.id]?.receiptUrl || '',
                              },
                            }))
                          }
                          className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5"
                        />
                        <label className="cursor-pointer inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 font-semibold">
                          <Upload className="h-3 w-3" />
                          <span>{consultPayDraft[activeThread.id]?.receiptUrl ? t.common.fileUploaded : t.portals.uploadReceiptBtn}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            className="sr-only"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              const up = await apiUpload(f, 'PAYMENT_RECEIPT');
                              setConsultPayDraft((p) => ({
                                ...p,
                                [activeThread.id]: { ref: p[activeThread.id]?.ref || '', receiptUrl: up.url },
                              }));
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={async () => {
                            const cp = consultPayDraft[activeThread.id];
                            if (!cp?.ref?.trim()) return;
                            await apiRequest(`/consultations/${activeThread.id}/payment`, {
                              method: 'POST',
                              body: JSON.stringify({ paymentRef: cp.ref.trim(), receiptUrl: cp.receiptUrl || undefined }),
                            });
                            setFeedback({ type: 'ok', text: t.orders.paymentSubmittedNote });
                            await loadAll();
                          }}
                          className="rounded bg-brand-700 px-3 py-1.5 font-bold text-white"
                        >
                          {t.orders.submitPaymentBtn}
                        </button>
                      </div>
                    )}
                    {isConsultant && activeThread.payment_status === 'SUBMITTED' && (
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/consultations/${activeThread.id}/payment/verify`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: 'VERIFIED' }),
                            });
                            await loadAll();
                          }}
                          className="rounded bg-emerald-700 px-3 py-1.5 font-bold text-white"
                        >
                          {t.portals.confirmPaymentReceivedBtn}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/consultations/${activeThread.id}/payment/verify`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: 'REJECTED' }),
                            });
                            await loadAll();
                          }}
                          className="rounded bg-rose-600 px-3 py-1.5 font-bold text-white"
                        >
                          {t.portals.rejectPaymentBtn}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
        </>
        ) : (
        <div className="space-y-6">
          {/* Ask Public Agricultural Question */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setFeedback(null);
              try {
                const created = await apiRequest<PublicQuestionRow>('/qa/questions', {
                  method: 'POST',
                  body: JSON.stringify({
                    category: qaForm.category,
                    title: qaForm.title,
                    body: qaForm.body,
                    region: qaForm.region,
                    attachmentUrl: qaForm.attachmentUrl || undefined,
                  }),
                });
                setQaForm({ category: 'CROPS', title: '', body: '', region: '', attachmentUrl: '' });
                setFeedback({ type: 'ok', text: t.common.submit });
                await loadQaList();
                await loadQaDetail(created.id);
              } catch (err) {
                setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
              }
            }}
            className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3"
          >
            <h2 className="text-base font-bold text-slate-900">{t.portals.askPublicQuestionBtn}</h2>
            <div className="grid gap-3 sm:grid-cols-4">
              <label className="block space-y-1">
                <span className="block text-[11px] font-semibold text-slate-600">{t.marketplace.category}</span>
                <select
                  value={qaForm.category}
                  onChange={(e) => setQaForm((p) => ({ ...p, category: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
                >
                  {QA_CATEGORY_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 sm:col-span-2">
                <span className="block text-[11px] font-semibold text-slate-600">{t.services.subject}</span>
                <input
                  type="text"
                  required
                  value={qaForm.title}
                  onChange={(e) => setQaForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder={t.services.subject}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </label>
              <label className="block space-y-1">
                <span className="block text-[11px] font-semibold text-slate-600">{t.farms.region}</span>
                <input
                  type="text"
                  value={qaForm.region}
                  onChange={(e) => setQaForm((p) => ({ ...p, region: e.target.value }))}
                  placeholder={t.farms.region}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="block text-[11px] font-semibold text-slate-600">{t.services.questionDetails}</span>
              <textarea
                rows={2}
                required
                value={qaForm.body}
                onChange={(e) => setQaForm((p) => ({ ...p, body: e.target.value }))}
                placeholder={t.services.questionDetails}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                <Upload className="h-3.5 w-3.5" />
                <span>{qaForm.attachmentUrl ? t.common.fileUploaded : t.common.uploadFileBtn}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="sr-only"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const up = await apiUpload(f, 'QA_ATTACHMENT');
                      setQaForm((p) => ({ ...p, attachmentUrl: up.url }));
                    } catch {
                      setFeedback({ type: 'err', text: t.common.networkError });
                    } finally {
                      e.target.value = '';
                    }
                  }}
                />
              </label>
              <button type="submit" className="rounded-lg bg-brand-700 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800">
                {t.common.submit}
              </button>
            </div>
          </form>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Public Q&A Thread Index */}
            <aside className={qaQuestions.length === 0 ? 'lg:col-span-12 space-y-3' : 'lg:col-span-5 space-y-3'}>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={qaSearch}
                  onChange={(e) => setQaSearch(e.target.value)}
                  placeholder={t.common.search}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
                <select
                  value={qaCategoryFilter}
                  onChange={(e) => setQaCategoryFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="">{t.common.all}</option>
                  {QA_CATEGORY_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
              {qaQuestions.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">{t.common.noData}</div>
              ) : (
                qaQuestions.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => loadQaDetail(q.id)}
                    className={`w-full text-left rounded-xl border p-4 shadow-sm transition ${
                      selectedQa?.question.id === q.id
                        ? 'border-brand-600 bg-emerald-50/60 ring-1 ring-brand-500'
                        : 'border-emerald-100 bg-white hover:border-emerald-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-slate-900">{q.title}</span>
                      <StatusBadge status={q.status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">{q.body}</p>
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      {formatQaCategory(q.category)} · {q.author_name} · {q.answers_count} answers
                    </p>
                  </button>
                ))
              )}
            </aside>

            {/* Selected Public Question Detail + Answers */}
            {qaQuestions.length > 0 && (
            <section className="lg:col-span-7">
              {!selectedQa ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                  <MessageSquareText className="mx-auto h-7 w-7 text-slate-300" />
                  <p className="mt-2">{t.common.viewDetails}</p>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-4">
                  <div className="border-b border-slate-100 pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-slate-900">{selectedQa.question.title}</h3>
                      <StatusBadge status={selectedQa.question.status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatQaCategory(selectedQa.question.category)} · {selectedQa.question.author_name}
                      {selectedQa.question.region ? ` · ${selectedQa.question.region}` : ''}
                    </p>
                    <p className="mt-2 text-sm text-slate-800 whitespace-pre-wrap">{selectedQa.question.body}</p>
                    {selectedQa.question.attachment_url && (
                      <div className="mt-2">
                        <AuthorizedAsset url={selectedQa.question.attachment_url} />
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                    {selectedQa.answers.map((ans) => {
                      const canAccept = selectedQa.question.author_user_id === user?.id || activeRole === 'SUPER_ADMIN';
                      return (
                        <div
                          key={ans.id}
                          className={`rounded-xl border p-3 text-sm ${
                            ans.is_accepted ? 'border-emerald-300 bg-emerald-50/70' : 'border-slate-200 bg-slate-50'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <strong className="text-slate-900">{ans.author_name}</strong>
                              {ans.is_consultant && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-brand-700 px-2 py-0.5 text-[10px] font-bold text-white">
                                  <Award className="h-3 w-3" /> {t.portals.consultantAnswerBadge}
                                </span>
                              )}
                              {ans.is_accepted && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-bold text-white">
                                  <CheckCircle2 className="h-3 w-3" /> {t.portals.acceptedAnswerBadge}
                                </span>
                              )}
                            </div>
                            {canAccept && !ans.is_accepted && (
                              <button
                                type="button"
                                onClick={async () => {
                                  setFeedback(null);
                                  try {
                                    await apiRequest(`/qa/questions/${selectedQa.question.id}/answers/${ans.id}/accept`, { method: 'POST' });
                                    setFeedback({ type: 'ok', text: t.portals.acceptedAnswerBadge });
                                    await Promise.all([loadQaDetail(selectedQa.question.id), loadQaList()]);
                                  } catch (err) {
                                    setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                                  }
                                }}
                                className="rounded border border-emerald-400 bg-white px-2 py-0.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-50"
                              >
                                {t.portals.acceptAnswerBtn}
                              </button>
                            )}
                          </div>
                          <p className="mt-1.5 text-xs text-slate-800 whitespace-pre-wrap">{ans.body}</p>
                          {ans.attachment_url && (
                            <div className="mt-2">
                              <AuthorizedAsset url={ans.attachment_url} compact />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setFeedback(null);
                      try {
                        await apiRequest(`/qa/questions/${selectedQa.question.id}/answers`, {
                          method: 'POST',
                          body: JSON.stringify({ body: qaAnswerBody, attachmentUrl: qaAnswerUrl || undefined }),
                        });
                        setQaAnswerBody('');
                        setQaAnswerUrl('');
                        setFeedback({ type: 'ok', text: t.portals.postAnswerBtn });
                        await Promise.all([loadQaDetail(selectedQa.question.id), loadQaList()]);
                      } catch (err) {
                        setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                      }
                    }}
                    className="space-y-2 border-t border-slate-100 pt-3"
                  >
                    <textarea
                      rows={2}
                      required
                      value={qaAnswerBody}
                      onChange={(e) => setQaAnswerBody(e.target.value)}
                      placeholder={t.portals.messagePlaceholder}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{qaAnswerUrl ? t.common.fileUploaded : t.common.uploadFileBtn}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          className="sr-only"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              const up = await apiUpload(f, 'QA_ATTACHMENT');
                              setQaAnswerUrl(up.url);
                            } catch {
                              setFeedback({ type: 'err', text: t.common.networkError });
                            } finally {
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                      <button type="submit" className="rounded-lg bg-brand-700 px-4 py-1.5 text-xs font-bold text-white">
                        {t.portals.postAnswerBtn}
                      </button>
                    </div>
                    <InlineFeedback feedback={feedback} />
                  </form>
                </div>
              )}
            </section>
            )}
          </div>
        </div>
        )}
      </div>
    </WorkspaceGuard>
  );
}
