'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Banknote,
  BookOpen,
  CloudRain,
  Package,
  Stethoscope,
  Tractor,
  TrendingUp,
  Truck,
  Upload,
  Users,
  Warehouse,
} from 'lucide-react';
import { useI18n } from '@/i18n';
import { DirectPaymentCard } from '@/components/DirectPaymentCard';
import { WeatherConditionBadge } from '@/components/WeatherConditionBadge';
import { ApiClientError, apiRequest, apiUpload, notifyNotificationsChanged } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { type RoutePriceRow } from '@/lib/transport';
import { getActiveRole } from '@/lib/workspaces';
import { AuthorizedAsset } from '@/components/AuthorizedAsset';
import { InlineFeedback, type InlineFeedbackState } from '@/components/InlineFeedback';
import { StatusBadge } from '@/components/StatusBadge';

interface MarketPriceRow {
  id: string;
  crop_code: string;
  commodity_name: string;
  market_name: string;
  region: string;
  unit: string;
  wholesale_price: string;
  retail_price: string;
  source: string;
  is_verified_source: boolean;
  recorded_at: string;
}

interface InputProductRow {
  id: string;
  name: string;
  category: string;
  description: string;
  price: string;
  stock_quantity: string;
  unit: string;
  image_url?: string | null;
  business_name: string;
  supplier_location: string;
  verification_status: string;
}

interface MyInputPurchaseRow {
  id: string;
  product_name: string;
  supplier_name: string;
  supplier_user_id?: string;
  quantity: string;
  unit: string;
  total_amount: string;
  delivery_location: string;
  status: string;
  payment_status: string;
  payment_reference: string | null;
  receipt_url?: string | null;
  delivery_arrangement_type?: string;
  transportation_payer?: string;
  transport_cost_etb?: string;
  delivery_status?: string;
  pickup_location?: string;
  delivery_vehicle_info?: string;
  transport_payment_status?: string;
  transport_payment_ref?: string | null;
  transport_receipt_url?: string | null;
  delivery_evidence_url?: string | null;
  selected_bank_account_id?: string | null;
  selected_bank_name?: string | null;
  selected_account_holder?: string | null;
  selected_account_number?: string | null;
  transport_service_id?: string | null;
  transport_provider_name?: string | null;
}

interface WeatherReportRow {
  id: string;
  region: string;
  forecast_date: string;
  condition_code: string;
  temp_min: string;
  temp_max: string;
  rainfall_mm: string;
  humidity_pct: number;
  advisory_code: string;
}

interface WeatherAlertRow {
  id: string;
  region: string;
  severity: string;
  title_code: string;
  message_code: string;
}

interface ExpertRow {
  id: string;
  full_name: string;
  specialization: string;
  qualifications: string;
  experience_years: number;
  verification_status: string;
}

interface ConsultationRow {
  id: string;
  subject: string;
  description: string;
  expert_response: string | null;
  status: string;
}

interface MachineryRow {
  id: string;
  equipment_name: string;
  equipment_type: string;
  specifications: string;
  location: string;
  daily_rate_etb: string;
  image_url?: string | null;
  provider_name: string;
}

interface TransportRow {
  id: string;
  vehicle_title: string;
  vehicle_type: string;
  capacity_quintals: string;
  service_region: string;
  base_rate_etb: string;
  image_url?: string | null;
  provider_name: string;
}

interface OpenTransportRequestRow {
  id: string;
  cargo_summary: string;
  cargo_quintals: string;
  pickup_location: string;
  delivery_location: string;
  status: string;
  requester_name: string;
}

interface WarehouseRow {
  id: string;
  facility_name: string;
  location: string;
  total_capacity_tons: string;
  available_capacity_tons: string;
  supported_products: string;
  fee_per_ton_month_etb: string;
  image_url?: string | null;
  provider_name: string;
}

interface ServiceBookingItem {
  id: string;
  title: string;
  subtitle: string;
  amount?: string;
  status: string;
  payment_status?: string;
  payment_ref?: string | null;
  receipt_url?: string | null;
  delivery_evidence_url?: string | null;
  provider_bank_name?: string | null;
  provider_account_holder?: string | null;
  provider_account_number?: string | null;
}

interface KnowledgeRow {
  id: string;
  category: string;
  crop_code: string | null;
  title_en: string;
  title_om: string;
  title_am: string;
  summary_en: string;
  summary_om: string;
  summary_am: string;
  body_en: string;
  body_om: string;
  body_am: string;
  source: string;
}

interface CooperativeRow {
  id: string;
  cooperative_name: string;
  location: string;
  representative_name: string;
  verification_status: string;
  member_count: number;
}

interface CoopBulkLotRow {
  id: string;
  cooperative_name: string;
  cooperative_location: string;
  crop_code: string;
  total_quintals: string;
  target_price_etb: string;
  collection_location: string;
  status: string;
}

const WEATHER_KEY_MAP: Record<string, string> = {
  PARTLY_CLOUDY: 'PARTLY_CLOUDY',
  LIGHT_RAIN: 'LIGHT_RAIN',
  MODERATE_RAIN: 'MODERATE_RAIN',
  SUNNY: 'SUNNY',
  GOOD_FOR_HARVEST: 'GOOD_FOR_HARVEST',
  DELAY_SPRAYING: 'DELAY_SPRAYING',
  GOOD_FOR_DRYING: 'GOOD_FOR_DRYING',
  CHECK_DRAINAGE: 'CHECK_DRAINAGE',
  ALERT_RAIN_TITLE: 'ALERT_RAIN_TITLE',
  ALERT_RAIN_BODY: 'ALERT_RAIN_BODY',
};

