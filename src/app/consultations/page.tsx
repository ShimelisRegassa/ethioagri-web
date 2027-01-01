'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  Banknote,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Menu,
  MessageSquarePlus,
  MessageSquareText,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  SlidersHorizontal,
  Stethoscope,
  User,
  X,
} from 'lucide-react';
import { AuthorizedAsset } from '@/components/AuthorizedAsset';
import { InlineFeedback, type InlineFeedbackState } from '@/components/InlineFeedback';
import { MarkdownRenderer } from '@/components/MarkdownRenderer';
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
  consultation_fee_etb?: string | number;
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

interface PublicAnswerRow {
  id: string;
  author_name: string;
  is_consultant: boolean;
  is_accepted: boolean;
  body: string;
  attachment_url: string | null;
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

function formatShortTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ConsultationsPage() {
  const { t, tr, trError } = useI18n();
  const { user } = useAuth();
  const activeRole = getActiveRole(user);
  const isConsultant = activeRole === 'CONSULTANT';
  const isFarmer = activeRole === 'FARMER';

  const [tab, setTab] = useState<'private' | 'public'>('private');
  const [experts, setExperts] = useState<ExpertRow[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [composingNew, setComposingNew] = useState(false);
  const [messages, setMessages] = useState<ConsultationMessage[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [threadSearch, setThreadSearch] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [feedback, setFeedback] = useState<InlineFeedbackState | null>(null);

  const [showStatusPanel, setShowStatusPanel] = useState(false);
  const [showPaymentPanel, setShowPaymentPanel] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Farmer new consultation form state
  const [reqForm, setReqForm] = useState({
    expertId: '',
    cropOrLivestock: 'Teff',
    subject: '',
    description: '',
    attachmentUrl: '',
    attachmentName: '',
  });
  const [creatingConsult, setCreatingConsult] = useState(false);
  const [uploadingReq, setUploadingReq] = useState(false);

  // Active thread reply composer state
  const [replyBody, setReplyBody] = useState('');
  const [isRecommendation, setIsRecommendation] = useState(false);
  const [replyAttachmentUrl, setReplyAttachmentUrl] = useState('');
  const [replyAttachmentName, setReplyAttachmentName] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [uploadingMsg, setUploadingMsg] = useState(false);

  // Consultant status/follow-up bar state
  const [statusDraft, setStatusDraft] = useState<'' | 'IN_PROGRESS' | 'RESPONDED' | 'FOLLOW_UP' | 'CLOSED'>('');
  const [followUpDraft, setFollowUpDraft] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  // Consultation payment draft
  const [consultPayDraft, setConsultPayDraft] = useState<Record<string, { ref: string; receiptUrl: string }>>({});
  const [submittingPayment, setSubmittingPayment] = useState(false);

  // Public Q&A state
  const [qaQuestions, setQaQuestions] = useState<PublicQuestionRow[]>([]);
  const [qaCategoryFilter, setQaCategoryFilter] = useState('');
  const [qaSearch, setQaSearch] = useState('');
  const [selectedQa, setSelectedQa] = useState<{ question: PublicQuestionRow; answers: PublicAnswerRow[] } | null>(null);
  const [composingPublic, setComposingPublic] = useState(false);
  const [qaForm, setQaForm] = useState({
    category: 'CROPS',
    title: '',
    body: '',
    region: '',
    attachmentUrl: '',
    attachmentName: '',
  });
  const [creatingQa, setCreatingQa] = useState(false);
  const [qaAnswerBody, setQaAnswerBody] = useState('');
  const [qaAnswerUrl, setQaAnswerUrl] = useState('');
  const [sendingQaAnswer, setSendingQaAnswer] = useState(false);

  const chatScrollRef = useRef<HTMLDivElement>(null);
  const replyTextareaRef = useRef<HTMLTextAreaElement>(null);
  const initialQueryHandledRef = useRef(false);
  const selectedIdRef = useRef<string | null>(null);
  const composingNewRef = useRef(false);
  selectedIdRef.current = selectedId;
  composingNewRef.current = composingNew;

  const scrollToBottom = useCallback(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  const loadMessages = useCallback(async (consultationId: string, showLoader = false) => {
    if (showLoader) setLoadingThread(true);
    try {
      const msgs = await apiRequest<ConsultationMessage[]>(`/consultations/${consultationId}/messages`).catch(() => []);
      setMessages(msgs);
    } finally {
      if (showLoader) setLoadingThread(false);
    }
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
    if (detail) {
      setComposingPublic(false);
      setSelectedQa(detail);
      setSidebarOpen(false);
    }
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

    if (!initialQueryHandledRef.current && typeof window !== 'undefined') {
      initialQueryHandledRef.current = true;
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
        if (isFarmer) {
          setComposingNew(true);
          return;
        }
      }
    }

    if (cons.length > 0 && !selectedIdRef.current && !composingNewRef.current) {
      setSelectedId(cons[0].id);
      await loadMessages(cons[0].id, true);
    } else if (cons.length === 0 && isFarmer) {
      setComposingNew(true);
    }
  }, [user, isFarmer, loadMessages]);

  useEffect(() => {
    loadAll();
    loadQaList();
  }, [loadAll, loadQaList]);

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, selectedId, scrollToBottom]);

  // Live background refresh while a private consultation thread is open
  useEffect(() => {
    if (tab !== 'private' || !selectedId || composingNew) return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      loadMessages(selectedId, false);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [tab, selectedId, composingNew, loadMessages]);

  const activeThread = useMemo(
    () => consultations.find((c) => c.id === selectedId) || null,
    [consultations, selectedId],
  );

  useEffect(() => {
    if (!activeThread) return;
    setStatusDraft((activeThread.status as '' | 'IN_PROGRESS' | 'RESPONDED' | 'FOLLOW_UP' | 'CLOSED') || '');
    setFollowUpDraft(activeThread.follow_up_date ? activeThread.follow_up_date.slice(0, 10) : '');
    setShowPaymentPanel(false);
    setShowStatusPanel(false);
  }, [activeThread?.id]);

  const visibleConsults = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    return consultations.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.subject.toLowerCase().includes(q) ||
        (c.crop_or_livestock || '').toLowerCase().includes(q) ||
        (c.farmer_name || '').toLowerCase().includes(q) ||
        (c.expert_name || '').toLowerCase().includes(q)
      );
    });
  }, [consultations, statusFilter, threadSearch]);

  const handleOpenThread = async (c: ConsultationRow) => {
    setFeedback(null);
    setComposingNew(false);
    setSelectedId(c.id);
    setSidebarOpen(false);
    await loadMessages(c.id, true);
  };

  const handleStartNew = () => {
    setFeedback(null);
    setComposingNew(true);
    setSidebarOpen(false);
  };

  const submitQaAnswer = async () => {
    if (sendingQaAnswer || !qaAnswerBody.trim() || !selectedQa) return;
    setFeedback(null);
    setSendingQaAnswer(true);
    try {
      await apiRequest(`/qa/questions/${selectedQa.question.id}/answers`, {
        method: 'POST',
        body: JSON.stringify({ body: qaAnswerBody.trim(), attachmentUrl: qaAnswerUrl || undefined }),
      });
      setQaAnswerBody('');
      setQaAnswerUrl('');
      await Promise.all([loadQaDetail(selectedQa.question.id), loadQaList()]);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    } finally {
      setSendingQaAnswer(false);
    }
  };

  const handleCreateConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingConsult || !reqForm.expertId || !reqForm.subject.trim() || !reqForm.description.trim()) return;
    setFeedback(null);
    setCreatingConsult(true);
    try {
      const created = await apiRequest<ConsultationRow>('/consultations', {
        method: 'POST',
        body: JSON.stringify({
          expertId: reqForm.expertId,
          cropOrLivestock: reqForm.cropOrLivestock.trim(),
          subject: reqForm.subject.trim(),
          description: reqForm.description.trim(),
          attachmentUrl: reqForm.attachmentUrl || undefined,
        }),
      });
      setReqForm((p) => ({ ...p, subject: '', description: '', attachmentUrl: '', attachmentName: '' }));
      setComposingNew(false);
      setSelectedId(created.id);
      await Promise.all([loadAll(), loadMessages(created.id, true)]);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    } finally {
      setCreatingConsult(false);
    }
  };

  const submitReply = async () => {
    if (!selectedId || sendingReply || !replyBody.trim()) return;
    setFeedback(null);
    setSendingReply(true);
    const bodyText = replyBody.trim();
    const attachUrl = replyAttachmentUrl;
    const msgType: ConsultationMessage['message_type'] = isConsultant && isRecommendation
      ? 'RECOMMENDATION'
      : attachUrl
        ? 'EVIDENCE'
        : 'MESSAGE';

    try {
      const created = await apiRequest<ConsultationMessage>(`/consultations/${selectedId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          messageType: msgType,
          body: bodyText,
          attachmentUrl: attachUrl || undefined,
        }),
      });
      setReplyBody('');
      setReplyAttachmentUrl('');
      setReplyAttachmentName('');
      setIsRecommendation(false);
      setMessages((prev) => [...prev, { ...created, sender_name: user?.fullName || created.sender_name || '' }]);
      await Promise.all([loadMessages(selectedId, false), loadAll()]);
      replyTextareaRef.current?.focus();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    } finally {
      setSendingReply(false);
    }
  };

  const uploadEvidenceFile = async (file: File, target: 'req' | 'msg') => {
    setFeedback(null);
    if (target === 'req') setUploadingReq(true);
    else setUploadingMsg(true);
    try {
      const uploaded = await apiUpload(file, 'CONSULTATION_ATTACHMENT');
      if (target === 'req') {
        setReqForm((p) => ({ ...p, attachmentUrl: uploaded.url, attachmentName: file.name }));
      } else {
        setReplyAttachmentUrl(uploaded.url);
        setReplyAttachmentName(file.name);
      }
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    } finally {
      if (target === 'req') setUploadingReq(false);
      else setUploadingMsg(false);
    }
  };

  const privateSidebarContent = (
    <div className="flex h-full flex-col">
      {isFarmer && (
        <div className="border-b border-emerald-100 p-3">
          <button
            type="button"
            onClick={handleStartNew}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-800"
          >
            <MessageSquarePlus className="h-4 w-4" />
            <span>{t.services.requestConsultationTitle}</span>
          </button>
        </div>
      )}

      <div className="border-b border-emerald-100 p-3 space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={threadSearch}
            onChange={(e) => setThreadSearch(e.target.value)}
            placeholder={t.common.search}
            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs focus:border-brand-600 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">{t.common.all}</option>
          <option value="PENDING">{tr(t.statuses, 'PENDING')}</option>
          <option value="IN_PROGRESS">{tr(t.statuses, 'IN_PROGRESS')}</option>
          <option value="RESPONDED">{tr(t.statuses, 'RESPONDED')}</option>
          <option value="FOLLOW_UP">{tr(t.statuses, 'FOLLOW_UP')}</option>
          <option value="CLOSED">{tr(t.statuses, 'CLOSED')}</option>
        </select>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          {t.services.myConsultations}
        </p>

        {visibleConsults.length === 0 ? (
          <p className="px-2 py-4 text-xs text-slate-500">{t.common.noData}</p>
        ) : (
          visibleConsults.map((c) => {
            const isActive = !composingNew && selectedId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => handleOpenThread(c)}
                className={`w-full rounded-xl border p-2.5 text-left text-xs transition ${
                  isActive
                    ? 'border-brand-500 bg-emerald-50/80 text-brand-950 shadow-xs'
                    : 'border-slate-100 bg-white text-slate-700 hover:border-emerald-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate font-bold text-slate-900">{c.subject}</p>
                  <StatusBadge status={c.status} />
                </div>
                <p className="mt-1 truncate text-[11px] text-slate-500">
                  {isConsultant
                    ? `${c.farmer_name || ''}${c.farmer_region ? ` · ${c.farmer_region}` : ''}`
                    : `${c.expert_name || ''}${c.specialization ? ` · ${c.specialization}` : ''}`}
                </p>
                <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span className="truncate">{c.crop_or_livestock || 'General'}</span>
                  {c.follow_up_date && (
                    <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700">
                      <Calendar className="h-3 w-3" />
                      {c.follow_up_date.slice(0, 10)}
                    </span>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>

      <div className="border-t border-emerald-100 p-3">
        <Link
          href="/ai"
          className="flex items-center justify-center gap-2 rounded-xl border border-brand-600 bg-white px-3 py-2 text-xs font-bold text-brand-700 hover:bg-emerald-50"
        >
          <Bot className="h-4 w-4 shrink-0" />
          <span className="truncate">{t.nav.aiAssistant}</span>
        </Link>
      </div>
    </div>
  );

  const publicSidebarContent = (
    <div className="flex h-full flex-col">
      <div className="border-b border-emerald-100 p-3">
        <button
          type="button"
          onClick={() => {
            setComposingPublic(true);
            setSidebarOpen(false);
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-800"
        >
          <MessageSquarePlus className="h-4 w-4" />
          <span>{t.portals.askPublicQuestionBtn}</span>
        </button>
      </div>

      <div className="border-b border-emerald-100 p-3 space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={qaSearch}
            onChange={(e) => setQaSearch(e.target.value)}
            placeholder={t.common.search}
            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs focus:border-brand-600 focus:outline-none"
          />
        </div>
        <select
          value={qaCategoryFilter}
          onChange={(e) => setQaCategoryFilter(e.target.value)}
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
        >
          <option value="">{t.common.all}</option>
          {QA_CATEGORY_OPTIONS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        {qaQuestions.length === 0 ? (
          <p className="px-2 py-4 text-xs text-slate-500">{t.common.noData}</p>
        ) : (
          qaQuestions.map((q) => {
            const isActive = !composingPublic && selectedQa?.question.id === q.id;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => loadQaDetail(q.id)}
                className={`w-full rounded-xl border p-2.5 text-left text-xs transition ${
                  isActive
                    ? 'border-brand-500 bg-emerald-50/80 text-brand-950 shadow-xs'
                    : 'border-slate-100 bg-white text-slate-700 hover:border-emerald-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate font-bold text-slate-900">{q.title}</p>
                  <StatusBadge status={q.status} />
                </div>
                <p className="mt-1 line-clamp-1 text-[11px] text-slate-500">{q.body}</p>
                <p className="mt-1 text-[10px] text-slate-400">
                  {formatQaCategory(q.category)} · {q.answers_count} answers
                </p>
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <WorkspaceGuard allowedRoles={['FARMER', 'CONSULTANT', 'CONSULTANT_ADMIN', 'SUPER_ADMIN']}>
      <div className="mx-auto max-w-6xl space-y-4">
        {/* Clean Institutional Header matching AI Assistant */}
        <div className="rounded-2xl bg-gradient-to-r from-brand-900 via-brand-800 to-brand-700 p-5 sm:p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Stethoscope className="h-4 w-4" />
              <span>{t.nav.consultations}</span>
            </div>
            <h1 className="mt-1.5 text-xl font-extrabold sm:text-2xl">{t.portals.consultTitle}</h1>
            <p className="mt-1 max-w-2xl text-xs sm:text-sm text-emerald-100">
              {isConsultant ? t.portals.consultSubtitleExpert : t.portals.consultSubtitleFarmer}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setTab('private');
                setSidebarOpen(false);
              }}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === 'private'
                  ? 'bg-white text-brand-900 shadow-sm'
                  : 'border border-white/25 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {t.portals.qaTabPrivate}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('public');
                setSidebarOpen(false);
              }}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === 'public'
                  ? 'bg-white text-brand-900 shadow-sm'
                  : 'border border-white/25 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {t.portals.qaTabPublic}
            </button>
          </div>
        </div>

        {/* Mobile Slide-Over Drawer */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-[60] flex bg-slate-950/60 backdrop-blur-sm lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <div className="h-full w-80 max-w-[85vw] bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-emerald-100 px-4 py-3">
                <span className="text-sm font-extrabold text-slate-900">
                  {tab === 'private' ? t.services.myConsultations : t.portals.qaTabPublic}
                </span>
                <button
                  type="button"
                  aria-label="Close sidebar"
                  onClick={() => setSidebarOpen(false)}
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="h-[calc(100%-53px)]">
                {tab === 'private' ? privateSidebarContent : publicSidebarContent}
              </div>
            </div>
          </div>
        )}

        {tab === 'private' ? (
          <div className="grid overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm lg:grid-cols-[290px_1fr] min-h-[580px] lg:h-[680px]">
            {/* Desktop Sidebar */}
            <aside className="hidden lg:block border-r border-emerald-100 bg-slate-50/60 min-h-0">
              {privateSidebarContent}
            </aside>

            {/* Right Studio Panel */}
            <div className="flex min-w-0 flex-col min-h-0">
              {/* Mobile & Active Thread Toolbar */}
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between border-b border-emerald-100 bg-slate-50/50 px-3 sm:px-4 py-2.5">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(true)}
                    className="inline-flex lg:hidden items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <Menu className="h-4 w-4" />
                    <span>{t.services.myConsultations}</span>
                  </button>
                  {isFarmer && (
                    <button
                      type="button"
                      onClick={handleStartNew}
                      className="inline-flex lg:hidden items-center gap-1 rounded-lg bg-brand-700 px-2.5 py-1.5 text-xs font-bold text-white"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      <span>{t.services.requestConsultationTitle}</span>
                    </button>
                  )}

                  {!composingNew && activeThread ? (
                    <div className="w-full lg:w-auto min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="truncate text-sm font-extrabold text-slate-900">{activeThread.subject}</h2>
                        <StatusBadge status={activeThread.status} />
                      </div>
                      <p className="truncate text-[11px] text-slate-500">
                        {activeThread.crop_or_livestock ? `${activeThread.crop_or_livestock} · ` : ''}
                        {activeThread.farmer_name} ↔ {activeThread.expert_name}
                      </p>
                    </div>
                  ) : (
                    <span className="hidden lg:inline text-xs font-bold text-slate-700">
                      {composingNew ? t.services.requestConsultationTitle : t.services.myConsultations}
                    </span>
                  )}
                </div>

                {!composingNew && activeThread && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {Number(activeThread.fee_etb || 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowPaymentPanel((v) => !v)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                          showPaymentPanel
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                            : 'border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50'
                        }`}
                      >
                        <Banknote className="h-3.5 w-3.5" />
                        <span>
                          {Number(activeThread.fee_etb).toLocaleString()} {t.common.etb}
                        </span>
                      </button>
                    )}

                    {isConsultant && (
                      <button
                        type="button"
                        onClick={() => setShowStatusPanel((v) => !v)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                          showStatusPanel
                            ? 'border-brand-600 bg-brand-50 text-brand-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>{t.common.status}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      title={t.common.refresh}
                      onClick={() => loadMessages(activeThread.id, false)}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Clean New Consultation Studio View (Farmer) */}
              {composingNew && isFarmer ? (
                <div className="flex-1 overflow-y-auto p-5 sm:p-8">
                  <form onSubmit={handleCreateConsultation} className="mx-auto max-w-2xl space-y-4">
                    <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50/80 to-white dark:from-[#152b20] dark:to-[#122019] p-5 shadow-xs">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white">
                          <Stethoscope className="h-5 w-5" />
                        </span>
                        <div>
                          <h2 className="text-base font-extrabold text-slate-900">
                            {t.services.requestConsultationTitle}
                          </h2>
                          <p className="text-xs text-slate-600">{t.portals.consultSubtitleFarmer}</p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                      <label className="block space-y-1.5">
                        <span className="block text-xs font-bold text-slate-700">{t.services.tabExperts}</span>
                        <select
                          required
                          value={reqForm.expertId}
                          onChange={(e) => setReqForm((p) => ({ ...p, expertId: e.target.value }))}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-brand-600 focus:outline-none"
                        >
                          {experts.map((ex) => {
                            const fee = Number(ex.consultation_fee_etb || 0);
                            return (
                              <option key={ex.id} value={ex.id}>
                                {ex.full_name} — {ex.specialization}
                                {fee > 0 ? ` (${fee.toLocaleString()} ${t.common.etb})` : ''}
                              </option>
                            );
                          })}
                        </select>
                      </label>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block space-y-1.5">
                          <span className="block text-xs font-bold text-slate-700">{t.farms.cropLabel}</span>
                          <input
                            type="text"
                            value={reqForm.cropOrLivestock}
                            onChange={(e) => setReqForm((p) => ({ ...p, cropOrLivestock: e.target.value }))}
                            placeholder={t.farms.cropLabel}
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
                          />
                        </label>
                        <label className="block space-y-1.5">
                          <span className="block text-xs font-bold text-slate-700">{t.services.subject}</span>
                          <input
                            type="text"
                            required
                            value={reqForm.subject}
                            onChange={(e) => setReqForm((p) => ({ ...p, subject: e.target.value }))}
                            placeholder={t.services.subject}
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
                          />
                        </label>
                      </div>

                      <label className="block space-y-1.5">
                        <span className="block text-xs font-bold text-slate-700">{t.services.questionDetails}</span>
                        <textarea
                          rows={4}
                          required
                          value={reqForm.description}
                          onChange={(e) => setReqForm((p) => ({ ...p, description: e.target.value }))}
                          placeholder={t.services.questionDetails}
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed focus:border-brand-600 focus:outline-none"
                        />
                      </label>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <label
                            title={t.common.uploadFileBtn}
                            aria-label={t.common.uploadFileBtn}
                            className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition ${
                              reqForm.attachmentUrl
                                ? 'border-brand-500 bg-emerald-50 text-brand-700'
                                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-emerald-50 hover:text-brand-700'
                            }`}
                          >
                            {uploadingReq ? (
                              <Loader2 className="h-4 w-4 animate-spin text-brand-700" />
                            ) : (
                              <Paperclip className="h-4 w-4" />
                            )}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,application/pdf"
                              className="sr-only"
                              disabled={uploadingReq}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                if (f) uploadEvidenceFile(f, 'req');
                              }}
                            />
                          </label>
                          {reqForm.attachmentUrl && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-900">
                              <Check className="h-3 w-3" />
                              <span className="truncate max-w-[140px]">{reqForm.attachmentName || t.common.fileUploaded}</span>
                              <button
                                type="button"
                                onClick={() => setReqForm((p) => ({ ...p, attachmentUrl: '', attachmentName: '' }))}
                                className="ml-0.5 text-emerald-700 hover:text-rose-700"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {consultations.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setComposingNew(false)}
                              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                              {t.common.cancel}
                            </button>
                          )}
                          <button
                            type="submit"
                            disabled={creatingConsult || !reqForm.expertId || !reqForm.subject.trim() || !reqForm.description.trim()}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-800 disabled:opacity-50"
                          >
                            {creatingConsult ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                            <span>{t.services.sendConsultationBtn}</span>
                          </button>
                        </div>
                      </div>

                      <InlineFeedback feedback={feedback} />
                    </div>
                  </form>
                </div>
              ) : !activeThread ? (
                <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-brand-700">
                    <MessageSquareText className="h-6 w-6" />
                  </span>
                  <h3 className="mt-3 text-sm font-bold text-slate-900">{t.services.myConsultations}</h3>
                  <p className="mt-1 max-w-sm text-xs text-slate-500">
                    {isConsultant ? t.portals.consultSubtitleExpert : t.portals.consultSubtitleFarmer}
                  </p>
                  {isFarmer && (
                    <button
                      type="button"
                      onClick={handleStartNew}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800"
                    >
                      <MessageSquarePlus className="h-4 w-4" />
                      <span>{t.services.requestConsultationTitle}</span>
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Collapsible Payment Drawer (only when opened) */}
                  {showPaymentPanel && Number(activeThread.fee_etb || 0) > 0 && (
                    <div className="border-b border-emerald-100 bg-emerald-50/60 px-4 py-3 text-xs space-y-2">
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
                            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                          />
                          <label
                            title={t.portals.uploadReceiptBtn}
                            aria-label={t.portals.uploadReceiptBtn}
                            className={`cursor-pointer inline-flex h-8 w-8 items-center justify-center rounded-full border transition ${
                              consultPayDraft[activeThread.id]?.receiptUrl
                                ? 'border-brand-500 bg-emerald-50 text-brand-700'
                                : 'border-slate-300 bg-white text-slate-600 hover:bg-emerald-50 hover:text-brand-700'
                            }`}
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,application/pdf"
                              className="sr-only"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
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
                            disabled={submittingPayment || !consultPayDraft[activeThread.id]?.ref?.trim()}
                            onClick={async () => {
                              const cp = consultPayDraft[activeThread.id];
                              if (!cp?.ref?.trim()) return;
                              setSubmittingPayment(true);
                              try {
                                await apiRequest(`/consultations/${activeThread.id}/payment`, {
                                  method: 'POST',
                                  body: JSON.stringify({ paymentRef: cp.ref.trim(), receiptUrl: cp.receiptUrl || undefined }),
                                });
                                setFeedback({ type: 'ok', text: t.orders.paymentSubmittedNote });
                                await loadAll();
                              } catch (err) {
                                setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                              } finally {
                                setSubmittingPayment(false);
                              }
                            }}
                            className="rounded-lg bg-brand-700 px-3 py-1.5 font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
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
                            className="rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white"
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
                            className="rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white"
                          >
                            {t.portals.rejectPaymentBtn}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Collapsible Consultant Status & Follow-up Drawer */}
                  {isConsultant && showStatusPanel && (
                    <div className="border-b border-slate-200 bg-slate-50/90 px-4 py-3">
                      <div className="grid gap-2.5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                        <label className="block space-y-1">
                          <span className="block text-[11px] font-semibold text-slate-600">{t.common.status}</span>
                          <select
                            value={statusDraft}
                            onChange={(e) =>
                              setStatusDraft(
                                e.target.value as '' | 'IN_PROGRESS' | 'RESPONDED' | 'FOLLOW_UP' | 'CLOSED',
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          >
                            <option value="IN_PROGRESS">{tr(t.statuses, 'IN_PROGRESS')}</option>
                            <option value="RESPONDED">{tr(t.statuses, 'RESPONDED')}</option>
                            <option value="FOLLOW_UP">{tr(t.statuses, 'FOLLOW_UP')}</option>
                            <option value="CLOSED">{tr(t.statuses, 'CLOSED')}</option>
                          </select>
                        </label>
                        <label className="block space-y-1">
                          <span className="block text-[11px] font-semibold text-slate-600">
                            {t.portals.followUpDateLabel}
                          </span>
                          <input
                            type="date"
                            value={followUpDraft}
                            onChange={(e) => setFollowUpDraft(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </label>
                        <button
                          type="button"
                          disabled={savingStatus}
                          onClick={async () => {
                            setSavingStatus(true);
                            setFeedback(null);
                            try {
                              await apiRequest(`/consultations/${activeThread.id}/status`, {
                                method: 'PATCH',
                                body: JSON.stringify({
                                  status: statusDraft || 'RESPONDED',
                                  followUpDate: followUpDraft || null,
                                }),
                              });
                              setShowStatusPanel(false);
                              setFeedback({ type: 'ok', text: t.common.save });
                              await loadAll();
                            } catch (err) {
                              setFeedback({
                                type: 'err',
                                text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError,
                              });
                            } finally {
                              setSavingStatus(false);
                            }
                          }}
                          className="rounded-lg bg-brand-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50"
                        >
                          {t.common.save}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Smooth Telegram-Style Conversation Thread */}
                  <div ref={chatScrollRef} className="flex-1 overflow-y-auto bg-[#eef3ef]/70 p-4 sm:p-5 space-y-3">
                    {loadingThread ? (
                      <div className="flex items-center justify-center py-16 text-xs text-slate-500 gap-2">
                        <Loader2 className="h-4 w-4 animate-spin text-brand-700" />
                        <span>{t.common.loading}</span>
                      </div>
                    ) : messages.length === 0 ? (
                      <div className={`flex items-end gap-2.5 ${isConsultant ? 'justify-start' : 'justify-end'}`}>
                        {isConsultant && (
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-700 text-white shadow-xs">
                            <User className="h-4 w-4" />
                          </span>
                        )}
                        <div
                          className={`min-w-0 max-w-[85%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 text-sm shadow-xs ${
                            isConsultant
                              ? 'rounded-bl-sm border border-slate-200 bg-white text-slate-900'
                              : 'rounded-br-sm bg-brand-700 text-white'
                          }`}
                        >
                          <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                            <span className={isConsultant ? 'text-sky-700' : 'text-emerald-100'}>
                              {activeThread.farmer_name}
                            </span>
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                isConsultant ? 'bg-sky-100 text-sky-900' : 'bg-white/20 text-white'
                              }`}
                            >
                              {tr(t.roles, 'FARMER')}
                            </span>
                          </div>
                          <p className="whitespace-pre-wrap [overflow-wrap:anywhere] leading-relaxed">
                            {activeThread.description}
                          </p>
                          {activeThread.attachment_url && (
                            <div className="mt-2">
                              <AuthorizedAsset url={activeThread.attachment_url} compact />
                            </div>
                          )}
                          <div
                            className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                              isConsultant ? 'text-slate-400' : 'text-emerald-200'
                            }`}
                          >
                            <span>{formatShortTime(activeThread.created_at)}</span>
                            {!isConsultant && <Check className="h-3 w-3" />}
                          </div>
                        </div>
                        {!isConsultant && (
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-800 text-white shadow-xs">
                            <User className="h-4 w-4" />
                          </span>
                        )}
                      </div>
                    ) : (
                      messages.map((m) => {
                        const isConsultantMsg = m.sender_role === 'CONSULTANT';
                        const isMine = isConsultant ? isConsultantMsg : !isConsultantMsg;
                        const isRec = m.message_type === 'RECOMMENDATION';

                        return (
                          <div
                            key={m.id}
                            className={`flex items-end gap-2.5 ${isMine ? 'justify-end' : 'justify-start'}`}
                          >
                            {!isMine && (
                              <span
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white shadow-xs ${
                                  isConsultantMsg ? 'bg-brand-700' : 'bg-sky-700'
                                }`}
                              >
                                {isConsultantMsg ? <Stethoscope className="h-4 w-4" /> : <User className="h-4 w-4" />}
                              </span>
                            )}

                            <div
                              className={`min-w-0 max-w-[85%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 text-sm shadow-xs ${
                                isMine
                                  ? 'rounded-br-sm bg-brand-700 text-white'
                                  : isRec
                                    ? 'rounded-bl-sm border border-amber-300 bg-amber-50 text-slate-900'
                                    : 'rounded-bl-sm border border-slate-200 bg-white text-slate-900'
                              }`}
                            >
                              <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                                <span
                                  className={
                                    isMine
                                      ? 'text-emerald-100'
                                      : isConsultantMsg
                                        ? 'text-emerald-700'
                                        : 'text-sky-700'
                                  }
                                >
                                  {m.sender_name}
                                </span>
                                <span
                                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                    isMine
                                      ? 'bg-white/20 text-white'
                                      : isConsultantMsg
                                        ? 'bg-emerald-100 text-emerald-900'
                                        : 'bg-sky-100 text-sky-900'
                                  }`}
                                >
                                  {tr(t.roles, isConsultantMsg ? 'CONSULTANT' : 'FARMER')}
                                </span>
                                {isRec && (
                                  <span
                                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                      isMine ? 'bg-amber-400 text-slate-950' : 'bg-amber-200 text-amber-950'
                                    }`}
                                  >
                                    ★ {t.portals.typeRecommendation}
                                  </span>
                                )}
                              </div>

                              {isMine ? (
                                <p className="whitespace-pre-wrap [overflow-wrap:anywhere] leading-relaxed">{m.body}</p>
                              ) : (
                                <MarkdownRenderer content={m.body} />
                              )}

                              {m.attachment_url && (
                                <div className="mt-2">
                                  <AuthorizedAsset url={m.attachment_url} compact />
                                </div>
                              )}

                              <div
                                className={`mt-1.5 flex items-center justify-between gap-3 text-[10px] ${
                                  isMine ? 'text-emerald-200' : 'text-slate-400'
                                }`}
                              >
                                {!isMine ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(m.body).catch(() => {});
                                      setCopiedId(m.id);
                                      setTimeout(() => setCopiedId(null), 1600);
                                    }}
                                    className="inline-flex min-h-0 items-center gap-1 rounded px-1.5 py-0.5 font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                  >
                                    {copiedId === m.id ? (
                                      <Check className="h-3 w-3 text-emerald-600" />
                                    ) : (
                                      <Copy className="h-3 w-3" />
                                    )}
                                    <span>{copiedId === m.id ? t.aiPage.copiedBtn : t.aiPage.copyBtn}</span>
                                  </button>
                                ) : (
                                  <span />
                                )}
                                <span className="inline-flex items-center gap-1">
                                  <span>{formatShortTime(m.created_at)}</span>
                                  {isMine && <Check className="h-3 w-3" />}
                                </span>
                              </div>
                            </div>

                            {isMine && (
                              <span
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white shadow-xs ${
                                  isConsultantMsg ? 'bg-brand-800' : 'bg-slate-800'
                                }`}
                              >
                                {isConsultantMsg ? <Stethoscope className="h-4 w-4" /> : <User className="h-4 w-4" />}
                              </span>
                            )}
                          </div>
                        );
                      })
                    )}

                    {feedback && (
                      <div className="pt-1">
                        <InlineFeedback feedback={feedback} />
                      </div>
                    )}
                  </div>

                  {/* Telegram-Style Bottom Composer (small paperclip icon + input + send) */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitReply();
                    }}
                    className="border-t border-emerald-100 bg-white p-3 sm:p-4 space-y-2"
                  >
                    {(replyAttachmentUrl || isConsultant) && (
                      <div className="flex flex-wrap items-center gap-2">
                        {replyAttachmentUrl && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                            <Paperclip className="h-3 w-3" />
                            <span className="truncate max-w-[160px]">{replyAttachmentName || t.common.fileUploaded}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setReplyAttachmentUrl('');
                                setReplyAttachmentName('');
                              }}
                              className="text-emerald-800 hover:text-rose-700"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        )}

                        {isConsultant && (
                          <button
                            type="button"
                            onClick={() => setIsRecommendation((v) => !v)}
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
                              isRecommendation
                                ? 'border-amber-400 bg-amber-50 text-amber-900'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <Award className="h-3 w-3" />
                            <span>{t.portals.typeRecommendation}</span>
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex items-end gap-2">
                      <label
                        title={t.common.uploadFileBtn}
                        aria-label={t.common.uploadFileBtn}
                        className={`inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border transition ${
                          replyAttachmentUrl
                            ? 'border-brand-500 bg-emerald-50 text-brand-700'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-emerald-50 hover:text-brand-700'
                        }`}
                      >
                        {uploadingMsg ? (
                          <Loader2 className="h-4 w-4 animate-spin text-brand-700" />
                        ) : (
                          <Paperclip className="h-4 w-4" />
                        )}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          className="sr-only"
                          disabled={uploadingMsg}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) uploadEvidenceFile(f, 'msg');
                          }}
                        />
                      </label>

                      <textarea
                        ref={replyTextareaRef}
                        rows={1}
                        required
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            submitReply();
                          }
                        }}
                        placeholder={t.portals.messagePlaceholder}
                        className="min-w-0 flex-1 resize-none rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed focus:border-brand-600 focus:outline-none max-h-36"
                      />
                      <button
                        type="submit"
                        disabled={sendingReply || !replyBody.trim()}
                        aria-label={t.portals.sendMessageBtn}
                        className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-bold text-white shadow-sm hover:bg-brand-800 disabled:opacity-50"
                      >
                        {sendingReply ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        <span className="hidden sm:inline">{t.portals.sendMessageBtn}</span>
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        ) : (
          /* Public Q&A Studio Container matching AI Assistant */
          <div className="grid overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm lg:grid-cols-[290px_1fr] min-h-[580px] lg:h-[680px]">
            <aside className="hidden lg:block border-r border-emerald-100 bg-slate-50/60 min-h-0">
              {publicSidebarContent}
            </aside>

            <div className="flex min-w-0 flex-col min-h-0">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 bg-slate-50/50 px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(true)}
                    className="inline-flex lg:hidden items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <Menu className="h-4 w-4" />
                    <span>{t.portals.qaTabPublic}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposingPublic(true)}
                    className="inline-flex lg:hidden items-center gap-1 rounded-lg bg-brand-700 px-2.5 py-1.5 text-xs font-bold text-white"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    <span>{t.portals.askPublicQuestionBtn}</span>
                  </button>
                  {!composingPublic && selectedQa ? (
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="truncate text-sm font-extrabold text-slate-900">
                          {selectedQa.question.title}
                        </h2>
                        <StatusBadge status={selectedQa.question.status} />
                      </div>
                      <p className="truncate text-[11px] text-slate-500">
                        {formatQaCategory(selectedQa.question.category)} · {selectedQa.question.author_name}
                        {selectedQa.question.region ? ` · ${selectedQa.question.region}` : ''}
                      </p>
                    </div>
                  ) : (
                    <span className="text-xs font-bold text-slate-700">{t.portals.askPublicQuestionBtn}</span>
                  )}
                </div>
              </div>

              {composingPublic || (!selectedQa && qaQuestions.length === 0) ? (
                <div className="flex-1 overflow-y-auto p-5 sm:p-8">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (creatingQa) return;
                      setFeedback(null);
                      setCreatingQa(true);
                      try {
                        const created = await apiRequest<PublicQuestionRow>('/qa/questions', {
                          method: 'POST',
                          body: JSON.stringify({
                            category: qaForm.category,
                            title: qaForm.title.trim(),
                            body: qaForm.body.trim(),
                            region: qaForm.region.trim(),
                            attachmentUrl: qaForm.attachmentUrl || undefined,
                          }),
                        });
                        setQaForm({ category: 'CROPS', title: '', body: '', region: '', attachmentUrl: '', attachmentName: '' });
                        setComposingPublic(false);
                        await Promise.all([loadQaList(), loadQaDetail(created.id)]);
                      } catch (err) {
                        setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                      } finally {
                        setCreatingQa(false);
                      }
                    }}
                    className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
                  >
                    <h2 className="text-base font-extrabold text-slate-900">{t.portals.askPublicQuestionBtn}</h2>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="block space-y-1.5">
                        <span className="block text-xs font-bold text-slate-700">{t.marketplace.category}</span>
                        <select
                          value={qaForm.category}
                          onChange={(e) => setQaForm((p) => ({ ...p, category: e.target.value }))}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          {QA_CATEGORY_OPTIONS.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block space-y-1.5 sm:col-span-2">
                        <span className="block text-xs font-bold text-slate-700">{t.farms.region}</span>
                        <input
                          type="text"
                          value={qaForm.region}
                          onChange={(e) => setQaForm((p) => ({ ...p, region: e.target.value }))}
                          placeholder={t.farms.region}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </label>
                    </div>
                    <label className="block space-y-1.5">
                      <span className="block text-xs font-bold text-slate-700">{t.services.subject}</span>
                      <input
                        type="text"
                        required
                        value={qaForm.title}
                        onChange={(e) => setQaForm((p) => ({ ...p, title: e.target.value }))}
                        placeholder={t.services.subject}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="block text-xs font-bold text-slate-700">{t.services.questionDetails}</span>
                      <textarea
                        rows={4}
                        required
                        value={qaForm.body}
                        onChange={(e) => setQaForm((p) => ({ ...p, body: e.target.value }))}
                        placeholder={t.services.questionDetails}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </label>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <label
                          title={t.common.uploadFileBtn}
                          aria-label={t.common.uploadFileBtn}
                          className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition ${
                            qaForm.attachmentUrl
                              ? 'border-brand-500 bg-emerald-50 text-brand-700'
                              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-emerald-50 hover:text-brand-700'
                          }`}
                        >
                          <Paperclip className="h-4 w-4" />
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            className="sr-only"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (!f) return;
                              try {
                                const up = await apiUpload(f, 'QA_ATTACHMENT');
                                setQaForm((p) => ({ ...p, attachmentUrl: up.url, attachmentName: f.name }));
                              } catch {
                                setFeedback({ type: 'err', text: t.common.networkError });
                              }
                            }}
                          />
                        </label>
                        {qaForm.attachmentUrl && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-900">
                            <Check className="h-3 w-3" />
                            <span className="truncate max-w-[140px]">{qaForm.attachmentName || t.common.fileUploaded}</span>
                            <button
                              type="button"
                              onClick={() => setQaForm((p) => ({ ...p, attachmentUrl: '', attachmentName: '' }))}
                              className="ml-0.5 text-emerald-700 hover:text-rose-700"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {qaQuestions.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setComposingPublic(false)}
                            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700"
                          >
                            {t.common.cancel}
                          </button>
                        )}
                        <button
                          type="submit"
                          disabled={creatingQa || !qaForm.title.trim() || !qaForm.body.trim()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {creatingQa ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                          <span>{t.common.submit}</span>
                        </button>
                      </div>
                    </div>
                    <InlineFeedback feedback={feedback} />
                  </form>
                </div>
              ) : !selectedQa ? (
                <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-sm text-slate-500">
                  <MessageSquareText className="h-8 w-8 text-slate-300" />
                  <p className="mt-2">{t.common.viewDetails}</p>
                </div>
              ) : (
                <>
                  <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-2">
                      <p className="text-xs font-bold text-brand-900">{selectedQa.question.author_name}</p>
                      <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                        {selectedQa.question.body}
                      </p>
                      {selectedQa.question.attachment_url && (
                        <AuthorizedAsset url={selectedQa.question.attachment_url} compact />
                      )}
                    </div>

                    {selectedQa.answers.map((ans) => {
                      const canAccept =
                        selectedQa.question.author_user_id === user?.id || activeRole === 'SUPER_ADMIN';
                      return (
                        <div
                          key={ans.id}
                          className={`rounded-2xl border p-4 text-sm ${
                            ans.is_accepted
                              ? 'border-emerald-300 bg-emerald-50/70'
                              : 'border-slate-200 bg-slate-50/70'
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
                                    await apiRequest(
                                      `/qa/questions/${selectedQa.question.id}/answers/${ans.id}/accept`,
                                      { method: 'POST' },
                                    );
                                    setFeedback({ type: 'ok', text: t.portals.acceptedAnswerBadge });
                                    await Promise.all([loadQaDetail(selectedQa.question.id), loadQaList()]);
                                  } catch (err) {
                                    setFeedback({
                                      type: 'err',
                                      text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError,
                                    });
                                  }
                                }}
                                className="rounded-lg border border-emerald-400 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-50"
                              >
                                {t.portals.acceptAnswerBtn}
                              </button>
                            )}
                          </div>
                          <div className="mt-2">
                            <MarkdownRenderer content={ans.body} />
                          </div>
                          {ans.attachment_url && (
                            <div className="mt-2">
                              <AuthorizedAsset url={ans.attachment_url} compact />
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {feedback && <InlineFeedback feedback={feedback} />}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitQaAnswer();
                    }}
                    className="border-t border-emerald-100 bg-white p-3 sm:p-4 space-y-2"
                  >
                    {qaAnswerUrl && (
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                          <Check className="h-3 w-3" />
                          <span>{t.common.fileUploaded}</span>
                          <button
                            type="button"
                            onClick={() => setQaAnswerUrl('')}
                            className="ml-0.5 text-emerald-700 hover:text-rose-700"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      </div>
                    )}
                    <div className="flex items-end gap-2">
                      <label
                        title={t.common.uploadFileBtn}
                        aria-label={t.common.uploadFileBtn}
                        className={`inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border transition ${
                          qaAnswerUrl
                            ? 'border-brand-500 bg-emerald-50 text-brand-700'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-emerald-50 hover:text-brand-700'
                        }`}
                      >
                        <Paperclip className="h-4 w-4" />
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          className="sr-only"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            try {
                              const up = await apiUpload(f, 'QA_ATTACHMENT');
                              setQaAnswerUrl(up.url);
                            } catch {
                              setFeedback({ type: 'err', text: t.common.networkError });
                            }
                          }}
                        />
                      </label>
                      <textarea
                        rows={1}
                        required
                        value={qaAnswerBody}
                        onChange={(e) => setQaAnswerBody(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            submitQaAnswer();
                          }
                        }}
                        placeholder={t.portals.messagePlaceholder}
                        className="min-w-0 flex-1 resize-none rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed focus:border-brand-600 focus:outline-none max-h-36"
                      />
                      <button
                        type="submit"
                        disabled={sendingQaAnswer || !qaAnswerBody.trim()}
                        className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-bold text-white shadow-sm hover:bg-brand-800 disabled:opacity-50"
                      >
                        {sendingQaAnswer ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        <span className="hidden sm:inline">{t.portals.postAnswerBtn}</span>
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </WorkspaceGuard>
  );
}
