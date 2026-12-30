'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bot,
  Camera,
  Check,
  Copy,
  Edit3,
  Loader2,
  Menu,
  MessageSquarePlus,
  Paperclip,
  RefreshCw,
  Send,
  Sparkles,
  Stethoscope,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { MarkdownRenderer } from '@/components/MarkdownRenderer';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest, apiStream, apiUpload } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface ConversationSummary {
  id: string;
  title: string;
  preferred_language: 'en' | 'om' | 'am';
  crop_context: string;
  last_message_at: string;
  message_count?: number;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  crop_code?: string | null;
  attachment_url?: string | null;
  provider?: string | null;
  model_used?: string | null;
  confidence_level?: 'LOW' | 'MODERATE' | 'HIGH' | null;
  recommend_expert_escalation?: boolean;
  created_at?: string;
}

interface AiStatusResponse {
  configured: boolean;
  provider: 'openai' | 'gemini' | null;
  model: string | null;
}

const TOPIC_OPTIONS = [
  'GENERAL',
  'TEFF',
  'MAIZE',
  'WHEAT',
  'BARLEY',
  'SORGHUM',
  'COFFEE',
  'HARICOT_BEAN',
  'SESAME',
  'POTATO',
  'ONION',
  'TOMATO',
  'LIVESTOCK',
  'SOIL_WATER',
  'AGRIBUSINESS',
  'PLATFORM_HELP',
] as const;

