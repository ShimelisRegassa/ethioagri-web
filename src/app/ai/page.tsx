'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Bot, Camera, Send, Sparkles, Stethoscope, User } from 'lucide-react';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest, apiUpload } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  cropCode?: string;
  text?: string;
  answerText?: string;
  responseKey?: string;
  confidence?: string;
  escalate?: boolean;
  imageName?: string;
}

const AI_KEY_MAP: Record<string, keyof ReturnType<typeof useI18n>['t']['aiMessages']> = {
  'ai.guidance.general': 'guidanceGeneral',
  'ai.guidance.fertilizer': 'guidanceFertilizer',
  'ai.guidance.pest': 'guidancePest',
  'ai.guidance.irrigation': 'guidanceIrrigation',
  'ai.guidance.soil': 'guidanceSoil',
  'ai.guidance.rotation': 'guidanceRotation',
  'ai.guidance.off_topic': 'guidanceOffTopic',
  'ai.diag.unknown': 'diagUnknown',
  'ai.diag.rust_risk': 'diagRustRisk',
  'ai.diag.blight_risk': 'diagBlightRisk',
  'ai.diag.armyworm_risk': 'diagArmywormRisk',
};

const CROPS = ['TEFF', 'MAIZE', 'WHEAT', 'SORGHUM', 'COFFEE', 'HARICOT_BEAN', 'SESAME', 'POTATO', 'ONION', 'TOMATO'] as const;

