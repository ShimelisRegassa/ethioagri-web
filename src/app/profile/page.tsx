'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  Bell,
  Building2,
  Camera,
  CheckCircle2,
  Edit3,
  KeyRound,
  Landmark,
  LogOut,
  Phone,
  Shield,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useI18n, type SupportedLang } from '@/i18n';
import { ApiClientError, apiRequest, apiUpload, resolveAssetUrl, setAccessToken } from '@/lib/api';
import { useAuth, type UserSession } from '@/lib/auth';
import { getActiveRole, isStaffPortalRole } from '@/lib/workspaces';
import { AuthorizedAsset } from '@/components/AuthorizedAsset';
import { InlineFeedback, type InlineFeedbackState } from '@/components/InlineFeedback';
import { StatusBadge } from '@/components/StatusBadge';

interface LoginActivityRow {
  id: string;
  identifier: string;
  success: boolean;
  failure_reason: string | null;
  created_at: string;
}

interface UnifiedHistoryRow {
  id: string;
  kind: string;
  detail: string;
  status: string;
  created_at: string;
}

interface NotifPrefs {
  inApp: boolean;
  sms: boolean;
  email: boolean;
}

interface FullProfilePayload {
  user: UserSession;
  farmerProfile?: Record<string, unknown> | null;
  buyerProfile?: Record<string, unknown> | null;
  supplierProfile?: Record<string, unknown> | null;
  expertProfile?: Record<string, unknown> | null;
  cooperativeProfile?: Record<string, unknown> | null;
  transportProfile?: Record<string, unknown> | null;
  warehouseProfile?: Record<string, unknown> | null;
  machineryProfile?: Record<string, unknown> | null;
}

type ProfileTab = 'overview' | 'verification' | 'security' | 'activity';

const STAKEHOLDER_PROFILE_ROLES = [
  'FARMER',
  'BUYER',
  'INPUT_SUPPLIER',
  'SUPPLIER',
  'TRANSPORT_PROVIDER',
  'WAREHOUSE_PROVIDER',
  'MACHINERY_PROVIDER',
  'CONSULTANT',
  'EXPERT',
  'COOPERATIVE_MANAGER',
];

