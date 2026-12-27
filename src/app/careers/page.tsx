'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Briefcase, Calendar, CheckCircle2, CloudUpload, Eye, FileText, FolderOpen, Image as ImageIcon, Info, MapPin, Search, Send, Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n';
import { ApiClientError, apiPublicApplicationUpload, apiRequest, resolveAssetUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { StatusBadge } from '@/components/StatusBadge';

interface VacancyRow {
  id: string;
  title: string;
  department_name: string | null;
  target_role: string;
  description: string;
  responsibilities: string;
  required_qualifications: string;
  required_documents?: string;
  required_experience_years: number;
  work_location: string;
  employment_type: string;
  deadline: string;
  positions_count: number;
  status: string;
}

interface ApplicationRow {
  id: string;
  application_ref?: string | null;
  vacancy_title: string;
  target_role: string;
  work_location: string;
  status: string;
  created_at: string;
}

interface AttachedDoc {
  kind: 'CV' | 'CERTIFICATE' | 'EXPERIENCE' | 'OTHER';
  url: string;
  name: string;
  sizeBytes?: number;
  previewUrl?: string;
}

export default function CareersPage() {
  const { t, tr, trError } = useI18n();
  const { user } = useAuth();

  const [vacancies, setVacancies] = useState<VacancyRow[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [filterType, setFilterType] = useState('');
  const [myApps, setMyApps] = useState<ApplicationRow[]>([]);
  const [selectedVacancy, setSelectedVacancy] = useState<VacancyRow | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [challenge, setChallenge] = useState<{ question: string; token: string } | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadOkBanner, setUploadOkBanner] = useState(false);
  const [docs, setDocs] = useState<AttachedDoc[]>([]);
  const [lastRef, setLastRef] = useState<string | null>(null);

  const handleMultiFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadingDoc(true);
    setUploadOkBanner(false);
    setFeedback(null);
    try {
      const uploadedList: AttachedDoc[] = [];
      for (const file of Array.from(fileList)) {
        const lower = file.name.toLowerCase();
        const inferredKind: AttachedDoc['kind'] = lower.includes('cv') || lower.includes('resume')
          ? 'CV'
          : lower.includes('cert') || lower.includes('degree')
            ? 'CERTIFICATE'
            : lower.includes('exp')
              ? 'EXPERIENCE'
              : 'OTHER';
        const up = await apiPublicApplicationUpload(file, inferredKind === 'CV' ? 'CV_DOCUMENT' : 'APPLICATION_DOC');
        const previewUrl = URL.createObjectURL(file);
        uploadedList.push({ kind: inferredKind, url: up.url, name: file.name, sizeBytes: file.size, previewUrl });
      }
      setDocs((prev) => [...prev, ...uploadedList]);
      if (uploadedList.length > 0) setUploadOkBanner(true);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    } finally {
      setUploadingDoc(false);
    }
  };

  const [trackRef, setTrackRef] = useState('');
  const [trackContact, setTrackContact] = useState('');
  const [trackResult, setTrackResult] = useState<{
    application: ApplicationRow & { full_name: string };
    history: { to_status: string; reason: string; created_at: string }[];
    offer?: {
      position_title: string;
      employment_type: string;
      salary_etb: string | null;
      status: string;
    } | null;
  } | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    phoneNumber: '',
    email: '',
    location: '',
    education: '',
    experienceYears: '2',
    qualifications: '',
    skills: '',
    cvSummary: '',
    coverLetter: '',
    referencesInfo: '',
    website: '',
  });

  const loadChallenge = useCallback(async () => {
    const ch = await apiRequest<{ question: string; token: string }>('/careers/challenge').catch(() => null);
    if (ch) setChallenge(ch);
  }, []);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (searchQ.trim()) params.set('q', searchQ.trim());
    if (filterType) params.set('employmentType', filterType);
    const qs = params.toString();
    const vacs = await apiRequest<VacancyRow[]>(`/careers/vacancies${qs ? `?${qs}` : ''}`).catch(() => []);
    setVacancies(vacs);
    if (user) {
      const apps = await apiRequest<ApplicationRow[]>('/applications/me').catch(() => []);
      setMyApps(apps);
    }
  }, [user, searchQ, filterType]);

  useEffect(() => {
    load();
    loadChallenge();
  }, [load, loadChallenge]);

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        fullName: prev.fullName || user.fullName,
        phoneNumber: prev.phoneNumber || user.phoneNumber || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVacancy) return;
    setFeedback(null);
    setLastRef(null);
    try {
      const submitted = await apiRequest<{ application_ref?: string }>(`/careers/vacancies/${selectedVacancy.id}/applications`, {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          cvSummary: form.coverLetter.trim() || docs.map((d) => d.name).join(', ') || 'See attached supporting documents',
          experienceYears: Number(form.experienceYears),
          documents: docs.map(({ kind, url, name }) => ({ kind, url, name })),
          captchaToken: challenge?.token,
          captchaAnswer,
        }),
      });
      setSelectedVacancy(null);
      setDocs([]);
      setCaptchaAnswer('');
      setForm((p) => ({ ...p, education: '', qualifications: '', skills: '', cvSummary: '', coverLetter: '', referencesInfo: '', location: '' }));
      setLastRef(submitted.application_ref || null);
      setFeedback({
        type: 'ok',
        text: `${t.careers.applicationSubmitted}${submitted.application_ref ? ` (${t.careers.appRefAssigned} ${submitted.application_ref})` : ''}`,
      });
      await Promise.all([load(), loadChallenge()]);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
      await loadChallenge();
    }
  };

  const fetchTrackedApplication = async () => {
    const res = await apiRequest<{
      application: ApplicationRow & { full_name: string };
      history: { to_status: string; reason: string; created_at: string }[];
      offer?: {
        position_title: string;
        employment_type: string;
        salary_etb: string | null;
        status: string;
      } | null;
    }>(`/careers/applications/track?ref=${encodeURIComponent(trackRef.trim())}&contact=${encodeURIComponent(trackContact.trim())}`);
    setTrackResult(res);
  };

  const handleTrackStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setTrackResult(null);
    try {
      await fetchTrackedApplication();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handlePublicOfferResponse = async (decision: 'ACCEPT' | 'DECLINE') => {
    setFeedback(null);
    try {
      await apiRequest('/careers/applications/track/offer-response', {
        method: 'POST',
        body: JSON.stringify({
          ref: trackRef.trim(),
          contact: trackContact.trim(),
          decision,
        }),
      });
      setFeedback({ type: 'ok', text: t.careers.offerResponded });
      await fetchTrackedApplication();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  return (
    <div className="space-y-8">
      {!selectedVacancy && (
      <div className="rounded-2xl bg-gradient-to-r from-brand-900 to-brand-700 p-6 text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-wider">
            <Briefcase className="h-4 w-4" />
            <span>{t.nav.careers}</span>
          </div>
          <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-emerald-100">
            {t.home.noAccountRequired}
          </span>
        </div>
        <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">{t.careers.title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-emerald-100">{t.careers.subtitle}</p>
      </div>
      )}

      {feedback && (
        <div
          className={`sticky top-20 z-20 rounded-xl border p-3 text-sm font-medium shadow-md ${
            feedback.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <p>{feedback.text}</p>
          {lastRef && (
            <p className="mt-1 font-mono text-xs font-bold text-emerald-950">
              {t.careers.appRefAssigned} {lastRef}
            </p>
          )}
        </div>
      )}

      {/* Medium-Sized Application Form View when Apply is clicked */}
      {selectedVacancy ? (
        <div className="mx-auto max-w-xl space-y-4">
          <button
            type="button"
            onClick={() => setSelectedVacancy(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.portals.backToVacancies}</span>
          </button>

          <form onSubmit={handleApply} className="rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <div className="border-b border-slate-100 pb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="rounded-md bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-800">
                  {tr(t.roles as Record<string, string>, selectedVacancy.target_role)}
                </span>
                <h2 className="mt-2 text-2xl font-extrabold text-slate-900">{selectedVacancy.title}</h2>
                <p className="mt-1 text-xs text-slate-600">
                  {selectedVacancy.department_name ? `${selectedVacancy.department_name} · ` : ''}
                  {selectedVacancy.work_location} · {t.careers.deadlineLabel}: {selectedVacancy.deadline?.slice(0, 10)}
                </p>
              </div>
              <StatusBadge status={selectedVacancy.employment_type} />
            </div>

            <div className="rounded-xl bg-emerald-50/50 border border-emerald-100 p-4 text-xs text-slate-700 space-y-1.5">
              <p>{selectedVacancy.description}</p>
              {selectedVacancy.required_qualifications && (
                <p><strong>{t.careers.qualificationsLabel}:</strong> {selectedVacancy.required_qualifications}</p>
              )}
              {selectedVacancy.required_documents && (
                <p><strong>{t.careers.requiredDocsLabel}:</strong> {selectedVacancy.required_documents}</p>
              )}
            </div>

            {/* Honeypot anti-bot field hidden cleanly */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              className="sr-only"
              aria-hidden="true"
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder={t.auth.fullNameLabel}
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                placeholder={t.profile.businessLocationLabel}
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                type="tel"
                required
                placeholder={t.auth.phonePlaceholder}
                value={form.phoneNumber}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                type="email"
                placeholder={t.auth.emailPlaceholder}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                required
                placeholder={t.careers.educationLabel}
                value={form.education}
                onChange={(e) => setForm({ ...form, education: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                type="number"
                min="0"
                required
                placeholder={t.careers.experienceLabel}
                value={form.experienceYears}
                onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                placeholder={t.careers.qualificationsLabel}
                value={form.qualifications}
                onChange={(e) => setForm({ ...form, qualifications: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                placeholder={t.careers.skillsLabel}
                value={form.skills}
                onChange={(e) => setForm({ ...form, skills: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            {/* Cover Letter (Optional) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
              <label className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <FileText className="h-4 w-4 text-emerald-700" />
                <span>{t.careers.coverLetterLabel}</span>
              </label>
              <textarea
                rows={3}
                maxLength={1000}
                placeholder={t.careers.coverLetterLabel}
                value={form.coverLetter}
                onChange={(e) => setForm({ ...form, coverLetter: e.target.value.slice(0, 1000) })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
              />
              <p className="text-right text-xs text-slate-500">{form.coverLetter.length} / 1000</p>
            </div>

            {/* Modern Drag & Drop Multi-Document Upload Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm">
                  <CloudUpload className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">{t.careers.attachDocsLabel}</h3>
                  <p className="text-xs text-slate-600">{t.careers.requiredDocsLabel}</p>
                </div>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  handleMultiFiles(e.dataTransfer.files);
                }}
                className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border-2 border-dashed p-3.5 transition ${
                  dragActive ? 'border-emerald-600 bg-emerald-50/70' : 'border-emerald-300 bg-emerald-50/20'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white shadow-sm">
                    <CloudUpload className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">Drag &amp; drop files here or click to upload</p>
                    <p className="text-[11px] text-slate-500">PDF, DOC, DOCX, JPG, PNG · Max 5 MB per file</p>
                  </div>
                </div>
                <label className="cursor-pointer inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-white px-3.5 py-2 text-xs font-bold text-emerald-800 shadow-sm hover:bg-emerald-50">
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>{uploadingDoc ? t.common.uploading : t.careers.uploadCvBtn}</span>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.doc,.docx,image/jpeg,image/png,image/webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    className="sr-only"
                    onChange={(e) => {
                      handleMultiFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              {uploadOkBanner && docs.length > 0 && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>{t.common.fileUploaded}</span>
                </div>
              )}

              {docs.length > 0 && (
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/40">
                  {docs.map((d, i) => {
                    const ext = d.name.split('.').pop()?.toLowerCase() || '';
                    const isPdf = ext === 'pdf';
                    const isImg = ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
                    const previewHref = d.previewUrl || resolveAssetUrl(d.url) || '#';
                    return (
                      <li key={i} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isImg ? (
                            <ImageIcon className="h-5 w-5 shrink-0 text-emerald-700" />
                          ) : (
                            <FileText className={`h-5 w-5 shrink-0 ${isPdf ? 'text-rose-600' : 'text-sky-700'}`} />
                          )}
                          <span className="truncate font-semibold text-slate-900">{d.name}</span>
                          {d.sizeBytes !== undefined && (
                            <span className="shrink-0 text-slate-500">({Math.max(1, Math.round(d.sizeBytes / 1024))} KB)</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <a
                            href={previewHref}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500 bg-white px-2.5 py-1 font-bold text-emerald-800 hover:bg-emerald-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Preview</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => setDocs((prev) => prev.filter((_, idx) => idx !== i))}
                            className="inline-flex items-center justify-center rounded-lg border border-rose-300 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                            aria-label="Remove file"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>{t.common.uploadHint}</span>
              </p>
            </div>

            {challenge && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs">
                <span className="font-semibold text-amber-950">
                  {t.careers.challengeLabel}: <strong>{challenge.question}</strong>
                </span>
                <input
                  type="text"
                  required
                  value={captchaAnswer}
                  onChange={(e) => setCaptchaAnswer(e.target.value)}
                  className="w-24 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-center font-bold"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSelectedVacancy(null)}
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.common.cancel}
              </button>
              <button type="submit" className="rounded-xl bg-brand-600 px-8 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-brand-700">
                {t.careers.submitApplicationBtn}
              </button>
            </div>
          </form>
        </div>
      ) : (
      <>
      {/* Search & Employment Type Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder={t.careers.filterSearchPlaceholder}
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs"
          />
        </div>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
        >
          <option value="">{t.common.all}</option>
          <option value="FULL_TIME">{tr(t.statuses, 'FULL_TIME')}</option>
          <option value="PART_TIME">{tr(t.statuses, 'PART_TIME')}</option>
          <option value="CONTRACT">{tr(t.statuses, 'CONTRACT')}</option>
          <option value="EXTERNAL_PARTNER">{tr(t.statuses, 'EXTERNAL_PARTNER')}</option>
        </select>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-xl font-bold text-slate-900">{t.careers.openVacancies}</h2>
          {vacancies.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">{t.careers.noVacancies}</div>
          ) : (
            vacancies.map((v) => (
              <div key={v.id} className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="rounded-md bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-800">
                      {tr(t.roles as Record<string, string>, v.target_role)}
                    </span>
                    <h3 className="mt-2 text-lg font-bold text-slate-900">{v.title}</h3>
                    {v.department_name && <p className="text-xs font-medium text-slate-500">{v.department_name}</p>}
                  </div>
                  <StatusBadge status={v.employment_type} />
                </div>

                <p className="text-sm text-slate-700 leading-relaxed">{v.description}</p>
                {v.required_qualifications && (
                  <p className="text-xs text-slate-600">
                    <strong>{t.careers.qualificationsLabel}:</strong> {v.required_qualifications}
                  </p>
                )}
                {v.required_documents && (
                  <p className="text-xs text-slate-600">
                    <strong>{t.careers.requiredDocsLabel}:</strong> {v.required_documents}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <div className="flex flex-wrap gap-3">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-brand-700" />
                      {v.work_location}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-brand-700" />
                      {t.careers.deadlineLabel}: {v.deadline?.slice(0, 10)}
                    </span>
                    <span>
                      {t.careers.positionsLabel}: <strong>{v.positions_count}</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedVacancy(v)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{t.careers.applyTitle}</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Reference Tracker & Signed-In My Applications */}
        <div className="space-y-5">
          {/* Reference-based Public Tracker */}
          <form onSubmit={handleTrackStatus} className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3">
            <h2 className="font-bold text-slate-900 text-sm">{t.careers.trackSectionTitle}</h2>
            <input
              type="text"
              required
              placeholder={t.careers.refCodeLabel}
              value={trackRef}
              onChange={(e) => setTrackRef(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
            />
            <input
              type="text"
              required
              placeholder={t.careers.contactMatchLabel}
              value={trackContact}
              onChange={(e) => setTrackContact(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <button type="submit" className="w-full rounded-xl border border-brand-600 bg-brand-50 px-4 py-2 text-xs font-bold text-brand-800 hover:bg-brand-100">
              {t.careers.trackBtn}
            </button>

            {trackResult && (
              <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="min-w-0 text-slate-900">{trackResult.application.vacancy_title}</strong>
                  <StatusBadge status={trackResult.application.status} />
                </div>
                <p className="font-mono text-[11px] text-slate-600">{trackResult.application.application_ref}</p>
                {trackResult.offer && (
                  <div className="rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-[11px] text-slate-700">
                    <span className="font-semibold text-slate-900">{trackResult.offer.position_title}</span>
                    {trackResult.offer.salary_etb ? ` · ${Number(trackResult.offer.salary_etb).toLocaleString()} ETB` : ''}
                  </div>
                )}
                {trackResult.history.map((h, i) => (
                  <p key={i} className="text-[11px] text-slate-600">
                    {tr(t.statuses, h.to_status)} · {h.created_at?.slice(0, 10)} {h.reason ? `(${h.reason})` : ''}
                  </p>
                ))}
                {trackResult.application.status === 'OFFER_ISSUED' && (
                  <div className="flex flex-wrap gap-2 pt-1.5">
                    <button
                      type="button"
                      onClick={() => handlePublicOfferResponse('ACCEPT')}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      {t.careers.acceptOfferBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePublicOfferResponse('DECLINE')}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {t.careers.declineOfferBtn}
                    </button>
                  </div>
                )}
              </div>
            )}
          </form>

          {user && (
            <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3">
              <h2 className="font-bold text-slate-900">{t.careers.myApplications}</h2>
              {myApps.length === 0 ? (
                <p className="text-xs text-slate-500">{t.careers.noApplications}</p>
              ) : (
                myApps.map((a) => (
                  <div key={a.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="min-w-0 text-slate-900">{a.vacancy_title}</strong>
                      <StatusBadge status={a.status} />
                    </div>
                    <p className="text-slate-500">
                      {a.application_ref ? `${a.application_ref} · ` : ''}
                      {a.work_location} · {a.created_at?.slice(0, 10)}
                    </p>
                    {a.status === 'OFFER_ISSUED' && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await apiRequest(`/applications/me/${a.id}/offer-response`, {
                                method: 'POST',
                                body: JSON.stringify({ decision: 'ACCEPT' }),
                              });
                              setFeedback({ type: 'ok', text: t.careers.offerResponded });
                              await load();
                            } catch (err) {
                              setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                            }
                          }}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white"
                        >
                          {t.careers.acceptOfferBtn}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await apiRequest(`/applications/me/${a.id}/offer-response`, {
                                method: 'POST',
                                body: JSON.stringify({ decision: 'DECLINE' }),
                              });
                              setFeedback({ type: 'ok', text: t.careers.offerResponded });
                              await load();
                            } catch (err) {
                              setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                            }
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
                        >
                          {t.careers.declineOfferBtn}
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
      </>
      )}
    </div>
  );
}
