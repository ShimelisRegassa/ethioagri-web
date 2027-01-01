'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Briefcase,
  ClipboardCheck,
  Globe,
  LayoutDashboard,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useI18n } from '@/i18n';
import { API_BASE, ApiClientError, apiRequest, apiUpload, getAccessToken, notifyNotificationsChanged, resolveAssetUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { getActiveRole, isStaffPortalRole, type CanonicalRole } from '@/lib/workspaces';
import { AuthorizedAsset } from '@/components/AuthorizedAsset';
import { StatusBadge } from '@/components/StatusBadge';

type AdminTabId =
  | 'queue'
  | 'overview'
  | 'users'
  | 'verification'
  | 'listings'
  | 'complaints'
  | 'feedback'
  | 'vacancies'
  | 'applications'
  | 'staff'
  | 'rbac'
  | 'payments'
  | 'cms'
  | 'ads'
  | 'content'
  | 'logistics'
  | 'reports'
  | 'locations'
  | 'technical'
  | 'audit';

function getDepartmentTabs(role: CanonicalRole | null): AdminTabId[] {
  switch (role) {
    case 'HR_ADMIN':
      return ['queue', 'vacancies', 'applications', 'staff', 'reports'];
    case 'CONSULTANT_ADMIN':
      return ['queue', 'vacancies', 'applications', 'staff', 'verification', 'reports'];
    case 'FINANCE_ADMIN':
      return ['queue', 'payments', 'reports'];
    case 'USER_ADMIN':
      return ['queue', 'verification', 'users', 'reports', 'audit'];
    case 'AGRICULTURAL_COORDINATOR':
      return ['queue', 'verification', 'users', 'cms', 'content', 'locations'];
    case 'MARKETPLACE_ADMIN':
      return ['queue', 'listings', 'ads', 'complaints', 'feedback', 'reports'];
    case 'CONTENT_ADMIN':
      return ['queue', 'cms', 'ads', 'content'];
    case 'SUPPORT_ADMIN':
      return ['queue', 'complaints', 'feedback', 'logistics', 'reports'];
    case 'LOGISTICS_ADMIN':
      return ['queue', 'logistics', 'reports'];
    case 'TECH_ADMIN':
      return ['technical', 'cms', 'ads', 'locations', 'audit', 'content'];
    case 'SUPER_ADMIN':
      return [
        'overview',
        'queue',
        'verification',
        'users',
        'staff',
        'rbac',
        'complaints',
        'feedback',
        'listings',
        'logistics',
        'payments',
        'vacancies',
        'applications',
        'cms',
        'ads',
        'content',
        'locations',
        'reports',
        'technical',
        'audit',
      ];
    default:
      return [];
  }
}

interface OverviewData {
  totalUsers: number | null;
  activeListings: number | null;
  totalOrders: number | null;
  orderVolumeEtb: string | null;
  pendingVerifications: number | null;
  openComplaints: number | null;
  regionalFarmers: { region: string; count: number }[];
}

interface AdminUserRow {
  id: string;
  full_name: string;
  email: string | null;
  phone_number: string | null;
  account_status: string;
  is_verified: boolean;
  roles: string[];
}

interface AdminListingRow {
  id: string;
  product_name: string;
  farmer_name: string;
  category_code: string;
  price_per_unit: string;
  unit: string;
  status: string;
  moderation_status: string;
}

interface ComplaintRow {
  id: string;
  reference_code: string | null;
  target_type: string;
  target_id: string;
  reason: string;
  status: string;
  resolution_note: string | null;
  appeal_status: string;
  appeal_note: string | null;
  evidence_url?: string | null;
  reporter_name: string;
  order_product_name?: string | null;
  order_buyer_name?: string | null;
  order_farmer_name?: string | null;
  driver_name?: string | null;
  driver_phone?: string | null;
  vehicle_info?: string | null;
}

interface ApprovalRow {
  id: string;
  action_type: string;
  target_type: string;
  target_id: string;
  reason: string;
  status: string;
  decision_note: string;
  requested_by: string;
  requested_by_name: string;
  approved_by_name: string | null;
  created_at: string;
}

interface WorkQueueBundle {
  totalPending: number;
  items: { queueType: string; id: string; title: string; subtitle: string; status: string; targetTab: string; createdAt: string }[];
}

interface RefundAdminRow {
  id: string;
  order_id: string;
  amount: string;
  reason: string;
  status: string;
  decision_note: string | null;
  requester_name: string;
  created_at: string;
}

interface CmsSlideRow {
  id: string;
  title_en: string;
  subtitle_en: string;
  cta_link: string;
  desktop_image_url: string;
  mobile_image_url: string | null;
  sort_order: number;
  status: string;
  expires_at: string | null;
}

interface CmsContentRow {
  id: string;
  category: string;
  custom_title: string;
  custom_body: string;
  status: string;
  event_date: string | null;
  location: string;
  expires_at: string | null;
}

interface CmsAdRow {
  id: string;
  title: string;
  description: string;
  category: string;
  advertiser_name: string;
  destination_url: string;
  banner_image_url: string | null;
  placement: string;
  status: string;
  view_count: number;
  click_count: number;
  expires_at: string;
  rejection_reason: string | null;
}

interface FeedbackAdminRow {
  id: string;
  user_name: string;
  category: string;
  rating: number;
  subject: string;
  message: string;
  status: string;
  staff_response: string | null;
}

interface LocationAdminRow {
  id: string;
  level: string;
  code: string;
  name_en: string;
  name_om: string;
  name_am: string;
  is_active: boolean;
}

interface ReportsBundle {
  generatedAt: string;
  usersByStatus: { label: string; count: number }[];
  ordersByStatus: { label: string; count: number; amount_etb: string }[];
  paymentsSummary: { label: string; count: number; amount_etb: string }[];
  complaintsByStatus: { label: string; count: number }[];
  applicationsByStatus: { label: string; count: number }[];
  adsSummary: { label: string; count: number; views: number; clicks: number }[];
  activityTotals: { farms_total?: number; consultations_total?: number; questions_total?: number; answers_total?: number };
}

interface AuditLogRow {
  id: string;
  actor_name: string | null;
  action: string;
  target_type: string;
  target_id: string;
  reason: string;
  created_at: string;
}

interface CmsContentRow {
  id: string;
  category: string;
  custom_title: string;
  custom_body: string;
  status: string;
  event_date: string | null;
  location: string;
  expires_at: string | null;
}

interface CmsAdRow {
  id: string;
  title: string;
  description: string;
  category: string;
  advertiser_name: string;
  destination_url: string;
  banner_image_url: string | null;
  placement: string;
  status: string;
  view_count: number;
  click_count: number;
  expires_at: string;
  rejection_reason: string | null;
}

interface FeedbackAdminRow {
  id: string;
  user_name: string;
  category: string;
  rating: number;
  subject: string;
  message: string;
  status: string;
  staff_response: string | null;
}

interface LocationAdminRow {
  id: string;
  level: string;
  code: string;
  name_en: string;
  name_om: string;
  name_am: string;
  is_active: boolean;
}

interface ReportsBundle {
  generatedAt: string;
  usersByStatus: { label: string; count: number }[];
  ordersByStatus: { label: string; count: number; amount_etb: string }[];
  paymentsSummary: { label: string; count: number; amount_etb: string }[];
  complaintsByStatus: { label: string; count: number }[];
  applicationsByStatus: { label: string; count: number }[];
  adsSummary: { label: string; count: number; views: number; clicks: number }[];
  activityTotals: { farms_total?: number; consultations_total?: number; questions_total?: number; answers_total?: number };
}

interface DepartmentRow {
  id: string;
  name: string;
}

interface VacancyRow {
  id: string;
  title: string;
  target_role: string;
  employment_type?: string;
  status: string;
  deadline: string;
  application_count: number;
}

interface ApplicationRow {
  id: string;
  application_ref?: string | null;
  vacancy_title: string;
  target_role: string;
  department_id: string | null;
  full_name: string;
  phone_number: string;
  email: string | null;
  location?: string | null;
  education: string;
  experience_years: number;
  qualifications?: string | null;
  skills?: string | null;
  cv_summary?: string | null;
  cover_letter?: string | null;
  references_info?: string | null;
  documents_json?: { kind?: string; url?: string; name?: string }[] | null;
  status: string;
  created_at?: string;
}

interface StaffRow {
  id: string;
  user_id: string;
  employee_number: string;
  full_name: string;
  email: string | null;
  phone_number: string | null;
  department_name: string | null;
  assigned_region: string | null;
  employment_status: string;
  current_position: string | null;
  active_roles: string[];
}

interface RoleRow {
  id: string;
  name: string;
  description: string;
}

interface VerificationRow {
  id: string;
  user_id: string;
  full_name: string;
  email: string | null;
  phone_number: string | null;
  request_type: string;
  target_level: number;
  evidence_summary: string;
  document_ref: string;
  status: string;
  verification_level: number;
}

interface AdminPaymentRow {
  id: string;
  order_id: string;
  amount: string;
  provider: string;
  provider_reference: string | null;
  receipt_url?: string | null;
  status: string;
  buyer_name: string;
  farmer_name: string;
  has_dispute?: boolean;
  created_at: string;
}

interface WorkQueueBundle {
  totalPending: number;
  items: { queueType: string; id: string; title: string; subtitle: string; status: string; targetTab: string; createdAt: string }[];
}

interface RefundAdminRow {
  id: string;
  order_id: string;
  amount: string;
  reason: string;
  status: string;
  decision_note: string | null;
  requester_name: string;
  created_at: string;
}

interface CmsSlideRow {
  id: string;
  title_en: string;
  subtitle_en: string;
  cta_link: string;
  desktop_image_url: string;
  mobile_image_url: string | null;
  sort_order: number;
  status: string;
  expires_at: string | null;
}

interface CmsContentRow {
  id: string;
  category: string;
  custom_title: string;
  custom_body: string;
  status: string;
  event_date: string | null;
  location: string;
  expires_at: string | null;
}

interface CmsAdRow {
  id: string;
  title: string;
  description: string;
  category: string;
  advertiser_name: string;
  destination_url: string;
  banner_image_url: string | null;
  placement: string;
  status: string;
  view_count: number;
  click_count: number;
  expires_at: string;
  rejection_reason: string | null;
}

interface FeedbackAdminRow {
  id: string;
  user_name: string;
  category: string;
  rating: number;
  subject: string;
  message: string;
  status: string;
  staff_response: string | null;
}

interface LocationAdminRow {
  id: string;
  level: string;
  code: string;
  name_en: string;
  name_om: string;
  name_am: string;
  is_active: boolean;
}

interface ReportsBundle {
  generatedAt: string;
  usersByStatus: { label: string; count: number }[];
  ordersByStatus: { label: string; count: number; amount_etb: string }[];
  paymentsSummary: { label: string; count: number; amount_etb: string }[];
  complaintsByStatus: { label: string; count: number }[];
  applicationsByStatus: { label: string; count: number }[];
  adsSummary: { label: string; count: number; views: number; clicks: number }[];
  activityTotals: { farms_total?: number; consultations_total?: number; questions_total?: number; answers_total?: number };
}

const ALL_STAFF_ROLE_OPTIONS = ['CONSULTANT'];

const ACTIVE_PLATFORM_ROLES = new Set([
  'FARMER',
  'BUYER',
  'INPUT_SUPPLIER',
  'TRANSPORT_PROVIDER',
  'WAREHOUSE_PROVIDER',
  'MACHINERY_PROVIDER',
  'COOPERATIVE_MANAGER',
  'CONSULTANT',
  'SUPER_ADMIN',
]);

function AdminPageContent() {
  const { t, tr, trError } = useI18n();
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const sectionParam = searchParams.get('section') || 'overview';
  const activeRole = getActiveRole(user);
  const visibleTabs = useMemo(() => getDepartmentTabs(activeRole), [activeRole]);
  const [tab, setTab] = useState<AdminTabId>('overview');

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [listings, setListings] = useState<AdminListingRow[]>([]);
  const [complaints, setComplaints] = useState<ComplaintRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<(AuditLogRow & { effective_actor_role?: string; module?: string; result?: string; previous_values?: unknown; updated_values?: unknown })[]>([]);
  const [auditFilters, setAuditFilters] = useState({ q: '', actorRole: '', module: '', result: '', dateFrom: '', dateTo: '' });
  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [vacancies, setVacancies] = useState<VacancyRow[]>([]);
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [verifications, setVerifications] = useState<VerificationRow[]>([]);
  const [adminPayments, setAdminPayments] = useState<AdminPaymentRow[]>([]);
  const [paymentFilters, setPaymentFilters] = useState({ q: '', status: '', dateFrom: '', dateTo: '' });
  const [paymentRejectReason, setPaymentRejectReason] = useState<Record<string, string>>({});
  const [refunds, setRefunds] = useState<RefundAdminRow[]>([]);
  const [workQueue, setWorkQueue] = useState<WorkQueueBundle | null>(null);
  const [cmsSlides, setCmsSlides] = useState<CmsSlideRow[]>([]);
  const [cmsContent, setCmsContent] = useState<CmsContentRow[]>([]);
  const [cmsAds, setCmsAds] = useState<CmsAdRow[]>([]);
  const [featuredConsultants, setFeaturedConsultants] = useState<{ id: string; full_name: string; specialization: string; is_featured?: boolean }[]>([]);
  const [featuredCoops, setFeaturedCoops] = useState<{ id: string; cooperative_name: string; location: string; is_featured?: boolean }[]>([]);
  const [feedbackRows, setFeedbackRows] = useState<FeedbackAdminRow[]>([]);
  const [locations, setLocations] = useState<LocationAdminRow[]>([]);
  const [reportsData, setReportsData] = useState<ReportsBundle | null>(null);
  const [internalNoteInput, setInternalNoteInput] = useState<Record<string, string>>({});
  const [slideForm, setSlideForm] = useState({
    titleEn: '',
    subtitleEn: '',
    ctaLink: '/marketplace',
    desktopImageUrl: '/images/hero-teff-highlands.jpg',
    mobileImageUrl: '',
    status: 'PUBLISHED',
    expiresAt: '',
  });
  const [cmsForm, setCmsForm] = useState({
    category: 'ANNOUNCEMENT',
    title: '',
    body: '',
    status: 'PUBLISHED',
    location: '',
    eventDate: '',
    expiresAt: '',
  });
  const [locForm, setLocForm] = useState({ level: 'REGION', code: '', nameEn: '', nameOm: '', nameAm: '' });
  const [logisticsData, setLogisticsData] = useState<{
    transportRequests: { id: string; pickup_location: string; delivery_location: string; cargo_summary: string; status: string }[];
    transportBookings: { id: string; provider_name: string; agreed_fee_etb: string; booking_status: string }[];
    deliveryDisputes: { id: string; issue_type: string; description: string; raised_by_name: string; status: string }[];
  }>({ transportRequests: [], transportBookings: [], deliveryDisputes: [] });
  const [techHealth, setTechHealth] = useState<{
    dbMode: string;
    nodeVersion: string;
    uptimeSeconds: number;
    activeSessions: number;
    failedLogins24h: number;
    activeUsers: number;
    totalAuditEntries: number;
    enforcedMfa: boolean;
  } | null>(null);
  const [knowledgeForm, setKnowledgeForm] = useState({
    category: 'CROP_GUIDE',
    cropCode: 'TEFF',
    titleEn: '',
    summaryEn: '',
    bodyEn: '',
  });
  const [interviewDraft, setInterviewDraft] = useState<Record<string, { mode: 'IN_PERSON' | 'VIDEO' | 'PHONE' | 'ASSESSMENT'; score: string; outcome: 'PENDING' | 'PASSED' | 'FAILED'; salary: string }>>({});
  const [appFeedback, setAppFeedback] = useState<Record<string, { type: 'ok' | 'err'; text: string }>>({});

  const [reasonInput, setReasonInput] = useState<Record<string, string>>({});
  const [announcements, setAnnouncements] = useState<{ id: string; custom_title: string; custom_body: string; created_at: string }[]>([]);
  const [announcement, setAnnouncement] = useState({ title: '', body: '' });
  const [vacancyForm, setVacancyForm] = useState({
    title: '',
    departmentId: '',
    targetRole: 'CONSULTANT',
    employmentType: 'FULL_TIME',
    description: '',
    requiredQualifications: '',
    requiredDocuments: '',
    deadline: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    status: 'PUBLISHED',
  });
  const [appointForm, setAppointForm] = useState({
    fullName: '',
    phoneNumber: '',
    email: '',
    roleName: 'CONSULTANT',
    departmentId: '',
    positionTitle: '',
    employmentType: 'FULL_TIME',
    assignedRegion: 'Oromia',
  });
  const [roleAssign, setRoleAssign] = useState({ userId: '', roleName: 'CONSULTANT', reason: '' });
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const isAdmin = isStaffPortalRole(activeRole) && visibleTabs.length > 0;

  useEffect(() => {
    if (visibleTabs.length > 0 && !visibleTabs.includes(tab)) {
      setTab(visibleTabs[0]);
    }
  }, [visibleTabs, tab]);

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    const has = (id: AdminTabId) => visibleTabs.includes(id);
    const [ov, annRows, us, ls, cp, al, dp, vac, apps, st, rl, vr, apay, logi, tech, wq, refRows, slRows, cntRows, adRows, bundle, fbRows, locRows, repData] = await Promise.all([
      has('overview') ? apiRequest<OverviewData>('/admin/overview').catch(() => null) : Promise.resolve(null),
      has('overview') ? apiRequest<{ id: string; custom_title: string; custom_body: string; created_at: string }[]>('/admin/announcements').catch(() => []) : Promise.resolve([]),
      has('users') ? apiRequest<AdminUserRow[]>('/admin/users').catch(() => []) : Promise.resolve([]),
      has('listings') ? apiRequest<AdminListingRow[]>('/admin/listings').catch(() => []) : Promise.resolve([]),
      has('complaints') ? apiRequest<ComplaintRow[]>('/admin/complaints').catch(() => []) : Promise.resolve([]),
      has('audit')
        ? apiRequest<AuditLogRow[]>(
            `/admin/audit-logs?${new URLSearchParams(
              Object.entries(auditFilters).filter(([, v]) => Boolean(v && v.trim())),
            ).toString()}`,
          ).catch(() => [])
        : Promise.resolve([]),
      has('vacancies') || has('staff') ? apiRequest<DepartmentRow[]>('/admin/departments').catch(() => []) : Promise.resolve([]),
      has('vacancies') ? apiRequest<VacancyRow[]>('/admin/vacancies').catch(() => []) : Promise.resolve([]),
      has('applications') ? apiRequest<ApplicationRow[]>('/admin/applications').catch(() => []) : Promise.resolve([]),
      has('staff') ? apiRequest<StaffRow[]>('/admin/staff').catch(() => []) : Promise.resolve([]),
      has('rbac') ? apiRequest<RoleRow[]>('/admin/roles').catch(() => []) : Promise.resolve([]),
      has('verification') ? apiRequest<VerificationRow[]>('/admin/verification').catch(() => []) : Promise.resolve([]),
      has('payments')
        ? apiRequest<AdminPaymentRow[]>(
            `/admin/payments?${new URLSearchParams(
              Object.entries(paymentFilters).filter(([, v]) => Boolean(v && v.trim())),
            ).toString()}`,
          ).catch(() => [])
        : Promise.resolve([]),
      has('logistics') ? apiRequest<typeof logisticsData>('/admin/logistics/deliveries').catch(() => ({ transportRequests: [], transportBookings: [], deliveryDisputes: [] })) : Promise.resolve({ transportRequests: [], transportBookings: [], deliveryDisputes: [] }),
      has('technical') ? apiRequest<typeof techHealth>('/admin/technical/health').catch(() => null) : Promise.resolve(null),
      has('queue') ? apiRequest<WorkQueueBundle>('/admin/work-queue').catch(() => null) : Promise.resolve(null),
      has('payments') ? apiRequest<RefundAdminRow[]>('/admin/refunds').catch(() => []) : Promise.resolve([]),
      has('cms') ? apiRequest<CmsSlideRow[]>('/admin/cms/slides').catch(() => []) : Promise.resolve([]),
      has('cms') ? apiRequest<CmsContentRow[]>('/admin/cms/content').catch(() => []) : Promise.resolve([]),
      has('ads') ? apiRequest<CmsAdRow[]>('/admin/ads').catch(() => []) : Promise.resolve([]),
      has('cms') ? apiRequest<{ featuredConsultants: { id: string; full_name: string; specialization: string; is_featured?: boolean }[]; featuredCooperatives: { id: string; cooperative_name: string; location: string; is_featured?: boolean }[] }>('/homepage/bundle').catch(() => null) : Promise.resolve(null),
      has('feedback') ? apiRequest<FeedbackAdminRow[]>('/admin/feedback').catch(() => []) : Promise.resolve([]),
      has('locations') ? apiRequest<LocationAdminRow[]>('/admin/locations').catch(() => []) : Promise.resolve([]),
      has('reports') ? apiRequest<ReportsBundle>('/admin/reports').catch(() => null) : Promise.resolve(null),
    ]);
    setOverview(ov);
    setAnnouncements(annRows);
    setUsers(us);
    if (us.length > 0) setRoleAssign((p) => ({ ...p, userId: p.userId || us[0].id }));
    setListings(ls);
    setComplaints(cp);
    setAuditLogs(al);
    setDepartments(dp);
    if (dp.length > 0) {
      setVacancyForm((p) => ({ ...p, departmentId: p.departmentId || dp[0].id }));
      setAppointForm((p) => ({ ...p, departmentId: p.departmentId || dp[0].id }));
    }
    setVacancies(vac);
    setApplications(apps);
    setStaff(st);
    setRoles(rl.filter((r) => ACTIVE_PLATFORM_ROLES.has(r.name)));
    setVerifications(vr);
    setAdminPayments(apay);
    setLogisticsData(logi);
    setTechHealth(tech);
    setWorkQueue(wq);
    setRefunds(refRows);
    setCmsSlides(slRows);
    setCmsContent(cntRows);
    setCmsAds(adRows);
    setFeaturedConsultants(bundle?.featuredConsultants || []);
    setFeaturedCoops(bundle?.featuredCooperatives || []);
    setFeedbackRows(fbRows);
    setLocations(locRows);
    setReportsData(repData);
  }, [isAdmin, visibleTabs]);

  useEffect(() => {
    loadAll().catch(() => {});
  }, [loadAll]);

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

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-sm font-semibold text-rose-800">
        {t.errors.FORBIDDEN}
      </div>
    );
  }

  const runAction = async (fn: () => Promise<void>, okText?: string) => {
    setErrMsg(null);
    setInfoMsg(null);
    try {
      await fn();
      await loadAll();
      setInfoMsg(okText || t.common.save);
      notifyNotificationsChanged();
    } catch (err) {
      setErrMsg(err instanceof ApiClientError ? trError(err.code) : t.common.networkError);
    }
  };

  const runAppAction = async (appId: string, fn: () => Promise<string | void>) => {
    setAppFeedback((prev) => {
      const next = { ...prev };
      delete next[appId];
      return next;
    });
    try {
      const msg = await fn();
      await loadAll();
      notifyNotificationsChanged();
      setAppFeedback((prev) => ({ ...prev, [appId]: { type: 'ok', text: msg || t.common.save } }));
    } catch (err) {
      setAppFeedback((prev) => ({
        ...prev,
        [appId]: { type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError },
      }));
    }
  };

  const downloadReportCsv = async (section: string) => {
    setErrMsg(null);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_BASE}/admin/reports/export?section=${encodeURIComponent(section)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ethioagri-${section}-report.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setErrMsg(t.common.networkError);
    }
  };

  const tabLabels: Record<AdminTabId, string> = {
    queue: t.portals.officerQueueTab,
    overview: t.admin.tabOverview,
    users: t.admin.tabUsers,
    verification: t.admin.tabVerification,
    listings: t.admin.tabListings,
    complaints: t.admin.tabComplaints,
    feedback: t.portals.feedbackAdminTab,
    vacancies: t.admin.tabVacancies,
    applications: t.admin.tabApplications,
    staff: t.admin.tabStaff,
    rbac: t.admin.tabRbac,
    payments: t.admin.tabPayments,
    cms: t.portals.cmsTab,
    ads: t.portals.adsTab,
    content: t.knowledge.publishTitle,
    logistics: t.portals.logisticsScopeTitle,
    reports: t.portals.reportsTab,
    locations: t.portals.locationsAdminTab,
    technical: t.portals.techScopeTitle,
    audit: t.admin.tabAudit,
  };

  const adminSections: {
    id: 'overview' | 'users' | 'operations' | 'jobs' | 'website' | 'security';
    label: string;
    Icon: typeof LayoutDashboard;
    tabs: AdminTabId[];
  }[] = useMemo(
    () => [
      { id: 'overview', label: t.nav.mgmtOverview, Icon: LayoutDashboard, tabs: ['overview', 'queue'] },
      { id: 'users', label: t.nav.mgmtUsers, Icon: Users, tabs: ['verification', 'users', 'staff', 'rbac'] },
      { id: 'operations', label: t.nav.mgmtOperations, Icon: ClipboardCheck, tabs: ['complaints', 'feedback', 'listings', 'logistics', 'payments'] },
      { id: 'jobs', label: t.nav.mgmtJobs, Icon: Briefcase, tabs: ['vacancies', 'applications'] },
      { id: 'website', label: t.nav.mgmtWebsite, Icon: Globe, tabs: ['cms', 'ads', 'content', 'locations'] },
      { id: 'security', label: t.nav.mgmtSecurity, Icon: ShieldCheck, tabs: ['reports', 'technical', 'audit'] },
    ],
    [t.nav],
  );
  const visibleSections = useMemo(
    () =>
      adminSections
        .map((s) => ({ ...s, tabs: s.tabs.filter((tid) => visibleTabs.includes(tid)) }))
        .filter((s) => s.tabs.length > 0),
    [adminSections, visibleTabs],
  );

  useEffect(() => {
    const matched = visibleSections.find((s) => s.id === sectionParam) || visibleSections[0];
    if (matched && !matched.tabs.includes(tab)) {
      setTab(matched.tabs[0]);
    }
  }, [sectionParam, visibleSections, tab]);

  const activeSection = visibleSections.find((s) => s.tabs.includes(tab)) || visibleSections[0];
  const SectionIcon = activeSection?.Icon || LayoutDashboard;
  const showTab = (tid: AdminTabId) => visibleTabs.includes(tid) && tab === tid;

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-brand-700 border border-emerald-100">
              <SectionIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{activeSection?.label || t.nav.mgmtOverview}</h1>
              <p className="mt-1 text-sm text-slate-600">
                Select a topic below to view and manage it.
              </p>
            </div>
          </div>
          <span className="inline-flex w-fit items-center rounded-full bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 border border-emerald-200">
            {tabLabels[tab] || tab}
          </span>
        </div>

        {activeSection && (
          <div className="flex items-center gap-2 overflow-x-auto border-t border-slate-100 pt-4 pb-1 md:flex-wrap md:overflow-visible md:pb-0">
            {activeSection.tabs.map((tid) => {
              const isTopicActive = tab === tid;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => setTab(tid)}
                  className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition ${
                    isTopicActive
                      ? 'bg-brand-700 text-white shadow-sm'
                      : 'border border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-emerald-50 hover:text-brand-800'
                  }`}
                >
                  {tabLabels[tid] || tid}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {errMsg && <div className="sticky top-20 z-20 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800 shadow-md">{errMsg}</div>}
      {infoMsg && <div className="sticky top-20 z-20 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900 shadow-md">{infoMsg}</div>}

      {showTab('queue') && workQueue && (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-sm flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900">{t.portals.officerQueueTab}</span>
            <span className="rounded-full bg-brand-700 px-3 py-1 text-xs font-extrabold text-white">{workQueue.totalPending}</span>
          </div>
          {workQueue.items.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">{t.common.noData}</div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {workQueue.items.map((item) => (
                <button
                  key={`${item.queueType}-${item.id}`}
                  type="button"
                  onClick={() => visibleTabs.includes(item.targetTab as AdminTabId) && setTab(item.targetTab as AdminTabId)}
                  className="h-full text-left rounded-xl border border-emerald-100 bg-white p-4 shadow-sm hover:border-brand-400 transition flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold uppercase text-brand-700">{item.queueType}</p>
                    <p className="font-bold text-slate-900">{item.title}</p>
                    <p className="text-xs text-slate-600 line-clamp-1">{item.subtitle}</p>
                  </div>
                  <StatusBadge status={item.status} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {showTab('overview') && overview && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <div className="flex flex-col justify-between rounded-xl border border-emerald-100 bg-white p-4">
              <p className="text-xs text-slate-500">{t.admin.totalUsers}</p>
              <p className="mt-1 text-2xl font-bold text-brand-800">{overview.totalUsers}</p>
            </div>
            <div className="flex flex-col justify-between rounded-xl border border-emerald-100 bg-white p-4">
              <p className="text-xs text-slate-500">{t.admin.activeListings}</p>
              <p className="mt-1 text-2xl font-bold text-brand-800">{overview.activeListings}</p>
            </div>
            <div className="flex flex-col justify-between rounded-xl border border-emerald-100 bg-white p-4">
              <p className="text-xs text-slate-500">{t.admin.totalOrders}</p>
              <p className="mt-1 text-2xl font-bold text-brand-800">{overview.totalOrders}</p>
            </div>
            <div className="flex flex-col justify-between rounded-xl border border-emerald-100 bg-white p-4">
              <p className="text-xs text-slate-500">{t.admin.orderVolume}</p>
              <p className="mt-1 break-words text-lg xl:text-xl font-bold text-brand-800">{Number(overview.orderVolumeEtb).toLocaleString()}</p>
            </div>
            <div className="flex flex-col justify-between rounded-xl border border-emerald-100 bg-white p-4">
              <p className="text-xs text-slate-500">{t.admin.pendingVerifications}</p>
              <p className="mt-1 text-2xl font-bold text-amber-700">{overview.pendingVerifications}</p>
            </div>
            <div className="flex flex-col justify-between rounded-xl border border-emerald-100 bg-white p-4">
              <p className="text-xs text-slate-500">{t.admin.openComplaints}</p>
              <p className="mt-1 text-2xl font-bold text-rose-700">{overview.openComplaints}</p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-emerald-100 bg-white p-5">
              <h2 className="font-bold text-slate-900">{t.admin.regionalDistribution}</h2>
              <div className="mt-3 space-y-2">
                {overview.regionalFarmers.map((r) => (
                  <div key={r.region} className="flex items-center justify-between text-sm">
                    <span>{tr(t.regions as Record<string, string>, r.region, r.region)}</span>
                    <strong>{r.count}</strong>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await apiRequest('/admin/announcements', { method: 'POST', body: JSON.stringify(announcement) });
                  setAnnouncement({ title: '', body: '' });
                });
              }}
              className="rounded-xl border border-emerald-100 bg-white p-5 space-y-3"
            >
              <h2 className="font-bold text-slate-900">{t.admin.publishAnnouncementTitle}</h2>
              <input
                type="text"
                required
                placeholder={t.admin.announcementTitle}
                value={announcement.title}
                onChange={(e) => setAnnouncement({ ...announcement, title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={2}
                required
                placeholder={t.admin.announcementBody}
                value={announcement.body}
                onChange={(e) => setAnnouncement({ ...announcement, body: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button type="submit" className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-bold text-white">
                {t.admin.publishAnnouncementBtn}
              </button>
              {announcements.length > 0 && (
                <div className="border-t border-slate-100 pt-3 space-y-2">
                  {announcements.map((a) => (
                    <div key={a.id} className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{a.custom_title}</p>
                        <p className="text-slate-600 line-clamp-2">{a.custom_body}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => runAction(() => apiRequest(`/admin/announcements/${a.id}`, { method: 'DELETE' }))}
                        className="shrink-0 rounded-lg border border-rose-200 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {showTab('users') && (
        <div className="space-y-3">
          {users.map((u) => (
            <div key={u.id} className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-slate-900">{u.full_name}</strong>
                  <StatusBadge status={u.account_status} />
                  {u.is_verified && <StatusBadge status="VERIFIED" />}
                </div>
                <p className="text-xs text-slate-600">
                  {u.email || u.phone_number} · {u.roles.map((r) => tr(t.roles as Record<string, string>, r)).join(', ')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder={t.admin.auditReasonPrompt}
                  value={reasonInput[u.id] || ''}
                  onChange={(e) => setReasonInput({ ...reasonInput, [u.id]: e.target.value })}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                {!u.is_verified && (
                  <button
                    type="button"
                    onClick={() =>
                      runAction(() =>
                        apiRequest(`/admin/users/${u.id}/status`, {
                          method: 'PATCH',
                          body: JSON.stringify({ isVerified: true, reason: reasonInput[u.id] || 'Verified by admin' }),
                        }),
                      )
                    }
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    {t.admin.verifyUser}
                  </button>
                )}
                {u.account_status === 'ACTIVE' ? (
                  <button
                    type="button"
                    onClick={() =>
                      runAction(() =>
                        apiRequest(`/admin/users/${u.id}/status`, {
                          method: 'PATCH',
                          body: JSON.stringify({ accountStatus: 'SUSPENDED', reason: reasonInput[u.id] || 'Suspended by admin' }),
                        }),
                      )
                    }
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    {t.admin.suspendUser}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      runAction(() =>
                        apiRequest(`/admin/users/${u.id}/status`, {
                          method: 'PATCH',
                          body: JSON.stringify({ accountStatus: 'ACTIVE', reason: reasonInput[u.id] || 'Activated by admin' }),
                        }),
                      )
                    }
                    className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    {t.admin.activateUser}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showTab('verification') && (
        <div className="space-y-3">
          {verifications.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">{t.common.noData}</div>
          ) : (
            verifications.map((v) => (
              <div key={v.id} className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-slate-900">{v.full_name}</strong>
                    <span className="rounded bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-800">Level {v.target_level}</span>
                    <StatusBadge status={v.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-700">{v.evidence_summary}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{v.email || v.phone_number}</span>
                    {v.document_ref && (
                      v.document_ref.startsWith('/api/v1/uploads/') ? (
                        <AuthorizedAsset url={v.document_ref} label={`${t.admin.tabVerification} Doc`} compact />
                      ) : (
                        <span>· Ref: {v.document_ref}</span>
                      )
                    )}
                  </div>
                </div>
                {['SUBMITTED', 'UNDER_REVIEW', 'APPEALED'].includes(v.status) && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        runAction(() =>
                          apiRequest(`/admin/verification/${v.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: 'APPROVED', reviewNotes: reasonInput[v.id] || 'Approved' }),
                          }),
                        )
                      }
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      {t.admin.approveListing}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runAction(() =>
                          apiRequest(`/admin/verification/${v.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: 'ADDITIONAL_INFORMATION_REQUIRED', reviewNotes: reasonInput[v.id] || 'Additional verification documents required' }),
                          }),
                        )
                      }
                      className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900"
                    >
                      {t.statuses.RESUBMISSION_REQUIRED}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {showTab('listings') && (
        <section className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-lg font-bold text-slate-900">{t.admin.tabListings}</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">{listings.length}</span>
          </div>
          <div className="space-y-3">
          {listings.map((l) => (
            <div key={l.id} className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-slate-900">{l.product_name}</strong>
                  <StatusBadge status={l.status} />
                  <StatusBadge status={l.moderation_status} />
                </div>
                <p className="text-xs text-slate-600">
                  {l.farmer_name} · {Number(l.price_per_unit).toLocaleString()} {t.common.etb} / {tr(t.units as Record<string, string>, l.unit)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder={t.admin.auditReasonPrompt}
                  value={reasonInput[l.id] || ''}
                  onChange={(e) => setReasonInput({ ...reasonInput, [l.id]: e.target.value })}
                  className="min-w-[170px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    runAction(() =>
                      apiRequest(`/admin/listings/${l.id}/moderate`, {
                        method: 'PATCH',
                        body: JSON.stringify({ moderationStatus: 'APPROVED', reason: reasonInput[l.id] || 'Approved' }),
                      }),
                    )
                  }
                  className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  {t.admin.approveListing}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runAction(() =>
                      apiRequest(`/admin/listings/${l.id}/moderate`, {
                        method: 'PATCH',
                        body: JSON.stringify({ moderationStatus: 'REJECTED', reason: reasonInput[l.id] || 'Rejected' }),
                      }),
                    )
                  }
                  className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                >
                  {t.admin.rejectListing}
                </button>
              </div>
            </div>
          ))}
          </div>
        </section>
      )}

      {showTab('complaints') && (
        <section className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-lg font-bold text-slate-900">{t.admin.tabComplaints}</h2>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">{complaints.length}</span>
          </div>
          <div className="space-y-4">
          {complaints.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">{t.common.noData}</div>
          ) : (
            complaints.map((c) => (
              <div key={c.id} className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-3">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {c.reference_code && <span className="font-mono text-xs font-bold text-brand-900">{c.reference_code}</span>}
                    <strong className="text-slate-900 break-words">{c.reason}</strong>
                    <StatusBadge status={c.status} />
                    {c.appeal_status && c.appeal_status !== 'NONE' && <StatusBadge status={c.appeal_status} />}
                  </div>
                  <p className="text-xs text-slate-600">{c.target_type} · {c.reporter_name}</p>
                  {c.order_product_name && (
                    <p className="mt-1 text-xs font-medium text-slate-700">
                      Order: <strong>{c.order_product_name}</strong> · {c.order_buyer_name} → {c.order_farmer_name}
                      {c.driver_name && (
                        <span className="ml-2 text-brand-800">
                          · Driver: <strong>{c.driver_name}</strong>
                          {c.driver_phone ? ` (${c.driver_phone})` : ''}
                          {c.vehicle_info ? ` · ${c.vehicle_info}` : ''}
                        </span>
                      )}
                    </p>
                  )}
                  {c.evidence_url && (
                    <div className="mt-1">
                      <AuthorizedAsset url={c.evidence_url} label={t.portals.complaintEvidenceLabel} compact />
                    </div>
                  )}
                  {c.appeal_note && (
                    <p className="mt-1 text-xs font-medium text-amber-800">{t.admin.appealTitle}: {c.appeal_note}</p>
                  )}
                </div>
                {(c.status !== 'RESOLVED' && c.status !== 'DISMISSED') || (c.status === 'DISMISSED' && c.appeal_status === 'SUBMITTED') ? (
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-3">
                  <input
                    type="text"
                    placeholder={t.admin.auditReasonPrompt}
                    value={reasonInput[c.id] || ''}
                    onChange={(e) => setReasonInput({ ...reasonInput, [c.id]: e.target.value })}
                    className="min-w-[160px] flex-1 sm:flex-none rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                  {c.status !== 'RESOLVED' && c.status !== 'DISMISSED' && (
                    <>
                      <input
                        type="text"
                        placeholder={t.portals.internalNotesLabel}
                        value={internalNoteInput[c.id] || ''}
                        onChange={(e) => setInternalNoteInput({ ...internalNoteInput, [c.id]: e.target.value })}
                        className="min-w-[180px] flex-1 sm:flex-none rounded-lg border border-slate-300 bg-amber-50/40 px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          runAction(() =>
                            apiRequest(`/admin/complaints/${c.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({
                                status: 'RESOLVED',
                                resolutionNote: reasonInput[c.id] || 'Resolved',
                                internalNotes: internalNoteInput[c.id] || undefined,
                              }),
                            }),
                          )
                        }
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        {t.admin.resolveComplaintBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(() =>
                            apiRequest(`/admin/complaints/${c.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({
                                status: 'DISMISSED',
                                resolutionNote: reasonInput[c.id] || 'Dismissed',
                                internalNotes: internalNoteInput[c.id] || undefined,
                              }),
                            }),
                          )
                        }
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        {t.admin.dismissComplaintBtn}
                      </button>
                    </>
                  )}
                  {c.status === 'DISMISSED' && c.appeal_status === 'SUBMITTED' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(() =>
                            apiRequest(`/admin/complaints/${c.id}/appeal`, {
                              method: 'PATCH',
                              body: JSON.stringify({ appealStatus: 'UPHELD', appealResolutionNote: reasonInput[c.id] || 'Appeal upheld for review' }),
                            }),
                          )
                        }
                        className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        {t.admin.upholdAppealBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(() =>
                            apiRequest(`/admin/complaints/${c.id}/appeal`, {
                              method: 'PATCH',
                              body: JSON.stringify({ appealStatus: 'DENIED', appealResolutionNote: reasonInput[c.id] || 'Appeal reviewed and denied' }),
                            }),
                          )
                        }
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        {t.admin.denyAppealBtn}
                      </button>
                    </>
                  )}
                </div>
                ) : null}
                </div>
              </div>
            ))
          )}
          </div>
        </section>
      )}

      {showTab('vacancies') && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!appointForm.fullName.trim() || !appointForm.phoneNumber.trim() || !appointForm.positionTitle.trim()) return;
              runAction(async () => {
                await apiRequest('/admin/vacancies', { method: 'POST', body: JSON.stringify(vacancyForm) });
                setVacancyForm((p) => ({ ...p, title: '', description: '', requiredQualifications: '', requiredDocuments: '' }));
              });
            }}
            className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3"
          >
            <h2 className="font-bold text-slate-900">{t.admin.createVacancyTitle}</h2>
            <input
              type="text"
              required
              placeholder={t.admin.vacancyTitleLabel}
              value={vacancyForm.title}
              onChange={(e) => setVacancyForm({ ...vacancyForm, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={vacancyForm.departmentId}
              onChange={(e) => setVacancyForm({ ...vacancyForm, departmentId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
            <select
              value={vacancyForm.targetRole}
              onChange={(e) => setVacancyForm({ ...vacancyForm, targetRole: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {(activeRole === 'CONSULTANT_ADMIN' ? ['CONSULTANT'] : ALL_STAFF_ROLE_OPTIONS).map((r) => (
                <option key={r} value={r}>{tr(t.roles as Record<string, string>, r)}</option>
              ))}
            </select>
            <select
              value={vacancyForm.employmentType}
              onChange={(e) => setVacancyForm({ ...vacancyForm, employmentType: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="FULL_TIME">{tr(t.statuses as Record<string, string>, 'FULL_TIME')}</option>
              <option value="PART_TIME">{tr(t.statuses as Record<string, string>, 'PART_TIME')}</option>
              <option value="CONTRACT">{tr(t.statuses as Record<string, string>, 'CONTRACT')}</option>
            </select>
            <input
              type="date"
              required
              value={vacancyForm.deadline}
              onChange={(e) => setVacancyForm({ ...vacancyForm, deadline: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              rows={3}
              required
              placeholder={t.marketplace.description}
              value={vacancyForm.description}
              onChange={(e) => setVacancyForm({ ...vacancyForm, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              placeholder="Required qualifications (e.g. BSc in Agronomy, 3+ years experience)"
              value={vacancyForm.requiredQualifications}
              onChange={(e) => setVacancyForm({ ...vacancyForm, requiredQualifications: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Required documents (e.g. CV, Degree Certificate, Experience Letter)"
              value={vacancyForm.requiredDocuments}
              onChange={(e) => setVacancyForm({ ...vacancyForm, requiredDocuments: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="w-full rounded-xl bg-brand-600 px-4 py-2 text-sm font-bold text-white">
              {t.admin.publishVacancyBtn}
            </button>
          </form>

          <div className="lg:col-span-2 space-y-3">
            {vacancies.map((v) => (
              <div key={v.id} className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-slate-900">{v.title}</strong>
                    {v.employment_type && <StatusBadge status={v.employment_type} />}
                    <StatusBadge status={v.status} />
                  </div>
                  <p className="text-xs text-slate-600">
                    {tr(t.roles as Record<string, string>, v.target_role)} · {t.careers.deadlineLabel}: {v.deadline?.slice(0, 10)} · Apps: {v.application_count}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {v.status === 'DRAFT' && (
                    <button
                      type="button"
                      onClick={() => runAction(() => apiRequest(`/admin/vacancies/${v.id}/publish`, { method: 'POST' }))}
                      className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      {t.admin.publishVacancyBtn}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => runAction(() => apiRequest(`/admin/vacancies/${v.id}`, { method: 'DELETE' }))}
                    className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showTab('applications') && (
        <div className="space-y-5">
          {applications.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">{t.common.noData}</div>
          ) : (
            applications.map((a) => {
              const draft = interviewDraft[a.id] || { mode: 'IN_PERSON', score: '85', outcome: 'PASSED', salary: '' };
              return (
                <div key={a.id} className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm space-y-5">
                  <div className="flex flex-col gap-3 border-b border-slate-100 pb-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Name:</span>
                        <strong className="text-base text-slate-900">{a.full_name}</strong>
                        {a.application_ref && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-brand-900">
                            {a.application_ref}
                          </span>
                        )}
                      </div>
                      <StatusBadge status={a.status} />
                    </div>

                    <div className="grid gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
                      <div>
                        <span className="font-semibold text-slate-500">Applied Position:</span>{' '}
                        <span className="font-semibold text-slate-900">{a.vacancy_title}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-slate-500">Phone:</span>{' '}
                        <span className="text-slate-800">{a.phone_number}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-slate-500">Email:</span>{' '}
                        <span className="text-slate-800">{a.email || '—'}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-slate-500">Location:</span>{' '}
                        <span className="text-slate-800">{a.location || '—'}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-slate-500">Education:</span>{' '}
                        <span className="text-slate-800">{a.education || '—'}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-slate-500">Experience:</span>{' '}
                        <span className="text-slate-800">{a.experience_years} yrs</span>
                      </div>
                      {a.qualifications && (
                        <div className="sm:col-span-2 lg:col-span-3">
                          <span className="font-semibold text-slate-500">Qualifications:</span>{' '}
                          <span className="text-slate-800">{a.qualifications}</span>
                        </div>
                      )}
                      {a.skills && (
                        <div className="sm:col-span-2 lg:col-span-3">
                          <span className="font-semibold text-slate-500">Skills:</span>{' '}
                          <span className="text-slate-800">{a.skills}</span>
                        </div>
                      )}
                      {(a.cover_letter || a.cv_summary) && (
                        <div className="sm:col-span-2 lg:col-span-3">
                          <span className="font-semibold text-slate-500">Cover Letter / Summary:</span>{' '}
                          <span className="text-slate-800">{a.cover_letter || a.cv_summary}</span>
                        </div>
                      )}
                      {a.references_info && (
                        <div className="sm:col-span-2 lg:col-span-3">
                          <span className="font-semibold text-slate-500">References:</span>{' '}
                          <span className="text-slate-800">{a.references_info}</span>
                        </div>
                      )}
                    </div>

                    {Array.isArray(a.documents_json) && a.documents_json.length > 0 && (
                      <div className="pt-1 space-y-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Submitted Documents</p>
                        <div className="flex flex-wrap gap-2">
                          {a.documents_json.map((doc, idx) =>
                            doc.url ? (
                              <AuthorizedAsset key={`${a.id}-doc-${idx}`} url={doc.url} label={doc.name || doc.kind || 'Document'} compact />
                            ) : null,
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {appFeedback[a.id] && (
                    <div
                      className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                        appFeedback[a.id].type === 'ok'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border-rose-200 bg-rose-50 text-rose-800'
                      }`}
                    >
                      {appFeedback[a.id].text}
                    </div>
                  )}

                  {['REJECTED', 'WITHDRAWN', 'OFFER_DECLINED'].includes(a.status) ? (
                    <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-xs font-semibold text-rose-800">
                      {a.status === 'OFFER_DECLINED'
                        ? 'Applicant declined the formal offer — Appointment is closed and cannot proceed.'
                        : 'Application is closed / rejected — No further screening, interview, offer, or appointment actions are allowed.'}
                    </div>
                  ) : (
                  <div className="grid gap-4 md:grid-cols-3">
                    {/* 1. Screening Status */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">1. Screening Status</h3>
                        <p className="mt-0.5 text-[11px] text-slate-500">Update candidate review stage</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {['SHORTLISTED', 'INTERVIEW_SCHEDULED', 'REJECTED'].map((st) => {
                          const canTransition =
                            st === 'SHORTLISTED'
                              ? ['SUBMITTED', 'UNDER_REVIEW'].includes(a.status)
                              : st === 'INTERVIEW_SCHEDULED'
                                ? a.status === 'SHORTLISTED'
                                : !['REJECTED', 'WITHDRAWN', 'OFFER_DECLINED', 'OFFER_ACCEPTED'].includes(a.status);
                          return (
                            <button
                              key={st}
                              type="button"
                              disabled={!canTransition}
                              onClick={() =>
                                runAppAction(a.id, async () => {
                                  await apiRequest(`/admin/applications/${a.id}/status`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ status: st, reason: `Updated to ${st}` }),
                                  });
                                  return `Status updated to ${tr(t.statuses as Record<string, string>, st)}.`;
                                })
                              }
                              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45 transition"
                            >
                              {tr(t.statuses as Record<string, string>, st)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 2. Interview Evaluation */}
                    <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-4 space-y-3">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wide text-sky-900">2. Interview Evaluation</h3>
                        <p className="mt-0.5 text-[11px] text-slate-500">Record interview mode, score & outcome</p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-1 xl:grid-cols-3 gap-2 text-xs">
                        <label className="space-y-1">
                          <span className="block text-[11px] font-medium text-slate-600">Mode</span>
                          <select
                            value={draft.mode}
                            onChange={(e) => setInterviewDraft({ ...interviewDraft, [a.id]: { ...draft, mode: e.target.value as 'IN_PERSON' | 'VIDEO' | 'PHONE' | 'ASSESSMENT' } })}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          >
                            {['IN_PERSON', 'VIDEO', 'PHONE', 'ASSESSMENT'].map((m) => (
                              <option key={m} value={m}>{tr(t.statuses as Record<string, string>, m)}</option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="block text-[11px] font-medium text-slate-600">Score</span>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            placeholder="0-100"
                            value={draft.score}
                            onChange={(e) => setInterviewDraft({ ...interviewDraft, [a.id]: { ...draft, score: e.target.value } })}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="block text-[11px] font-medium text-slate-600">Outcome</span>
                          <select
                            value={draft.outcome}
                            onChange={(e) => setInterviewDraft({ ...interviewDraft, [a.id]: { ...draft, outcome: e.target.value as 'PENDING' | 'PASSED' | 'FAILED' } })}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          >
                            {['PENDING', 'PASSED', 'FAILED'].map((oc) => (
                              <option key={oc} value={oc}>{tr(t.statuses as Record<string, string>, oc)}</option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <button
                        type="button"
                        disabled={!['SHORTLISTED', 'INTERVIEW_SCHEDULED'].includes(a.status)}
                        onClick={() =>
                          runAppAction(a.id, async () => {
                            await apiRequest(`/admin/applications/${a.id}/interviews`, {
                              method: 'POST',
                              body: JSON.stringify({
                                interviewMode: draft.mode,
                                score: draft.score ? Number(draft.score) : undefined,
                                outcome: draft.outcome,
                              }),
                            });
                            return `Interview recorded (${tr(t.statuses as Record<string, string>, draft.outcome)}).`;
                          })
                        }
                        className="w-full rounded-lg bg-sky-600 px-3 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-45 transition"
                      >
                        {t.admin.recordInterviewBtn}
                      </button>
                    </div>

                    {/* 3. Offer & Appointment */}
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4 space-y-3">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wide text-emerald-900">3. Offer & Appointment</h3>
                        <p className="mt-0.5 text-[11px] text-slate-500">Send formal offer or finalize staff role</p>
                      </div>
                      <label className="block space-y-1 text-xs">
                        <span className="block text-[11px] font-medium text-slate-600">{t.admin.salaryLabel} *</span>
                        <input
                          type="number"
                          min="1"
                          required
                          placeholder="e.g. 15000"
                          value={draft.salary}
                          onChange={(e) => setInterviewDraft({ ...interviewDraft, [a.id]: { ...draft, salary: e.target.value } })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </label>
                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          disabled={
                            a.status !== 'INTERVIEW_SCHEDULED' ||
                            !draft.salary.trim() ||
                            !Number.isFinite(Number(draft.salary)) ||
                            Number(draft.salary) <= 0
                          }
                          onClick={() => {
                            const salaryNum = Number(draft.salary);
                            if (!draft.salary.trim() || !Number.isFinite(salaryNum) || salaryNum <= 0) return;
                            void runAppAction(a.id, async () => {
                              await apiRequest(`/admin/applications/${a.id}/offers`, {
                                method: 'POST',
                                body: JSON.stringify({
                                  positionTitle: a.vacancy_title,
                                  salaryEtb: salaryNum,
                                }),
                              });
                              return 'Formal offer issued to applicant.';
                            });
                          }}
                          className="w-full rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45 transition"
                        >
                          {t.admin.issueOfferBtn}
                        </button>
                        <button
                          type="button"
                          disabled={a.status !== 'OFFER_ACCEPTED'}
                          onClick={() =>
                            runAppAction(a.id, async () => {
                              const res = await apiRequest<{ linkedExistingAccount: boolean; devTempPassword?: string }>('/admin/staff/appointments', {
                                method: 'POST',
                                body: JSON.stringify({
                                  applicationId: a.id,
                                  fullName: a.full_name,
                                  phoneNumber: a.phone_number,
                                  email: a.email || undefined,
                                  roleName: a.target_role,
                                  departmentId: a.department_id,
                                  positionTitle: a.vacancy_title,
                                }),
                              });
                              return res.linkedExistingAccount
                                ? t.admin.existingAccountLinkedNote
                                : `${t.admin.newStaffCreatedNote}${res.devTempPassword ? ` Login: ${a.email || a.phone_number} | Temp Password: ${res.devTempPassword}` : ''}`;
                            })
                          }
                          className="w-full rounded-lg bg-brand-600 px-3 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50 transition"
                        >
                          {t.admin.appointBtn}
                        </button>
                        {a.status !== 'OFFER_ACCEPTED' && (
                          <p className="text-[11px] font-medium text-amber-800">
                            Applicant must accept the formal offer before appointment can be completed.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {showTab('staff') && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!appointForm.fullName.trim() || !appointForm.phoneNumber.trim() || !appointForm.positionTitle.trim()) return;
              runAction(async () => {
                const res = await apiRequest<{ linkedExistingAccount: boolean; devTempPassword?: string }>('/admin/staff/appointments', {
                  method: 'POST',
                  body: JSON.stringify(appointForm),
                });
                setInfoMsg(
                  res.linkedExistingAccount
                    ? t.admin.existingAccountLinkedNote
                    : res.devTempPassword
                      ? `${t.admin.newStaffCreatedNote} Temporary password: ${res.devTempPassword}`
                      : t.admin.newStaffCreatedNote,
                );
                setAppointForm((p) => ({ ...p, fullName: '', phoneNumber: '', email: '', positionTitle: '' }));
              });
            }}
            className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3"
          >
            <h2 className="font-bold text-slate-900">{t.admin.appointStaffTitle}</h2>
            <input
              type="text"
              required
              placeholder={t.auth.fullNameLabel}
              value={appointForm.fullName}
              onChange={(e) => setAppointForm({ ...appointForm, fullName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="tel"
              required
              placeholder={t.auth.phonePlaceholder}
              value={appointForm.phoneNumber}
              onChange={(e) => setAppointForm({ ...appointForm, phoneNumber: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              placeholder={t.auth.emailPlaceholder}
              value={appointForm.email}
              onChange={(e) => setAppointForm({ ...appointForm, email: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder={t.admin.positionTitleLabel}
              value={appointForm.positionTitle}
              onChange={(e) => setAppointForm({ ...appointForm, positionTitle: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={appointForm.roleName}
              onChange={(e) => setAppointForm({ ...appointForm, roleName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {(activeRole === 'CONSULTANT_ADMIN' ? ['CONSULTANT'] : ALL_STAFF_ROLE_OPTIONS).map((r) => (
                <option key={r} value={r}>{tr(t.roles as Record<string, string>, r)}</option>
              ))}
            </select>
            <select
              value={appointForm.departmentId}
              onChange={(e) => setAppointForm({ ...appointForm, departmentId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!appointForm.fullName.trim() || !appointForm.phoneNumber.trim() || !appointForm.positionTitle.trim()}
              className="w-full rounded-xl bg-brand-600 px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
            >
              {t.admin.appointBtn}
            </button>
          </form>

          <div className="lg:col-span-2 space-y-3">
            {staff.map((s) => (
              <div key={s.id} className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-slate-900">{s.full_name}</strong>
                    <span className="font-mono text-xs text-slate-500">{s.employee_number}</span>
                    <StatusBadge status={s.employment_status} />
                  </div>
                  <p className="text-xs text-slate-600">
                    {s.current_position} · {s.department_name} · {s.active_roles.map((r) => tr(t.roles as Record<string, string>, r)).join(', ')}
                  </p>
                </div>
                {s.employment_status === 'ACTIVE' && !s.active_roles.includes('SUPER_ADMIN') && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder={t.admin.auditReasonPrompt}
                      value={reasonInput[s.id] || ''}
                      onChange={(e) => setReasonInput({ ...reasonInput, [s.id]: e.target.value })}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        runAction(() =>
                          apiRequest(`/admin/staff/${s.id}/terminate`, {
                            method: 'POST',
                            body: JSON.stringify({ reason: reasonInput[s.id] || 'End of appointment' }),
                          }),
                        )
                      }
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      {t.admin.terminateBtn}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {showTab('rbac') && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!roleAssign.userId || !roleAssign.roleName) return;
              runAction(() =>
                apiRequest(`/admin/users/${roleAssign.userId}/roles`, {
                  method: 'POST',
                  body: JSON.stringify({ roleName: roleAssign.roleName, reason: roleAssign.reason || 'Admin role assignment' }),
                }),
              );
            }}
            className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3"
          >
            <h2 className="font-bold text-slate-900">{t.admin.assignRoleTitle}</h2>
            <select
              value={roleAssign.userId}
              onChange={(e) => setRoleAssign({ ...roleAssign, userId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name} ({u.email || u.phone_number})
                </option>
              ))}
            </select>
            <select
              value={roleAssign.roleName}
              onChange={(e) => setRoleAssign({ ...roleAssign, roleName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.name}>
                  {tr(t.roles as Record<string, string>, r.name, r.name)}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder={t.admin.auditReasonPrompt}
              value={roleAssign.reason}
              onChange={(e) => setRoleAssign({ ...roleAssign, reason: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={!roleAssign.userId || !roleAssign.roleName}
              className="w-full rounded-xl bg-brand-600 px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
            >
              {t.admin.assignRoleBtn}
            </button>
          </form>

          <div className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-2">
            <h2 className="font-bold text-slate-900">{t.admin.tabRbac}</h2>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {roles.map((r) => (
                <div key={r.id} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs">
                  <strong className="text-brand-900">{tr(t.roles as Record<string, string>, r.name, r.name)}</strong>{' '}
                  <span className="font-mono text-slate-500">({r.name})</span>
                  <p className="mt-0.5 text-slate-600">{r.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showTab('payments') && (
        <div className="space-y-6">
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">{t.admin.paymentsTitle}</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await loadAll();
              }}
              className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5 rounded-xl border border-emerald-100 bg-white p-3.5 shadow-sm text-xs"
            >
              <input
                type="text"
                placeholder="Search stakeholder or ref..."
                value={paymentFilters.q}
                onChange={(e) => setPaymentFilters((p) => ({ ...p, q: e.target.value }))}
                className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-1.5 sm:col-span-2"
              />
              <select
                value={paymentFilters.status}
                onChange={(e) => setPaymentFilters((p) => ({ ...p, status: e.target.value }))}
                className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              >
                <option value="">All Statuses</option>
                <option value="PENDING">Receipt Submitted</option>
                <option value="VERIFIED">Confirmed</option>
                <option value="FAILED">Rejected</option>
              </select>
              <input
                type="date"
                value={paymentFilters.dateFrom}
                onChange={(e) => setPaymentFilters((p) => ({ ...p, dateFrom: e.target.value }))}
                className="w-full min-w-0 rounded-lg border border-slate-300 px-2 py-1.5"
              />
              <div className="flex gap-1.5 sm:col-span-2 lg:col-span-1">
                <button type="submit" className="flex-1 rounded-lg bg-brand-700 px-3 py-1.5 font-bold text-white">
                  {t.common.search}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setPaymentFilters({ q: '', status: '', dateFrom: '', dateTo: '' });
                    const rows = await apiRequest<AdminPaymentRow[]>('/admin/payments').catch(() => []);
                    setAdminPayments(rows);
                  }}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-600"
                >
                  Reset
                </button>
              </div>
            </form>
            {adminPayments.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">{t.common.noData}</div>
            ) : (
              adminPayments.map((pm) => (
                <div key={pm.id} className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm text-brand-900">{Number(pm.amount).toLocaleString()} {t.common.etb}</strong>
                      <span className="font-mono text-slate-600">{pm.provider_reference || pm.provider}</span>
                      <StatusBadge status={pm.status} />
                    </div>
                    <p className="text-slate-600">{pm.buyer_name} → {pm.farmer_name} · {pm.created_at?.slice(0, 16).replace('T', ' ')}</p>
                    {pm.receipt_url && (
                      <div className="pt-1">
                        <AuthorizedAsset url={pm.receipt_url} label={t.portals.uploadReceiptBtn} compact />
                      </div>
                    )}
                  </div>
                  {pm.status === 'PENDING' && (
                    pm.has_dispute ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Rejection reason (if rejecting)"
                        value={paymentRejectReason[pm.id] || ''}
                        onChange={(e) => setPaymentRejectReason((p) => ({ ...p, [pm.id]: e.target.value }))}
                        className="min-w-[180px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => runAction(() => apiRequest(`/payments/${pm.id}/confirm`, { method: 'PATCH', body: JSON.stringify({ status: 'VERIFIED', note: 'Dispute resolved — verified' }) }))}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        {t.admin.confirmPaymentBtn}
                      </button>
                      <button
                        type="button"
                        disabled={!paymentRejectReason[pm.id]?.trim()}
                        onClick={() => {
                          const reason = paymentRejectReason[pm.id]?.trim();
                          if (!reason) return;
                          void runAction(() => apiRequest(`/payments/${pm.id}/confirm`, { method: 'PATCH', body: JSON.stringify({ status: 'FAILED', note: reason }) }));
                        }}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {t.admin.rejectPaymentBtn}
                      </button>
                    </div>
                    ) : (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-600">
                        Direct Transfer (Seller Verifies)
                      </span>
                    )
                  )}
                </div>
              ))
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">{t.portals.requestRefundBtn}</h2>
            {refunds.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">{t.common.noData}</div>
            ) : (
              refunds.map((rf) => (
                <div key={rf.id} className="rounded-xl border border-amber-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <strong className="text-sm text-slate-900">{Number(rf.amount).toLocaleString()} {t.common.etb}</strong>
                      <StatusBadge status={rf.status} />
                    </div>
                    <p className="text-slate-600">{rf.requester_name} · {rf.reason}</p>
                  </div>
                  {['REQUESTED', 'UNDER_REVIEW', 'APPROVED'].includes(rf.status) && (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => runAction(() => apiRequest(`/admin/refunds/${rf.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'APPROVED', decisionNote: 'Refund approved' }) }))} className="rounded-lg bg-sky-600 px-2.5 py-1 font-bold text-white">{tr(t.statuses, 'APPROVED')}</button>
                      <button type="button" onClick={() => runAction(() => apiRequest(`/admin/refunds/${rf.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'PROCESSED', decisionNote: 'Refund settled' }) }))} className="rounded-lg bg-emerald-700 px-2.5 py-1 font-bold text-white">{tr(t.statuses, 'PROCESSED')}</button>
                      <button type="button" onClick={() => runAction(() => apiRequest(`/admin/refunds/${rf.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'REJECTED', decisionNote: 'Refund declined' }) }))} className="rounded-lg bg-rose-600 px-2.5 py-1 font-bold text-white">{tr(t.statuses, 'REJECTED')}</button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {showTab('cms') && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Hero Carousel Slide Manager */}
            <div className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-4">
              <h2 className="font-bold text-slate-900">{t.portals.cmsTab}</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiRequest('/admin/cms/slides', {
                      method: 'POST',
                      body: JSON.stringify({
                        ...slideForm,
                        sortOrder: cmsSlides.length,
                        expiresAt: slideForm.expiresAt ? new Date(`${slideForm.expiresAt}T23:59:59Z`).toISOString() : null,
                      }),
                    });
                    setSlideForm({ titleEn: '', subtitleEn: '', ctaLink: '/marketplace', desktopImageUrl: '/images/hero-teff-highlands.jpg', mobileImageUrl: '', status: 'PUBLISHED', expiresAt: '' });
                  });
                }}
                className="space-y-2.5 text-xs"
              >
                <input type="text" required value={slideForm.titleEn} onChange={(e) => setSlideForm((p) => ({ ...p, titleEn: e.target.value }))} placeholder={t.knowledge.titleLabel} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                <input type="text" value={slideForm.subtitleEn} onChange={(e) => setSlideForm((p) => ({ ...p, subtitleEn: e.target.value }))} placeholder={t.knowledge.summaryLabel} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input type="text" value={slideForm.ctaLink} onChange={(e) => setSlideForm((p) => ({ ...p, ctaLink: e.target.value }))} placeholder="/marketplace" className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2" />
                  <input type="date" value={slideForm.expiresAt} onChange={(e) => setSlideForm((p) => ({ ...p, expiresAt: e.target.value }))} className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="cursor-pointer rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700">
                    <span>{t.common.uploadFileBtn}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          const up = await apiUpload(f, 'CAROUSEL_IMAGE');
                          setSlideForm((p) => ({ ...p, desktopImageUrl: up.url }));
                          setInfoMsg(t.common.fileUploaded);
                        } catch {
                          setErrMsg(t.common.networkError);
                        }
                      }}
                    />
                  </label>
                  <button type="submit" className="rounded-lg bg-brand-700 px-4 py-1.5 font-bold text-white">{t.common.save}</button>
                </div>
              </form>

              <div className="space-y-2 border-t border-slate-100 pt-3">
                {cmsSlides.map((sl, idx) => (
                  <div key={sl.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{sl.title_en}</p>
                      <StatusBadge status={sl.status} />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...cmsSlides];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            runAction(() => apiRequest('/admin/cms/slides/reorder', { method: 'PATCH', body: JSON.stringify({ orderedIds: next.map((x) => x.id) }) }));
                          }}
                          className="rounded border border-slate-300 bg-white px-2 py-1 font-bold"
                        >
                          ↑
                        </button>
                      )}
                      {idx < cmsSlides.length - 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...cmsSlides];
                            [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                            runAction(() => apiRequest('/admin/cms/slides/reorder', { method: 'PATCH', body: JSON.stringify({ orderedIds: next.map((x) => x.id) }) }));
                          }}
                          className="rounded border border-slate-300 bg-white px-2 py-1 font-bold"
                        >
                          ↓
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => runAction(() => apiRequest(`/admin/cms/slides/${sl.id}`, { method: 'PATCH', body: JSON.stringify({ status: sl.status === 'PUBLISHED' ? 'ARCHIVED' : 'PUBLISHED' }) }))}
                        className="rounded border border-slate-300 bg-white px-2 py-1 font-semibold"
                      >
                        {sl.status === 'PUBLISHED' ? t.common.archive : t.portals.listingPublishBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => runAction(() => apiRequest(`/admin/cms/slides/${sl.id}`, { method: 'DELETE' }))}
                        className="rounded bg-rose-600 px-2 py-1 font-bold text-white"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* CMS Announcements / News / Events / Notices & Featured Providers */}
            <div className="space-y-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiRequest('/admin/cms/content', {
                      method: 'POST',
                      body: JSON.stringify({
                        ...cmsForm,
                        eventDate: cmsForm.eventDate ? new Date(`${cmsForm.eventDate}T09:00:00Z`).toISOString() : null,
                        expiresAt: cmsForm.expiresAt ? new Date(`${cmsForm.expiresAt}T23:59:59Z`).toISOString() : null,
                      }),
                    });
                    setCmsForm({ category: 'ANNOUNCEMENT', title: '', body: '', status: 'PUBLISHED', location: '', eventDate: '', expiresAt: '' });
                  });
                }}
                className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-2.5 text-xs"
              >
                <h2 className="text-sm font-bold text-slate-900">{t.admin.publishAnnouncementTitle}</h2>
                <div className="grid grid-cols-2 gap-2">
                  <select value={cmsForm.category} onChange={(e) => setCmsForm((p) => ({ ...p, category: e.target.value }))} className="rounded-lg border border-slate-300 px-2.5 py-2">
                    {['ANNOUNCEMENT', 'NEWS', 'EVENT', 'TRAINING', 'NOTICE'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <select value={cmsForm.status} onChange={(e) => setCmsForm((p) => ({ ...p, status: e.target.value }))} className="rounded-lg border border-slate-300 px-2.5 py-2">
                    {['PUBLISHED', 'DRAFT', 'SCHEDULED'].map((st) => (
                      <option key={st} value={st}>{tr(t.statuses, st)}</option>
                    ))}
                  </select>
                </div>
                <input type="text" required value={cmsForm.title} onChange={(e) => setCmsForm((p) => ({ ...p, title: e.target.value }))} placeholder={t.admin.announcementTitle} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                <textarea rows={2} required value={cmsForm.body} onChange={(e) => setCmsForm((p) => ({ ...p, body: e.target.value }))} placeholder={t.admin.announcementBody} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input type="text" value={cmsForm.location} onChange={(e) => setCmsForm((p) => ({ ...p, location: e.target.value }))} placeholder={t.farms.location} className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-1.5" />
                  <input type="date" value={cmsForm.eventDate} onChange={(e) => setCmsForm((p) => ({ ...p, eventDate: e.target.value }))} className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-1.5" />
                  <input type="date" value={cmsForm.expiresAt} onChange={(e) => setCmsForm((p) => ({ ...p, expiresAt: e.target.value }))} className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-1.5" />
                </div>
                <button type="submit" className="rounded-lg bg-brand-700 px-4 py-1.5 font-bold text-white">{t.common.save}</button>
              </form>

              <div className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm space-y-2 text-xs">
                <p className="font-bold text-slate-900">{t.services.tabCooperatives} & {t.services.tabExperts}</p>
                {featuredConsultants.map((ex) => (
                  <div key={ex.id} className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                    <span>{ex.full_name} ({ex.specialization})</span>
                    <button
                      type="button"
                      onClick={() => runAction(() => apiRequest('/admin/featured', { method: 'PATCH', body: JSON.stringify({ kind: 'CONSULTANT', id: ex.id, isFeatured: !ex.is_featured }) }))}
                      className={`rounded px-2.5 py-1 font-bold ${ex.is_featured ? 'bg-brand-700 text-white' : 'border border-slate-300 text-slate-700'}`}
                    >
                      {ex.is_featured ? 'Featured ★' : 'Feature'}
                    </button>
                  </div>
                ))}
                {featuredCoops.map((cp) => (
                  <div key={cp.id} className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                    <span>{cp.cooperative_name} ({cp.location})</span>
                    <button
                      type="button"
                      onClick={() => runAction(() => apiRequest('/admin/featured', { method: 'PATCH', body: JSON.stringify({ kind: 'COOPERATIVE', id: cp.id, isFeatured: !cp.is_featured }) }))}
                      className={`rounded px-2.5 py-1 font-bold ${cp.is_featured ? 'bg-brand-700 text-white' : 'border border-slate-300 text-slate-700'}`}
                    >
                      {cp.is_featured ? 'Featured ★' : 'Feature'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm space-y-2">
            {cmsContent.map((ci) => (
              <div key={ci.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 text-xs">
                <div>
                  <span className="font-bold text-slate-900">[{ci.category}] {ci.custom_title}</span>
                  <p className="text-slate-600 line-clamp-1">{ci.custom_body}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={ci.status} />
                  <button
                    type="button"
                    onClick={() => runAction(() => apiRequest(`/admin/cms/content/${ci.id}`, { method: 'PATCH', body: JSON.stringify({ status: ci.status === 'PUBLISHED' ? 'ARCHIVED' : 'PUBLISHED' }) }))}
                    className="rounded border border-slate-300 px-2 py-1 font-semibold"
                  >
                    {ci.status === 'PUBLISHED' ? t.common.archive : t.portals.listingPublishBtn}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showTab('ads') && (
        <section className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-lg font-bold text-slate-900">{t.portals.adsTab}</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">{cmsAds.length}</span>
          </div>
          <div className="space-y-3">
          {cmsAds.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">{t.common.noData}</div>
          ) : (
            cmsAds.map((ad) => {
              const banner = resolveAssetUrl(ad.banner_image_url);
              return (
                <div key={ad.id} className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between text-xs">
                  <div className="flex items-center gap-3">
                    {banner && <img src={banner} alt={ad.title} className="h-14 w-24 rounded-lg object-cover border border-slate-200" />}
                    <div>
                      <div className="flex items-center gap-2">
                        <strong className="text-sm text-slate-900">{ad.title}</strong>
                        <StatusBadge status={ad.status} />
                      </div>
                      <p className="text-slate-600">{ad.advertiser_name} · {ad.category} · {ad.view_count} views / {ad.click_count} clicks</p>
                      <p className="text-slate-500">{ad.description}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder={t.admin.auditReasonPrompt}
                      value={reasonInput[ad.id] || ''}
                      onChange={(e) => setReasonInput({ ...reasonInput, [ad.id]: e.target.value })}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => runAction(() => apiRequest(`/admin/ads/${ad.id}/review`, { method: 'PATCH', body: JSON.stringify({ status: 'PUBLISHED' }) }))}
                      className="rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white"
                    >
                      {t.portals.approvePublishBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => runAction(() => apiRequest(`/admin/ads/${ad.id}/review`, { method: 'PATCH', body: JSON.stringify({ status: 'REJECTED', rejectionReason: reasonInput[ad.id] || 'Policy review rejected' }) }))}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white"
                    >
                      {t.admin.rejectListing}
                    </button>
                  </div>
                </div>
              );
            })
          )}
          </div>
        </section>
      )}

      {showTab('feedback') && (
        <section className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-lg font-bold text-slate-900">{t.portals.feedbackAdminTab}</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">{feedbackRows.length}</span>
          </div>
          <div className="space-y-3">
          {feedbackRows.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">{t.common.noData}</div>
          ) : (
            feedbackRows.map((fb) => (
              <div key={fb.id} className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <strong className="text-slate-900">{fb.rating} ★ · {fb.subject}</strong>
                    <StatusBadge status={fb.status} />
                  </div>
                  <p className="text-slate-600">{fb.user_name} ({fb.category}) — {fb.message}</p>
                </div>
                {fb.status !== 'REVIEWED' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="Reply (optional)"
                      value={reasonInput[fb.id] || ''}
                      onChange={(e) => setReasonInput({ ...reasonInput, [fb.id]: e.target.value })}
                      className="min-w-[180px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => runAction(() => apiRequest(`/admin/feedback/${fb.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'REVIEWED', staffResponse: reasonInput[fb.id] || 'Acknowledged by support team' }) }))}
                      className="rounded-lg bg-brand-700 px-3.5 py-1.5 text-xs font-bold text-white"
                    >
                      Mark as Reviewed
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
          </div>
        </section>
      )}

      {showTab('reports') && reportsData && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-white p-4 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">{t.portals.reportsTab}</h2>
            <div className="flex flex-wrap gap-2 text-xs">
              {['orders', 'payments', 'users', 'complaints', 'applications', 'ads'].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => downloadReportCsv(sec)}
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-bold text-emerald-900 hover:bg-emerald-100"
                >
                  {t.portals.exportCsvBtn}: {sec}
                </button>
              ))}
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-lg bg-brand-700 px-3 py-1.5 font-bold text-white"
              >
                {t.portals.printReportBtn}
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-emerald-100 bg-white p-4 text-xs space-y-2">
              <p className="font-bold text-slate-900">{t.admin.totalOrders}</p>
              {reportsData.ordersByStatus.map((r) => (
                <div key={r.label} className="flex justify-between">
                  <span>{r.label}</span>
                  <strong>{r.count} ({Number(r.amount_etb).toLocaleString()} {t.common.etb})</strong>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-emerald-100 bg-white p-4 text-xs space-y-2">
              <p className="font-bold text-slate-900">{t.admin.tabPayments}</p>
              {reportsData.paymentsSummary.map((r) => (
                <div key={r.label} className="flex justify-between">
                  <span>{r.label}</span>
                  <strong>{r.count} ({Number(r.amount_etb).toLocaleString()} {t.common.etb})</strong>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-emerald-100 bg-white p-4 text-xs space-y-2">
              <p className="font-bold text-slate-900">{t.admin.tabUsers}</p>
              {reportsData.usersByStatus.map((r) => (
                <div key={r.label} className="flex justify-between">
                  <span>{r.label}</span>
                  <strong>{r.count}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showTab('locations') && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!appointForm.fullName.trim() || !appointForm.phoneNumber.trim() || !appointForm.positionTitle.trim()) return;
              runAction(async () => {
                await apiRequest('/admin/locations', { method: 'POST', body: JSON.stringify(locForm) });
                setLocForm({ level: 'REGION', code: '', nameEn: '', nameOm: '', nameAm: '' });
              });
            }}
            className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm grid gap-2 sm:grid-cols-6 text-xs"
          >
            <select value={locForm.level} onChange={(e) => setLocForm((p) => ({ ...p, level: e.target.value }))} className="rounded-lg border border-slate-300 px-2.5 py-2">
              <option value="REGION">REGION</option>
              <option value="ZONE">ZONE</option>
              <option value="WOREDA">WOREDA</option>
            </select>
            <input type="text" required value={locForm.code} onChange={(e) => setLocForm((p) => ({ ...p, code: e.target.value }))} placeholder="OROMIA" className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input type="text" required value={locForm.nameEn} onChange={(e) => setLocForm((p) => ({ ...p, nameEn: e.target.value }))} placeholder="English" className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input type="text" value={locForm.nameOm} onChange={(e) => setLocForm((p) => ({ ...p, nameOm: e.target.value }))} placeholder="Afaan Oromoo" className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input type="text" value={locForm.nameAm} onChange={(e) => setLocForm((p) => ({ ...p, nameAm: e.target.value }))} placeholder="አማርኛ" className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <button type="submit" className="rounded-lg bg-brand-700 px-3 py-2 font-bold text-white">{t.common.save}</button>
          </form>
          <div className="grid gap-2 md:grid-cols-2">
            {locations.map((loc) => (
              <div key={loc.id} className="rounded-lg border border-slate-200 bg-white p-3 text-xs flex items-center justify-between">
                <span><strong>[{loc.level}]</strong> {loc.name_en} / {loc.name_om} / {loc.name_am}</span>
                <button
                  type="button"
                  onClick={() => runAction(() => apiRequest(`/admin/locations/${loc.id}`, { method: 'PATCH', body: JSON.stringify({ isActive: !loc.is_active }) }))}
                  className={`rounded px-2.5 py-1 font-bold ${loc.is_active ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-200 text-slate-700'}`}
                >
                  {loc.is_active ? tr(t.statuses, 'ACTIVE') : t.common.archive}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {showTab('audit') && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await loadAll();
            }}
            className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6 rounded-xl border border-emerald-100 bg-white p-4 shadow-sm text-xs"
          >
            <input
              type="text"
              placeholder="Search actor, action, ID..."
              value={auditFilters.q}
              onChange={(e) => setAuditFilters((p) => ({ ...p, q: e.target.value }))}
              className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 sm:col-span-2"
            />
            <select
              value={auditFilters.actorRole}
              onChange={(e) => setAuditFilters((p) => ({ ...p, actorRole: e.target.value }))}
              className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2"
            >
              <option value="">All Roles</option>
              {['FARMER', 'BUYER', 'INPUT_SUPPLIER', 'TRANSPORT_PROVIDER', 'WAREHOUSE_PROVIDER', 'MACHINERY_PROVIDER', 'COOPERATIVE_MANAGER', 'CONSULTANT', 'FINANCE_ADMIN', 'USER_ADMIN', 'SUPER_ADMIN'].map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            <select
              value={auditFilters.module}
              onChange={(e) => setAuditFilters((p) => ({ ...p, module: e.target.value }))}
              className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2"
            >
              <option value="">All Modules</option>
              {['AUTH', 'ORDER', 'PAYMENT', 'DELIVERY_ARRANGEMENT', 'MACHINERY', 'WAREHOUSE', 'TRANSPORT', 'LISTING', 'VERIFICATION', 'STAFF', 'GENERAL'].map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <select
              value={auditFilters.result}
              onChange={(e) => setAuditFilters((p) => ({ ...p, result: e.target.value }))}
              className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2"
            >
              <option value="">All Results</option>
              <option value="SUCCESS">SUCCESS</option>
              <option value="FAILURE">FAILURE</option>
            </select>
            <div className="flex gap-1.5">
              <button type="submit" className="flex-1 rounded-lg bg-brand-700 px-3 py-2 font-bold text-white">
                {t.common.search}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const empty = { q: '', actorRole: '', module: '', result: '', dateFrom: '', dateTo: '' };
                  setAuditFilters(empty);
                  const rows = await apiRequest<AuditLogRow[]>('/admin/audit-logs').catch(() => []);
                  setAuditLogs(rows);
                }}
                className="rounded-lg border border-slate-300 px-2.5 py-2 font-semibold text-slate-600"
              >
                Reset
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-3">
              <span className="text-slate-500">From:</span>
              <input
                type="date"
                value={auditFilters.dateFrom}
                onChange={(e) => setAuditFilters((p) => ({ ...p, dateFrom: e.target.value }))}
                className="w-full sm:w-auto rounded-lg border border-slate-300 px-2 py-1.5"
              />
              <span className="text-slate-500">To:</span>
              <input
                type="date"
                value={auditFilters.dateTo}
                onChange={(e) => setAuditFilters((p) => ({ ...p, dateTo: e.target.value }))}
                className="w-full sm:w-auto rounded-lg border border-slate-300 px-2 py-1.5"
              />
            </div>
          </form>

          <div className="overflow-x-auto rounded-xl border border-emerald-100 bg-white shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-emerald-100 bg-brand-50/50 font-bold text-slate-700">
                <tr>
                  <th className="px-4 py-3">{t.admin.auditActor}</th>
                  <th className="px-4 py-3">Role / Module</th>
                  <th className="px-4 py-3">{t.admin.auditAction}</th>
                  <th className="px-4 py-3">{t.admin.auditTarget}</th>
                  <th className="px-4 py-3">Result</th>
                  <th className="px-4 py-3">{t.admin.auditReason}</th>
                  <th className="px-4 py-3">{t.admin.auditTime}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((al) => (
                  <tr key={al.id}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{al.actor_name || 'System'}</td>
                    <td className="px-4 py-2.5 text-slate-600">
                      <span className="font-semibold">{al.effective_actor_role || '—'}</span>
                      <span className="block text-[10px] text-slate-400">{al.module || al.target_type}</span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-brand-800">{al.action}</td>
                    <td className="px-4 py-2.5 text-slate-700">{al.target_type} ({al.target_id.slice(0, 8)})</td>
                    <td className="px-4 py-2.5"><StatusBadge status={al.result || 'SUCCESS'} /></td>
                    <td className="px-4 py-2.5 text-slate-600 max-w-xs break-words">
                      {al.reason}
                      {al.updated_values ? (
                        <span className="mt-0.5 block font-mono text-[10px] text-slate-400">
                          {JSON.stringify(al.updated_values).slice(0, 90)}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{al.created_at?.slice(0, 19).replace('T', ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showTab('content') && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!appointForm.fullName.trim() || !appointForm.phoneNumber.trim() || !appointForm.positionTitle.trim()) return;
              runAction(async () => {
                await apiRequest('/knowledge', { method: 'POST', body: JSON.stringify(knowledgeForm) });
                setKnowledgeForm({ category: 'CROP_GUIDE', cropCode: 'TEFF', titleEn: '', summaryEn: '', bodyEn: '' });
              });
            }}
            className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3"
          >
            <h2 className="font-bold text-slate-900">{t.knowledge.publishTitle}</h2>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={knowledgeForm.category}
                onChange={(e) => setKnowledgeForm((p) => ({ ...p, category: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                {Object.keys(t.knowledge.categories).map((c) => (
                  <option key={c} value={c}>{tr(t.knowledge.categories as Record<string, string>, c)}</option>
                ))}
              </select>
              <input
                type="text"
                value={knowledgeForm.cropCode}
                onChange={(e) => setKnowledgeForm((p) => ({ ...p, cropCode: e.target.value }))}
                placeholder="TEFF"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <input
              type="text"
              required
              value={knowledgeForm.titleEn}
              onChange={(e) => setKnowledgeForm((p) => ({ ...p, titleEn: e.target.value }))}
              placeholder={t.knowledge.titleLabel}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={knowledgeForm.summaryEn}
              onChange={(e) => setKnowledgeForm((p) => ({ ...p, summaryEn: e.target.value }))}
              placeholder={t.knowledge.summaryLabel}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              rows={3}
              required
              value={knowledgeForm.bodyEn}
              onChange={(e) => setKnowledgeForm((p) => ({ ...p, bodyEn: e.target.value }))}
              placeholder={t.knowledge.bodyLabel}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white">
              {t.knowledge.publishTitle}
            </button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!appointForm.fullName.trim() || !appointForm.phoneNumber.trim() || !appointForm.positionTitle.trim()) return;
              runAction(async () => {
                await apiRequest('/admin/announcements', { method: 'POST', body: JSON.stringify(announcement) });
                setAnnouncement({ title: '', body: '' });
              });
            }}
            className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3"
          >
            <h2 className="font-bold text-slate-900">{t.admin.publishAnnouncementTitle}</h2>
            <input
              type="text"
              required
              placeholder={t.admin.announcementTitle}
              value={announcement.title}
              onChange={(e) => setAnnouncement({ ...announcement, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              rows={4}
              required
              placeholder={t.admin.announcementBody}
              value={announcement.body}
              onChange={(e) => setAnnouncement({ ...announcement, body: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white">
              {t.admin.publishAnnouncementBtn}
            </button>
          </form>
        </div>
      )}

      {showTab('logistics') && (
        <div className="space-y-6">
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">{t.orders.deliveryDisputesTitle}</h2>
            {logisticsData.deliveryDisputes.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">{t.common.noData}</div>
            ) : (
              logisticsData.deliveryDisputes.map((d) => (
                <div key={d.id} className="rounded-xl border border-rose-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">{d.issue_type} · {d.raised_by_name}</p>
                    <p className="text-slate-600">{d.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={d.status} />
                    {d.status === 'OPEN' && (
                      <button
                        type="button"
                        onClick={() => runAction(() => apiRequest(`/deliveries/disputes/${d.id}/resolve`, { method: 'PATCH', body: JSON.stringify({ status: 'RESOLVED', resolutionNote: 'Resolved by logistics staff' }) }))}
                        className="rounded-lg bg-brand-600 px-3 py-1 font-bold text-white"
                      >
                        {t.admin.resolveComplaintBtn}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm space-y-2">
              <h3 className="font-bold text-slate-900">{t.orders.openTransportRequestsTitle}</h3>
              {logisticsData.transportRequests.map((trItem) => (
                <div key={trItem.id} className="rounded-lg border border-slate-100 p-2.5 text-xs flex justify-between gap-2">
                  <span>{trItem.cargo_summary} ({trItem.pickup_location} → {trItem.delivery_location})</span>
                  <StatusBadge status={trItem.status} />
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm space-y-2">
              <h3 className="font-bold text-slate-900">{t.portals.activeHaulsTitle}</h3>
              {logisticsData.transportBookings.map((bk) => (
                <div key={bk.id} className="rounded-lg border border-slate-100 p-2.5 text-xs flex justify-between gap-2">
                  <span>{bk.provider_name} · {Number(bk.agreed_fee_etb).toLocaleString()} {t.common.etb}</span>
                  <StatusBadge status={bk.booking_status} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showTab('technical') && techHealth && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-emerald-200 bg-white p-4">
            <p className="text-xs text-slate-500">{t.portals.dbEngineLabel}</p>
            <p className="mt-1 text-xl font-extrabold text-brand-900">{techHealth.dbMode}</p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-white p-4">
            <p className="text-xs text-slate-500">{t.portals.activeSessionsLabel}</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{techHealth.activeSessions}</p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-white p-4">
            <p className="text-xs text-slate-500">{t.portals.failedLoginsLabel}</p>
            <p className="mt-1 text-xl font-extrabold text-amber-800">{techHealth.failedLogins24h}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">{t.portals.mfaPolicyLabel}</p>
            <p className="mt-1 text-sm font-bold text-slate-900">{techHealth.enforcedMfa ? t.portals.enforcedLabel : t.portals.optionalLabel} · {techHealth.nodeVersion}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <AdminPageContent />
    </Suspense>
  );
}