export default function AiAssistantPage() {
  const { t, lang, tr, trError } = useI18n();
  const { user } = useAuth();
  const [mode, setMode] = useState<'ask' | 'diag'>('ask');
  const [cropCode, setCropCode] = useState<string>('TEFF');
  const [inputText, setInputText] = useState('');
  const [imageName, setImageName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  const sendPrompt = async (promptText: string, overrideMode = mode) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setErrMsg(null);
    setLoading(true);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      cropCode,
      text: trimmed,
      imageName: overrideMode === 'diag' && imageName ? imageName : undefined,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputText('');

    try {
      if (overrideMode === 'ask') {
        const res = await apiRequest<{
          guidanceKey: string;
          answerText?: string;
          confidenceLevel: string;
          recommendExpertEscalation: boolean;
        }>('/ai/ask', {
          method: 'POST',
          body: JSON.stringify({ cropCode, question: trimmed, lang }),
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            sender: 'ai',
            cropCode,
            responseKey: res.guidanceKey,
            answerText: res.answerText,
            confidence: res.confidenceLevel,
            escalate: res.recommendExpertEscalation,
          },
        ]);
      } else {
        const res = await apiRequest<{
          conditionKey: string;
          confidenceLevel: string;
          escalatedToExpertRecommended: boolean;
        }>('/ai/crop-diagnosis', {
          method: 'POST',
          body: JSON.stringify({
            cropCode,
            symptoms: trimmed,
            imageRef: imageUrl || imageName || undefined,
          }),
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            sender: 'ai',
            cropCode,
            responseKey: res.conditionKey,
            confidence: res.confidenceLevel,
            escalate: res.escalatedToExpertRecommended,
          },
        ]);
      }
    } catch (err) {
      setErrMsg(err instanceof ApiClientError ? trError(err.code) : t.common.networkError);
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts = [
    t.aiPage.promptFertilizer,
    t.aiPage.promptPest,
    t.aiPage.promptSoil,
    t.aiPage.promptIrrigation,
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-brand-900 via-brand-800 to-brand-700 p-6 text-white shadow-md">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
          <Bot className="h-4 w-4" />
          <span>{t.nav.aiAssistant}</span>
        </div>
        <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">{t.aiPage.title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-emerald-100">{t.aiPage.subtitle}</p>
      </div>

      {/* Mandatory Preliminary Disclaimer (SRS 3.5 & D08) */}
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs sm:text-sm text-amber-950">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <p>{t.aiMessages.disclaimer}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Sidebar: Mode, Crop & Quick Prompts */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('ask')}
                className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                  mode === 'ask' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t.services.aiQuestionTab}
              </button>
              <button
                type="button"
                onClick={() => setMode('diag')}
                className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                  mode === 'diag' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t.services.aiDiagnosisTab}
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">{t.farms.cropLabel}</label>
              <select
                value={cropCode}
                onChange={(e) => setCropCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {CROPS.map((c) => (
                  <option key={c} value={c}>
                    {tr(t.crops as Record<string, string>, c)}
                  </option>
                ))}
              </select>
            </div>

            {mode === 'diag' && (
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <Camera className="h-3.5 w-3.5 text-brand-700" />
                  <span>{t.aiPage.uploadImageLabel}</span>
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setImageName(f.name);
                    if (user) {
                      setUploadingImg(true);
                      setErrMsg(null);
                      try {
                        const up = await apiUpload(f, 'AI_DIAGNOSIS_IMAGE');
                        setImageUrl(up.url);
                      } catch (err) {
                        setImageUrl('');
                        setErrMsg(err instanceof ApiClientError ? trError(err.code) : t.common.networkError);
                      } finally {
                        setUploadingImg(false);
                      }
                    }
                  }}
                  className="mt-1 w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand-800"
                />
                {uploadingImg && <p className="mt-1 text-[11px] text-slate-500">{t.common.uploading}</p>}
                {imageUrl && <p className="mt-1 text-[11px] text-emerald-700 font-medium">{t.common.fileUploaded}</p>}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm space-y-2.5">
            <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              <span>{t.aiPage.quickPromptsTitle}</span>
            </h2>
            <div className="space-y-2">
              {quickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => sendPrompt(qp, 'ask')}
                  className="w-full rounded-xl border border-emerald-100 bg-brand-50/50 p-2.5 text-left text-xs font-medium text-brand-900 transition hover:bg-brand-100"
                >
                  {qp}
                </button>
              ))}
            </div>
          </div>

          <Link
            href={(() => {
              const lastUserMsg = [...messages].reverse().find((m) => m.sender === 'user');
              const qs = new URLSearchParams({ crop: cropCode });
              if (lastUserMsg?.text) {
                qs.set('subject', `AI Escalation (${cropCode})`);
                qs.set('description', lastUserMsg.text);
              }
              return `/consultations?${qs.toString()}`;
            })()}
            className="flex items-center justify-center gap-2 rounded-xl border border-brand-600 bg-white px-4 py-2.5 text-xs font-bold text-brand-700 hover:bg-brand-50"
          >
            <Stethoscope className="h-4 w-4" />
            <span>{t.aiPage.consultExpertBtn}</span>
          </Link>
        </div>

        {/* Right Chat Window */}
        <div className="lg:col-span-2 flex flex-col justify-between rounded-2xl border border-emerald-100 bg-white shadow-sm min-h-[460px]">
          <div className="flex-1 space-y-4 overflow-y-auto p-5 max-h-[520px]">
            {/* Welcome bubble */}
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                <Bot className="h-4 w-4" />
              </span>
              <div className="rounded-2xl rounded-tl-none border border-emerald-100 bg-brand-50/60 p-3.5 text-sm text-slate-800">
                <p className="text-[11px] font-bold text-brand-800 mb-1">{t.aiPage.assistantLabel}</p>
                <p>{t.aiPage.welcomeMessage}</p>
              </div>
            </div>

            {messages.map((m) => (
              <div key={m.id} className={`flex items-start gap-3 ${m.sender === 'user' ? 'flex-row-reverse' : ''}`}>
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    m.sender === 'user' ? 'bg-slate-800 text-white' : 'bg-brand-600 text-white'
                  }`}
                >
                  {m.sender === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </span>

                <div
                  className={`min-w-0 max-w-[85%] break-words rounded-2xl p-3.5 text-sm ${
                    m.sender === 'user'
                      ? 'rounded-tr-none bg-brand-700 text-white'
                      : 'rounded-tl-none border border-emerald-100 bg-slate-50 text-slate-800'
                  }`}
                >
                  <p className={`text-[11px] font-bold mb-1 ${m.sender === 'user' ? 'text-emerald-200' : 'text-brand-800'}`}>
                    {m.sender === 'user' ? t.aiPage.youLabel : t.aiPage.assistantLabel} ·{' '}
                    {tr(t.crops as Record<string, string>, m.cropCode || 'GENERAL')}
                  </p>
                  {m.sender === 'user' ? (
                    <>
                      <p>{m.text}</p>
                      {m.imageName && <p className="mt-1 text-xs text-emerald-200">📷 {m.imageName}</p>}
                    </>
                  ) : (
                    <div className="space-y-2">
                      <p className="font-medium leading-relaxed whitespace-pre-line">
                        {m.answerText || t.aiMessages[AI_KEY_MAP[m.responseKey || ''] || 'guidanceGeneral']}
                      </p>
                      <p className="text-xs text-slate-600">
                        {t.services.aiConfidence}:{' '}
                        <strong>
                          {m.confidence === 'HIGH'
                            ? t.aiMessages.confidenceHIGH
                            : m.confidence === 'MODERATE'
                              ? t.aiMessages.confidenceMODERATE
                              : t.aiMessages.confidenceLOW}
                        </strong>
                      </p>
                      {m.escalate && (
                        <p className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs font-semibold text-amber-950">
                          {t.services.aiEscalateTip}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && <p className="text-xs text-slate-500">{t.common.loading}</p>}
            {errMsg && <p className="text-xs font-semibold text-rose-700">{errMsg}</p>}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(inputText);
            }}
            className="flex gap-2 border-t border-slate-100 p-4"
          >
            <input
              type="text"
              required
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={mode === 'ask' ? t.services.aiQuestionPlaceholder : t.services.aiSymptomsPlaceholder}
              className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">{t.common.submit}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
