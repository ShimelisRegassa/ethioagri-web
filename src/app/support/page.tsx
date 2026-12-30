'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Bot,
  CheckCircle2,
  Clock,
  Headphones,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { InlineFeedback, type InlineFeedbackState } from '@/components/InlineFeedback';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function SupportPage() {
  const { t, trError } = useI18n();
  const { user } = useAuth();

  const [form, setForm] = useState({
    name: user?.fullName || '',
    contact: user?.email || user?.phoneNumber || '',
    topic: 'ACCOUNT',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<InlineFeedbackState | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFeedback(null);
    setSubmitting(true);
    try {
      await apiRequest('/support/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          contact: form.contact.trim(),
          topic: form.topic,
          message: form.message.trim(),
        }),
      });
      setForm((p) => ({ ...p, message: '' }));
      setFeedback({ type: 'ok', text: t.supportPage.sentOk });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiClientError ? err.message || trError(err.code) : t.common.networkError,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Clean Header matching AI & Consultations */}
      <div className="rounded-2xl bg-gradient-to-r from-brand-900 via-brand-800 to-brand-700 p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Headphones className="h-4 w-4" />
            <span>{t.supportPage.badge}</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-extrabold">{t.supportPage.title}</h1>
          <p className="mt-1 max-w-2xl text-xs sm:text-sm text-emerald-100">{t.supportPage.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link
            href="/ai"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
          >
            <Bot className="h-4 w-4" />
            <span>{t.nav.aiAssistant}</span>
          </Link>
          {user && (
            <Link
              href="/complaints"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20"
            >
              <ShieldAlert className="h-4 w-4" />
              <span>{t.nav.complaints}</span>
            </Link>
          )}
        </div>
      </div>

      {/* Direct Contact Channels (Simple 3 Cards) */}
      <section className="grid gap-4 sm:grid-cols-3">
        <a
          href={`mailto:${t.home.footerEmail}`}
          className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-xs transition hover:border-brand-400 hover:shadow-sm space-y-1.5"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-brand-700">
            <Mail className="h-4 w-4" />
          </div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{t.supportPage.emailLabel}</p>
          <p className="text-sm font-extrabold text-slate-900 break-all">{t.home.footerEmail}</p>
        </a>

        <a
          href="https://t.me/Redeemed2334"
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-xs transition hover:border-brand-400 hover:shadow-sm space-y-1.5"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <MessageCircle className="h-4 w-4" />
          </div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{t.supportPage.telegramLabel}</p>
          <p className="text-sm font-extrabold text-slate-900">@Redeemed2334</p>
        </a>

        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-xs space-y-1.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <MapPin className="h-4 w-4" />
          </div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{t.supportPage.officeLabel}</p>
          <p className="text-sm font-extrabold text-slate-900">{t.home.footerLocationCity}</p>
          <p className="flex items-center gap-1 text-[11px] text-slate-500">
            <Clock className="h-3 w-3" />
            <span>{t.supportPage.hoursLabel}</span>
          </p>
        </div>
      </section>

      {/* Contact Form + Quick FAQs */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-2xl border border-emerald-100 bg-white p-6 shadow-xs space-y-4"
        >
          <h2 className="text-base font-extrabold text-slate-900">{t.supportPage.formTitle}</h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="block text-xs font-bold text-slate-700">{t.supportPage.nameLabel}</span>
              <input
                type="text"
                required
                minLength={2}
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-600 focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="block text-xs font-bold text-slate-700">{t.supportPage.contactLabel}</span>
              <input
                type="text"
                required
                minLength={3}
                value={form.contact}
                onChange={(e) => setForm((p) => ({ ...p, contact: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-600 focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="block text-xs font-bold text-slate-700">{t.supportPage.topicLabel}</span>
            <select
              value={form.topic}
              onChange={(e) => setForm((p) => ({ ...p, topic: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-brand-600 focus:outline-none"
            >
              <option value="ACCOUNT">Account / Login</option>
              <option value="VERIFICATION">Verification (Level 1–4)</option>
              <option value="PAYMENT">Payments & Receipts</option>
              <option value="MARKETPLACE">Marketplace & Orders</option>
              <option value="PARTNERSHIP">Partnership / Cooperative</option>
              <option value="OTHER">Other</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="block text-xs font-bold text-slate-700">{t.supportPage.messageLabel}</span>
            <textarea
              rows={4}
              required
              minLength={10}
              value={form.message}
              onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
              placeholder={t.supportPage.messagePlaceholder}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <InlineFeedback feedback={feedback} />
            <button
              type="submit"
              disabled={submitting || !form.name.trim() || !form.contact.trim() || form.message.trim().length < 10}
              className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-800 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              <span>{t.supportPage.sendBtn}</span>
            </button>
          </div>
        </form>

        <section className="lg:col-span-5 rounded-2xl border border-emerald-100 bg-white p-6 shadow-xs space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">{t.supportPage.faqTitle}</h2>
          <div className="space-y-3 text-xs">
            {[
              { q: t.supportPage.faq1Q, a: t.supportPage.faq1A },
              { q: t.supportPage.faq2Q, a: t.supportPage.faq2A },
              { q: t.supportPage.faq3Q, a: t.supportPage.faq3A },
            ].map((item) => (
              <div key={item.q} className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 space-y-1">
                <p className="flex items-start gap-1.5 font-bold text-slate-900">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" />
                  <span>{item.q}</span>
                </p>
                <p className="pl-5 leading-relaxed text-slate-600">{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