function ServicesPageContent() {
  const { t, lang, tr, trError } = useI18n();
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const qp = searchParams.get('tab');
  const [tab, setTab] = useState<'prices' | 'inputs' | 'weather' | 'experts' | 'machinery' | 'transport' | 'warehouses' | 'knowledge' | 'cooperatives'>('prices');

  useEffect(() => {
    const valid = ['prices', 'inputs', 'weather', 'experts', 'machinery', 'transport', 'warehouses', 'knowledge', 'cooperatives'];
    if (qp && valid.includes(qp)) {
      setTab(qp as typeof tab);
    } else if (!qp) {
      setTab('prices');
    }
  }, [qp]);

  const [prices, setPrices] = useState<MarketPriceRow[]>([]);
  const [inputs, setInputs] = useState<InputProductRow[]>([]);
  const [myInputPurchases, setMyInputPurchases] = useState<MyInputPurchaseRow[]>([]);
  const [expandedInputOrder, setExpandedInputOrder] = useState<string | null>(null);
  const [inputDelivPayDraft, setInputDelivPayDraft] = useState<Record<string, { ref: string; receiptUrl: string }>>({});
  const [inputDelivDraft, setInputDelivDraft] = useState<Record<string, { type: string; payer: string; cost: string; pickup: string; vehicle: string; providerId?: string }>>({});
  const [myMachBookings, setMyMachBookings] = useState<ServiceBookingItem[]>([]);
  const [myTransBookings, setMyTransBookings] = useState<ServiceBookingItem[]>([]);
  const [myWareBookings, setMyWareBookings] = useState<ServiceBookingItem[]>([]);
  const [supplierBanks, setSupplierBanks] = useState<Record<string, { id: string; bank_name: string; account_holder_name: string; masked_account_number: string }[]>>({});
  const [servicePayDraft, setServicePayDraft] = useState<Record<string, { ref: string; receiptUrl: string }>>({});
  const [weather, setWeather] = useState<{ forecasts: WeatherReportRow[]; alerts: WeatherAlertRow[] }>({
    forecasts: [],
    alerts: [],
  });
  const [experts, setExperts] = useState<ExpertRow[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRow[]>([]);
  const [machinery, setMachinery] = useState<MachineryRow[]>([]);
  const [transport, setTransport] = useState<TransportRow[]>([]);
  const [routePrices, setRoutePrices] = useState<RoutePriceRow[]>([]);
  const [checkoutInput, setCheckoutInput] = useState<InputProductRow | null>(null);
  const [inputCheckoutForm, setInputCheckoutForm] = useState({
    quantity: '1',
    deliveryLocation: '',
    deliveryMethod: 'SUPPLIER_ARRANGED' as 'SUPPLIER_ARRANGED' | 'BUYER_ARRANGED' | 'PLATFORM_ASSISTED',
    publishedRoutePriceId: '',
  });
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
  const [knowledge, setKnowledge] = useState<KnowledgeRow[]>([]);
  const [coopsData, setCoopsData] = useState<{ cooperatives: CooperativeRow[]; bulkLots: CoopBulkLotRow[] }>({
    cooperatives: [],
    bulkLots: [],
  });
  const [knowledgeQ, setKnowledgeQ] = useState('');
  const [knowledgeCat, setKnowledgeCat] = useState('');

  const [consultForm, setConsultForm] = useState({ expertId: '', subject: '', description: '' });

  // Booking inline state
  const [machBook, setMachBook] = useState<Record<string, { daysCount: string; location: string; startDate: string }>>({});
  const [transBook, setTransBook] = useState<Record<string, { pickup: string; dest: string; cargo: string; quintals: string }>>({});
  const [wareBook, setWareBook] = useState<Record<string, { product: string; tons: string; months: string }>>({});

  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [itemFeedback, setItemFeedback] = useState<Record<string, InlineFeedbackState | null>>({});

  const runItemAction = async (key: string, fn: () => Promise<void>, successText: string) => {
    setItemFeedback((p) => ({ ...p, [key]: null }));
    try {
      await fn();
      setItemFeedback((p) => ({ ...p, [key]: { type: 'ok', text: successText } }));
      await Promise.all([loadPublic(), loadUserConsultations()]);
    } catch (err) {
      setItemFeedback((p) => ({
        ...p,
        [key]: { type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError },
      }));
    }
  };

  const loadPublic = useCallback(async () => {
    const [p, inp, w, exp, mach, trs, rp, wh, kn, coopRes] = await Promise.all([
      apiRequest<MarketPriceRow[]>('/market-prices').catch(() => []),
      apiRequest<InputProductRow[]>('/input-products').catch(() => []),
      apiRequest<{ forecasts: WeatherReportRow[]; alerts: WeatherAlertRow[] }>('/weather/forecast').catch(() => ({ forecasts: [], alerts: [] })),
      apiRequest<ExpertRow[]>('/experts').catch(() => []),
      apiRequest<MachineryRow[]>('/machinery').catch(() => []),
      apiRequest<TransportRow[]>('/transport').catch(() => []),
      apiRequest<RoutePriceRow[]>('/transport/route-prices').catch(() => []),
      apiRequest<WarehouseRow[]>('/warehouses').catch(() => []),
      apiRequest<KnowledgeRow[]>(`/knowledge?${new URLSearchParams({ ...(knowledgeQ ? { q: knowledgeQ } : {}), ...(knowledgeCat ? { category: knowledgeCat } : {}) }).toString()}`).catch(() => []),
      apiRequest<{ cooperatives: CooperativeRow[]; bulkLots: CoopBulkLotRow[] }>('/cooperatives').catch(() => ({ cooperatives: [], bulkLots: [] })),
    ]);
    setPrices(p);
    setInputs(inp);
    setWeather(w);
    setExperts(exp);
    if (exp.length > 0) setConsultForm((prev) => ({ ...prev, expertId: prev.expertId || exp[0].id }));
    setMachinery(mach);
    setTransport(trs);
    setRoutePrices(rp);
    setWarehouses(wh);
    setKnowledge(kn);
    setCoopsData(coopRes);
  }, [knowledgeQ, knowledgeCat]);

  const loadUserConsultations = useCallback(async () => {
    if (!user) return;
    if (user.roles.some((r) => ['FARMER', 'EXPERT', 'CONSULTANT'].includes(r))) {
      const c = await apiRequest<ConsultationRow[]>('/consultations').catch(() => []);
      setConsultations(c);
    }
    if (['FARMER', 'BUYER', 'COOPERATIVE_MANAGER'].includes(getActiveRole(user) || '')) {
      const inpOrders = await apiRequest<MyInputPurchaseRow[]>('/input-orders').catch(() => []);
      setMyInputPurchases(inpOrders);
      const uniqueSupIds = Array.from(new Set(inpOrders.map((o) => o.supplier_user_id).filter(Boolean))) as string[];
      if (uniqueSupIds.length > 0) {
        const entries = await Promise.all(
          uniqueSupIds.map(async (sid) => [
            sid,
            await apiRequest<{ id: string; bank_name: string; account_holder_name: string; masked_account_number: string }[]>(`/bank-accounts/recipient/${sid}`).catch(() => []),
          ] as const),
        );
        setSupplierBanks(Object.fromEntries(entries));
      }
    }
    const [mBk, tBk, wBk] = await Promise.all([
      apiRequest<{ id: string; equipment_name: string; days_count: number; total_estimated_etb: string; status: string; payment_status?: string; payment_ref?: string; receipt_url?: string; provider_bank_name?: string; provider_account_holder?: string; provider_account_number?: string }[]>('/machinery/bookings').catch(() => []),
      apiRequest<{ id: string; vehicle_title: string; pickup_location: string; destination_location: string; status: string; payment_status?: string; payment_ref?: string; receipt_url?: string; delivery_evidence_url?: string; provider_bank_name?: string; provider_account_holder?: string; provider_account_number?: string }[]>('/transport/bookings').catch(() => []),
      apiRequest<{ id: string; facility_name: string; product_name: string; quantity_tons: string; estimated_fee_etb: string; status: string; payment_status?: string; payment_ref?: string; receipt_url?: string; provider_bank_name?: string; provider_account_holder?: string; provider_account_number?: string }[]>('/warehouses/bookings').catch(() => []),
    ]);
    setMyMachBookings(mBk.map((b) => ({ id: b.id, title: b.equipment_name, subtitle: `${b.days_count}d · ${Number(b.total_estimated_etb).toLocaleString()} ETB`, amount: b.total_estimated_etb, status: b.status, payment_status: b.payment_status, payment_ref: b.payment_ref, receipt_url: b.receipt_url, provider_bank_name: b.provider_bank_name, provider_account_holder: b.provider_account_holder, provider_account_number: b.provider_account_number })));
    setMyTransBookings(tBk.map((b) => ({ id: b.id, title: b.vehicle_title, subtitle: `${b.pickup_location} -> ${b.destination_location}`, amount: '0', status: b.status, payment_status: b.payment_status, payment_ref: b.payment_ref, receipt_url: b.receipt_url, delivery_evidence_url: b.delivery_evidence_url, provider_bank_name: b.provider_bank_name, provider_account_holder: b.provider_account_holder, provider_account_number: b.provider_account_number })));
    setMyWareBookings(wBk.map((b) => ({ id: b.id, title: `${b.facility_name} · ${b.product_name}`, subtitle: `${b.quantity_tons} t · ${Number(b.estimated_fee_etb).toLocaleString()} ETB`, amount: b.estimated_fee_etb, status: b.status, payment_status: b.payment_status, payment_ref: b.payment_ref, receipt_url: b.receipt_url, provider_bank_name: b.provider_bank_name, provider_account_holder: b.provider_account_holder, provider_account_number: b.provider_account_number })));
  }, [user]);

  useEffect(() => {
    loadPublic();
  }, [loadPublic]);

  useEffect(() => {
    loadUserConsultations();
  }, [loadUserConsultations]);

  const handleAction = async (fn: () => Promise<void>, successText?: string) => {
    setErrMsg(null);
    setInfoMsg(null);
    try {
      await fn();
      if (successText) setInfoMsg(successText);
      await Promise.all([loadPublic(), loadUserConsultations()]);
    } catch (err) {
      setErrMsg(err instanceof ApiClientError ? trError(err.code) : t.common.networkError);
    }
  };

  const tabBtn = (id: typeof tab, label: string, Icon: typeof TrendingUp) => (
    <button
      key={id}
      type="button"
      onClick={() => setTab(id)}
      className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition ${
        tab === id ? 'bg-brand-600 text-white shadow-sm' : 'bg-white text-slate-700 border border-emerald-100 hover:bg-brand-50'
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </button>
  );

  const pickLocalized = (enStr: string, omStr: string, amStr: string) =>
    lang === 'om' ? omStr || enStr : lang === 'am' ? amStr || enStr : enStr;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t.services.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.services.subtitle}</p>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1.5 md:flex-wrap md:overflow-visible md:pb-0">
        {tabBtn('prices', t.services.tabPrices, TrendingUp)}
        {tabBtn('inputs', t.services.tabInputs, Package)}
        {tabBtn('weather', t.services.tabWeather, CloudRain)}
        {tabBtn('machinery', t.services.tabMachinery, Tractor)}
        {tabBtn('transport', t.services.tabTransport, Truck)}
        {tabBtn('warehouses', t.services.tabWarehouses, Warehouse)}
        {tabBtn('cooperatives', t.services.tabCooperatives, Users)}
        {tabBtn('knowledge', t.services.tabKnowledge, BookOpen)}
        {tabBtn('experts', t.services.tabExperts, Stethoscope)}
      </div>

      {errMsg && <div className="sticky top-20 z-20 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-800 shadow-md">{errMsg}</div>}
      {infoMsg && <div className="sticky top-20 z-20 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-900 shadow-md">{infoMsg}</div>}

      {/* Market Prices */}
      {tab === 'prices' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <strong>{t.common.sampleDataBadge}:</strong> {t.services.pricesNote}
          </div>
          <div className="overflow-x-auto rounded-xl border border-emerald-100 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-emerald-100 bg-brand-50/50 text-xs font-bold text-slate-700">
                <tr>
                  <th className="px-4 py-3">{t.services.commodity}</th>
                  <th className="px-4 py-3">{t.services.market}</th>
                  <th className="px-4 py-3">{t.marketplace.unit}</th>
                  <th className="px-4 py-3">{t.services.wholesale}</th>
                  <th className="px-4 py-3">{t.services.retail}</th>
                  <th className="px-4 py-3">{t.common.source}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {prices.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {tr(t.crops as Record<string, string>, row.crop_code, row.commodity_name)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{row.market_name}</td>
                    <td className="px-4 py-3 text-slate-600">{tr(t.units as Record<string, string>, row.unit)}</td>
                    <td className="px-4 py-3 font-semibold text-brand-800">
                      {Number(row.wholesale_price).toLocaleString()} {t.common.etb}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      {Number(row.retail_price).toLocaleString()} {t.common.etb}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {row.is_verified_source ? t.common.verified : t.common.sampleDataBadge} · {row.recorded_at?.slice(0, 10)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Inputs */}
      {tab === 'inputs' && (
        <div className="space-y-4">
          {getActiveRole(user) === 'INPUT_SUPPLIER' && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-emerald-950">{t.portals.supplierSubtitle}</span>
              <Link href="/supplier" className="rounded-lg bg-brand-700 px-3 py-1.5 font-bold text-white">
                {t.nav.supplierPortal}
              </Link>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {inputs.map((inp) => (
              <div key={inp.id} className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  {inp.image_url && <AuthorizedAsset url={inp.image_url} label={inp.name} />}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-800">{tr(t.inputCategories as Record<string, string>, inp.category)}</span>
                    <StatusBadge status={inp.verification_status} />
                  </div>
                  <h3 className="font-bold text-slate-900">{inp.name}</h3>
                  <p className="text-xs text-slate-600">{inp.description}</p>
                  <p className="text-base font-bold text-brand-800">{Number(inp.price).toLocaleString()} {t.common.etb} / {tr(t.units as Record<string, string>, inp.unit)}</p>
                  <p className="text-xs text-slate-500">{inp.business_name} · {inp.supplier_location} · {t.marketplace.availableStock}: {inp.stock_quantity}</p>
                </div>
                {user && ['FARMER', 'BUYER', 'COOPERATIVE_MANAGER'].includes(getActiveRole(user) || '') && Number(inp.stock_quantity) >= 1 && (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutInput(inp);
                        setInputCheckoutForm({
                          quantity: '1',
                          deliveryLocation: inp.supplier_location || 'Oromia',
                          deliveryMethod: 'SUPPLIER_ARRANGED',
                          publishedRoutePriceId: '',
                        });
                      }}
                      className="w-full rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-700"
                    >
                      {t.portals.orderInputBtn}
                    </button>
                    <InlineFeedback feedback={itemFeedback[`inp-${inp.id}`]} />
                  </div>
                )}
              </div>
            ))}
          </div>

          {user && ['FARMER', 'BUYER', 'COOPERATIVE_MANAGER'].includes(getActiveRole(user) || '') && myInputPurchases.length > 0 && (
            <div className="space-y-4 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-900">{t.portals.myInputPurchasesTitle}</h2>
                <span className="text-xs font-medium text-brand-700">{t.orders.productPaymentSeparateNote}</span>
              </div>
              <div className="space-y-6">
                {myInputPurchases.map((po) => {
                  const dd = inputDelivDraft[po.id] || {
                    type: po.delivery_arrangement_type || 'BUYER_ARRANGED',
                    payer: po.transportation_payer || 'BUYER_PAYS',
                    cost: String(po.transport_cost_etb ?? '0'),
                    pickup: po.pickup_location || '',
                    vehicle: po.delivery_vehicle_info || '',
                    providerId: po.transport_service_id || transport[0]?.id || '',
                  };
                  const isInputOpen = expandedInputOrder === po.id;
                  return (
                    <div key={po.id} className="rounded-xl border-2 border-emerald-200/80 bg-white p-4 shadow-md space-y-3 text-xs">
                      <div
                        onClick={() => setExpandedInputOrder(isInputOpen ? null : po.id)}
                        className="flex cursor-pointer flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2"
                      >
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {po.product_name} · {po.quantity} {tr(t.units as Record<string, string>, po.unit)}
                          </h3>
                          <p className="text-slate-600">
                            {po.supplier_name} · {Number(po.total_amount).toLocaleString()} {t.common.etb} · {po.delivery_location}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={po.status} />
                          <StatusBadge status={po.payment_status} />
                          {po.delivery_status && <StatusBadge status={po.delivery_status} />}
                          {po.status !== 'DISPATCHED' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAction(() => apiRequest(`/input-orders/${po.id}`, { method: 'DELETE' }), t.common.delete);
                              }}
                              className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                            >
                              {t.common.delete}
                            </button>
                          )}
                          <span className="rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-800">
                            {isInputOpen ? t.common.close : t.common.viewDetails}
                          </span>
                        </div>
                      </div>

                      {isInputOpen && (
                        ['REQUESTED', 'REJECTED', 'CANCELLED'].includes(po.status) ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 text-xs font-medium text-amber-950">
                            <span>
                              {po.status === 'REQUESTED'
                                ? 'Awaiting Supplier Confirmation — payment and delivery options will open once the supplier confirms this order.'
                                : `Order ${po.status.toLowerCase()} — no payment required.`}
                            </span>
                            {po.status === 'REQUESTED' && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleAction(
                                    () => apiRequest(`/input-orders/${po.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'CANCELLED' }) }),
                                    t.common.cancel,
                                  )
                                }
                                className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                              >
                                {t.common.cancel}
                              </button>
                            )}
                          </div>
                        ) : (
                      <div className="grid gap-4 md:grid-cols-2">
                        {/* Part 1: Shared DirectPaymentCard (Farmer -> Input Supplier) */}
                        {(() => {
                          const supBk = po.supplier_user_id ? (supplierBanks[po.supplier_user_id] || [])[0] : undefined;
                          const acctBankName = po.selected_bank_name || supBk?.bank_name;
                          const acctHolder = po.selected_account_holder || supBk?.account_holder_name;
                          const acctNum = po.selected_account_number || supBk?.masked_account_number;
                          return (
                            <DirectPaymentCard
                              title={t.orders.paymentSectionTitle}
                              amountEtb={po.total_amount}
                              recipientName={po.supplier_name || 'Input Supplier'}
                              account={acctBankName ? { bankName: acctBankName, accountHolder: acctHolder, accountNumber: acctNum } : null}
                              status={po.payment_status}
                              receiptUrl={po.receipt_url}
                              paymentRef={po.payment_reference}
                              canPay={!['REJECTED', 'CANCELLED'].includes(po.status)}
                              awaitingAccountText={t.portals.awaitingSellerAccount}
                              onSubmitReceipt={async ({ receiptUrl, reference }) => {
                                await handleAction(
                                  () =>
                                    apiRequest(`/input-orders/${po.id}/status`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({
                                        paymentReference: reference || 'RECEIPT_UPLOADED',
                                        receiptUrl,
                                      }),
                                    }),
                                  t.orders.paymentSubmittedNote,
                                );
                              }}
                            />
                          );
                        })()}

                        {/* Part 2: Independent 3-Choice Transportation */}
                        <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-3.5 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="flex items-center gap-1.5 font-bold text-slate-900">
                              <Truck className="h-4 w-4 text-sky-700" />
                              <span>{t.orders.deliverySectionTitle}</span>
                            </p>
                            {po.delivery_status && <StatusBadge status={po.delivery_status} />}
                          </div>
                          <p className="font-bold text-slate-800">{t.portals.howTransportedQuestion}</p>
                          <div className="space-y-1.5">
                            {(
                              [
                                { id: 'BUYER_ARRANGED', label: t.portals.choiceBuyerCollects },
                                { id: 'SUPPLIER_ARRANGED', label: t.portals.choiceSellerDelivers },
                                { id: 'PLATFORM_ASSISTED', label: t.portals.choiceUseProvider },
                              ] as const
                            ).map((opt) => (
                              <label
                                key={opt.id}
                                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 transition ${
                                  dd.type === opt.id
                                    ? 'border-sky-600 bg-white font-bold text-sky-950'
                                    : 'border-slate-200 bg-white/60 text-slate-700 hover:bg-white'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`inp-tr-${po.id}`}
                                  checked={dd.type === opt.id}
                                  onChange={() =>
                                    setInputDelivDraft((prev) => ({
                                      ...prev,
                                      [po.id]: { ...dd, type: opt.id, cost: opt.id === 'BUYER_ARRANGED' ? '0' : dd.cost },
                                    }))
                                  }
                                />
                                <span>{opt.label}</span>
                              </label>
                            ))}
                          </div>
                          {dd.type === 'PLATFORM_ASSISTED' && (
                            <div className="grid gap-2 sm:grid-cols-2">
                              <select
                                value={dd.providerId || ''}
                                onChange={(e) => {
                                  const found = transport.find((tp) => tp.id === e.target.value);
                                  setInputDelivDraft((prev) => ({
                                    ...prev,
                                    [po.id]: { ...dd, providerId: e.target.value, cost: found ? String(found.base_rate_etb) : dd.cost },
                                  }));
                                }}
                                className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                              >
                                <option value="">— {t.portals.selectTransportProvider} —</option>
                                {transport.map((tp) => (
                                  <option key={tp.id} value={tp.id}>
                                    {tp.provider_name} · {tp.vehicle_title} ({tp.capacity_quintals} qtl) · {Number(tp.base_rate_etb).toLocaleString()} ETB
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                min="0"
                                value={dd.cost}
                                onChange={(e) => setInputDelivDraft((prev) => ({ ...prev, [po.id]: { ...dd, cost: e.target.value } }))}
                                placeholder={t.orders.transportCostLabel}
                                className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                              />
                              <select
                                value={dd.payer}
                                onChange={(e) => setInputDelivDraft((prev) => ({ ...prev, [po.id]: { ...dd, payer: e.target.value } }))}
                                className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                              >
                                <option value="BUYER_PAYS">{tr(t.orders.payers as Record<string, string>, 'BUYER_PAYS')}</option>
                                <option value="SUPPLIER_PAYS">{tr(t.orders.payers as Record<string, string>, 'FARMER_PAYS')}</option>
                                <option value="SHARED">{tr(t.orders.payers as Record<string, string>, 'SHARED')}</option>
                              </select>
                            </div>
                          )}
                          {po.transport_provider_name && (
                            <p className="text-[11px] text-slate-700">
                              <strong>Provider:</strong> {po.transport_provider_name}
                            </p>
                          )}
                          <div className="flex items-center gap-2 overflow-x-auto pb-1.5 md:flex-wrap md:overflow-visible md:pb-0">
                            <button
                              type="button"
                              onClick={() =>
                                handleAction(
                                  () =>
                                    apiRequest(`/input-orders/${po.id}/status`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({
                                        deliveryArrangementType: dd.type,
                                        transportationPayer: dd.type === 'BUYER_ARRANGED' ? 'BUYER_PAYS' : dd.payer,
                                        transportCostEtb: dd.type === 'BUYER_ARRANGED' ? 0 : Number(dd.cost || 0),
                                        transportServiceId: dd.type === 'PLATFORM_ASSISTED' && dd.providerId ? dd.providerId : null,
                                        pickupLocation: dd.pickup,
                                        deliveryVehicleInfo: dd.vehicle,
                                      }),
                                    }),
                                  t.portals.confirmTransportBtn,
                                )
                              }
                              className="rounded-lg bg-sky-700 px-3 py-1.5 font-bold text-white"
                            >
                              {t.portals.confirmTransportBtn}
                            </button>
                            {po.status === 'DISPATCHED' && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleAction(
                                    () => apiRequest(`/input-orders/${po.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'DELIVERED', deliveryStatus: 'DELIVERED' }) }),
                                    t.orders.markDelivered,
                                  )
                                }
                                className="rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white"
                              >
                                {t.orders.markDelivered}
                              </button>
                            )}
                          </div>
                          {po.delivery_evidence_url && (
                            <AuthorizedAsset url={po.delivery_evidence_url} label={t.portals.uploadDeliveryProofBtn} compact />
                          )}

                          {/* Independent Delivery / Transport Payment Sub-Section */}
                          {(() => {
                            const dp = inputDelivPayDraft[po.id] || { ref: po.transport_payment_ref || '', receiptUrl: po.transport_receipt_url || '' };
                            const tpStat = po.transport_payment_status || 'UNPAID';
                            return (
                              <div className="border-t border-sky-200/80 pt-2 space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-bold text-slate-800">{t.portals.transportPaymentTitle}</span>
                                  <StatusBadge status={tpStat} />
                                </div>
                                {tpStat !== 'VERIFIED' && (
                                  <div className="space-y-1.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <input
                                      type="text"
                                      placeholder={t.orders.paymentRefPlaceholder}
                                      value={dp.ref}
                                      onChange={(e) => setInputDelivPayDraft((p) => ({ ...p, [po.id]: { ...dp, ref: e.target.value } }))}
                                      className="flex-1 min-w-[130px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                                    />
                                    <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50">
                                      <Upload className="h-3.5 w-3.5" />
                                      <span>{dp.receiptUrl ? t.common.fileUploaded : t.portals.uploadReceiptBtn}</span>
                                      <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp,application/pdf"
                                        className="sr-only"
                                        onChange={async (e) => {
                                          const f = e.target.files?.[0];
                                          if (!f) return;
                                          try {
                                            const up = await apiUpload(f, 'PAYMENT_RECEIPT');
                                            setInputDelivPayDraft((p) => ({ ...p, [po.id]: { ...dp, receiptUrl: up.url } }));
                                          } catch {
                                            setItemFeedback((p) => ({ ...p, [`po-deliv-${po.id}`]: { type: 'err', text: t.common.networkError } }));
                                          } finally {
                                            e.target.value = '';
                                          }
                                        }}
                                      />
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (!dp.ref.trim()) {
                                          setItemFeedback((p) => ({ ...p, [`po-deliv-${po.id}`]: { type: 'err', text: t.orders.paymentRefPlaceholder } }));
                                          return;
                                        }
                                        runItemAction(
                                          `po-deliv-${po.id}`,
                                          async () => {
                                            await apiRequest(`/input-orders/${po.id}/status`, {
                                              method: 'PATCH',
                                              body: JSON.stringify({
                                                transportPaymentRef: dp.ref.trim(),
                                                transportReceiptUrl: dp.receiptUrl || undefined,
                                              }),
                                            });
                                            notifyNotificationsChanged();
                                          },
                                          t.portals.submitTransportPaymentBtn,
                                        );
                                      }}
                                      className="rounded-lg bg-sky-700 px-3 py-1 font-bold text-white"
                                    >
                                      {t.portals.submitTransportPaymentBtn}
                                    </button>
                                  </div>
                                  <InlineFeedback feedback={itemFeedback[`po-deliv-${po.id}`]} />
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Weather */}
      {tab === 'weather' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">{t.weatherCodes.limitationNotice}</div>
          {weather.alerts.map((al) => (
            <div key={al.id} className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-bold">{tr(t.weatherCodes as Record<string, string>, WEATHER_KEY_MAP[al.title_code] || al.title_code)}</p>
                  <StatusBadge status={al.severity} />
                </div>
                <p className="mt-1">{tr(t.weatherCodes as Record<string, string>, WEATHER_KEY_MAP[al.message_code] || al.message_code)}</p>
              </div>
            </div>
          ))}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {weather.forecasts.map((w) => (
              <div key={w.id} className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-bold text-slate-800">{w.region}</span>
                  <span>{w.forecast_date?.slice(0, 10)}</span>
                </div>
                <div>
                  <WeatherConditionBadge
                    conditionCode={w.condition_code}
                    label={tr(t.weatherCodes as Record<string, string>, w.condition_code)}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs text-slate-700">
                  <div><span className="block text-slate-500">{t.services.temperatureRange}</span><strong>{w.temp_min}–{w.temp_max}°C</strong></div>
                  <div><span className="block text-slate-500">{t.services.rainfall}</span><strong>{w.rainfall_mm} mm</strong></div>
                  <div><span className="block text-slate-500">{t.services.humidity}</span><strong>{w.humidity_pct}%</strong></div>
                </div>
                <p className="rounded-lg bg-brand-50 p-2 text-xs text-brand-900"><strong>{t.services.advisory}:</strong> {tr(t.weatherCodes as Record<string, string>, w.advisory_code)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Machinery Rental (Section 11) */}
      {tab === 'machinery' && (
        <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          {machinery.map((m) => {
            const b = machBook[m.id] || { daysCount: '2', location: m.location, startDate: new Date().toISOString().slice(0, 10) };
            return (
              <div key={m.id} className="flex h-full flex-col justify-between rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3">
                <div className="space-y-3">
                  {m.image_url && <AuthorizedAsset url={m.image_url} label={m.equipment_name} />}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-800">
                      {tr(t.equipmentTypes as Record<string, string>, m.equipment_type)}
                    </span>
                    <span className="text-sm font-extrabold text-brand-800">
                      {Number(m.daily_rate_etb).toLocaleString()} {t.common.etb}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{m.equipment_name}</h3>
                  <p className="text-xs text-slate-600">{m.specifications}</p>
                  <p className="text-xs text-slate-500">{m.location} · {m.provider_name}</p>
                </div>
                {user && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 border-t border-slate-100 pt-3">
                    <input type="number" min="1" value={b.daysCount} onChange={(e) => setMachBook({ ...machBook, [m.id]: { ...b, daysCount: e.target.value } })} className="w-full min-w-0 rounded-lg border border-slate-300 px-2 py-1 text-xs" placeholder={t.services.daysLabel} />
                    <input type="date" value={b.startDate} onChange={(e) => setMachBook({ ...machBook, [m.id]: { ...b, startDate: e.target.value } })} className="w-full min-w-0 rounded-lg border border-slate-300 px-2 py-1 text-xs" />
                    <input type="text" value={b.location} onChange={(e) => setMachBook({ ...machBook, [m.id]: { ...b, location: e.target.value } })} className="w-full min-w-0 rounded-lg border border-slate-300 px-2 py-1 text-xs" placeholder={t.farms.region} />
                    <button
                      type="button"
                      disabled={!b.daysCount || Number(b.daysCount) < 1 || !b.startDate || !b.location.trim()}
                      onClick={() => {
                        const days = Number(b.daysCount);
                        if (!b.location.trim() || !b.startDate || !Number.isFinite(days) || days < 1) return;
                        void runItemAction(
                          `mach-book-${m.id}`,
                          () => apiRequest(`/machinery/${m.id}/bookings`, { method: 'POST', body: JSON.stringify({ daysCount: days, startDate: b.startDate, location: b.location.trim() }) }),
                          t.statuses.PENDING,
                        );
                      }}
                      className="sm:col-span-3 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {t.services.bookNow}
                    </button>
                    <InlineFeedback feedback={itemFeedback[`mach-book-${m.id}`]} className="sm:col-span-3" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {user && myMachBookings.length > 0 && (
          <div className="space-y-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
            <h3 className="text-base font-bold text-slate-900">{t.services.myBookings} — {t.portals.servicePaymentTitle}</h3>
            {myMachBookings.map((mb) => {
              const canPayMach = ['CONFIRMED', 'APPROVED', 'ACCEPTED', 'COMPLETED', 'RETURNED'].includes(mb.status);
              const isPendingMach = ['REQUESTED', 'PENDING', 'QUOTED'].includes(mb.status);
              return (
                <div key={mb.id} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{mb.title}</p>
                      <p className="text-slate-600">{mb.subtitle}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={mb.status} />
                      {mb.payment_status && <StatusBadge status={mb.payment_status} />}
                      {isPendingMach && (
                        <button
                          type="button"
                          onClick={() =>
                            handleAction(
                              () => apiRequest(`/machinery/bookings/${mb.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'CANCELLED' }) }),
                              t.common.cancel,
                            )
                          }
                          className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50"
                        >
                          {t.common.cancel}
                        </button>
                      )}
                      {mb.status !== 'IN_TRANSIT' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleAction(() => apiRequest(`/machinery/bookings/${mb.id}`, { method: 'DELETE' }), t.common.delete)
                          }
                          className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          {t.common.delete}
                        </button>
                      )}
                    </div>
                  </div>
                  {canPayMach ? (
                    <DirectPaymentCard
                      title={t.orders.paymentSectionTitle}
                      amountEtb={mb.amount || '0'}
                      recipientName={mb.title}
                      account={mb.provider_bank_name ? { bankName: mb.provider_bank_name, accountHolder: mb.provider_account_holder || undefined, accountNumber: mb.provider_account_number || undefined } : null}
                      status={mb.payment_status || 'UNPAID'}
                      receiptUrl={mb.receipt_url}
                      paymentRef={mb.payment_ref}
                      canPay={true}
                      awaitingAccountText={t.portals.awaitingSellerAccount}
                      onSubmitReceipt={async ({ receiptUrl, reference }) => {
                        await handleAction(async () => {
                          await apiRequest(`/machinery/bookings/${mb.id}/payment`, {
                            method: 'POST',
                            body: JSON.stringify({ paymentRef: reference || 'RECEIPT_UPLOADED', receiptUrl }),
                          });
                          notifyNotificationsChanged();
                        }, t.orders.paymentSubmittedNote);
                      }}
                    />
                  ) : (
                    <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs font-medium text-amber-950">
                      {isPendingMach
                        ? 'Awaiting provider confirmation — payment will open once the booking is accepted.'
                        : `Booking ${mb.status.toLowerCase()} — no payment required.`}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        </div>
      )}

      {/* Transport & Logistics (Section 12 + EAP-MASTER-001-ADD-01 Open Requests) */}
      {tab === 'transport' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {transport.map((trItem) => {
              const b = transBook[trItem.id] || { pickup: 'Adama', dest: 'Addis Ababa', cargo: 'Teff grain', quintals: '20' };
              return (
                <div key={trItem.id} className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3">
                  {trItem.image_url && <AuthorizedAsset url={trItem.image_url} label={trItem.vehicle_title} />}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-800">
                      {tr(t.vehicleTypes as Record<string, string>, trItem.vehicle_type)}
                    </span>
                    <span className="text-sm font-extrabold text-brand-800">{Number(trItem.base_rate_etb).toLocaleString()} {t.common.etb}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{trItem.vehicle_title}</h3>
                  <p className="text-xs text-slate-600">
                    {t.services.capacityQuintals}: <strong>{trItem.capacity_quintals}</strong> · {trItem.service_region}
                  </p>
                    {user && (
                    <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                      <input type="text" placeholder={t.services.pickupLabel} value={b.pickup} onChange={(e) => setTransBook({ ...transBook, [trItem.id]: { ...b, pickup: e.target.value } })} className="rounded-lg border border-slate-300 px-2 py-1 text-xs" />
                      <input type="text" placeholder={t.services.destinationLabel} value={b.dest} onChange={(e) => setTransBook({ ...transBook, [trItem.id]: { ...b, dest: e.target.value } })} className="rounded-lg border border-slate-300 px-2 py-1 text-xs" />
                      <input type="text" placeholder={t.services.cargoLabel} value={b.cargo} onChange={(e) => setTransBook({ ...transBook, [trItem.id]: { ...b, cargo: e.target.value } })} className="rounded-lg border border-slate-300 px-2 py-1 text-xs" />
                      <input type="number" min="1" placeholder="Quintals" value={b.quintals} onChange={(e) => setTransBook({ ...transBook, [trItem.id]: { ...b, quintals: e.target.value } })} className="rounded-lg border border-slate-300 px-2 py-1 text-xs" />
                      <button
                        type="button"
                        disabled={!b.pickup.trim() || !b.dest.trim() || !b.cargo.trim() || !b.quintals || Number(b.quintals) < 1}
                        onClick={() => {
                          const q = Number(b.quintals);
                          if (!b.pickup.trim() || !b.dest.trim() || !b.cargo.trim() || !Number.isFinite(q) || q < 1) return;
                          void runItemAction(
                            `trans-book-${trItem.id}`,
                            () => apiRequest(`/transport/${trItem.id}/bookings`, {
                              method: 'POST',
                              body: JSON.stringify({
                                pickupLocation: b.pickup.trim(),
                                destinationLocation: b.dest.trim(),
                                cargoDescription: b.cargo.trim(),
                                cargoQuintals: q,
                                requestedDate: new Date().toISOString().slice(0, 10),
                              }),
                            }),
                            t.statuses.REQUESTED,
                          );
                        }}
                        className="col-span-2 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {t.services.bookNow}
                      </button>
                      <InlineFeedback feedback={itemFeedback[`trans-book-${trItem.id}`]} className="col-span-2" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {getActiveRole(user) === 'TRANSPORT_PROVIDER' && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-emerald-950">{t.portals.transportSubtitle}</span>
              <Link href="/transport" className="rounded-lg bg-brand-700 px-3 py-1.5 font-bold text-white">
                {t.nav.transportPortal}
              </Link>
            </div>
          )}
          {user && myTransBookings.length > 0 && (
            <div className="space-y-3 rounded-2xl border border-sky-100 bg-white p-5 shadow-sm">
              <h3 className="text-base font-bold text-slate-900">{t.services.myBookings} — {t.portals.servicePaymentTitle}</h3>
              {myTransBookings.map((tb) => {
                const canPayTrans = ['CONFIRMED', 'ACCEPTED', 'IN_TRANSIT', 'DELIVERED'].includes(tb.status);
                const isPendingTrans = ['REQUESTED', 'PENDING'].includes(tb.status);
                return (
                  <div key={tb.id} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{tb.title}</p>
                        <p className="text-slate-600">{tb.subtitle}</p>
                        {tb.delivery_evidence_url && (
                          <div className="mt-1">
                            <AuthorizedAsset url={tb.delivery_evidence_url} label={t.portals.uploadDeliveryProofBtn} compact />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={tb.status} />
                        {tb.payment_status && <StatusBadge status={tb.payment_status} />}
                        {isPendingTrans && (
                          <button
                            type="button"
                            onClick={() =>
                              handleAction(
                                () => apiRequest(`/transport/bookings/${tb.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'CANCELLED' }) }),
                                t.common.cancel,
                              )
                            }
                            className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50"
                          >
                            {t.common.cancel}
                          </button>
                        )}
                        {tb.status !== 'IN_TRANSIT' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleAction(() => apiRequest(`/transport/bookings/${tb.id}`, { method: 'DELETE' }), t.common.delete)
                            }
                            className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            {t.common.delete}
                          </button>
                        )}
                      </div>
                    </div>
                    {canPayTrans ? (
                      <DirectPaymentCard
                        title={t.orders.paymentSectionTitle}
                        amountEtb={tb.amount || '0'}
                        recipientName={tb.title}
                        account={tb.provider_bank_name ? { bankName: tb.provider_bank_name, accountHolder: tb.provider_account_holder || undefined, accountNumber: tb.provider_account_number || undefined } : null}
                        status={tb.payment_status || 'UNPAID'}
                        receiptUrl={tb.receipt_url}
                        paymentRef={tb.payment_ref}
                        canPay={true}
                        awaitingAccountText={t.portals.awaitingSellerAccount}
                        onSubmitReceipt={async ({ receiptUrl, reference }) => {
                          await handleAction(async () => {
                            await apiRequest(`/transport/bookings/${tb.id}/payment`, {
                              method: 'POST',
                              body: JSON.stringify({ paymentRef: reference || 'RECEIPT_UPLOADED', receiptUrl }),
                            });
                            notifyNotificationsChanged();
                          }, t.orders.paymentSubmittedNote);
                        }}
                      />
                    ) : (
                      <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs font-medium text-amber-950">
                        {isPendingTrans
                          ? 'Awaiting transport provider confirmation — payment will open once accepted.'
                          : `Booking ${tb.status.toLowerCase()} — no payment required.`}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Warehouses & Storage (Section 13) */}
      {tab === 'warehouses' && (
        <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          {warehouses.map((w) => {
            const b = wareBook[w.id] || { product: 'White Teff', tons: '5', months: '2' };
            return (
              <div key={w.id} className="flex h-full flex-col justify-between rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3">
                <div className="space-y-3">
                  {w.image_url && <AuthorizedAsset url={w.image_url} label={w.facility_name} />}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-800">{w.location}</span>
                    <span className="text-sm font-extrabold text-brand-800">{Number(w.fee_per_ton_month_etb).toLocaleString()} {t.common.etb}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{w.facility_name}</h3>
                  <p className="text-xs text-slate-600">{w.supported_products}</p>
                  <p className="text-xs text-slate-600">
                    {t.services.capacityTons}: <strong>{w.available_capacity_tons} / {w.total_capacity_tons}</strong>
                  </p>
                </div>
                {user && (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 border-t border-slate-100 pt-3">
                    <input type="text" value={b.product} onChange={(e) => setWareBook({ ...wareBook, [w.id]: { ...b, product: e.target.value } })} className="w-full min-w-0 rounded-lg border border-slate-300 px-2 py-1 text-xs" placeholder={t.marketplace.productName} />
                    <input type="number" min="0.5" step="0.5" value={b.tons} onChange={(e) => setWareBook({ ...wareBook, [w.id]: { ...b, tons: e.target.value } })} className="w-full min-w-0 rounded-lg border border-slate-300 px-2 py-1 text-xs" placeholder="Tons" />
                    <input type="number" min="1" max="36" value={b.months} onChange={(e) => setWareBook({ ...wareBook, [w.id]: { ...b, months: e.target.value } })} className="w-full min-w-0 rounded-lg border border-slate-300 px-2 py-1 text-xs" placeholder={t.services.monthsLabel} />
                    <button
                      type="button"
                      disabled={!b.product.trim() || !b.tons || Number(b.tons) <= 0 || !b.months || Number(b.months) < 1}
                      onClick={() => {
                        const tonsNum = Number(b.tons);
                        const monthsNum = Number(b.months);
                        if (!b.product.trim() || !Number.isFinite(tonsNum) || tonsNum <= 0 || !Number.isFinite(monthsNum) || monthsNum < 1) return;
                        void runItemAction(
                          `ware-book-${w.id}`,
                          () => apiRequest(`/warehouses/${w.id}/bookings`, {
                            method: 'POST',
                            body: JSON.stringify({ productName: b.product.trim(), quantityTons: tonsNum, monthsCount: monthsNum }),
                          }),
                          t.statuses.PENDING,
                        );
                      }}
                      className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {t.services.bookNow}
                    </button>
                    <InlineFeedback feedback={itemFeedback[`ware-book-${w.id}`]} className="sm:col-span-4" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {user && myWareBookings.length > 0 && (
          <div className="space-y-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
            <h3 className="text-base font-bold text-slate-900">{t.services.myBookings} — {t.portals.servicePaymentTitle}</h3>
            {myWareBookings.map((wb) => {
              const canPayWare = ['APPROVED', 'CONFIRMED', 'STORED', 'RELEASED'].includes(wb.status);
              const isPendingWare = ['PENDING', 'REQUESTED'].includes(wb.status);
              return (
                <div key={wb.id} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{wb.title}</p>
                      <p className="text-slate-600">{wb.subtitle}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={wb.status} />
                      {wb.payment_status && <StatusBadge status={wb.payment_status} />}
                      {isPendingWare && (
                        <button
                          type="button"
                          onClick={() =>
                            handleAction(
                              () => apiRequest(`/warehouses/bookings/${wb.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'CANCELLED' }) }),
                              t.common.cancel,
                            )
                          }
                          className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50"
                        >
                          {t.common.cancel}
                        </button>
                      )}
                      {wb.status !== 'IN_TRANSIT' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleAction(() => apiRequest(`/warehouses/bookings/${wb.id}`, { method: 'DELETE' }), t.common.delete)
                          }
                          className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          {t.common.delete}
                        </button>
                      )}
                    </div>
                  </div>
                  {canPayWare ? (
                    <DirectPaymentCard
                      title={t.orders.paymentSectionTitle}
                      amountEtb={wb.amount || '0'}
                      recipientName={wb.title}
                      account={wb.provider_bank_name ? { bankName: wb.provider_bank_name, accountHolder: wb.provider_account_holder || undefined, accountNumber: wb.provider_account_number || undefined } : null}
                      status={wb.payment_status || 'UNPAID'}
                      receiptUrl={wb.receipt_url}
                      paymentRef={wb.payment_ref}
                      canPay={true}
                      awaitingAccountText={t.portals.awaitingSellerAccount}
                      onSubmitReceipt={async ({ receiptUrl, reference }) => {
                        await handleAction(async () => {
                          await apiRequest(`/warehouses/bookings/${wb.id}/payment`, {
                            method: 'POST',
                            body: JSON.stringify({ paymentRef: reference || 'RECEIPT_UPLOADED', receiptUrl }),
                          });
                          notifyNotificationsChanged();
                        }, t.orders.paymentSubmittedNote);
                      }}
                    />
                  ) : (
                    <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs font-medium text-amber-950">
                      {isPendingWare
                        ? 'Awaiting warehouse operator approval — payment will open once approved.'
                        : `Booking ${wb.status.toLowerCase()} — no payment required.`}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        </div>
      )}

      {/* Agricultural Knowledge Center (Section 16) */}
      {tab === 'knowledge' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-3 rounded-xl border border-emerald-100 bg-white p-4 shadow-sm">
            <input
              type="text"
              value={knowledgeQ}
              onChange={(e) => setKnowledgeQ(e.target.value)}
              placeholder={t.knowledge.searchPlaceholder}
              className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={knowledgeCat}
              onChange={(e) => setKnowledgeCat(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">{t.knowledge.allCategories}</option>
              {(['CROP_GUIDE', 'SOIL_FERTILIZER', 'PEST_DISEASE', 'IRRIGATION', 'LIVESTOCK', 'POST_HARVEST', 'AGRIBUSINESS'] as const).map((c) => (
                <option key={c} value={c}>{tr(t.knowledge.categories as Record<string, string>, c)}</option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {knowledge.map((art) => (
              <article key={art.id} className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-800">
                    {tr(t.knowledge.categories as Record<string, string>, art.category)}
                  </span>
                  {art.crop_code && (
                    <span className="text-xs font-semibold text-brand-700">{tr(t.crops as Record<string, string>, art.crop_code)}</span>
                  )}
                </div>
                <h3 className="text-lg font-bold text-slate-900">{pickLocalized(art.title_en, art.title_om, art.title_am)}</h3>
                <p className="text-xs font-semibold text-slate-600">{pickLocalized(art.summary_en, art.summary_om, art.summary_am)}</p>
                <p className="text-sm leading-relaxed text-slate-700">{pickLocalized(art.body_en, art.body_om, art.body_am)}</p>
                <p className="text-[11px] text-slate-400">{t.common.source}: {art.source}</p>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Experts */}
      {tab === 'experts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">{t.services.expertsTitle}</h2>
            {user && ['FARMER', 'CONSULTANT'].includes(getActiveRole(user) || '') && (
              <Link href="/consultations" className="rounded-lg bg-brand-700 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800">
                {t.nav.consultations} →
              </Link>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {experts.map((ex) => (
              <div key={ex.id} className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-900">{ex.full_name}</h3>
                  <StatusBadge status={ex.verification_status} />
                </div>
                <p className="text-sm font-medium text-brand-800">{ex.specialization}</p>
                <p className="text-xs text-slate-600">{ex.qualifications} · {ex.experience_years} yrs</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cooperatives & Bulk Lots */}
      {tab === 'cooperatives' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">{t.services.cooperativesTitle}</h2>
            {getActiveRole(user) === 'COOPERATIVE_MANAGER' && (
              <Link href="/cooperative" className="rounded-lg bg-brand-700 px-4 py-2 text-xs font-bold text-white">
                {t.nav.cooperativePortal} →
              </Link>
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {coopsData.cooperatives.map((c) => (
              <div key={c.id} className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-900">{c.cooperative_name}</h3>
                  <StatusBadge status={c.verification_status} />
                </div>
                <p className="text-xs text-slate-600">{c.location} · {c.representative_name}</p>
                <p className="text-xs font-semibold text-brand-800">{t.services.coopMembersLabel}: {c.member_count}</p>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <h3 className="text-base font-bold text-slate-900">{t.services.bulkLotsTitle}</h3>
            {coopsData.bulkLots.length === 0 ? (
              <p className="text-xs text-slate-500">{t.common.noData}</p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {coopsData.bulkLots.map((lot) => (
                  <div key={lot.id} className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-sm text-brand-900">{tr(t.crops as Record<string, string>, lot.crop_code)} — {lot.total_quintals} {tr(t.units as Record<string, string>, 'quintal')}</strong>
                      <StatusBadge status={lot.status} />
                    </div>
                    <p className="font-semibold text-slate-800">{lot.cooperative_name}</p>
                    <p className="text-slate-600">{lot.collection_location} · {Number(lot.target_price_etb).toLocaleString()} {t.common.etb} / {tr(t.units as Record<string, string>, 'quintal')}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {checkoutInput && (
        <div className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const target = checkoutInput;
              await runItemAction(`inp-${target.id}`, async () => {
                await apiRequest('/input-orders', {
                  method: 'POST',
                  body: JSON.stringify({
                    inputProductId: target.id,
                    quantity: Number(inputCheckoutForm.quantity),
                    deliveryLocation:
                      inputCheckoutForm.deliveryMethod === 'BUYER_ARRANGED'
                        ? `Self-Pickup (${target.supplier_location || 'Supplier'})`
                        : inputCheckoutForm.deliveryLocation,
                    deliveryArrangementType: inputCheckoutForm.deliveryMethod,
                    pickupLocation: target.supplier_location || '',
                    ...(inputCheckoutForm.deliveryMethod === 'PLATFORM_ASSISTED' && inputCheckoutForm.publishedRoutePriceId
                      ? { publishedRoutePriceId: inputCheckoutForm.publishedRoutePriceId }
                      : {}),
                  }),
                });
                setCheckoutInput(null);
              }, t.marketplace.orderPlaced);
            }}
            className="my-auto w-full max-w-md rounded-xl border border-emerald-200 bg-white p-4 shadow-xl space-y-2.5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-900">{checkoutInput.name}</h3>
              <button type="button" onClick={() => setCheckoutInput(null)} className="text-xs font-semibold text-slate-500 hover:text-slate-800">
                {t.common.cancel}
              </button>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">{t.marketplace.quantity} ({tr(t.units as Record<string, string>, checkoutInput.unit)})</label>
              <input
                type="number"
                min="1"
                max={Number(checkoutInput.stock_quantity)}
                required
                value={inputCheckoutForm.quantity}
                onChange={(e) => setInputCheckoutForm((p) => ({ ...p, quantity: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            {inputCheckoutForm.deliveryMethod !== 'BUYER_ARRANGED' && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600">{t.marketplace.deliveryLocation}</label>
                <input
                  type="text"
                  required
                  value={inputCheckoutForm.deliveryLocation}
                  onChange={(e) => setInputCheckoutForm((p) => ({ ...p, deliveryLocation: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
            )}
            <div className="space-y-1.5 text-xs">
              <label className="block font-bold text-slate-700">{t.portals.howTransportedQuestion}</label>
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 cursor-pointer">
                <input
                  type="radio"
                  checked={inputCheckoutForm.deliveryMethod === 'SUPPLIER_ARRANGED'}
                  onChange={() => setInputCheckoutForm((p) => ({ ...p, deliveryMethod: 'SUPPLIER_ARRANGED', publishedRoutePriceId: '' }))}
                />
                <span>{t.portals.choiceSellerDelivers}</span>
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 cursor-pointer">
                <input
                  type="radio"
                  checked={inputCheckoutForm.deliveryMethod === 'BUYER_ARRANGED'}
                  onChange={() => setInputCheckoutForm((p) => ({ ...p, deliveryMethod: 'BUYER_ARRANGED', publishedRoutePriceId: '' }))}
                />
                <span>{t.portals.choiceBuyerCollects} (0 {t.common.etb})</span>
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 cursor-pointer">
                <input
                  type="radio"
                  checked={inputCheckoutForm.deliveryMethod === 'PLATFORM_ASSISTED'}
                  onChange={() => setInputCheckoutForm((p) => ({ ...p, deliveryMethod: 'PLATFORM_ASSISTED' }))}
                />
                <span>{t.portals.choiceUseProvider}</span>
              </label>
              {inputCheckoutForm.deliveryMethod === 'PLATFORM_ASSISTED' && routePrices.length > 0 && (
                <select
                  value={inputCheckoutForm.publishedRoutePriceId}
                  onChange={(e) => setInputCheckoutForm((p) => ({ ...p, publishedRoutePriceId: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="">{t.portals.requestQuotationBtn}</option>
                  {routePrices.map((rp) => (
                    <option key={rp.id} value={rp.id}>
                      {rp.pickup_area} → {rp.destination_area} ({rp.provider_name} · {Number(rp.price_etb).toLocaleString()} {t.common.etb})
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="rounded-lg bg-emerald-50 p-3 text-xs font-bold text-brand-900 flex justify-between">
              <span>{t.portals.totalAgreedAmount}:</span>
              <span>{(Number(inputCheckoutForm.quantity || 0) * Number(checkoutInput.price || 0)).toLocaleString()} {t.common.etb}</span>
            </div>
            <button type="submit" className="w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700">
              {t.marketplace.placeOrderBtn}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function ServicesPage() {
  return (
    <Suspense fallback={null}>
      <ServicesPageContent />
    </Suspense>
  );
}