export default function AiAssistantPage() {
  const { t, lang, tr, trError } = useI18n();
  const { user, loading: authLoading } = useAuth();

  const [aiStatus, setAiStatus] = useState<AiStatusResponse | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loadingConvs, setLoadingConvs] = useState(false);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);

  const [cropContext, setCropContext] = useState<string>('GENERAL');
  const [symptomMode, setSymptomMode] = useState(false);
  const [inputText, setInputText] = useState('');
  const [imageName, setImageName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);

  const [sending, setSending] = useState(false);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [lastFailedAction, setLastFailedAction] = useState<(() => Promise<void>) | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const chatScrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const topicLabel = useCallback(
    (code: string) => {
      if (code === 'GENERAL') return t.aiPage.topicGeneral;
      if (code === 'LIVESTOCK') return t.aiPage.topicLivestock;
      if (code === 'SOIL_WATER') return t.aiPage.topicSoilWater;
      if (code === 'AGRIBUSINESS') return t.aiPage.topicAgribusiness;
      if (code === 'PLATFORM_HELP') return t.aiPage.topicPlatformHelp;
      if (code === 'BARLEY') return lang === 'am' ? 'ገብስ' : lang === 'om' ? 'Garbuu' : 'Barley';
      return tr(t.crops as Record<string, string>, code, code);
    },
    [lang, t, tr],
  );

  useEffect(() => {
    apiRequest<AiStatusResponse>('/ai/status')
      .then(setAiStatus)
      .catch(() => {});
  }, []);

  const loadConversations = useCallback(async () => {
    if (!user) {
      setConversations([]);
      return;
    }
    setLoadingConvs(true);
    try {
      const list = await apiRequest<ConversationSummary[]>('/ai/conversations');
      setConversations(list);
    } catch {
      // Keep UI usable
    } finally {
      setLoadingConvs(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading) {
      loadConversations();
    }
  }, [authLoading, loadConversations]);

  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, sending, streamingId]);

  const openConversation = async (convId: string) => {
    setErrMsg(null);
    setLastFailedAction(null);
    setLoadingThread(true);
    setSidebarOpen(false);
    try {
      const res = await apiRequest<{ conversation: ConversationSummary; messages: ChatMessage[] }>(
        `/ai/conversations/${convId}`,
      );
      setActiveConvId(res.conversation.id);
      setCropContext(res.conversation.crop_context || 'GENERAL');
      setMessages(res.messages);
    } catch (err) {
      setErrMsg(err instanceof ApiClientError ? trError(err.code) : t.common.networkError);
    } finally {
      setLoadingThread(false);
    }
  };

  const handleNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setErrMsg(null);
    setLastFailedAction(null);
    setSymptomMode(false);
    setImageName('');
    setImageUrl('');
    setSidebarOpen(false);
    textareaRef.current?.focus();
  };

  const handleRenameSubmit = async (convId: string) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    try {
      const updated = await apiRequest<ConversationSummary>(`/ai/conversations/${convId}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: trimmed }),
      });
      setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, title: updated.title } : c)));
    } catch (err) {
      setErrMsg(err instanceof ApiClientError ? trError(err.code) : t.common.networkError);
    } finally {
      setRenamingId(null);
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    try {
      await apiRequest(`/ai/conversations/${convId}`, { method: 'DELETE' });
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConvId === convId) {
        setActiveConvId(null);
        setMessages([]);
      }
    } catch (err) {
      setErrMsg(err instanceof ApiClientError ? trError(err.code) : t.common.networkError);
    }
  };

  const formatAiError = (err: unknown): string => {
    if (!(err instanceof ApiClientError)) return t.common.networkError;
    if (
      (err.code === 'VALIDATION_ERROR' ||
        err.code === 'AI_UPSTREAM_ERROR' ||
        err.code === 'AI_AUTH_ERROR' ||
        err.code === 'AI_RATE_LIMIT_EXCEEDED') &&
      err.message
    ) {
      return err.message;
    }
    return trError(err.code);
  };

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || sending) return;

    setErrMsg(null);
    setLastFailedAction(null);
    setSending(true);
    setInputText('');

    const runAction = async () => {
      setErrMsg(null);
      setSending(true);

      const tempUserId = `temp-u-${Date.now()}`;
      const tempAiId = `temp-a-${Date.now()}`;
      const attachedUrl = imageUrl || null;

      const userTurn: ChatMessage = {
        id: tempUserId,
        role: 'user',
        content: trimmed,
        crop_code: cropContext,
        attachment_url: attachedUrl,
      };
      const streamPlaceholder: ChatMessage = {
        id: tempAiId,
        role: 'assistant',
        content: '',
        crop_code: cropContext,
      };

      setMessages((prev) => [...prev, userTurn, streamPlaceholder]);
      setStreamingId(tempAiId);

      try {
        if (user) {
          let convId = activeConvId;
          if (!convId) {
            const created = await apiRequest<ConversationSummary>('/ai/conversations', {
              method: 'POST',
              body: JSON.stringify({
                preferredLanguage: lang,
                cropContext,
              }),
            });
            convId = created.id;
            setActiveConvId(convId);
            setConversations((prev) => [created, ...prev]);
          }

          const result = await apiStream<{
            conversation: ConversationSummary;
            userMessage: ChatMessage;
            assistantMessage: ChatMessage;
          }>(
            `/ai/conversations/${convId}/messages`,
            {
              content: trimmed,
              cropCode: cropContext,
              lang,
              mode: symptomMode ? 'symptom' : 'chat',
              attachmentUrl: attachedUrl,
              stream: true,
            },
            (chunk) => {
              setMessages((prev) =>
                prev.map((m) => (m.id === tempAiId ? { ...m, content: m.content + chunk } : m)),
              );
            },
          );

          setMessages((prev) =>
            prev.map((m) => {
              if (m.id === tempUserId) return result.userMessage;
              if (m.id === tempAiId) return result.assistantMessage;
              return m;
            }),
          );
          setConversations((prev) => {
            const others = prev.filter((c) => c.id !== result.conversation.id);
            return [result.conversation, ...others];
          });
          setImageName('');
          setImageUrl('');
        } else {
          const historyPayload = messages
            .filter((m): m is ChatMessage & { role: 'user' | 'assistant' } =>
              (m.role === 'user' || m.role === 'assistant') && Boolean(m.content),
            )
            .slice(-10)
            .map((m) => ({ role: m.role, content: m.content }));

          const res = await apiStream<{
            answerText: string;
            provider: string;
            model: string;
            confidenceLevel: 'LOW' | 'MODERATE' | 'HIGH';
            recommendExpertEscalation: boolean;
          }>(
            '/ai/ask',
            {
              cropCode: cropContext,
              question: trimmed,
              lang,
              history: historyPayload,
              stream: true,
            },
            (chunk) => {
              setMessages((prev) =>
                prev.map((m) => (m.id === tempAiId ? { ...m, content: m.content + chunk } : m)),
              );
            },
          );

          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAiId
                ? {
                    ...m,
                    content: res.answerText,
                    provider: res.provider,
                    model_used: res.model,
                    confidence_level: res.confidenceLevel,
                    recommend_expert_escalation: res.recommendExpertEscalation,
                  }
                : m,
            ),
          );
        }
      } catch (err) {
        setMessages((prev) => prev.filter((m) => m.id !== tempAiId && m.id !== tempUserId));
        setInputText(trimmed);
        setErrMsg(formatAiError(err));
        setLastFailedAction(() => runAction);
      } finally {
        setSending(false);
        setStreamingId(null);
      }
    };

    await runAction();
  };

  const handleRegenerate = async () => {
    if (sending) return;
    if (!user || !activeConvId) {
      const lastUser = [...messages].reverse().find((m) => m.role === 'user');
      if (lastUser) {
        setMessages((prev) => {
          const idx = prev.map((m) => m.role).lastIndexOf('assistant');
          return idx >= 0 ? prev.slice(0, idx) : prev;
        });
        await sendPrompt(lastUser.content);
      }
      return;
    }

    setErrMsg(null);
    setLastFailedAction(null);
    setSending(true);
    const lastAssistantIdx = messages.map((m) => m.role).lastIndexOf('assistant');
    const prevAssistant = lastAssistantIdx >= 0 ? messages[lastAssistantIdx] : null;
    const tempAiId = `temp-regen-${Date.now()}`;

    setMessages((prev) => {
      const base = lastAssistantIdx >= 0 ? prev.slice(0, lastAssistantIdx) : prev;
      return [...base, { id: tempAiId, role: 'assistant', content: '', crop_code: cropContext }];
    });
    setStreamingId(tempAiId);

    try {
      const result = await apiStream<{
        conversation: ConversationSummary;
        assistantMessage: ChatMessage;
      }>(
        `/ai/conversations/${activeConvId}/regenerate`,
        { lang, cropCode: cropContext, stream: true },
        (chunk) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === tempAiId ? { ...m, content: m.content + chunk } : m)),
          );
        },
      );

      setMessages((prev) => prev.map((m) => (m.id === tempAiId ? result.assistantMessage : m)));
    } catch (err) {
      setMessages((prev) => {
        const cleaned = prev.filter((m) => m.id !== tempAiId);
        return prevAssistant ? [...cleaned, prevAssistant] : cleaned;
      });
      setErrMsg(formatAiError(err));
    } finally {
      setSending(false);
      setStreamingId(null);
    }
  };

  const starterPrompts = useMemo(
    () => [
      { prompt: t.aiPage.promptSoil, crop: 'TEFF' },
      { prompt: t.aiPage.promptPest, crop: 'GENERAL' },
      { prompt: t.aiPage.promptFertilizer, crop: 'WHEAT' },
      { prompt: t.aiPage.promptIrrigation, crop: 'AGRIBUSINESS' },
      { prompt: t.aiPage.promptPlatform, crop: 'PLATFORM_HELP' },
    ],
    [t],
  );

  const escalationHref = useMemo(() => {
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
    const qs = new URLSearchParams({ crop: cropContext });
    if (lastUserMsg?.content) {
      qs.set('subject', `AI Escalation (${cropContext})`);
      qs.set('description', lastUserMsg.content.slice(0, 800));
    }
    return `/consultations?${qs.toString()}`;
  }, [cropContext, messages]);

  const activeConv = conversations.find((c) => c.id === activeConvId) || null;
  const lastAssistantId = [...messages].reverse().find((m) => m.role === 'assistant')?.id;

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="border-b border-emerald-100 p-3 space-y-2">
        <button
          type="button"
          onClick={handleNewChat}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-800"
        >
          <MessageSquarePlus className="h-4 w-4" />
          <span>{t.aiPage.newChat}</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          {t.aiPage.conversationsTitle}
        </p>

        {!user ? (
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 text-xs text-slate-700 space-y-2">
            <p>{t.aiPage.signInToSave}</p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800"
            >
              {t.nav.login}
            </Link>
          </div>
        ) : loadingConvs ? (
          <p className="px-2 py-3 text-xs text-slate-500">{t.common.loading}</p>
        ) : conversations.length === 0 ? (
          <p className="px-2 py-3 text-xs text-slate-500">{t.aiPage.noConversations}</p>
        ) : (
          <div className="space-y-1.5">
            {conversations.map((conv) => {
              const isActive = conv.id === activeConvId;
              const isRenaming = renamingId === conv.id;
              return (
                <div
                  key={conv.id}
                  className={`group rounded-xl border p-2.5 text-xs transition ${
                    isActive
                      ? 'border-brand-500 bg-emerald-50/80 text-brand-950'
                      : 'border-slate-100 bg-white text-slate-700 hover:border-emerald-200 hover:bg-slate-50'
                  }`}
                >
                  {isRenaming ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleRenameSubmit(conv.id);
                      }}
                      className="flex items-center gap-1"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onBlur={() => handleRenameSubmit(conv.id)}
                        className="min-w-0 flex-1 rounded border border-brand-400 bg-white px-2 py-1 text-xs"
                      />
                    </form>
                  ) : (
                    <div className="flex items-start justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => openConversation(conv.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate font-bold text-slate-900">{conv.title}</p>
                        <p className="mt-0.5 truncate text-[10px] text-slate-500">
                          {topicLabel(conv.crop_context || 'GENERAL')} ·{' '}
                          {conv.last_message_at?.slice(0, 10)}
                        </p>
                      </button>
                      <div className="flex shrink-0 items-center gap-0.5 opacity-80 group-hover:opacity-100">
                        <button
                          type="button"
                          aria-label={t.aiPage.renameAction}
                          title={t.aiPage.renameAction}
                          onClick={() => {
                            setRenamingId(conv.id);
                            setRenameDraft(conv.title);
                          }}
                          className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={t.aiPage.deleteAction}
                          title={t.aiPage.deleteAction}
                          onClick={() => handleDeleteConversation(conv.id)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="border-t border-emerald-100 p-3">
        <Link
          href={escalationHref}
          className="flex items-center justify-center gap-2 rounded-xl border border-brand-600 bg-white px-3 py-2 text-xs font-bold text-brand-700 hover:bg-emerald-50"
        >
          <Stethoscope className="h-4 w-4 shrink-0" />
          <span className="truncate">{t.aiPage.consultExpertBtn}</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {/* Compact Institutional Header */}
      <div className="rounded-2xl bg-gradient-to-r from-brand-900 via-brand-800 to-brand-700 p-5 sm:p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Bot className="h-4 w-4" />
            <span>{t.nav.aiAssistant}</span>
            {aiStatus?.configured && aiStatus.model && (
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-mono text-emerald-100">
                {aiStatus.model}
              </span>
            )}
          </div>
          <h1 className="mt-1.5 text-xl font-extrabold sm:text-2xl">{t.aiPage.title}</h1>
          <p className="mt-1 max-w-2xl text-xs sm:text-sm text-emerald-100">{t.aiPage.subtitle}</p>
        </div>
        <Link
          href={escalationHref}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white backdrop-blur-sm hover:bg-white/20"
        >
          <Stethoscope className="h-4 w-4" />
          <span>{t.aiPage.consultExpertBtn}</span>
        </Link>
      </div>

      {/* Unconfigured Provider Notice (honest, never faked) */}
      {aiStatus && !aiStatus.configured && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs sm:text-sm text-rose-900"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
          <p>{t.aiPage.unconfiguredNotice}</p>
        </div>
      )}

      {/* Mandatory Agronomy Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-950">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <p>{t.aiMessages.disclaimer}</p>
      </div>

      {/* Mobile Slide-Over Conversation Drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-[60] flex bg-slate-950/60 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        >
          <div
            className="h-full w-80 max-w-[85vw] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-emerald-100 px-4 py-3">
              <span className="text-sm font-extrabold text-slate-900">{t.aiPage.conversationsTitle}</span>
              <button
                type="button"
                aria-label="Close sidebar"
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="h-[calc(100%-53px)]">{sidebarContent}</div>
          </div>
        </div>
      )}

      {/* ChatGPT-Style Studio Container */}
      <div className="grid overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm lg:grid-cols-[280px_1fr] min-h-[580px] lg:h-[680px]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block border-r border-emerald-100 bg-slate-50/60 min-h-0">
          {sidebarContent}
        </aside>

        {/* Main Chat Panel */}
        <div className="flex min-w-0 flex-col min-h-0">
          {/* Chat Workspace Toolbar */}
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between border-b border-emerald-100 bg-slate-50/50 px-3 sm:px-4 py-2.5">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label={t.aiPage.conversationsTitle}
                className="inline-flex lg:hidden items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                <Menu className="h-4 w-4" />
                <span>{t.aiPage.conversationsTitle}</span>
              </button>
              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex lg:hidden items-center gap-1 rounded-lg bg-brand-700 px-2.5 py-1.5 text-xs font-bold text-white"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                <span>{t.aiPage.newChat}</span>
              </button>
              <span className="hidden sm:inline truncate max-w-[260px] text-xs font-bold text-slate-800">
                {activeConv ? activeConv.title : t.aiPage.newChat}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <span className="hidden sm:inline">{t.aiPage.topicLabel}:</span>
                <select
                  value={cropContext}
                  onChange={(e) => setCropContext(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                >
                  {TOPIC_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {topicLabel(c)}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={() => setSymptomMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                  symptomMode
                    ? 'border-amber-400 bg-amber-50 text-amber-900'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Stethoscope className="h-3.5 w-3.5" />
                <span>{t.services.aiDiagnosisTab}</span>
              </button>
            </div>
          </div>

          {/* Scrollable Message List */}
          <div ref={chatScrollRef} className="flex-1 overflow-y-auto bg-[#eef3ef]/60 p-4 sm:p-6 space-y-4">
            {loadingThread ? (
              <div className="flex items-center justify-center py-16 text-xs text-slate-500 gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-brand-700" />
                <span>{t.common.loading}</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="mx-auto max-w-2xl space-y-6 py-4">
                <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50/80 to-white dark:from-[#152b20] dark:to-[#122019] p-5 shadow-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white">
                      <Bot className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="text-sm font-extrabold text-slate-900">{t.aiPage.assistantLabel}</h2>
                      <p className="text-xs text-slate-600">{t.aiPage.welcomeMessage}</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                    <span>{t.aiPage.quickPromptsTitle}</span>
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {starterPrompts.map((item) => (
                      <button
                        key={item.prompt}
                        type="button"
                        disabled={sending}
                        onClick={() => {
                          setCropContext(item.crop);
                          sendPrompt(item.prompt);
                        }}
                        className="rounded-xl border border-emerald-100 bg-slate-50/70 p-3 text-left text-xs font-semibold text-slate-800 transition hover:border-brand-400 hover:bg-emerald-50/70 disabled:opacity-60"
                      >
                        {item.prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((m) => {
                const isUser = m.role === 'user';
                const isStreaming = m.id === streamingId;
                const isLastAssistant = !isUser && m.id === lastAssistantId;
                return (
                  <div
                    key={m.id}
                    className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        isUser ? 'bg-slate-800 text-white' : 'bg-brand-700 text-white'
                      }`}
                    >
                      {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                    </span>

                    <div
                      className={`min-w-0 max-w-[88%] sm:max-w-[82%] rounded-2xl p-3.5 sm:p-4 text-sm shadow-xs ${
                        isUser
                          ? 'rounded-br-sm bg-brand-700 text-white'
                          : 'rounded-bl-sm border border-slate-200 bg-white text-slate-800'
                      }`}
                    >
                      <div
                        className={`mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold ${
                          isUser ? 'text-emerald-200' : 'text-brand-800'
                        }`}
                      >
                        <span>
                          {isUser ? t.aiPage.youLabel : t.aiPage.assistantLabel}
                          {m.crop_code ? ` · ${topicLabel(m.crop_code)}` : ''}
                        </span>
                        {!isUser && m.model_used && (
                          <span className="font-mono text-[10px] font-normal text-slate-400">
                            {m.model_used}
                          </span>
                        )}
                      </div>

                      {isUser ? (
                        <div className="space-y-1.5">
                          <p className="whitespace-pre-wrap break-words leading-relaxed">{m.content}</p>
                          {m.attachment_url && (
                            <p className="text-xs text-emerald-200">📷 Crop photo attached</p>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {m.content ? (
                            <MarkdownRenderer content={m.content} />
                          ) : (
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-700" />
                              <span>{t.aiPage.thinkingLabel}</span>
                            </div>
                          )}

                          {isStreaming && m.content && (
                            <span className="inline-block h-3.5 w-1.5 animate-pulse bg-brand-600 align-middle" />
                          )}

                          {!isStreaming && m.content && (
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 text-[11px] text-slate-600">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(m.content).catch(() => {});
                                    setCopiedId(m.id);
                                    setTimeout(() => setCopiedId(null), 1600);
                                  }}
                                  className="inline-flex min-h-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                  {copiedId === m.id ? (
                                    <Check className="h-3 w-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  <span>{copiedId === m.id ? t.aiPage.copiedBtn : t.aiPage.copyBtn}</span>
                                </button>

                                {isLastAssistant && (
                                  <button
                                    type="button"
                                    disabled={sending}
                                    onClick={handleRegenerate}
                                    className="inline-flex min-h-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                                  >
                                    <RefreshCw className="h-3 w-3" />
                                    <span>{t.aiPage.regenerateBtn}</span>
                                  </button>
                                )}
                              </div>

                              {m.recommend_expert_escalation && (
                                <Link
                                  href={escalationHref}
                                  className="inline-flex min-h-0 items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 font-bold text-amber-900 hover:bg-amber-100"
                                >
                                  <Stethoscope className="h-3 w-3" />
                                  <span>{t.aiPage.consultExpertBtn}</span>
                                </Link>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {errMsg && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
              >
                <span>{errMsg}</span>
                {lastFailedAction && (
                  <button
                    type="button"
                    onClick={() => lastFailedAction()}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs font-bold text-rose-800 hover:bg-rose-100"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>{t.aiPage.retryBtn}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(inputText);
            }}
            className="border-t border-emerald-100 bg-white p-3 sm:p-4 space-y-2"
          >
            {imageName && (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-900">
                  <Camera className="h-3 w-3" />
                  <span className="truncate max-w-[200px]">{imageName}</span>
                  <button
                    type="button"
                    aria-label={t.common.cancel}
                    onClick={() => {
                      setImageName('');
                      setImageUrl('');
                    }}
                    className="ml-0.5 text-emerald-700 hover:text-rose-700"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              </div>
            )}

            <div className="flex items-end gap-2">
              {user && (
                <label
                  title={t.aiPage.uploadImageLabel}
                  aria-label={t.aiPage.uploadImageLabel}
                  className={`inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border transition ${
                    imageUrl
                      ? 'border-brand-500 bg-emerald-50 text-brand-700'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-emerald-50 hover:text-brand-700'
                  }`}
                >
                  {uploadingImg ? (
                    <Loader2 className="h-4 w-4 animate-spin text-brand-700" />
                  ) : (
                    <Paperclip className="h-4 w-4" />
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingImg}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      setImageName(f.name);
                      setUploadingImg(true);
                      setErrMsg(null);
                      try {
                        const up = await apiUpload(f, 'AI_DIAGNOSIS_IMAGE');
                        setImageUrl(up.url);
                      } catch (err) {
                        setImageUrl('');
                        setImageName('');
                        setErrMsg(err instanceof ApiClientError ? trError(err.code) : t.common.networkError);
                      } finally {
                        setUploadingImg(false);
                      }
                    }}
                    className="sr-only"
                  />
                </label>
              )}

              <textarea
                ref={textareaRef}
                rows={1}
                required
                maxLength={2000}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendPrompt(inputText);
                  }
                }}
                placeholder={t.aiPage.composerPlaceholder}
                className="min-w-0 flex-1 resize-none rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed focus:border-brand-600 focus:outline-none max-h-36"
              />
              <button
                type="submit"
                disabled={sending || !inputText.trim()}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-bold text-white shadow-sm hover:bg-brand-800 disabled:opacity-50"
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                <span className="hidden sm:inline">{t.common.submit}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
