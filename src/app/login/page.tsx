'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest } from '@/lib/api';
import { useAuth, type UserSession } from '@/lib/auth';

const DEMO_ACCOUNTS = [
  { role: 'FARMER', identifier: 'abebe.farmer@example.et', pass: 'Farmer@1234', focus: 'Farm, products, orders, payments, consultations' },
  { role: 'BUYER', identifier: 'tigist.buyer@example.et', pass: 'Buyer@1234', focus: 'Marketplace, purchases, agreements, payments' },
  { role: 'INPUT_SUPPLIER', identifier: 'supplier@example.et', pass: 'Supplier@1234', focus: 'Products, inventory, orders, deliveries' },
  { role: 'CONSULTANT', identifier: 'expert@example.et', pass: 'Expert@1234', focus: 'Questions, consultation requests, clients' },
  { role: 'TRANSPORT_PROVIDER', identifier: 'transport@example.et', pass: 'Transport@1234', focus: 'Vehicles, transport requests, deliveries' },
  { role: 'WAREHOUSE_PROVIDER', identifier: 'warehouse@example.et', pass: 'Warehouse@1234', focus: 'Facilities, storage bookings, inventory' },
  { role: 'MACHINERY_PROVIDER', identifier: 'machinery@example.et', pass: 'Machinery@1234', focus: 'Equipment, rentals, maintenance' },
  { role: 'COOPERATIVE_MANAGER', identifier: 'coop@example.et', pass: 'Coop@1234', focus: 'Members, collective products, group orders' },
  { role: 'SUPER_ADMIN', identifier: 'admin@ethioagri.example.et', pass: 'Admin@1234', focus: 'Users, verification, complaints, payments, jobs & website' },
] as const;