export default function ProfilePage() {
  const { t, tr, trError, setLang } = useI18n();
  const { user, setSession, refreshUser, switchWorkspace } = useAuth();
  const router = useRouter();
  const activeRole = getActiveRole(user);
  const isStaff = isStaffPortalRole(activeRole);

  const [tab, setTab] = useState<ProfileTab>('overview');
  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const [fullNameInput, setFullNameInput] = useState(user?.fullName || '');
  const [emailInput, setEmailInput] = useState(user?.email || '');
  const [bioInput, setBioInput] = useState(user?.bio || '');
  const [langInput, setLangInput] = useState<SupportedLang>(user?.preferredLanguage || 'en');
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user?.avatarUrl || null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [otpCode, setOtpCode] = useState('');
  const [devMfaCode, setDevMfaCode] = useState<string | null>(null);
  const [evidenceSummary, setEvidenceSummary] = useState('');
  const [docRef, setDocRef] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [targetLevel, setTargetLevel] = useState('3');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [roleForm, setRoleForm] = useState({
    businessName: '',
    location: '',
    description: '',
    licenseRef: '',
    serviceRegions: '',
    region: 'Oromia',
    zone: '',
    woreda: '',
    kebele: '',
    farmName: '',
    experienceYears: '0',
    qualifications: '',
    specialization: '',
    capacityTons: '0',
    equipmentTypes: '',
    vehicleTypes: '',
    representativeName: '',
    phoneNumber: '',
  });

  const [verifFeedback, setVerifFeedback] = useState<InlineFeedbackState | null>(null);

  const [notifPrefs, setNotifPrefs] = useState<NotifPrefs>({ inApp: true, sms: false, email: false });
  const [activity, setActivity] = useState<LoginActivityRow[]>([]);
  const [history, setHistory] = useState<UnifiedHistoryRow[]>([]);
  const [historyTab, setHistoryTab] = useState<'UNIFIED' | 'LOGINS'>('UNIFIED');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadExtra = useCallback(async () => {
    if (!user) return;
    const [act, hist, full, prefs] = await Promise.all([
      apiRequest<LoginActivityRow[]>('/profiles/me/activity').catch(() => []),
      apiRequest<UnifiedHistoryRow[]>('/profiles/me/history').catch(() => []),
      apiRequest<FullProfilePayload>('/profiles/me/role-profile').catch(() => null),
      apiRequest<NotifPrefs>('/notifications/preferences').catch(() => ({ inApp: true, sms: false, email: false })),
    ]);
    setActivity(act);
    setHistory(hist);
    setNotifPrefs(prefs);

    if (full) {
      const fp = full.farmerProfile || {};
      const bp = full.buyerProfile || {};
      const sp = full.supplierProfile || {};
      const ep = full.expertProfile || {};
      const cp = full.cooperativeProfile || {};
      const tp = full.transportProfile || {};
      const wp = full.warehouseProfile || {};
      const mp = full.machineryProfile || {};
      const pick = (obj: Record<string, unknown>, key: string) => (typeof obj[key] === 'string' ? (obj[key] as string) : '');

      setRoleForm((prev) => ({
        ...prev,
        farmName: pick(fp, 'farm_name'),
        region: pick(fp, 'region') || 'Oromia',
        zone: pick(fp, 'zone'),
        woreda: pick(fp, 'woreda'),
        kebele: pick(fp, 'kebele'),
        experienceYears: String(fp.experience_years ?? ep.experience_years ?? 0),
        businessName:
          pick(sp, 'business_name') ||
          pick(bp, 'business_name') ||
          pick(tp, 'business_name') ||
          pick(mp, 'business_name') ||
          pick(wp, 'facility_name') ||
          pick(cp, 'cooperative_name') ||
          user.fullName,
        location:
          pick(sp, 'location') ||
          pick(bp, 'location') ||
          pick(tp, 'business_location') ||
          pick(mp, 'business_location') ||
          pick(wp, 'location') ||
          pick(cp, 'location'),
        description:
          pick(sp, 'description') ||
          pick(tp, 'description') ||
          pick(wp, 'description') ||
          pick(mp, 'description') ||
          pick(cp, 'description') ||
          pick(ep, 'bio'),
        licenseRef: pick(sp, 'license_ref') || pick(wp, 'license_ref'),
        serviceRegions:
          pick(sp, 'service_regions') ||
          pick(tp, 'service_regions') ||
          pick(mp, 'service_regions') ||
          pick(ep, 'service_regions'),
        qualifications: pick(ep, 'qualifications'),
        specialization: pick(ep, 'specialization'),
        capacityTons: String(wp.capacity_tons ?? 0),
        equipmentTypes: pick(mp, 'equipment_types'),
        vehicleTypes: pick(tp, 'vehicle_types'),
        representativeName: pick(cp, 'representative_name'),
        phoneNumber: pick(bp, 'phone_number'),
      }));
    }
  }, [user]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const qp = new URLSearchParams(window.location.search).get('tab');
      if (qp && ['overview', 'verification', 'security', 'activity'].includes(qp)) {
        setTab(qp as ProfileTab);
      }
    }
    loadExtra();
    if (user) {
      setFullNameInput(user.fullName || '');
      setEmailInput(user.email || '');
      setBioInput(user.bio || '');
      setLangInput(user.preferredLanguage || 'en');
      setAvatarPreview(user.avatarUrl ?? null);
    }
  }, [loadExtra, user]);

  if (!user) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
        <p className="text-sm">{t.errors.UNAUTHORIZED}</p>
        <Link href="/login" className="mt-3 inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-bold text-white">
          {t.nav.login}
        </Link>
      </div>
    );
  }

  const handleAvatarUpload = async (file: File) => {
    setUploadingAvatar(true);
    setMsg(null);
    try {
      const uploaded = await apiUpload(file, 'PROFILE_AVATAR');
      setAvatarPreview(uploaded.url);
      await apiRequest('/profiles/me', {
        method: 'PATCH',
        body: JSON.stringify({ avatarUrl: uploaded.url }),
      });
      await refreshUser();
      setMsg({ type: 'ok', text: t.portals.profileUpdated });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setMsg(null);
    try {
      setAvatarPreview(null);
      await apiRequest('/profiles/me', { method: 'PATCH', body: JSON.stringify({ avatarUrl: null }) });
      await refreshUser();
      setMsg({ type: 'ok', text: t.portals.profileUpdated });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleSaveEditProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEdit(true);
    setMsg(null);
    try {
      await apiRequest('/profiles/me', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: fullNameInput,
          email: emailInput.trim() || null,
          bio: bioInput,
          preferredLanguage: langInput,
          avatarUrl: avatarPreview,
        }),
      });
      setLang(langInput);

      if (STAKEHOLDER_PROFILE_ROLES.includes(activeRole || '')) {
        await apiRequest('/profiles/me/role-profile', {
          method: 'PUT',
          body: JSON.stringify({
            ...roleForm,
            facilityName: roleForm.businessName,
            cooperativeName: roleForm.businessName,
            businessLocation: roleForm.location,
            bio: roleForm.description,
            experienceYears: Number(roleForm.experienceYears) || 0,
            capacityTons: Number(roleForm.capacityTons) || 0,
          }),
        });
      }

      await Promise.all([refreshUser(), loadExtra()]);
      setEditing(false);
      setMsg({ type: 'ok', text: t.portals.profileUpdated });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    } finally {
      setSavingEdit(false);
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

  const handleTogglePref = async (key: keyof NotifPrefs) => {
    const next = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(next);
    try {
      const saved = await apiRequest<NotifPrefs>('/notifications/preferences', {
        method: 'PUT',
        body: JSON.stringify(next),
      });
      setNotifPrefs(saved);
    } catch {
      setNotifPrefs(notifPrefs);
    }
  };

  const handleRoleSwitch = async (role: string) => {
    setMsg(null);
    try {
      await switchWorkspace(role);
      setMsg({ type: 'ok', text: `${t.profile.activeRoleLabel}: ${tr(t.roles as Record<string, string>, role)}` });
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

  const handleVerificationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!docRef.trim()) {
      setMsg({ type: 'err', text: 'Please upload the required verification document before submitting.' });
      return;
    }
    try {
      await apiRequest('/verification/requests', {
        method: 'POST',
        body: JSON.stringify({
          targetLevel: Number(targetLevel),
          evidenceSummary,
          documentRef: docRef,
        }),
      });
      setEvidenceSummary('');
      setDocRef('');
      await refreshUser();
      setMsg({ type: 'ok', text: t.statuses.SUBMITTED });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const currentLevel = user.verificationLevel || 1;
  useEffect(() => {
    if (currentLevel === 2) setTargetLevel('3');
    else if (currentLevel === 3) setTargetLevel('4');
  }, [currentLevel]);

  const levels = [
    {
      lvl: 1,
      label: t.profile.level1,
      desc: 'Registered with Ethiopian phone number & region.',
      docs: 'No document needed',
    },
    {
      lvl: 2,
      label: t.profile.level2,
      desc: 'Ethiopian phone number verified via OTP.',
      docs: '6-digit SMS/OTP code',
    },
    {
      lvl: 3,
      label: t.profile.level3,
      desc: 'Identity, Kebele farmer status, or business license verified.',
      docs: 'Farmers: Kebele Farmer ID or Fayda National ID + Land Certificate. Businesses/Providers: Fayda ID + Trade/Business License.',
    },
    {
      lvl: 4,
      label: t.profile.level4,
      desc: 'Full trading access across orders, payments & logistics.',
      docs: 'Verified Bank/Telebirr Account + TIN Certificate or Cooperative/Inspection Clearance Letter.',
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Top Profile Identity Hero Banner */}
      <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative shrink-0">
              {avatarPreview ? (
                <img
                  src={resolveAssetUrl(avatarPreview) || undefined}
                  alt={user.fullName}
                  className="h-20 w-20 rounded-full object-cover border-2 border-emerald-200 shadow-sm"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 text-brand-700 border-2 border-emerald-200">
                  <User className="h-9 w-9" />
                </div>
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-2xl font-bold text-slate-900">{user.fullName}</h1>
                <StatusBadge status={user.verificationStatus || 'NOT_SUBMITTED'} />
              </div>
              <p className="text-xs text-slate-600 truncate">
                {user.username ? `@${user.username} · ` : ''}
                {user.email || user.phoneNumber}
                {user.email && user.phoneNumber ? ` · ${user.phoneNumber}` : ''}
              </p>
              {user.bio && <p className="text-xs text-slate-700 line-clamp-2 max-w-xl">{user.bio}</p>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTab('overview');
                setEditing((p) => !p);
              }}
              data-testid="toggle-edit-profile-btn"
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold shadow-sm transition ${
                editing
                  ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  : 'bg-brand-700 text-white hover:bg-brand-800'
              }`}
            >
              {editing ? <X className="h-4 w-4" /> : <Edit3 className="h-4 w-4" />}
              <span>{editing ? t.profile.cancelEditBtn : t.profile.editProfileBtn}</span>
            </button>
          </div>
        </div>

        {/* Section Tabs — Verification for Public/Business Stakeholders Only (Bank accounts live in /bank-accounts) */}
        <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          {(
            [
              { id: 'overview', label: t.profile.overviewTab, Icon: User },
              ...(!isStaff ? [{ id: 'verification' as const, label: t.profile.verificationTab, Icon: ShieldCheck }] : []),
              { id: 'activity', label: t.profile.activityHistoryTitle, Icon: Activity },
            ] as { id: ProfileTab; label: string; Icon: typeof User }[]
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === id
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-emerald-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div
          className={`rounded-xl border p-3 text-sm font-medium ${
            msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* TAB 1: Profile Overview OR Dedicated Edit Profile Form */}
      {tab === 'overview' && (
        editing ? (
          <form onSubmit={handleSaveEditProfile} className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Edit3 className="h-5 w-5 text-brand-700" />
                <span>{t.profile.editProfileBtn}</span>
              </h2>
              <span className="text-xs text-slate-500">{tr(t.roles as Record<string, string>, activeRole || 'FARMER')}</span>
            </div>

            {/* Profile Photo Editor */}
            <div className="flex flex-wrap items-center gap-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              {avatarPreview ? (
                <img
                  src={resolveAssetUrl(avatarPreview) || undefined}
                  alt={user.fullName}
                  className="h-20 w-20 rounded-full object-cover border-2 border-emerald-300"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-brand-700 border border-slate-200">
                  <User className="h-8 w-8" />
                </div>
              )}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-800">
                    <Camera className="h-3.5 w-3.5" />
                    <span>{uploadingAvatar ? t.common.uploading : t.profile.avatarUploadBtn}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleAvatarUpload(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {avatarPreview && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{t.profile.avatarRemoveBtn}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Personal Identity Fields */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-600">{t.auth.fullNameLabel}</label>
                <input
                  type="text"
                  minLength={2}
                  required
                  value={fullNameInput}
                  onChange={(e) => setFullNameInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-600">{t.profile.emailLabel}</label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="name@example.et"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-600">{t.common.languageLabel}</label>
                <select
                  value={langInput}
                  onChange={(e) => setLangInput(e.target.value as SupportedLang)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="en">{t.languages.en}</option>
                  <option value="om">{t.languages.om}</option>
                  <option value="am">{t.languages.am}</option>
                </select>
              </div>
              <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                <label className="block text-xs font-semibold text-slate-600">{t.profile.bioLabel}</label>
                <textarea
                  rows={2}
                  value={bioInput}
                  onChange={(e) => setBioInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Role / Farm / Business Specific Details */}
            {STAKEHOLDER_PROFILE_ROLES.includes(activeRole || '') && (
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Building2 className="h-4 w-4 text-brand-700" />
                  <span>
                    {t.profile.businessProfileTitle} ({tr(t.roles as Record<string, string>, activeRole || 'FARMER')})
                  </span>
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {activeRole !== 'FARMER' && activeRole !== 'CONSULTANT' && (
                    <input
                      type="text"
                      value={roleForm.businessName}
                      onChange={(e) => setRoleForm((p) => ({ ...p, businessName: e.target.value }))}
                      placeholder={t.auth.businessNameLabel}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  )}
                  <input
                    type="text"
                    value={roleForm.location}
                    onChange={(e) => setRoleForm((p) => ({ ...p, location: e.target.value }))}
                    placeholder={t.profile.businessLocationLabel}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  {['INPUT_SUPPLIER', 'SUPPLIER', 'TRANSPORT_PROVIDER', 'MACHINERY_PROVIDER', 'CONSULTANT', 'EXPERT'].includes(activeRole || '') && (
                    <input
                      type="text"
                      value={roleForm.serviceRegions}
                      onChange={(e) => setRoleForm((p) => ({ ...p, serviceRegions: e.target.value }))}
                      placeholder={t.profile.serviceRegionsLabel}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  )}
                  {['INPUT_SUPPLIER', 'SUPPLIER', 'WAREHOUSE_PROVIDER'].includes(activeRole || '') && (
                    <input
                      type="text"
                      value={roleForm.licenseRef}
                      onChange={(e) => setRoleForm((p) => ({ ...p, licenseRef: e.target.value }))}
                      placeholder={t.profile.licenseRefLabel}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  )}
                  {activeRole === 'FARMER' && (
                    <>
                      <input
                        type="text"
                        value={roleForm.farmName}
                        onChange={(e) => setRoleForm((p) => ({ ...p, farmName: e.target.value }))}
                        placeholder={t.farms.farmName}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        value={roleForm.zone}
                        onChange={(e) => setRoleForm((p) => ({ ...p, zone: e.target.value }))}
                        placeholder={t.farms.zone}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        value={roleForm.woreda}
                        onChange={(e) => setRoleForm((p) => ({ ...p, woreda: e.target.value }))}
                        placeholder={t.farms.woreda}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </>
                  )}
                </div>
                <textarea
                  rows={2}
                  value={roleForm.description}
                  onChange={(e) => setRoleForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder={t.profile.descriptionLabel}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {t.profile.cancelEditBtn}
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="rounded-xl bg-brand-700 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-800 disabled:opacity-60"
              >
                {savingEdit ? t.common.loading : t.profile.saveProfileBtn}
              </button>
            </div>
          </form>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {/* Personal & Workspace Summary */}
            <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">{t.profile.overviewTab}</h2>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="text-xs font-bold text-brand-700 hover:underline"
                >
                  {t.profile.editProfileBtn}
                </button>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="min-w-0">
                  <dt className="text-slate-500">{t.auth.fullNameLabel}</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900 break-words">{user.fullName}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-slate-500">{t.profile.emailLabel}</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900 break-all">{user.email || '—'}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-slate-500">{t.auth.phoneLabel}</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900 break-words">{user.phoneNumber || '—'}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-slate-500">{t.common.languageLabel}</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">{t.languages[user.preferredLanguage || 'en']}</dd>
                </div>
                {roleForm.location && (
                  <div className="min-w-0 sm:col-span-2">
                    <dt className="text-slate-500">{t.profile.businessLocationLabel}</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900 break-words">{roleForm.location}</dd>
                  </div>
                )}
              </dl>

              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{t.profile.assignedRolesLabel}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {user.roles.map((r) => {
                    const isActive = (user.activeRole || user.roles[0]) === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => handleRoleSwitch(r)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                          isActive
                            ? 'border-brand-600 bg-brand-600 text-white'
                            : 'border-brand-200 bg-brand-50 text-brand-800 hover:bg-brand-100'
                        }`}
                      >
                        {tr(t.roles as Record<string, string>, r)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Stakeholder Details & Permissions Readout */}
            <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm space-y-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Building2 className="h-4 w-4 text-brand-700" />
                <span>{t.profile.businessProfileTitle}</span>
              </h2>
              <div className="space-y-2 text-xs text-slate-700">
                {activeRole === 'FARMER' ? (
                  <>
                    <p><strong>{t.farms.farmName}:</strong> {roleForm.farmName || '—'}</p>
                    <p><strong>{t.farms.region}:</strong> {roleForm.region} {roleForm.zone ? `· ${roleForm.zone}` : ''} {roleForm.woreda ? `· ${roleForm.woreda}` : ''}</p>
                  </>
                ) : (
                  <>
                    <p><strong>{t.auth.businessNameLabel}:</strong> {roleForm.businessName || user.fullName}</p>
                    {roleForm.serviceRegions && <p><strong>{t.profile.serviceRegionsLabel}:</strong> {roleForm.serviceRegions}</p>}
                  </>
                )}
                {roleForm.description && <p className="text-slate-600">{roleForm.description}</p>}
              </div>

              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{t.profile.permissionsLabel}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(user.permissions || []).map((p) => (
                    <span key={p} className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )
      )}

      {/* TAB 2: Verification (Bank & Payment Accounts live exclusively in /bank-accounts) */}
      {tab === 'verification' && !isStaff && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-bold text-slate-900">
                <ShieldCheck className="h-5 w-5 text-brand-700" />
                <span>{t.profile.verificationTitle}</span>
              </h2>
              <StatusBadge status={user.verificationStatus || 'NOT_SUBMITTED'} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {levels.map((l) => {
                const reached = currentLevel >= l.lvl;
                const isNext = currentLevel + 1 === l.lvl;
                return (
                  <div
                    key={l.lvl}
                    className={`flex h-full flex-col justify-between rounded-xl border p-3.5 text-xs space-y-1.5 ${
                      reached
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                        : isNext
                          ? 'border-amber-300 bg-amber-50/60 text-slate-900'
                          : 'border-slate-200 bg-slate-50 text-slate-500'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-1 font-bold">
                        <span>{l.label}</span>
                        <span className="shrink-0 text-[10px] uppercase">
                          {reached ? 'Completed' : isNext ? 'Next Step' : 'Locked'}
                        </span>
                      </div>
                      <p className="text-[11px] leading-snug opacity-90">{l.desc}</p>
                    </div>
                    <p className="mt-auto text-[10px] font-semibold text-brand-800 pt-2 border-t border-black/5">
                      Required: {l.docs}
                    </p>
                  </div>
                );
              })}
            </div>

            {currentLevel < 2 && (
              <form onSubmit={handleVerifyPhone} className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2 text-xs">
                <p className="font-bold text-amber-950">Step 1: Verify your Ethiopian phone number first to reach Level 2</p>
                <p className="text-amber-900">
                  Level 3 and Level 4 verification can only be submitted after your Ethiopian phone number is verified.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    required
                    placeholder="Enter 6-digit phone OTP"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-mono"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-brand-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-brand-800"
                  >
                    Verify Phone (Level 2)
                  </button>
                </div>
              </form>
            )}

            {currentLevel >= 2 && currentLevel < 4 && (
              <form onSubmit={handleVerificationSubmit} className="space-y-3 border-t border-slate-100 pt-4">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs space-y-1">
                  <p className="font-bold text-emerald-950">
                    Applying for: {targetLevel === '3' ? t.profile.level3 : t.profile.level4}
                  </p>
                  <p className="text-slate-700">
                    <strong>Documents needed:</strong>{' '}
                    {levels.find((l) => String(l.lvl) === targetLevel)?.docs}
                  </p>
                </div>
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-12">
                  <select
                    value={targetLevel}
                    onChange={(e) => setTargetLevel(e.target.value)}
                    className="lg:col-span-3 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                  >
                    <option value="3" disabled={currentLevel >= 3}>
                      {t.profile.level3} {currentLevel >= 3 ? '(Completed)' : ''}
                    </option>
                    <option value="4" disabled={currentLevel < 3}>
                      {t.profile.level4} {currentLevel < 3 ? '(Requires Level 3 first)' : ''}
                    </option>
                  </select>
                <input
                  type="text"
                  required
                  placeholder={t.profile.evidencePlaceholder}
                  value={evidenceSummary}
                  onChange={(e) => setEvidenceSummary(e.target.value)}
                  className="lg:col-span-4 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <div className="md:col-span-2 lg:col-span-5 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    required
                    placeholder={t.profile.docRefPlaceholder}
                    value={docRef}
                    onChange={(e) => setDocRef(e.target.value)}
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                  <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingDoc ? t.common.uploading : t.common.uploadFileBtn}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploadingDoc(true);
                        setMsg(null);
                        try {
                          const uploaded = await apiUpload(file, 'VERIFICATION_DOC');
                          setDocRef(uploaded.url);
                          setMsg({ type: 'ok', text: `${t.common.fileUploaded}: ${uploaded.stored_name}` });
                        } catch (err) {
                          setMsg({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                        } finally {
                          setUploadingDoc(false);
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                  <button type="submit" className="shrink-0 rounded-lg bg-brand-600 px-3 py-2 text-xs font-bold text-white">
                    {t.common.submit}
                  </button>
                </div>
                </div>
                {docRef && <AuthorizedAsset url={docRef} compact />}
                <InlineFeedback feedback={verifFeedback} />
              </form>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Activity & Login History */}
      {tab === 'activity' && (
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-slate-900 text-sm">
              {historyTab === 'UNIFIED' ? t.profile.activityHistoryTitle : t.profile.loginActivityTitle}
            </h2>
            <div className="flex gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setHistoryTab('UNIFIED')}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  historyTab === 'UNIFIED' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {t.profile.activityHistoryTitle}
              </button>
              <button
                type="button"
                onClick={() => setHistoryTab('LOGINS')}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  historyTab === 'LOGINS' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {t.profile.loginActivityTitle}
              </button>
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto space-y-1.5">
            {historyTab === 'UNIFIED' ? (
              history.length === 0 ? (
                <p className="text-xs text-slate-500">{t.common.noData}</p>
              ) : (
                history.map((h) => (
                  <div key={`${h.kind}-${h.id}`} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <span className="mr-2 rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-900">
                        {h.kind}
                      </span>
                      <span className="text-slate-700">{h.detail}</span>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-slate-500">
                      {h.created_at?.slice(0, 16).replace('T', ' ')}
                    </span>
                  </div>
                ))
              )
            ) : activity.length === 0 ? (
              <p className="text-xs text-slate-500">{t.common.noData}</p>
            ) : (
              activity.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                  <span className="truncate font-mono text-slate-700">{a.identifier}</span>
                  <span className={a.success ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'}>
                    {a.success ? t.profile.loginSuccess : t.profile.loginFailed} · {a.created_at?.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
