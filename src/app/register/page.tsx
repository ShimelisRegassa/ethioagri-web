'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Briefcase,
  Building2,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  Sprout,
  User,
  UserPlus,
} from 'lucide-react';
import { InlineFeedback, type InlineFeedbackState } from '@/components/InlineFeedback';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest } from '@/lib/api';
import { useAuth, type UserSession } from '@/lib/auth';

interface AdminLocationRow {
  id: string;
  level: 'REGION' | 'ZONE' | 'WOREDA' | 'KEBELE';
  parent_id: string | null;
  code: string;
  name_en: string;
  name_om: string;
  name_am: string;
}

const FALLBACK_REGIONS = [
  'Oromia',
  'Amhara',
  'Sidama',
  'Central Ethiopia',
  'South Ethiopia',
  'South West Ethiopia',
  'Tigray',
  'Somali',
  'Afar',
  'Benishangul-Gumuz',
  'Gambella',
  'Harari',
  'Addis Ababa',
  'Dire Dawa',
];

// AUTH-RBAC-001 Section 4.1: Only public account categories may self-register
const PUBLIC_REGISTER_ROLES = [
  'FARMER',
  'BUYER',
  'INPUT_SUPPLIER',
  'COOPERATIVE_MANAGER',
  'TRANSPORT_PROVIDER',
  'WAREHOUSE_PROVIDER',
  'MACHINERY_PROVIDER',
] as const;

const BUYER_CATEGORIES = [
  'INDIVIDUAL',
  'RETAILER',
  'WHOLESALER',
  'PROCESSOR',
  'GRAIN_TRADER',
  'EXPORTER',
  'INSTITUTIONAL',
  'COOPERATIVE',
] as const;