export default function LoginPage() {
  const { t, tr, trError } = useI18n();
  const { setSession } = useAuth();
  const router = useRouter();

  const [mode, setMode] = useState<'login' | 'forgot' | 'reset'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [issuedDevToken, setIssuedDevToken] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const data = await apiRequest<{ user: UserSession; accessToken: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password, ...(mfaCode ? { mfaCode } : {}) }),
      });
      setSession(data.user, data.accessToken);
      router.push('/dashboard');
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === 'MFA_REQUIRED') {
          setMfaRequired(true);
          const devIssue = err.details?.find((d) => d.issue?.startsWith('devMfa:'))?.issue;
          if (devIssue) {
            setInfoMsg(`MFA Code: ${devIssue.replace('devMfa:', '')}`);
          }
        }
        setErrorMsg(err.code === 'NETWORK_ERROR' ? t.common.networkError : trError(err.code));
      } else {
        setErrorMsg(t.common.networkError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ requested: boolean; devResetToken?: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ identifier }),
      });
      if (res.devResetToken) {
        setIssuedDevToken(res.devResetToken);
        setResetToken(res.devResetToken);
      }
      setMode('reset');
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? trError(err.code) : t.common.networkError);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, newPassword }),
      });
      setInfoMsg(t.auth.resetSuccess);
      setMode('login');
      setPassword('');
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? trError(err.code) : t.common.networkError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative w-full flex items-start overflow-hidden rounded-2xl border border-emerald-200/80 shadow-xl bg-gradient-to-br from-sky-100 via-emerald-50 to-emerald-900">
      {/* Full-page Scenic Agricultural Backdrop */}
      <img
        src="/images/auth-orchard-bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-left opacity-90"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-sky-100/85 via-sky-50/45 to-emerald-950/35 dark:from-[#07110c]/88 dark:via-[#0d1c14]/75 dark:to-[#07110c]/85" />
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-emerald-950/60 to-transparent" />

      <div className="relative z-10 mx-auto grid w-full max-w-5xl items-start gap-6 px-4 py-8 sm:px-6 sm:py-10 lg:grid-cols-12">
        {/* Left Side Text Positioned Cleanly */}
        <div className="flex flex-col items-center justify-center text-center lg:col-span-5 lg:mt-6 lg:items-start lg:text-left">
          <div className="inline-flex flex-col items-center lg:items-start rounded-2xl bg-white/65 dark:bg-[#122019]/90 backdrop-blur-md px-6 py-5 border border-white/80 dark:border-slate-700/80 shadow-sm">
            <svg viewBox="0 0 96 96" fill="none" className="h-16 w-16 drop-shadow-md" aria-hidden="true">
              <circle cx="48" cy="48" r="44" fill="#ffffff" fillOpacity="0.92" stroke="#15803d" strokeWidth="2.5" />
              <circle cx="58" cy="30" r="10" fill="#facc15" />
              <path d="M58 14v4M74 30h-4M69 19l-3 3M47 19l3 3" stroke="#eab308" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M22 64c12-10 28-12 52-4" stroke="#166534" strokeWidth="4" strokeLinecap="round" />
              <path d="M26 72c14-8 32-9 48-2" stroke="#65a30d" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M44 52c1-13-12-22-24-22 1 13 9 22 24 22Z" fill="#4d7c0f" />
              <path d="M47 50c2-14 13-25 26-25-1 14-10 25-26 25Z" fill="#15803d" />
            </svg>
            <h2 className="mt-3 text-xl font-extrabold leading-tight text-emerald-950 drop-shadow-sm">
              {t.auth.heroTitle}
            </h2>
            <p className="mt-1 text-xs font-bold tracking-wide text-emerald-900">
              {t.auth.heroMotto}
            </p>
            <div className="my-3 h-0.5 w-20 rounded-full bg-emerald-600/80" />
            <p className="max-w-xs text-base font-extrabold leading-snug text-emerald-950 drop-shadow-sm">
              {t.auth.heroBannerHeadline}
            </p>
          </div>
        </div>

        {/* Compact Modern Sign In Card */}
        <div className="lg:col-span-7 flex flex-col items-center lg:items-end space-y-3">
          <div className="w-full max-w-md rounded-2xl border border-emerald-100 bg-white/[0.98] dark:border-slate-700/80 dark:bg-[#122019]/95 p-5 sm:p-6 shadow-2xl backdrop-blur-sm">
        <h1 className="text-2xl font-bold text-slate-900">
          {mode === 'login' ? t.auth.loginTitle : mode === 'forgot' ? t.auth.forgotTitle : t.auth.resetTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {mode === 'login' ? t.auth.loginSubtitle : t.auth.forgotSubtitle}
        </p>

        {errorMsg && (
          <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-800">
            {errorMsg}
          </div>
        )}
        {infoMsg && (
          <div role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
            {infoMsg}
          </div>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label htmlFor="login-identifier" className="block text-sm font-semibold text-slate-700">{t.auth.identifierLabel}</label>
              <input
                id="login-identifier"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={t.auth.identifierPlaceholder}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-semibold text-slate-700">{t.auth.passwordLabel}</label>
              <div className="relative mt-1">
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm focus:border-brand-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="min-h-0 absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mfaRequired && (
              <div>
                <label htmlFor="login-mfa-code" className="block text-sm font-semibold text-amber-800">{t.portals.mfaPromptTitle}</label>
                <input
                  id="login-mfa-code"
                  type="text"
                  required
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder={t.portals.mfaPromptPlaceholder}
                  className="mt-1 w-full rounded-lg border border-amber-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {submitting ? t.common.loading : t.auth.loginBtn}
            </button>

            <div className="flex items-center justify-between text-xs">
              <button type="button" onClick={() => setMode('forgot')} className="font-semibold text-brand-700 hover:underline">
                {t.auth.forgotLink.replace(/\?/g, '')}
              </button>
              <Link href="/register" className="font-semibold text-brand-700 hover:underline">
                {t.nav.register}
              </Link>
            </div>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgot} className="mt-5 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700">{t.auth.identifierLabel}</label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={t.auth.identifierPlaceholder}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button type="submit" disabled={submitting} className="w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white">
              {t.auth.requestResetBtn}
            </button>
            <button type="button" onClick={() => setMode('login')} className="w-full text-xs font-semibold text-slate-600">
              {t.common.back}
            </button>
          </form>
        )}

        {mode === 'reset' && (
          <form onSubmit={handleReset} className="mt-5 space-y-4">
            {issuedDevToken && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p className="font-semibold">{t.auth.resetTokenIssued}</p>
                <code className="mt-1 block break-all font-mono">{issuedDevToken}</code>
              </div>
            )}
            <div>
              <label className="block text-sm font-semibold text-slate-700">{t.auth.recoveryTokenLabel}</label>
              <input
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700">{t.auth.newPasswordLabel}</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="mt-1 text-xs text-slate-500">{t.auth.passwordHint}</p>
            </div>
            <button type="submit" disabled={submitting} className="w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white">
              {t.auth.confirmResetBtn}
            </button>
          </form>
        )}
      </div>

      {/* Synthetic dev accounts helper (All 10 Stakeholder Portals) */}
      <div className="w-full max-w-md rounded-2xl border border-emerald-100 bg-white/95 p-4 text-xs text-slate-700 shadow-lg backdrop-blur-sm space-y-2.5">
        <div>
          <p className="font-bold text-slate-900">{t.auth.demoHeading}</p>
          <p className="mt-1 text-slate-600">{t.auth.demoNote}</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.identifier}
              type="button"
              onClick={() => {
                setMode('login');
                setIdentifier(acc.identifier);
                setPassword(acc.pass);
              }}
              className="flex flex-col items-start rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-left transition hover:bg-brand-50 hover:border-brand-400"
            >
              <span className="font-bold text-brand-900">{tr(t.roles as Record<string, string>, acc.role)}</span>
              <span className="text-[11px] text-slate-600 line-clamp-1">{acc.focus}</span>
              <span className="mt-0.5 font-mono text-[10px] text-slate-500">{acc.identifier}</span>
            </button>
          ))}
        </div>
      </div>
        </div>
      </div>
    </div>
  );
}
