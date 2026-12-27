'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  CheckCircle2,
  ChevronRight,
  Globe,
  KeyRound,
  Phone,
  Settings,
  Shield,
} from 'lucide-react';
import { useI18n, type SupportedLang } from '@/i18n';
import { ApiClientError, apiRequest } from '@/lib/api';
import { useAuth, type UserSession } from '@/lib/auth';

interface NotifPrefs {
  inApp: boolean;
  sms: boolean;
  email: boolean;
}

type SettingsActionKey = 'language' | 'notifications' | 'password' | 'phone' | 'mfa';

export default function SettingsPage() {
  const { t, lang, setLang, trError } = useI18n();
  const { user, setSession, refreshUser, logout } = useAuth();

  const [activeAction, setActiveAction] = useState<SettingsActionKey>('language');
  const [notifPrefs, setNotifPrefs] = useState<NotifPrefs>({ inApp: true, sms: false, email: false });
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [devMfaCode, setDevMfaCode] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadPrefs = useCallback(async () => {
    if (!user) return;
    const prefs = await apiRequest<NotifPrefs>('/notifications/preferences').catch(() => ({
      inApp: true,
      sms: false,
      email: false,
    }));
    setNotifPrefs(prefs);
  }, [user]);

  useEffect(() => {
    loadPrefs();
  }, [loadPrefs]);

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

  const handleLanguageChange = async (next: SupportedLang) => {
    setLang(next);
    setMsg(null);
    try {
      await apiRequest('/auth/me/language', {
        method: 'PATCH',
        body: JSON.stringify({ preferredLanguage: next }),
      });
      await refreshUser();
      setMsg({ type: 'ok', text: `${t.common.languageLabel}: ${t.languages[next]}` });
    } catch {
      setMsg({ type: 'ok', text: `${t.common.languageLabel}: ${t.languages[next]}` });
    }
  };

  const handleTogglePref = async (key: keyof NotifPrefs) => {
    const next = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(next);
    try {
      const saved = await apiRequest<NotifPrefs>('/notifications/preferences', {
        method: 'PUT',
        body: JSON.stringify(next),
      });
      setNotifPrefs(saved);
      setMsg({ type: 'ok', text: t.profile.notifPrefsTitle });
    } catch {
      setNotifPrefs(notifPrefs);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setMsg({ type: 'ok', text: t.profile.passwordChangedOk });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleVerifyPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const updated = await apiRequest<UserSession>('/auth/verify-phone', {
        method: 'POST',
        body: JSON.stringify({ code: otpCode }),
      });
      setSession(updated);
      setOtpCode('');
      setMsg({ type: 'ok', text: t.common.verified });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleEnableMfa = async () => {
    setMsg(null);
    try {
      const res = await apiRequest<{ mfaEnabled: boolean; devMfaCode?: string }>('/auth/mfa/enable', {
        method: 'POST',
      });
      if (res.devMfaCode) setDevMfaCode(res.devMfaCode);
      await refreshUser();
      setMsg({ type: 'ok', text: t.profile.mfaEnabledBadge });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const menuActions: { key: SettingsActionKey; label: string; Icon: typeof Globe; badge?: string }[] = [
    { key: 'language', label: t.common.languageLabel, Icon: Globe, badge: t.languages[lang] },
    { key: 'notifications', label: t.profile.notifPrefsTitle, Icon: Bell },
    { key: 'password', label: t.profile.changePasswordTitle, Icon: KeyRound },
    { key: 'phone', label: t.profile.phoneVerificationTitle, Icon: Phone, badge: user.phoneVerified ? t.common.verified : undefined },
    { key: 'mfa', label: t.profile.mfaTitle, Icon: Shield, badge: user.mfaEnabled ? 'ON' : undefined },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-700 border border-emerald-100">
            <Settings className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{t.portals.settingsTitle}</h1>
            <p className="mt-1 text-sm text-slate-600">{t.portals.settingsSubtitle}</p>
          </div>
        </div>
        <Link href="/profile" className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-emerald-50">
          {t.nav.profile}
        </Link>
      </div>

      {msg && (
        <div className={`rounded-xl border p-3.5 text-sm font-medium ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
          {msg.text}
        </div>
      )}

      {/* Modern Split Settings Layout: Left Action Menu -> Right Focused Panel */}
      <div className="grid gap-6 md:grid-cols-12">
        <div className="md:col-span-4 rounded-2xl border border-emerald-100 bg-white p-3 shadow-sm space-y-1.5 h-fit">
          {menuActions.map(({ key, label, Icon, badge }) => {
            const selected = activeAction === key;
            return (
              <button
                key={key}
                type="button"
                data-testid={`settings-btn-${key}`}
                onClick={() => {
                  setMsg(null);
                  setActiveAction(key);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-3 text-left text-xs font-bold transition ${
                  selected
                    ? 'bg-brand-700 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-emerald-50/70'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {badge && (
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${selected ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'}`}>
                      {badge}
                    </span>
                  )}
                  <ChevronRight className="h-3.5 w-3.5 opacity-70" />
                </span>
              </button>
            );
          })}
        </div>

        <div className="md:col-span-8 rounded-2xl border border-emerald-100 bg-white p-6 sm:p-8 shadow-sm min-h-[300px]">
          {activeAction === 'language' && (
            <div className="space-y-5">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                <Globe className="h-5 w-5 text-brand-700" />
                <h2 className="text-lg font-bold text-slate-900">{t.common.languageLabel}</h2>
              </div>
              <p className="text-sm text-slate-600">{t.common.selectLanguage}</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {(['en', 'om', 'am'] as SupportedLang[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleLanguageChange(code)}
                    className={`rounded-2xl border p-4 text-sm font-bold transition ${
                      lang === code
                        ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-emerald-50'
                    }`}
                  >
                    {t.languages[code]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeAction === 'notifications' && (
            <div className="space-y-5">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                <Bell className="h-5 w-5 text-brand-700" />
                <h2 className="text-lg font-bold text-slate-900">{t.profile.notifPrefsTitle}</h2>
              </div>
              <div className="space-y-3">
                <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 text-sm font-semibold text-slate-800 cursor-pointer">
                  <span>{t.profile.inAppNotifs}</span>
                  <input type="checkbox" checked={notifPrefs.inApp} onChange={() => handleTogglePref('inApp')} className="h-4 w-4 shrink-0 accent-brand-600" />
                </label>
                <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 text-sm font-semibold text-slate-800 cursor-pointer">
                  <span>{t.profile.smsNotifs}</span>
                  <input type="checkbox" checked={notifPrefs.sms} onChange={() => handleTogglePref('sms')} className="h-4 w-4 shrink-0 accent-brand-600" />
                </label>
                <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 text-sm font-semibold text-slate-800 cursor-pointer">
                  <span>{t.profile.emailNotifs}</span>
                  <input type="checkbox" checked={notifPrefs.email} onChange={() => handleTogglePref('email')} className="h-4 w-4 shrink-0 accent-brand-600" />
                </label>
              </div>
            </div>
          )}

          {activeAction === 'password' && (
            <form onSubmit={handleChangePassword} className="space-y-5 max-w-md">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                <KeyRound className="h-5 w-5 text-brand-700" />
                <h2 className="text-lg font-bold text-slate-900">{t.profile.changePasswordTitle}</h2>
              </div>
              <div className="space-y-3">
                <div>
                  <label htmlFor="settings-current-password" className="mb-1 block text-xs font-semibold text-slate-700">
                    {t.profile.currentPasswordLabel}
                  </label>
                  <input
                    id="settings-current-password"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder={t.profile.currentPasswordLabel}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="settings-new-password" className="mb-1 block text-xs font-semibold text-slate-700">
                    {t.auth.newPasswordLabel}
                  </label>
                  <input
                    id="settings-new-password"
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t.auth.newPasswordLabel}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
              <button type="submit" className="rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-700">
                {t.profile.changePasswordBtn}
              </button>
            </form>
          )}

          {activeAction === 'phone' && (
            <div className="space-y-5 max-w-md">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                <Phone className="h-5 w-5 text-brand-700" />
                <h2 className="text-lg font-bold text-slate-900">{t.profile.phoneVerificationTitle}</h2>
              </div>
              <p className="text-sm text-slate-600">{user.phoneNumber}</p>
              {user.phoneVerified ? (
                <p className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t.common.verified}</span>
                </p>
              ) : (
                <form onSubmit={handleVerifyPhone} className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label htmlFor="settings-phone-otp" className="mb-1 block text-xs font-semibold text-slate-700">
                      {t.profile.otpPlaceholder}
                    </label>
                    <input
                      id="settings-phone-otp"
                      type="text"
                      required
                      placeholder={t.profile.otpPlaceholder}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <button type="submit" className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white">
                    {t.profile.verifyPhoneBtn}
                  </button>
                </form>
              )}
            </div>
          )}

          {activeAction === 'mfa' && (
            <div className="space-y-5 max-w-md">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                <Shield className="h-5 w-5 text-brand-700" />
                <h2 className="text-lg font-bold text-slate-900">{t.profile.mfaTitle}</h2>
              </div>
              {user.mfaEnabled ? (
                <div className="space-y-2">
                  <p className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-700">
                    <KeyRound className="h-4 w-4" />
                    <span>{t.profile.mfaEnabledBadge}</span>
                  </p>
                  {devMfaCode && <p className="font-mono text-xs text-slate-600">OTP: {devMfaCode}</p>}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleEnableMfa}
                  className="rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
                >
                  {t.profile.enableMfaBtn}
                </button>
              )}
              <div className="border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={async () => {
                    setMsg(null);
                    try {
                      await apiRequest('/auth/logout-all', { method: 'POST' });
                      await logout();
                    } catch (err) {
                      setMsg({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                    }
                  }}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  Log out from all devices
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