export default function RegisterPage() {
  const { t, lang, tr, trError } = useI18n();
  const { setSession } = useAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [role, setRole] = useState<(typeof PUBLIC_REGISTER_ROLES)[number]>('FARMER');

  // Dependent Ethiopian administrative locations
  const [regions, setRegions] = useState<AdminLocationRow[]>([]);
  const [zones, setZones] = useState<AdminLocationRow[]>([]);
  const [woredas, setWoredas] = useState<AdminLocationRow[]>([]);
  const [kebeles, setKebeles] = useState<AdminLocationRow[]>([]);

  const [regionId, setRegionId] = useState('');
  const [region, setRegion] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [zone, setZone] = useState('');
  const [woredaId, setWoredaId] = useState('');
  const [woreda, setWoreda] = useState('');
  const [kebele, setKebele] = useState('');

  const [buyerCategory, setBuyerCategory] = useState<(typeof BUYER_CATEGORIES)[number]>('INDIVIDUAL');
  const [businessName, setBusinessName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<InlineFeedbackState | null>(null);
  const [verifyStep, setVerifyStep] = useState<{ phone: string; devOtp?: string } | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [termsModal, setTermsModal] = useState<'terms' | 'privacy' | null>(null);

  const isEthiopianPhone = (raw: string) => /^(\+251|0)[79]\d{8}$/.test(raw.replace(/[\s-]/g, ''));

  const locLabel = (row: AdminLocationRow) => {
    if (lang === 'om' && row.name_om) return row.name_om;
    if (lang === 'am' && row.name_am) return row.name_am;
    return row.name_en;
  };

  useEffect(() => {
    apiRequest<AdminLocationRow[]>('/locations?level=REGION')
      .then((rows) => {
        if (Array.isArray(rows)) setRegions(rows);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setZones([]);
    setZoneId('');
    setZone('');
    setWoredas([]);
    setWoredaId('');
    setWoreda('');
    setKebeles([]);
    setKebele('');
    if (!regionId) return;
    apiRequest<AdminLocationRow[]>(`/locations?level=ZONE&parentId=${encodeURIComponent(regionId)}`)
      .then((rows) => {
        if (Array.isArray(rows)) setZones(rows);
      })
      .catch(() => {});
  }, [regionId]);

  useEffect(() => {
    setWoredas([]);
    setWoredaId('');
    setWoreda('');
    setKebeles([]);
    setKebele('');
    if (!zoneId) return;
    apiRequest<AdminLocationRow[]>(`/locations?level=WOREDA&parentId=${encodeURIComponent(zoneId)}`)
      .then((rows) => {
        if (Array.isArray(rows)) setWoredas(rows);
      })
      .catch(() => {});
  }, [zoneId]);

  useEffect(() => {
    setKebeles([]);
    setKebele('');
    if (!woredaId) return;
    apiRequest<AdminLocationRow[]>(`/locations?level=KEBELE&parentId=${encodeURIComponent(woredaId)}`)
      .then((rows) => {
        if (Array.isArray(rows)) setKebeles(rows);
      })
      .catch(() => {});
  }, [woredaId]);

  const passwordStrength = useMemo(() => {
    if (!password) return null;
    let score = 0;
    if (password.length >= 8) score += 1;
    if (/[A-Z]/.test(password)) score += 1;
    if (/[0-9]/.test(password)) score += 1;
    if (password.length >= 12 || /[^A-Za-z0-9]/.test(password)) score += 1;
    if (score <= 1) return { label: t.auth.strengthWeak, pct: 30, barClass: 'bg-rose-500', textClass: 'text-rose-700' };
    if (score <= 2) return { label: t.auth.strengthFair, pct: 65, barClass: 'bg-amber-500', textClass: 'text-amber-700' };
    return { label: t.auth.strengthStrong, pct: 100, barClass: 'bg-emerald-600', textClass: 'text-emerald-700' };
  }, [password, t.auth.strengthWeak, t.auth.strengthFair, t.auth.strengthStrong]);

  const needsBusiness = [
    'INPUT_SUPPLIER',
    'COOPERATIVE_MANAGER',
    'TRANSPORT_PROVIDER',
    'WAREHOUSE_PROVIDER',
    'MACHINERY_PROVIDER',
  ].includes(role);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!phoneNumber.trim() || !isEthiopianPhone(phoneNumber)) {
      setFeedback({
        type: 'err',
        text: 'Only valid Ethiopian phone numbers (+2519..., +2517..., 09..., or 07...) are accepted.',
      });
      return;
    }
    if (!region.trim()) {
      setFeedback({ type: 'err', text: t.auth.selectRegion });
      return;
    }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      setFeedback({ type: 'err', text: 'Password must be at least 8 characters and include an uppercase letter and a number.' });
      return;
    }
    if (password !== confirmPassword) {
      setFeedback({ type: 'err', text: t.auth.passwordMismatch });
      return;
    }
    if (!acceptedTerms) {
      setFeedback({ type: 'err', text: t.auth.acceptTermsError });
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiRequest<{ user: UserSession; accessToken: string; devPhoneOtp?: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim() || undefined,
          phoneNumber: phoneNumber.replace(/[\s-]/g, ''),
          password,
          role,
          preferredLanguage: lang,
          region: region.trim(),
          zone: zone.trim(),
          woreda: woreda.trim(),
          kebele: kebele.trim(),
          buyerCategory,
          businessName: businessName.trim() || undefined,
          registrationNumber: registrationNumber.trim() || undefined,
          acceptedTerms,
        }),
      });
      setSession(data.user, data.accessToken);
      if (!data.user.phoneVerified) {
        setVerifyStep({ phone: data.user.phoneNumber || phoneNumber.trim(), devOtp: data.devPhoneOtp });
        setOtpCode(data.devPhoneOtp || '');
        setFeedback({ type: 'ok', text: 'Account created. Verify your Ethiopian phone number below to continue.' });
      } else {
        router.push('/dashboard');
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFeedback({
          type: 'err',
          text: err.code === 'NETWORK_ERROR' ? t.common.networkError : trError(err.code),
        });
      } else {
        setFeedback({ type: 'err', text: t.common.networkError });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-[calc(100vh-11rem)] w-full items-start overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-sky-100 via-emerald-50 to-emerald-900 py-8 shadow-xl sm:py-10 lg:items-center">
      {/* Full-page Scenic Agricultural Backdrop */}
      <img
        src="/images/auth-orchard-bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-left opacity-90"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-sky-100/80 via-sky-50/40 to-emerald-950/35 dark:from-[#07110c]/88 dark:via-[#0d1c14]/75 dark:to-[#07110c]/85" />
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-emerald-950/60 to-transparent" />

      <div className="relative z-10 mx-auto grid w-full max-w-5xl items-start gap-6 px-4 sm:px-6 lg:grid-cols-12">
        {/* Left Side Text Positioned Cleanly */}
        <div className="flex flex-col items-center justify-center text-center lg:sticky lg:top-24 lg:col-span-5 lg:items-start lg:text-left">
          <div className="inline-flex flex-col items-center lg:items-start rounded-2xl bg-white/75 dark:bg-[#122019]/90 backdrop-blur-md px-6 py-6 border border-white/85 dark:border-slate-700/80 shadow-lg">
            <svg viewBox="0 0 96 96" fill="none" className="h-14 w-14 drop-shadow-sm" aria-hidden="true">
              <circle cx="48" cy="48" r="44" fill="#ffffff" fillOpacity="0.95" stroke="#15803d" strokeWidth="2.5" />
              <circle cx="58" cy="30" r="10" fill="#facc15" />
              <path d="M58 14v4M74 30h-4M69 19l-3 3M47 19l3 3" stroke="#eab308" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M22 64c12-10 28-12 52-4" stroke="#166534" strokeWidth="4" strokeLinecap="round" />
              <path d="M26 72c14-8 32-9 48-2" stroke="#65a30d" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M44 52c-1-13-12-22-24-22 1 13 9 22 24 22Z" fill="#4d7c0f" />
              <path d="M47 50c2-14 13-25 26-25-1 14-10 25-26 25Z" fill="#15803d" />
            </svg>
            <h2 className="mt-3 text-xl font-extrabold leading-tight text-emerald-950">
              {t.auth.heroTitle}
            </h2>
            <p className="mt-1 text-xs font-bold tracking-wide text-emerald-800">
              {t.auth.heroMotto}
            </p>
            <div className="my-2.5 h-0.5 w-16 rounded-full bg-emerald-600/80" />
            <p className="max-w-xs text-sm font-bold leading-snug text-slate-800">
              {t.auth.heroBannerHeadline}
            </p>
          </div>
        </div>

        {/* Compact Modern Registration Card */}
        <div className="lg:col-span-7 flex justify-center lg:justify-end">
          <div className="w-full max-w-xl rounded-2xl border border-emerald-100 bg-white/[0.98] dark:border-slate-700/80 dark:bg-[#122019]/95 p-5 sm:p-6 shadow-2xl backdrop-blur-sm">
          <div className="flex items-start gap-3 border-b border-emerald-100 pb-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-700 border border-emerald-200">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-brand-900">{t.auth.registerTitle}</h1>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-600">{t.auth.registerSubtitle}</p>
            </div>
          </div>

          {!verifyStep && (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* Row 1: Full Name + Email */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <User className="h-3.5 w-3.5 text-brand-700" />
                  <span>{t.auth.fullNameLabel}</span>
                  <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t.auth.fullNamePlaceholder}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Mail className="h-3.5 w-3.5 text-brand-700" />
                  <span>{t.auth.emailLabel}</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.auth.emailPlaceholder}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            </div>

            {/* Row 2: Phone + Region */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Phone className="h-3.5 w-3.5 text-brand-700" />
                  <span>{t.auth.phoneLabel}</span>
                </label>
                <input
                  type="tel"
                  required
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+251911000000"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Globe className="h-3.5 w-3.5 text-brand-700" />
                  <span>{t.auth.regionLabel}</span>
                  <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={regionId || region}
                  onChange={(e) => {
                    const val = e.target.value;
                    const found = regions.find((r) => r.id === val || r.name_en === val);
                    if (found) {
                      setRegionId(found.id);
                      setRegion(found.name_en);
                    } else {
                      setRegionId('');
                      setRegion(val);
                    }
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                >
                  <option value="">{t.auth.selectRegion}</option>
                  {regions.length > 0
                    ? regions.map((r) => (
                        <option key={r.id} value={r.id}>
                          {locLabel(r)}
                        </option>
                      ))
                    : FALLBACK_REGIONS.map((reg) => (
                        <option key={reg} value={reg}>
                          {tr(t.regions as Record<string, string>, reg)}
                        </option>
                      ))}
                </select>
              </div>
            </div>

            {/* Row 3: Account Role + Zone */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Briefcase className="h-3.5 w-3.5 text-brand-700" />
                  <span>{t.auth.roleLabel}</span>
                  <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <Sprout className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-700" />
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as (typeof PUBLIC_REGISTER_ROLES)[number])}
                    className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  >
                    {PUBLIC_REGISTER_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {tr(t.roles as Record<string, string>, r)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <MapPin className="h-3.5 w-3.5 text-brand-700" />
                  <span>{t.auth.zoneLabel}</span>
                  {role === 'FARMER' && <span className="text-rose-600">*</span>}
                </label>
                {zones.length > 0 ? (
                  <select
                    required={role === 'FARMER'}
                    value={zoneId}
                    onChange={(e) => {
                      const found = zones.find((z) => z.id === e.target.value);
                      setZoneId(e.target.value);
                      setZone(found ? found.name_en : '');
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  >
                    <option value="">{t.auth.selectZone}</option>
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {locLabel(z)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required={role === 'FARMER'}
                    value={zone}
                    onChange={(e) => setZone(e.target.value)}
                    placeholder={t.auth.selectZone}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                )}
              </div>
            </div>

            {/* Row 4: Woreda + Kebele */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <MapPin className="h-3.5 w-3.5 text-brand-700" />
                  <span>{t.auth.woredaLabel}</span>
                  {role === 'FARMER' && <span className="text-rose-600">*</span>}
                </label>
                {woredas.length > 0 ? (
                  <select
                    required={role === 'FARMER'}
                    value={woredaId}
                    onChange={(e) => {
                      const found = woredas.find((w) => w.id === e.target.value);
                      setWoredaId(e.target.value);
                      setWoreda(found ? found.name_en : '');
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  >
                    <option value="">{t.auth.selectWoreda}</option>
                    {woredas.map((w) => (
                      <option key={w.id} value={w.id}>
                        {locLabel(w)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required={role === 'FARMER'}
                    value={woreda}
                    onChange={(e) => setWoreda(e.target.value)}
                    placeholder={t.auth.selectWoreda}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                )}
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Building2 className="h-3.5 w-3.5 text-brand-700" />
                  <span>{t.auth.kebeleLabel}</span>
                </label>
                {kebeles.length > 0 ? (
                  <select
                    value={kebele}
                    onChange={(e) => setKebele(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  >
                    <option value="">{t.auth.selectKebele}</option>
                    {kebeles.map((k) => (
                      <option key={k.id} value={k.name_en}>
                        {locLabel(k)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={kebele}
                    onChange={(e) => setKebele(e.target.value)}
                    placeholder={t.auth.selectKebele}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                )}
              </div>
            </div>

            {/* Role-specific Business Details */}
            {role === 'BUYER' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-800">{t.auth.buyerCategoryLabel}</label>
                  <select
                    value={buyerCategory}
                    onChange={(e) => setBuyerCategory(e.target.value as (typeof BUYER_CATEGORIES)[number])}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  >
                    {BUYER_CATEGORIES.map((bc) => (
                      <option key={bc} value={bc}>
                        {tr(t.buyerCategories as Record<string, string>, bc)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-800">{t.auth.businessNameLabel}</label>
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
              </div>
            )}

            {needsBusiness && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-800">
                    {t.auth.businessNameLabel} <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-800">{t.auth.registrationNumberLabel}</label>
                  <input
                    type="text"
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
              </div>
            )}

            {/* Row 5: Password + Confirm Password with visibility toggle & strength meter */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Lock className="h-3.5 w-3.5 text-brand-700" />
                  <span>{t.auth.passwordLabel}</span>
                  <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.auth.passwordLabel}
                    className="w-full rounded-xl border border-slate-300 bg-white pl-3.5 pr-10 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    aria-label="Toggle password visibility"
                    className="min-h-0 absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {passwordStrength && (
                  <div className="mt-1.5 space-y-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full transition-all ${passwordStrength.barClass}`} style={{ width: `${passwordStrength.pct}%` }} />
                    </div>
                    <p className={`text-[11px] font-semibold ${passwordStrength.textClass}`}>
                      {passwordStrength.label} · {t.auth.passwordHint}
                    </p>
                  </div>
                )}
                {!passwordStrength && <p className="mt-1 text-[11px] text-slate-500">{t.auth.passwordHint}</p>}
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Lock className="h-3.5 w-3.5 text-brand-700" />
                  <span>{t.auth.confirmPasswordLabel}</span>
                  <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t.auth.confirmPasswordPlaceholder}
                    className="w-full rounded-xl border border-slate-300 bg-white pl-3.5 pr-10 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((p) => !p)}
                    aria-label="Toggle confirm password visibility"
                    className="min-h-0 absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {confirmPassword && password !== confirmPassword && (
                  <p className="mt-1 text-[11px] font-semibold text-rose-700">{t.auth.passwordMismatch}</p>
                )}
              </div>
            </div>

            {/* Terms Consent (Unchecked by default) */}
            <label className="flex items-center gap-2.5 pt-1 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600"
              />
              <span>
                {t.auth.termsConsentPrefix}{' '}
                <button type="button" onClick={() => setTermsModal('terms')} className="font-semibold text-brand-700 underline hover:text-brand-800">
                  {t.auth.termsLinkLabel}
                </button>{' '}
                {t.auth.termsAndLabel}{' '}
                <button type="button" onClick={() => setTermsModal('privacy')} className="font-semibold text-brand-700 underline hover:text-brand-800">
                  {t.auth.privacyLinkLabel}
                </button>
              </span>
            </label>

            <div>
              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-brand-800 disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                <span>{submitting ? t.common.loading : t.auth.registerBtn}</span>
              </button>
              <InlineFeedback feedback={feedback} />
            </div>

            <p className="pt-1 text-center text-xs">
              <Link href="/login" className="font-bold text-brand-700 underline hover:text-brand-800">
                {t.nav.login}
              </Link>
            </p>
          </form>
          )}

          {termsModal && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-xs text-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <strong className="text-sm text-brand-900">
                  {termsModal === 'terms' ? t.auth.termsLinkLabel : t.auth.privacyLinkLabel}
                </strong>
                <button
                  type="button"
                  onClick={() => setTermsModal(null)}
                  className="rounded-lg border border-emerald-200 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                >
                  {t.common.close}
                </button>
              </div>
              <p className="leading-relaxed">
                {termsModal === 'terms'
                  ? 'By registering on EthioAgri, you confirm that your Ethiopian phone number, location, and stakeholder role details are accurate, and that all marketplace, input, and service transactions follow platform verification and dispute policies.'
                  : 'EthioAgri collects your name, Ethiopian phone number, administrative location, and verification documents solely for account security, regional matching, and transaction trust. Sensitive documents are stored privately and never shared publicly.'}
              </p>
            </div>
          )}

          {verifyStep && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setVerifyingOtp(true);
                setFeedback(null);
                try {
                  const updated = await apiRequest<UserSession>('/auth/verify-phone', {
                    method: 'POST',
                    body: JSON.stringify({ code: otpCode.trim() }),
                  });
                  setSession(updated);
                  router.push('/dashboard');
                } catch (err) {
                  setFeedback({
                    type: 'err',
                    text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError,
                  });
                } finally {
                  setVerifyingOtp(false);
                }
              }}
              className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3"
            >
              <div>
                <p className="text-xs font-bold text-emerald-950">Verify Ethiopian Phone Number ({verifyStep.phone})</p>
                {verifyStep.devOtp && (
                  <p className="mt-1 text-[11px] font-semibold text-brand-800">
                    Verification code: <span className="font-mono font-bold">{verifyStep.devOtp}</span>
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  className="flex-1 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-mono"
                />
                <button
                  type="submit"
                  disabled={verifyingOtp}
                  className="rounded-lg bg-brand-700 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-60"
                >
                  {verifyingOtp ? t.common.loading : 'Verify & Continue'}
                </button>
              </div>
            </form>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
