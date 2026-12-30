'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  Bot,
  Briefcase,
  CheckCircle2,
  CloudSun,
  Droplets,
  FileSpreadsheet,
  Megaphone,
  MessageSquareText,
  Package,
  Shield,
  Sprout,
  Store,
  Tractor,
  TrendingUp,
  Truck,
  Warehouse,
} from 'lucide-react';
import { useI18n } from '@/i18n';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { getActiveRole, isStaffPortalRole, type CanonicalRole } from '@/lib/workspaces';

interface NotificationRow {
  id: string;
  title_key: string;
  body_key: string;
  params_json: Record<string, unknown>;
  is_read: boolean;
  created_at: string;
}

interface AnnouncementRow {
  id: string;
  title_key: string | null;
  body_key: string | null;
  custom_title: string | null;
  custom_body: string | null;
}

interface MarketPriceRow {
  id: string;
  crop_code: string;
  commodity_name: string;
  market_name: string;
  wholesale_price: string;
  unit: string;
}

interface AdminOverviewData {
  totalUsers?: number | null;
  activeListings?: number | null;
  totalOrders?: number | null;
  orderVolumeEtb?: string | null;
  pendingVerifications?: number | null;
  openComplaints?: number | null;
  openVacancies?: number | null;
  activeStaff?: number | null;
  openDeliveryDisputes?: number | null;
}

const DASHBOARD_IMAGES = [
  '/images/hero-teff-highlands.jpg',
  '/images/hero-irrigation-farmers.jpg',
  '/images/hero-coffee-harvest.jpg',
  '/images/hero-market-grain.jpg',
];

export default function DashboardPage() {
  const { t, tr, trNotif, formatTemplate } = useI18n();
  const { user, loading } = useAuth();
  const activeRole = getActiveRole(user);

  const [kpis, setKpis] = useState<{ label: string; value: string | number; accent?: string }[]>([]);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRow[]>([]);
  const [prices, setPrices] = useState<MarketPriceRow[]>([]);
  const [priceIdx, setPriceIdx] = useState(0);
  const [bannerIdx, setBannerIdx] = useState(0);
  const [weather, setWeather] = useState<{ region: string; condition_code: string; temp_min: string; temp_max: string; rainfall_mm: string; advisory_code: string }[]>([]);
  const [weatherAlerts, setWeatherAlerts] = useState<{ id: string; region: string; severity: string }[]>([]);

  useEffect(() => {
    if (!user || !activeRole) return;
    let mounted = true;

    async function loadRoleDashboard(role: CanonicalRole) {
      const [notifs, anns, mPrices, wRes] = await Promise.all([
        apiRequest<NotificationRow[]>('/notifications').catch(() => []),
        apiRequest<AnnouncementRow[]>('/announcements').catch(() => []),
        ['FARMER', 'BUYER', 'COOPERATIVE_MANAGER', 'INPUT_SUPPLIER'].includes(role)
          ? apiRequest<MarketPriceRow[]>('/market-prices').catch(() => [])
          : Promise.resolve([]),
        ['FARMER', 'COOPERATIVE_MANAGER', 'CONSULTANT'].includes(role)
          ? apiRequest<{ forecasts: { region: string; condition_code: string; temp_min: string; temp_max: string; rainfall_mm: string; advisory_code: string }[]; alerts: { id: string; region: string; severity: string }[] }>('/weather/forecast').catch(() => ({ forecasts: [], alerts: [] }))
          : Promise.resolve({ forecasts: [], alerts: [] }),
      ]);
      if (mounted) {
        setWeather(wRes.forecasts || []);
        setWeatherAlerts(wRes.alerts || []);
      }

      let nextKpis: { label: string; value: string | number; accent?: string }[] = [];

      if (role === 'FARMER') {
        const [farms, listings, offers, orders] = await Promise.all([
          apiRequest<unknown[]>('/farms').catch(() => []),
          apiRequest<{ status: string }[]>('/listings/my').catch(() => []),
          apiRequest<{ status: string }[]>('/offers').catch(() => []),
          apiRequest<{ order_status: string }[]>('/orders').catch(() => []),
        ]);
        nextKpis = [
          { label: t.dashboard.farmerStatsFarms, value: farms.length, accent: 'emerald' },
          { label: t.dashboard.farmerStatsListings, value: listings.filter((l) => l.status === 'ACTIVE').length, accent: 'brand' },
          { label: t.dashboard.farmerStatsOffers, value: offers.filter((o) => o.status === 'PENDING').length, accent: 'amber' },
          { label: t.dashboard.farmerStatsOrders, value: orders.filter((o) => !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(o.order_status)).length, accent: 'slate' },
        ];
      } else if (role === 'BUYER') {
        const [offers, orders, requests] = await Promise.all([
          apiRequest<{ status: string }[]>('/offers').catch(() => []),
          apiRequest<{ order_status: string; payment_status: string }[]>('/orders').catch(() => []),
          apiRequest<{ status: string; buyer_id: string }[]>('/buyer-requests').catch(() => []),
        ]);
        const myOpenReq = requests.filter((r) => r.status === 'OPEN').length;
        nextKpis = [
          { label: t.dashboard.buyerStatsOffers, value: offers.filter((o) => ['PENDING', 'COUNTERED'].includes(o.status)).length, accent: 'amber' },
          { label: t.dashboard.buyerStatsOrders, value: orders.length, accent: 'brand' },
          { label: t.offers.buyerRequestsTitle, value: myOpenReq, accent: 'emerald' },
          { label: t.common.status, value: orders.filter((o) => o.payment_status !== 'PAID').length, accent: 'slate' },
        ];
      } else if (role === 'INPUT_SUPPLIER') {
        const [prods, inOrders] = await Promise.all([
          apiRequest<{ is_active: boolean; stock_quantity: string }[]>('/input-products/my').catch(() => []),
          apiRequest<{ status: string; total_amount: string }[]>('/input-orders').catch(() => []),
        ]);
        nextKpis = [
          { label: t.services.tabInputs, value: prods.filter((p) => p.is_active).length, accent: 'brand' },
          { label: t.nav.orders, value: inOrders.filter((o) => o.status === 'REQUESTED').length, accent: 'amber' },
          { label: t.common.etb, value: inOrders.filter((o) => o.status !== 'CANCELLED' && o.status !== 'REJECTED').reduce((s, o) => s + Number(o.total_amount || 0), 0).toLocaleString(), accent: 'emerald' },
          { label: t.common.verified, value: user?.verificationLevel ?? 1, accent: 'slate' },
        ];
      } else if (role === 'TRANSPORT_PROVIDER') {
        const [vehicles, openReqs, bookings] = await Promise.all([
          apiRequest<{ is_available: boolean }[]>('/transport/my').catch(() => []),
          apiRequest<{ status: string }[]>('/transport/requests').catch(() => []),
          apiRequest<{ status: string }[]>('/transport/bookings').catch(() => []),
        ]);
        nextKpis = [
          { label: t.portals.myVehiclesTitle, value: vehicles.length, accent: 'brand' },
          { label: t.orders.openTransportRequestsTitle, value: openReqs.filter((r) => ['OPEN', 'OFFERS_RECEIVED'].includes(r.status)).length, accent: 'amber' },
          { label: t.nav.orders, value: bookings.filter((b) => ['REQUESTED', 'CONFIRMED', 'IN_TRANSIT'].includes(b.status)).length, accent: 'emerald' },
          { label: t.common.verified, value: `L${user?.verificationLevel ?? 1}`, accent: 'slate' },
        ];
      } else if (role === 'WAREHOUSE_PROVIDER') {
        const [whs, bks, lots] = await Promise.all([
          apiRequest<{ available_capacity_tons: string }[]>('/warehouses/my').catch(() => []),
          apiRequest<{ status: string }[]>('/warehouses/bookings').catch(() => []),
          apiRequest<{ status: string }[]>('/warehouses/lots').catch(() => []),
        ]);
        const capTons = whs.reduce((s, w) => s + Number(w.available_capacity_tons || 0), 0);
        nextKpis = [
          { label: t.portals.myFacilitiesTitle, value: whs.length, accent: 'brand' },
          { label: t.services.capacityTons, value: `${capTons.toFixed(1)} t`, accent: 'emerald' },
          { label: t.services.myBookings, value: bks.filter((b) => b.status === 'PENDING').length, accent: 'amber' },
          { label: t.portals.storedLotsTitle, value: lots.filter((l) => l.status !== 'RELEASED').length, accent: 'slate' },
        ];
      } else if (role === 'MACHINERY_PROVIDER') {
        const [eqs, bks] = await Promise.all([
          apiRequest<{ is_available: boolean }[]>('/machinery/my').catch(() => []),
          apiRequest<{ status: string }[]>('/machinery/bookings').catch(() => []),
        ]);
        nextKpis = [
          { label: t.services.tabMachinery, value: eqs.length, accent: 'brand' },
          { label: t.services.myBookings, value: bks.filter((b) => b.status === 'REQUESTED').length, accent: 'amber' },
          { label: t.common.status, value: bks.filter((b) => b.status === 'CONFIRMED').length, accent: 'emerald' },
          { label: t.common.verified, value: `L${user?.verificationLevel ?? 1}`, accent: 'slate' },
        ];
      } else if (role === 'COOPERATIVE_MANAGER') {
        const [coop, listings, orders] = await Promise.all([
          apiRequest<{ members: unknown[]; aggregations: unknown[] }>('/cooperatives/my').catch(() => ({ members: [], aggregations: [] })),
          apiRequest<{ status: string }[]>('/listings/my').catch(() => []),
          apiRequest<{ order_status: string }[]>('/orders').catch(() => []),
        ]);
        nextKpis = [
          { label: t.services.coopMembersLabel, value: coop.members?.length ?? 0, accent: 'emerald' },
          { label: t.services.bulkLotsTitle, value: coop.aggregations?.length ?? 0, accent: 'brand' },
          { label: t.dashboard.farmerStatsListings, value: listings.filter((l) => l.status === 'ACTIVE').length, accent: 'amber' },
          { label: t.nav.orders, value: orders.length, accent: 'slate' },
        ];
      } else if (role === 'CONSULTANT') {
        const [consults, articles] = await Promise.all([
          apiRequest<{ status: string }[]>('/consultations').catch(() => []),
          apiRequest<unknown[]>('/knowledge').catch(() => []),
        ]);
        nextKpis = [
          { label: t.nav.consultations, value: consults.length, accent: 'brand' },
          { label: t.common.status, value: consults.filter((c) => c.status === 'PENDING').length, accent: 'amber' },
          { label: t.portals.typeFollowUp, value: consults.filter((c) => c.status === 'FOLLOW_UP').length, accent: 'emerald' },
          { label: t.knowledge.title, value: articles.length, accent: 'slate' },
        ];
      } else if (isStaffPortalRole(role)) {
        const ov = await apiRequest<AdminOverviewData>('/admin/overview').catch(() => ({} as AdminOverviewData));
        const items: { label: string; value: string | number; accent?: string }[] = [];
        if (ov.totalUsers !== null && ov.totalUsers !== undefined) {
          items.push({ label: t.admin.totalUsers, value: ov.totalUsers, accent: 'brand' });
        }
        if (ov.pendingVerifications !== null && ov.pendingVerifications !== undefined) {
          items.push({ label: t.admin.pendingVerifications, value: ov.pendingVerifications, accent: 'amber' });
        }
        if (ov.activeListings !== null && ov.activeListings !== undefined) {
          items.push({ label: t.admin.activeListings, value: ov.activeListings, accent: 'emerald' });
        }
        if (ov.totalOrders !== null && ov.totalOrders !== undefined) {
          items.push({ label: t.admin.totalOrders, value: ov.totalOrders, accent: 'brand' });
          items.push({ label: t.admin.orderVolume, value: Number(ov.orderVolumeEtb || 0).toLocaleString(), accent: 'emerald' });
        }
        if (ov.openComplaints !== null && ov.openComplaints !== undefined) {
          items.push({ label: t.admin.openComplaints, value: ov.openComplaints, accent: 'amber' });
        }
        if (ov.openVacancies !== null && ov.openVacancies !== undefined) {
          items.push({ label: t.admin.tabVacancies, value: ov.openVacancies, accent: 'brand' });
        }
        if (ov.activeStaff !== null && ov.activeStaff !== undefined) {
          items.push({ label: t.admin.tabStaff, value: ov.activeStaff, accent: 'emerald' });
        }
        if (ov.openDeliveryDisputes !== null && ov.openDeliveryDisputes !== undefined) {
          items.push({ label: t.orders.deliveryDisputesTitle, value: ov.openDeliveryDisputes, accent: 'amber' });
        }
        nextKpis = items.slice(0, 4);
      }

      if (!mounted) return;
      setKpis(nextKpis);
      setNotifications(notifs.slice(0, 5));
      setAnnouncements(anns);
      setPrices(mPrices || []);
    }

    loadRoleDashboard(activeRole);
    return () => {
      mounted = false;
    };
  }, [user, activeRole, t]);

  useEffect(() => {
    if (prices.length <= 1) return;
    const timer = setInterval(() => setPriceIdx((prev) => (prev + 1) % prices.length), 4000);
    return () => clearInterval(timer);
  }, [prices.length]);

  useEffect(() => {
    const timer = setInterval(() => setBannerIdx((prev) => (prev + 1) % DASHBOARD_IMAGES.length), 4500);
    return () => clearInterval(timer);
  }, []);

  if (loading) return <p className="text-sm text-slate-600">{t.common.loading}</p>;
  if (!user || !activeRole) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
        <p className="text-sm">{t.errors.UNAUTHORIZED}</p>
        <Link href="/login" className="mt-3 inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-bold text-white">
          {t.nav.login}
        </Link>
      </div>
    );
  }

  const currentPrice = prices[priceIdx] || null;

  const getRoleActions = (role: CanonicalRole) => {
    switch (role) {
      case 'FARMER':
        return [
          { href: '/farms', label: t.nav.farms, icon: <Sprout className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
          { href: '/listings', label: t.nav.myListings, icon: <Package className="h-4 w-4 text-amber-700" />, style: 'border-amber-200 hover:bg-amber-50' },
          { href: '/consultations', label: t.nav.consultations, icon: <MessageSquareText className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
          { href: '/orders', label: t.nav.orders, icon: <Store className="h-4 w-4 text-slate-700" />, style: 'border-slate-200 hover:bg-slate-50' },
          { href: '/ai', label: t.nav.aiAssistant, icon: <Bot className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
        ];
      case 'BUYER':
        return [
          { href: '/marketplace', label: t.nav.marketplace, icon: <Store className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
          { href: '/orders', label: t.nav.orders, icon: <Package className="h-4 w-4 text-slate-700" />, style: 'border-slate-200 hover:bg-slate-50' },
          { href: '/services', label: t.nav.services, icon: <TrendingUp className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
          { href: '/ai', label: t.nav.aiAssistant, icon: <Bot className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
        ];
      case 'INPUT_SUPPLIER':
        return [
          { href: '/supplier', label: t.nav.supplierPortal, icon: <Package className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
          { href: '/services?tab=prices', label: t.services.tabPrices, icon: <TrendingUp className="h-4 w-4 text-amber-700" />, style: 'border-amber-200 hover:bg-amber-50' },
          { href: '/ai', label: t.nav.aiAssistant, icon: <Bot className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
        ];
      case 'TRANSPORT_PROVIDER':
        return [
          { href: '/transport', label: t.nav.transportPortal, icon: <Truck className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
          { href: '/ai', label: t.nav.aiAssistant, icon: <Bot className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
        ];
      case 'WAREHOUSE_PROVIDER':
        return [
          { href: '/warehouse', label: t.nav.warehousePortal, icon: <Warehouse className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
          { href: '/ai', label: t.nav.aiAssistant, icon: <Bot className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
        ];
      case 'MACHINERY_PROVIDER':
        return [
          { href: '/machinery', label: t.nav.machineryPortal, icon: <Tractor className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
          { href: '/ai', label: t.nav.aiAssistant, icon: <Bot className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
        ];
      case 'COOPERATIVE_MANAGER':
        return [
          { href: '/cooperative', label: t.nav.cooperativePortal, icon: <Briefcase className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
          { href: '/listings', label: t.nav.myListings, icon: <Package className="h-4 w-4 text-amber-700" />, style: 'border-amber-200 hover:bg-amber-50' },
          { href: '/orders', label: t.nav.orders, icon: <Store className="h-4 w-4 text-slate-700" />, style: 'border-slate-200 hover:bg-slate-50' },
          { href: '/ai', label: t.nav.aiAssistant, icon: <Bot className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
        ];
      case 'CONSULTANT':
        return [
          { href: '/consultations', label: t.nav.consultations, icon: <MessageSquareText className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
          { href: '/services?tab=knowledge', label: t.knowledge.title, icon: <Sprout className="h-4 w-4 text-amber-700" />, style: 'border-amber-200 hover:bg-amber-50' },
          { href: '/ai', label: t.nav.aiAssistant, icon: <Bot className="h-4 w-4 text-slate-700" />, style: 'border-slate-200 hover:bg-slate-50' },
        ];
      default:
        return [
          { href: '/admin', label: t.nav.admin, icon: <Shield className="h-4 w-4 text-rose-700" />, style: 'border-rose-200 hover:bg-rose-50' },
          { href: '/ai', label: t.nav.aiAssistant, icon: <Bot className="h-4 w-4 text-emerald-700" />, style: 'border-emerald-200 hover:bg-emerald-50' },
        ];
    }
  };

  const roleHint =
    activeRole === 'BUYER'
      ? t.dashboard.buyerHint
      : activeRole === 'INPUT_SUPPLIER'
        ? t.dashboard.supplierHint
        : activeRole === 'CONSULTANT'
          ? t.dashboard.expertHint
          : isStaffPortalRole(activeRole)
            ? t.dashboard.adminHint
            : t.common.tagline;

  return (
    <div className="space-y-6">
      {/* Auto-Switching Visual Portal Header */}
      <section className="relative min-h-[190px] overflow-hidden rounded-2xl bg-brand-900 text-white shadow-md">
        {DASHBOARD_IMAGES.map((src, idx) => (
          <img
            key={src}
            src={src}
            alt={t.common.brandName}
            className={`absolute inset-0 h-full w-full object-cover transition-all duration-1000 ease-out ${
              idx === bannerIdx ? 'opacity-100 scale-100' : 'opacity-0 scale-105 pointer-events-none'
            }`}
          />
        ))}
        <div className="relative z-10 flex min-h-[190px] flex-col justify-between gap-4 bg-gradient-to-r from-slate-950/90 via-brand-950/70 to-brand-900/20 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-amber-500 px-3 py-0.5 text-xs font-bold text-slate-950">
                  {tr(t.roles, activeRole)}
                </span>
                {user.departmentName && (
                  <span className="rounded-full border border-emerald-400/40 bg-white/10 px-2.5 py-0.5 text-xs font-medium text-emerald-100">
                    {user.departmentName}
                  </span>
                )}
                {user.isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-xs font-medium text-emerald-100">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {t.common.verified} · L{user.verificationLevel ?? 1}
                  </span>
                )}
              </div>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight">
                {formatTemplate(t.dashboard.welcome, { name: user.fullName })}
              </h1>
              <p className="mt-1 max-w-2xl text-xs text-emerald-50/95">{roleHint}</p>
            </div>

            {currentPrice && (
              <div className="w-full sm:w-auto sm:min-w-[220px] shrink-0 rounded-xl border border-white/25 bg-slate-950/55 p-3.5 backdrop-blur-md">
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
                  <span>{t.home.livePriceSpotlight}</span>
                  <TrendingUp className="h-3.5 w-3.5 text-amber-300" />
                </div>
                <p className="mt-1 text-sm font-bold text-white">{currentPrice.commodity_name}</p>
                <p className="text-base font-extrabold text-amber-300">
                  {Number(currentPrice.wholesale_price).toLocaleString()} {t.common.etb}/{currentPrice.unit}
                </p>
                <p className="text-[11px] text-emerald-100/80">{currentPrice.market_name}</p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-1.5">
              {DASHBOARD_IMAGES.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setBannerIdx(idx)}
                  aria-label={`${t.home.slideIndicator} ${idx + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === bannerIdx ? 'w-6 bg-amber-400' : 'w-2 bg-white/45 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
            <span className="rounded-full bg-black/35 px-2.5 py-0.5 text-[11px] font-medium text-emerald-100 backdrop-blur-sm">
              {bannerIdx + 1} / {DASHBOARD_IMAGES.length}
            </span>
          </div>
        </div>
      </section>

      {/* Strict Role-Specific KPIs */}
      {kpis.length > 0 && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((item, idx) => (
            <div
              key={`${item.label}-${idx}`}
              className={`flex flex-col justify-between rounded-xl border bg-white p-4 shadow-sm ${
                item.accent === 'emerald'
                  ? 'border-emerald-200'
                  : item.accent === 'amber'
                    ? 'border-amber-200'
                    : 'border-slate-200'
              }`}
            >
              <p className="text-xs font-semibold uppercase text-slate-500">{item.label}</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">{item.value}</p>
            </div>
          ))}
        </section>
      )}

      {/* Farmer & Agronomist Weather Forecast & Severe Alerts */}
      {(activeRole === 'FARMER' || activeRole === 'CONSULTANT' || activeRole === 'COOPERATIVE_MANAGER') && (weather.length > 0 || weatherAlerts.length > 0) && (
        <section className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <CloudSun className="h-5 w-5 text-amber-600" />
              <span>{t.portals.farmerWeatherTitle}</span>
            </h2>
            <Link href="/farms" className="text-xs font-semibold text-brand-700 hover:underline">
              {t.nav.farms} →
            </Link>
          </div>
          {weatherAlerts.length > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <strong>{t.weatherCodes.ALERT_RAIN_TITLE}:</strong> {t.weatherCodes.ALERT_RAIN_BODY}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {weather.slice(0, 4).map((w, idx) => (
              <div key={`${w.region}-${idx}`} className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2 font-bold text-slate-900">
                  <span className="min-w-0 truncate">{tr(t.regions as Record<string, string>, w.region)}</span>
                  <span className="shrink-0 text-amber-800">{w.temp_min}°–{w.temp_max}°C</span>
                </div>
                <p className="font-semibold text-brand-700">{tr(t.weatherCodes as Record<string, string>, w.condition_code)}</p>
                <p className="flex items-center gap-1 text-slate-600">
                  <Droplets className="h-3.5 w-3.5 text-brand-600" />
                  <span>{w.rainfall_mm} mm</span>
                </p>
                <p className="text-slate-700">{tr(t.weatherCodes as Record<string, string>, w.advisory_code)}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Priority Quick Actions (Strictly Scoped to Active Workspace) */}
      <section className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">{t.dashboard.quickActions}</h2>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:gap-3">
          {getRoleActions(activeRole).map((act) => (
            <Link
              key={act.href}
              href={act.href}
              className={`inline-flex items-center justify-center sm:justify-start gap-2 rounded-lg border px-3.5 py-2.5 sm:py-2 text-xs font-semibold text-slate-800 transition ${act.style}`}
            >
              {act.icon}
              <span>{act.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Activity Notifications & Relevant Platform Announcements */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Bell className="h-4 w-4 text-emerald-700" />
              {t.dashboard.recentNotifications}
            </h2>
            <Link href="/notifications" className="text-xs font-semibold text-emerald-700 hover:underline">
              {t.common.viewDetails}
            </Link>
          </div>
          {notifications.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">{t.common.noData}</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {notifications.map((n) => (
                <li key={n.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                  <p className="font-bold text-slate-900">{trNotif(n.title_key, n.params_json || {})}</p>
                  <p className="mt-0.5 text-slate-600">{trNotif(n.body_key, n.params_json || {})}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Megaphone className="h-4 w-4 text-amber-600" />
            {t.dashboard.announcementsTitle}
          </h2>
          {announcements.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">{t.common.noData}</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {announcements.map((a) => {
                const title = a.custom_title || (a.title_key ? trNotif(a.title_key) : t.common.brandName);
                const body = a.custom_body || (a.body_key ? trNotif(a.body_key) : '');
                return (
                  <li key={a.id} className="rounded-lg border border-amber-100 bg-amber-50/50 p-3 text-xs">
                    <p className="font-bold text-amber-950">{title}</p>
                    <p className="mt-1 text-slate-700">{body}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
